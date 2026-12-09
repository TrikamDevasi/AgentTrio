export type EventType =
  | 'College Fest'
  | 'Workshop'
  | 'Birthday Party'
  | 'Tech Conference'
  | 'Corporate Retreat'
  | 'Community Meetup';

export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP';

export type AgentRole = 'mastermind' | 'workhorse' | 'devils-advocate';

export type AgentStatus = 'idle' | 'working' | 'reviewing' | 'revising' | 'completed' | 'error';

export type PipelineStage =
  | 'idle'
  | 'mastermind'
  | 'workhorse-draft'
  | 'devils-advocate'
  | 'workhorse-revision'
  | 'final-verification'
  | 'completed'
  | 'error';

export interface EventInput {
  title: string;
  eventType: EventType;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  budget: number;
  currency: CurrencyCode;
  guests: number;
  venue: string;
  notes: string;
}

export type TaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface MastermindTask {
  id: string;
  title: string;
  workstream: 'schedule' | 'budget' | 'checklist' | 'logistics';
  assignedTo: 'Workhorse';
  priority?: TaskPriority;
  objective: string;
  targetConstraint: string;
  dependsOn?: string[];
}

export interface MastermindPlan {
  strategySummary: string;
  keyConstraints: string[];
  budgetGuideline: string;
  timingGuideline: string;
  tasks: MastermindTask[];
}

export interface ScheduleItem {
  id: string;
  startTime: string; // HH:MM (24-hour)
  endTime: string; // HH:MM (24-hour)
  durationMinutes?: number;
  title: string;
  phase: 'Setup' | 'Arrival' | 'Main Program' | 'Food & Break' | 'Wrap-Up';
  location: string;
  owner: string;
  notes: string;
}

export interface BudgetItem {
  id: string;
  category: string;
  allocated: number;
  percentage?: number;
  vendorOrScope: string;
  priority: 'Essential' | 'High' | 'Flexible';
  notes: string;
}

export interface ChecklistItem {
  id: string;
  task: string;
  category: 'Venue' | 'Catering' | 'AV & Tech' | 'Marketing & Guests' | 'Operations' | 'Safety & Contingency';
  priority: 'Critical' | 'High' | 'Medium';
  dueWindow: string; // e.g., "T-14 days", "T-3 days", "Day-of 08:00"
  owner: string;
  completed: boolean;
}

export type RiskFindingStatus =
  | 'OPEN'
  | 'RESOLVED'
  | 'UNRESOLVED'
  | 'ADVISORY'
  | 'Fixed in Revision'
  | 'Monitoring Required';

export interface RiskFinding {
  id: string;
  fingerprint?: string;
  severity: 'Critical' | 'Warning' | 'Advisory';
  area: 'Budget' | 'Schedule' | 'Checklist' | 'Logistics' | 'Guest Experience';
  title: string;
  detail: string;
  recommendedFix: string;
  status: RiskFindingStatus;
  fixApplied?: string;
  resolutionNote?: string;
}

export interface ValidatorSummary {
  budgetValid: boolean;
  totalAllocated: number;
  budgetRemaining: number;
  budgetIssues: string[];
  scheduleValid: boolean;
  scheduleIssues: string[];
  checklistValid: boolean;
  checklistIssues: string[];
}

export interface AgentActivityEntry {
  id: string;
  timestamp: string;
  agent: AgentRole;
  round: number;
  action: string;
  summary: string;
  outcome: 'info' | 'handoff' | 'flagged' | 'resolved';
}

export interface RevisionRecord {
  round: number;
  issuesFlagged: number;
  criticalCount: number;
  warningCount: number;
  critiqueSummary: string;
  fixesApplied: string[];
  draftTotalBudget: number;
  revisedTotalBudget: number;
  draftScheduleIssues: number;
  revisedScheduleIssues: number;
  resolvedCount?: number;
  unresolvedCount?: number;
  round2CritiqueSummary?: string;
}

export type AuditVerdict =
  | 'Approved on First Pass'
  | 'Approved with Advisories'
  | 'Approved after Revision'
  | 'Needs Revision'
  | 'Unresolved Issues';

export interface EventPlanResult {
  id: string;
  createdAt: string;
  source: 'ai-live' | 'sample';
  editedSinceAudit?: boolean;
  input: EventInput;
  mastermind: MastermindPlan;
  schedule: ScheduleItem[];
  budget: BudgetItem[];
  checklist: ChecklistItem[];
  riskReport: {
    verdict: AuditVerdict;
    executiveSummary: string;
    revisionCount: number;
    revisionHistory: RevisionRecord[];
    findings: RiskFinding[];
    residualRisks: {
      id: string;
      severity: 'High' | 'Medium' | 'Low';
      risk: string;
      mitigation: string;
      owner: string;
    }[];
  };
  validation: ValidatorSummary;
  activityLog: AgentActivityEntry[];
}

export type StreamEvent =
  | { type: 'stage'; stage: PipelineStage; agentStatuses: Record<AgentRole, AgentStatus> }
  | { type: 'activity'; entry: AgentActivityEntry }
  | { type: 'mastermind'; data: MastermindPlan }
  | { type: 'revision_update'; record: RevisionRecord }
  | { type: 'complete'; result: EventPlanResult }
  | { type: 'error'; message: string; code?: string };
