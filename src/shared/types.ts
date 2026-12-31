export type ThemeMode = 'dark' | 'light';

export type NavSection =
  | 'overview'
  | 'live_agent'
  | 'command'
  | 'network'
  | 'comms'
  | 'replay'
  | 'workflows'
  | 'errors'
  | 'tools'
  | 'cost_opt'
  | 'cost_forecast'
  | 'audit'
  | 'performance'
  | 'hallucination'
  | 'otel'
  | 'outcomes'
  | 'integrations'
  | 'providers'
  | 'api_config'
  | 'cluster'
  | 'research'
  | 'data'
  | 'documents'
  | 'projects'
  | 'automation'
  | 'knowledge'
  | 'monitoring'
  | 'reports'
  | 'approvals'
  | 'settings'
  | 'department';

export interface LiveTerminalEntry {
  id: string;
  timestamp: string;
  severity: 'info' | 'success' | 'warning' | 'error' | 'debug';
  actor: string;
  departmentId?: string;
  message: string;
  taskId?: string;
  source: 'live' | 'session' | 'activity';
}

export type MissionMode = 'standard' | 'deep' | 'autonomous' | 'approval';
export type MissionPriority = 'normal' | 'high' | 'critical';
export type ResearchDepth = 'focused' | 'standard' | 'exhaustive';
export type OutputFormat = 'report' | 'brief' | 'technical' | 'roadmap';
export type MissionStatus =
  | 'planning'
  | 'running'
  | 'paused'
  | 'awaiting_approval'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type TaskStatus = 'pending' | 'running' | 'completed' | 'failed' | 'awaiting_approval';

export interface MissionTask {
  id: string;
  title: string;
  departmentId: string;
  description: string;
  dependsOn: string[];
  status: TaskStatus;
  output?: string;
  sources?: CitationSource[];
  error?: string;
  durationMs?: number;
}

export interface MissionLog {
  id: string;
  timestamp: string;
  actor: string;
  departmentId?: string;
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface CitationSource {
  url: string;
  title?: string;
}

export interface MissionRecord {
  id: string;
  ownerId: string;
  workspaceId: string;
  title: string;
  objective: string;
  mode: MissionMode;
  priority: MissionPriority;
  researchDepth?: ResearchDepth;
  outputFormat?: OutputFormat;
  status: MissionStatus;
  progress: number;
  selectedDepartments?: string[];
  urls?: string[];
  attachmentNames?: string[];
  planSummary?: string;
  tasks?: MissionTask[];
  logs?: MissionLog[];
  finalReport?: string;
  qualityScore?: number;
  qualityNotes?: string;
  errorMessage?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceRecord {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  accent: 'teal' | 'cyan' | 'emerald';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  role?: 'ceo' | 'operator' | 'analyst';
  theme: ThemeMode;
  defaultModel?: 'gemini-helium';
  notificationsEnabled?: boolean;
  reducedMotion?: boolean;
  activeWorkspaceId?: string;
  onboardingComplete?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AgentConfigRecord {
  id: string;
  ownerId: string;
  departmentId: string;
  enabled: boolean;
  customInstructions: string;
  outputStyle: 'executive' | 'detailed' | 'technical' | 'concise';
  updatedAt?: unknown;
}

export interface WorkflowNode {
  id: string;
  type: 'trigger' | 'agent' | 'condition' | 'output';
  label: string;
  departmentId?: string;
  instruction?: string;
  conditionKeyword?: string;
  x: number;
  y: number;
  status?: 'idle' | 'running' | 'completed' | 'failed';
  lastOutput?: string;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface WorkflowRecord {
  id: string;
  ownerId: string;
  workspaceId: string;
  name: string;
  description?: string;
  triggerType?: 'manual' | 'schedule' | 'webhook' | 'event';
  scheduleLabel?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  status: 'draft' | 'active' | 'running' | 'completed' | 'error';
  lastRunSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KnowledgeDocRecord {
  id: string;
  ownerId: string;
  workspaceId: string;
  collectionName: string;
  title: string;
  content: string;
  sourceType: 'note' | 'upload' | 'url' | 'mission';
  tags?: string[];
  charCount: number;
  createdAt?: unknown;
}

export interface ReportRecord {
  id: string;
  ownerId: string;
  workspaceId: string;
  missionId?: string;
  departmentId?: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  format: 'markdown' | 'json' | 'csv' | 'html';
  sources?: CitationSource[];
  createdAt?: unknown;
}

export interface ActivityRecord {
  id: string;
  ownerId: string;
  workspaceId: string;
  actor: string;
  departmentId?: string;
  action: string;
  summary: string;
  status: 'info' | 'running' | 'success' | 'warning' | 'error';
  createdAt?: unknown;
}

export interface ServerHealthResponse {
  status: 'ok' | 'degraded';
  timestamp: string;
  uptimeSeconds: number;
  geminiConfigured: boolean;
  defaultModel: string;
  departmentCount: number;
  runtime: string;
}

export interface DatasetColumnStat {
  name: string;
  type: 'numeric' | 'categorical';
  missingCount: number;
  uniqueCount: number;
  mean?: number;
  median?: number;
  stdDev?: number;
  min?: number;
  max?: number;
  topValues?: Array<{ value: string; count: number }>;
}

export interface DatasetAnalysisStats {
  rowCount: number;
  columnCount: number;
  duplicateRows: number;
  missingCellsTotal: number;
  completenessPct: number;
  columns: DatasetColumnStat[];
  correlations: Array<{ a: string; b: string; r: number }>;
  numericSampleChart: Array<Record<string, string | number>>;
}

export interface AttachmentPayload {
  name: string;
  mimeType: string;
  textContent?: string;
  base64Data?: string;
}

export interface ServerMetricsResponse {
  uptimeSeconds: number;
  defaultModel: string;
  geminiConfigured: boolean;
  totalRequests: number;
  totalErrors: number;
  errorRatePct: number;
  activeSseStreams: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  memoryRssMb: number;
  heapUsedMb: number;
  modelCooldowns: Record<string, boolean>;
  searchCoolingDown: boolean;
  routes: Record<string, { requests: number; errors: number; avgMs: number }>;
  recentErrors: Array<{
    id: string;
    timestamp: string;
    route: string;
    status: number;
    message: string;
    actor: string;
  }>;
}

export interface CleanDatasetResponse {
  rows: Array<Record<string, unknown>>;
  removedDuplicates: number;
  removedEmptyRows: number;
  filledMissingCells: number;
  originalRowCount: number;
  cleanedRowCount: number;
  stats: DatasetAnalysisStats;
}

export interface WorkflowValidationResponse {
  valid: boolean;
  hasCycle: boolean;
  executionOrder: string[];
  errors: string[];
  warnings: string[];
}
