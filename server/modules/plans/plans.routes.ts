import { Router, type RequestHandler } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { createPlansHandlers, type PlansRepository } from './plans.controller';

export interface PlansRouterOptions {
  repo?: PlansRepository;
  authMiddleware?: RequestHandler;
}

export function createPlansRouter(options: PlansRouterOptions = {}) {
  const router = Router();
  const handlers = createPlansHandlers(options.repo);
  const protect = options.authMiddleware ?? requireAuth;

  router.use(protect);
  router.get('/', handlers.listPlans);
  router.post('/', handlers.savePlan);
  router.patch('/:id', handlers.updatePlan);
  router.delete('/:id', handlers.deletePlan);

  return router;
}
