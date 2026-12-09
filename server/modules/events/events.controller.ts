import type { NextFunction, Request, Response } from 'express';
import type { OrchestratorDeps } from '../../orchestration/event-orchestrator';
import { isAbortError } from '../../utils/gemini';
import { logger } from '../../utils/logger';
import { generateEventPlan } from './events.service';
import { validateEventInput } from './events.validation';

function formatAgentError(err: unknown): { message: string; code?: string; statusCode: number } {
  const errorObj = err as Error & { code?: string; statusCode?: number; status?: number };
  const raw = (errorObj?.message || '').replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]');
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.includes('quota')) {
    return {
      code: 'RESOURCE_EXHAUSTED',
      statusCode: 429,
      message:
        'Gemini API rate or quota limit reached (429). Please wait a moment and try again, or attach a billing-enabled API key in environment secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      code: 'API_KEY_INVALID',
      statusCode: 502,
      message: 'Gemini API rejected the configured key. Verify GEMINI_API_KEY configuration.',
    };
  }
  if (errorObj?.code === 'MISSING_API_KEY') {
    return {
      code: 'MISSING_API_KEY',
      statusCode: 503,
      message: raw,
    };
  }
  if (errorObj?.code === 'LLM_TIMEOUT') {
    return {
      code: 'LLM_TIMEOUT',
      statusCode: 504,
      message: 'AI model request timed out. Please try again.',
    };
  }
  const statusCode = errorObj?.statusCode && errorObj.statusCode >= 400 ? errorObj.statusCode : 500;
  return {
    code: errorObj?.code ?? 'AGENT_ERROR',
    statusCode,
    message:
      statusCode >= 500
        ? 'An unexpected error occurred while the agents were building your plan. Please try again.'
        : raw || 'Unable to generate event plan.',
  };
}

export function createEventHandlers(deps?: OrchestratorDeps) {
  const generateEventHandler = async (req: Request, res: Response, next: NextFunction) => {
    const controller = new AbortController();
    let finishedNormally = false;

    const onClose = () => {
      if (!finishedNormally && !res.writableEnded) {
        controller.abort();
      }
    };
    res.on('close', onClose);

    try {
      const check = validateEventInput(req.body);
      if (!check.valid || !check.sanitized) {
        finishedNormally = true;
        res.status(400).json({
          error: 'Validation failed',
          fieldErrors: check.errors,
        });
        return;
      }

      const plan = await generateEventPlan(check.sanitized, undefined, {
        signal: controller.signal,
        deps,
      });

      if (controller.signal.aborted || res.writableEnded) {
        return;
      }

      finishedNormally = true;
      res.status(200).json({ data: plan });
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) {
        logger.info('EventsController', 'Client disconnected during non-streaming event generation');
        if (!res.headersSent && !res.writableEnded) {
          res.status(499).json({ error: 'Request cancelled by client', code: 'REQUEST_CANCELLED' });
        }
        return;
      }
      next(err);
    } finally {
      res.off('close', onClose);
    }
  };

  const generateEventStreamHandler = async (req: Request, res: Response) => {
    const check = validateEventInput(req.body);
    if (!check.valid || !check.sanitized) {
      res.status(400).json({
        error: 'Validation failed',
        fieldErrors: check.errors,
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const controller = new AbortController();
    let closed = false;
    let completed = false;

    const onClose = () => {
      if (!completed && !res.writableEnded) {
        closed = true;
        controller.abort();
      }
    };
    res.on('close', onClose);

    const writeSse = (payload: unknown) => {
      if (closed || controller.signal.aborted || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      await generateEventPlan(
        check.sanitized,
        (event) => {
          writeSse(event);
        },
        { signal: controller.signal, deps }
      );
      completed = true;
      if (!closed && !res.writableEnded) {
        res.end();
      }
    } catch (err) {
      if (closed || controller.signal.aborted || isAbortError(err)) {
        logger.info('EventsController', 'Client disconnected; aborted Agent Trio SSE stream');
        return;
      }
      logger.error('EventsController', 'Error during SSE event generation', err);
      const formatted = formatAgentError(err);
      writeSse({
        type: 'error',
        message: formatted.message,
        code: formatted.code,
      });
      completed = true;
      if (!closed && !res.writableEnded) {
        res.end();
      }
    } finally {
      res.off('close', onClose);
    }
  };

  return {
    generateEventHandler,
    generateEventStreamHandler,
  };
}

const defaultHandlers = createEventHandlers();
export const generateEventHandler = defaultHandlers.generateEventHandler;
export const generateEventStreamHandler = defaultHandlers.generateEventStreamHandler;
