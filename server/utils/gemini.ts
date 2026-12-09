import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { env, getGeminiModel } from '../config/env';

const DEFAULT_LLM_TIMEOUT_MS = 45_000;

let clientInstance: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export class RequestCancelledError extends Error {
  readonly code = 'REQUEST_CANCELLED';
  readonly statusCode = 499;

  constructor(message = 'Event generation was cancelled because the client disconnected.') {
    super(message);
    this.name = 'AbortError';
  }
}

export class LlmTimeoutError extends Error {
  readonly code = 'LLM_TIMEOUT';
  readonly statusCode = 504;

  constructor(message = 'AI model request timed out. Please try again.') {
    super(message);
    this.name = 'LlmTimeoutError';
  }
}

export function isAbortError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof RequestCancelledError) return true;
  if (err instanceof Error && (err.name === 'AbortError' || err.message.includes('aborted'))) {
    return true;
  }
  return false;
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new RequestCancelledError();
  }
}

function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new RequestCancelledError());
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timer);
      reject(new RequestCancelledError());
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in environment secrets to run live multi-agent generation.'
    );
    (err as Error & { statusCode?: number; code?: string }).statusCode = 503;
    (err as Error & { statusCode?: number; code?: string }).code = 'MISSING_API_KEY';
    throw err;
  }

  if (!clientInstance || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    clientInstance = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  return clientInstance;
}

export interface GeminiModelsClient {
  models: {
    generateContent: GoogleGenAI['models']['generateContent'];
  };
}

export async function generateStructuredJson<T>(params: {
  systemInstruction: string;
  contents: string;
  responseSchema: Record<string, unknown>;
  thinkingLevel?: ThinkingLevel;
  maxRetries?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  client?: GeminiModelsClient;
}): Promise<T> {
  throwIfAborted(params.signal);

  const ai = params.client ?? getGeminiClient();
  const model = getGeminiModel();
  const maxRetries = params.maxRetries ?? 2;
  const timeoutMs = params.timeoutMs ?? DEFAULT_LLM_TIMEOUT_MS;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    throwIfAborted(params.signal);
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = params.signal
      ? AbortSignal.any([params.signal, timeoutSignal])
      : timeoutSignal;

    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          abortSignal: combinedSignal,
          thinkingConfig: {
            thinkingLevel: params.thinkingLevel ?? ThinkingLevel.LOW,
          },
        },
      });

      throwIfAborted(params.signal);

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Model returned an empty JSON response.');
      }

      return JSON.parse(rawText) as T;
    } catch (err) {
      if (params.signal?.aborted) {
        throw new RequestCancelledError();
      }
      if (timeoutSignal.aborted) {
        lastError = new LlmTimeoutError();
        if (attempt === maxRetries) break;
        const backoffMs = 600 * Math.pow(2, attempt);
        await waitWithAbort(backoffMs, params.signal);
        continue;
      }
      if (isAbortError(err)) {
        throw new RequestCancelledError();
      }

      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE') ||
        err instanceof SyntaxError;

      if (!isRetryable || attempt === maxRetries) {
        break;
      }

      const backoffMs = 600 * Math.pow(2, attempt);
      await waitWithAbort(backoffMs, params.signal);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to generate structured response from Gemini.');
}
