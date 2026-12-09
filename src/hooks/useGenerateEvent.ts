import { useCallback, useEffect, useRef, useState } from 'react';
import { streamGenerateEventPlan } from '../lib/api';
import type {
  AgentActivityEntry,
  AgentRole,
  AgentStatus,
  EventInput,
  EventPlanResult,
  MastermindPlan,
  PipelineStage,
  RevisionRecord,
} from '../types/event';

const INITIAL_STATUSES: Record<AgentRole, AgentStatus> = {
  mastermind: 'idle',
  workhorse: 'idle',
  'devils-advocate': 'idle',
};

export function useGenerateEvent(onPlanCreated: (plan: EventPlanResult) => void) {
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [agentStatuses, setAgentStatuses] = useState<Record<AgentRole, AgentStatus>>(INITIAL_STATUSES);
  const [activityLog, setActivityLog] = useState<AgentActivityEntry[]>([]);
  const [mastermindPreview, setMastermindPreview] = useState<MastermindPlan | null>(null);
  const [revisionPreview, setRevisionPreview] = useState<RevisionRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setStage('idle');
    setAgentStatuses(INITIAL_STATUSES);
    setActivityLog([]);
    setMastermindPreview(null);
    setRevisionPreview(null);
    setError(null);
    setIsRunning(false);
  }, []);

  const generate = useCallback(
    async (input: EventInput) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsRunning(true);
      setError(null);
      setActivityLog([]);
      setMastermindPreview(null);
      setRevisionPreview(null);
      setStage('mastermind');
      setAgentStatuses({
        mastermind: 'working',
        workhorse: 'idle',
        'devils-advocate': 'idle',
      });

      try {
        await streamGenerateEventPlan(
          input,
          (event) => {
            if (event.type === 'stage') {
              setStage(event.stage);
              setAgentStatuses(event.agentStatuses);
            } else if (event.type === 'activity') {
              setActivityLog((prev) => [...prev, event.entry]);
            } else if (event.type === 'mastermind') {
              setMastermindPreview(event.data);
            } else if (event.type === 'revision_update') {
              setRevisionPreview(event.record);
            } else if (event.type === 'complete') {
              setIsRunning(false);
              onPlanCreated(event.result);
            } else if (event.type === 'error') {
              setStage('error');
              setError(event.message);
              setIsRunning(false);
              setAgentStatuses((prev) => ({
                mastermind: prev.mastermind === 'working' ? 'error' : prev.mastermind,
                workhorse: prev.workhorse === 'working' || prev.workhorse === 'revising' ? 'error' : prev.workhorse,
                'devils-advocate': prev['devils-advocate'] === 'reviewing' ? 'error' : prev['devils-advocate'],
              }));
            }
          },
          controller.signal
        );
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Unable to reach the Agent Trio backend.';
        setStage('error');
        setError(msg);
        setIsRunning(false);
        setAgentStatuses((prev) => ({
          mastermind: prev.mastermind === 'working' ? 'error' : prev.mastermind,
          workhorse: prev.workhorse === 'working' || prev.workhorse === 'revising' ? 'error' : prev.workhorse,
          'devils-advocate': prev['devils-advocate'] === 'reviewing' ? 'error' : prev['devils-advocate'],
        }));
      }
    },
    [onPlanCreated]
  );

  return {
    stage,
    agentStatuses,
    activityLog,
    mastermindPreview,
    revisionPreview,
    error,
    isRunning,
    generate,
    reset,
  };
}
