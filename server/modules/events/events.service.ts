import type { EventInput, EventPlanResult, StreamEvent } from '../../../src/types/event';
import {
  orchestrateEventPlan,
  type OrchestrateOptions,
} from '../../orchestration/event-orchestrator';

export async function generateEventPlan(
  input: EventInput,
  onEvent?: (event: StreamEvent) => void,
  options?: OrchestrateOptions
): Promise<EventPlanResult> {
  return orchestrateEventPlan(input, onEvent, options);
}
