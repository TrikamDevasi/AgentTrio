import type { Request, Response } from 'express';
import type { EventPlanResult } from '../../../src/types/event';
import { getSupabaseAdminClient } from '../../config/supabase';
import { logger } from '../../utils/logger';

export interface PlansRepository {
  listByUser(userId: string): Promise<EventPlanResult[]>;
  upsertForUser(userId: string, plan: EventPlanResult): Promise<EventPlanResult>;
  updateForUser(userId: string, planId: string, plan: EventPlanResult): Promise<EventPlanResult | null>;
  deleteForUser(userId: string, planId: string): Promise<boolean>;
}

function createSupabasePlansRepo(): PlansRepository | null {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;

  return {
    async listByUser(userId: string) {
      const { data, error } = await admin
        .from('event_plans')
        .select('plan_data')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data ?? []).map((row) => row.plan_data as EventPlanResult);
    },

    async upsertForUser(userId: string, plan: EventPlanResult) {
      const { data, error } = await admin
        .from('event_plans')
        .upsert(
          {
            id: plan.id,
            user_id: userId,
            title: plan.input.title,
            event_type: plan.input.eventType,
            event_date: plan.input.date,
            budget: plan.input.budget,
            currency: plan.input.currency,
            guests: plan.input.guests,
            plan_data: plan,
          },
          { onConflict: 'id' }
        )
        .select('plan_data')
        .single();

      if (error) throw error;
      return data.plan_data as EventPlanResult;
    },

    async updateForUser(userId: string, planId: string, plan: EventPlanResult) {
      const { data, error } = await admin
        .from('event_plans')
        .update({
          title: plan.input.title,
          event_type: plan.input.eventType,
          event_date: plan.input.date,
          budget: plan.input.budget,
          currency: plan.input.currency,
          guests: plan.input.guests,
          plan_data: plan,
        })
        .eq('id', planId)
        .eq('user_id', userId)
        .select('plan_data')
        .maybeSingle();

      if (error) throw error;
      return data ? (data.plan_data as EventPlanResult) : null;
    },

    async deleteForUser(userId: string, planId: string) {
      const { data, error } = await admin
        .from('event_plans')
        .delete()
        .eq('id', planId)
        .eq('user_id', userId)
        .select('id');

      if (error) throw error;
      return Boolean(data && data.length > 0);
    },
  };
}

function isValidPlanPayload(body: unknown): body is EventPlanResult {
  if (!body || typeof body !== 'object') return false;
  const p = body as Partial<EventPlanResult>;
  return Boolean(
    typeof p.id === 'string' &&
      p.id.trim() &&
      p.input &&
      typeof p.input.title === 'string' &&
      Array.isArray(p.schedule) &&
      Array.isArray(p.budget) &&
      Array.isArray(p.checklist) &&
      p.riskReport
  );
}

export function createPlansHandlers(customRepo?: PlansRepository) {
  const listPlans = async (req: Request, res: Response) => {
    const repo = customRepo ?? createSupabasePlansRepo();
    if (!repo) {
      res.status(503).json({
        success: false,
        error: 'Supabase database is not configured on the server.',
        code: 'SUPABASE_NOT_CONFIGURED',
      });
      return;
    }

    try {
      const plans = await repo.listByUser(req.user!.id);
      res.status(200).json({ success: true, data: plans });
    } catch (err) {
      logger.error('PlansController', 'Failed to list user plans', err);
      res.status(500).json({ success: false, error: 'Failed to load saved plans.' });
    }
  };

  const savePlan = async (req: Request, res: Response) => {
    const repo = customRepo ?? createSupabasePlansRepo();
    if (!repo) {
      res.status(503).json({
        success: false,
        error: 'Supabase database is not configured on the server.',
        code: 'SUPABASE_NOT_CONFIGURED',
      });
      return;
    }

    if (!isValidPlanPayload(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid event plan payload.' });
      return;
    }

    try {
      const saved = await repo.upsertForUser(req.user!.id, req.body);
      res.status(201).json({ success: true, data: saved });
    } catch (err) {
      logger.error('PlansController', 'Failed to save user plan', err);
      res.status(500).json({ success: false, error: 'Failed to save event plan.' });
    }
  };

  const updatePlan = async (req: Request, res: Response) => {
    const repo = customRepo ?? createSupabasePlansRepo();
    if (!repo) {
      res.status(503).json({
        success: false,
        error: 'Supabase database is not configured on the server.',
        code: 'SUPABASE_NOT_CONFIGURED',
      });
      return;
    }

    if (!isValidPlanPayload(req.body)) {
      res.status(400).json({ success: false, error: 'Invalid event plan payload.' });
      return;
    }

    try {
      const updated = await repo.updateForUser(req.user!.id, req.params.id, req.body);
      if (!updated) {
        res.status(404).json({ success: false, error: 'Event plan not found.' });
        return;
      }
      res.status(200).json({ success: true, data: updated });
    } catch (err) {
      logger.error('PlansController', 'Failed to update user plan', err);
      res.status(500).json({ success: false, error: 'Failed to update event plan.' });
    }
  };

  const deletePlan = async (req: Request, res: Response) => {
    const repo = customRepo ?? createSupabasePlansRepo();
    if (!repo) {
      res.status(503).json({
        success: false,
        error: 'Supabase database is not configured on the server.',
        code: 'SUPABASE_NOT_CONFIGURED',
      });
      return;
    }

    try {
      const deleted = await repo.deleteForUser(req.user!.id, req.params.id);
      if (!deleted) {
        res.status(404).json({ success: false, error: 'Event plan not found.' });
        return;
      }
      res.status(200).json({ success: true });
    } catch (err) {
      logger.error('PlansController', 'Failed to delete user plan', err);
      res.status(500).json({ success: false, error: 'Failed to delete event plan.' });
    }
  };

  return { listPlans, savePlan, updatePlan, deletePlan };
}
