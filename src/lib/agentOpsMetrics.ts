import { DEPARTMENTS, DEPARTMENT_MAP } from '../shared/departments';
import type {
  ActivityRecord,
  AgentConfigRecord,
  LiveTerminalEntry,
  MissionRecord,
  ReportRecord,
  WorkflowRecord,
} from '../shared/types';

export const DEFAULT_TOKEN_BUDGET = 250_000;
export const DEFAULT_MONTHLY_COST_BUDGET = 25.0; // USD reference budget
// Approximate blended Flash-class reference rate ($ per 1K tokens) for transparent cost estimation
export const DEFAULT_COST_PER_1K_TOKENS = 0.00035;

export function estimateTokens(text?: string | null): number {
  if (!text) return 0;
  return Math.max(0, Math.ceil(text.length / 4));
}

export function getRecordTimeMs(raw: unknown): number {
  if (!raw) return 0;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const t = Date.parse(raw);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof raw === 'object' && raw !== null) {
    if ('toMillis' in raw && typeof (raw as { toMillis: () => number }).toMillis === 'function') {
      return (raw as { toMillis: () => number }).toMillis();
    }
    if ('seconds' in raw && typeof (raw as { seconds: number }).seconds === 'number') {
      return (raw as { seconds: number }).seconds * 1000;
    }
  }
  return 0;
}

export function formatUptime(seconds?: number): string {
  if (!seconds || seconds < 0) return '0m';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export interface AgentComputedMetric {
  id: string;
  name: string;
  shortName: string;
  accentHex: string;
  enabled: boolean;
  status: 'active' | 'idle' | 'completed' | 'error' | 'disabled';
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  pendingTasks: number;
  runningTasks: number;
  successRate: number | null;
  avgLatencyMs: number | null;
  estimatedTokens: number;
  estimatedCostUsd: number;
  lastTaskTitle?: string;
  lastMissionTitle?: string;
  lastMissionId?: string;
  recentHandoffs: Array<{ from: string; to: string; taskTitle: string; missionTitle: string; status: string }>;
}

export interface HandoffEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  status: 'active' | 'completed' | 'failed' | 'pending' | 'idle';
  count: number;
  lastMissionTitle?: string;
  lastTaskId?: string;
}

export interface OpsSummaryMetrics {
  totalTokens: number;
  sessionTokens: number;
  burnRatePerMin: number;
  totalCostUsd: number;
  sessionCostUsd: number;
  avgMissionCostUsd: number;
  tokenUsagePct: number;
  remainingTokens: number;
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  activeMissions: number;
  pausedMissions: number;
  completedMissions: number;
  failedMissions: number;
  pendingApprovals: number;
  agentMetrics: Record<string, AgentComputedMetric>;
  handoffEdges: HandoffEdge[];
  dailySeries: Array<{ day: string; tokens: number; cost: number; missions: number; errors: number }>;
  tokenSparkline: Array<{ idx: string; tokens: number }>;
}

export function computeOpsMetrics(params: {
  missions: MissionRecord[];
  reports: ReportRecord[];
  workflows: WorkflowRecord[];
  agentConfigs: Record<string, AgentConfigRecord>;
  tokenBudget?: number;
  costPer1k?: number;
}): OpsSummaryMetrics {
  const {
    missions,
    reports,
    agentConfigs,
    tokenBudget = DEFAULT_TOKEN_BUDGET,
    costPer1k = DEFAULT_COST_PER_1K_TOKENS,
  } = params;

  const agentMetrics: Record<string, AgentComputedMetric> = {};
  const latencyAcc: Record<string, { sum: number; count: number }> = {};

  for (const dept of DEPARTMENTS) {
    const enabled = agentConfigs[dept.id]?.enabled !== false;
    agentMetrics[dept.id] = {
      id: dept.id,
      name: dept.name,
      shortName: dept.shortName,
      accentHex: dept.accentHex,
      enabled,
      status: enabled ? 'idle' : 'disabled',
      totalTasks: 0,
      completedTasks: 0,
      failedTasks: 0,
      pendingTasks: 0,
      runningTasks: 0,
      successRate: null,
      avgLatencyMs: null,
      estimatedTokens: 0,
      estimatedCostUsd: 0,
      recentHandoffs: [],
    };
    latencyAcc[dept.id] = { sum: 0, count: 0 };
  }

  let totalTokens = 0;
  let sessionTokens = 0;
  let totalTasks = 0;
  let completedTasks = 0;
  let failedTasks = 0;
  let activeMissions = 0;
  let pausedMissions = 0;
  let completedMissions = 0;
  let failedMissions = 0;
  let pendingApprovals = 0;

  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;
  const edgeMap = new Map<string, HandoffEdge>();
  const dayBuckets = new Map<string, { tokens: number; cost: number; missions: number; errors: number }>();

  for (const m of missions) {
    if (m.status === 'running' || m.status === 'planning') activeMissions++;
    else if (m.status === 'paused') pausedMissions++;
    else if (m.status === 'completed') completedMissions++;
    else if (m.status === 'failed') failedMissions++;
    else if (m.status === 'awaiting_approval') pendingApprovals++;

    const missionTime = getRecordTimeMs(m.updatedAt || m.createdAt);
    const dayKey = missionTime
      ? new Date(missionTime).toISOString().slice(5, 10)
      : 'Today';
    const dayEntry = dayBuckets.get(dayKey) || { tokens: 0, cost: 0, missions: 0, errors: 0 };
    dayEntry.missions++;

    let missionToks =
      estimateTokens(m.objective) + estimateTokens(m.planSummary) + estimateTokens(m.finalReport);

    // Count Orchestrator tokens for planning + synthesis
    const orchMetric = agentMetrics.command;
    if (orchMetric) {
      orchMetric.estimatedTokens += missionToks;
    }

    const taskById = new Map<string, NonNullable<MissionRecord['tasks']>[number]>();
    for (const t of m.tasks ?? []) {
      taskById.set(t.id, t);
    }

    for (const t of m.tasks ?? []) {
      totalTasks++;
      const tToks = estimateTokens(t.description) + estimateTokens(t.output);
      missionToks += tToks;

      const ag = agentMetrics[t.departmentId];
      if (ag) {
        ag.totalTasks++;
        ag.estimatedTokens += tToks;
        if (!ag.lastTaskTitle) {
          ag.lastTaskTitle = t.title;
          ag.lastMissionTitle = m.title;
          ag.lastMissionId = m.id;
        }
        if (t.status === 'running') {
          ag.runningTasks++;
          if (ag.enabled) ag.status = 'active';
        } else if (t.status === 'completed') {
          ag.completedTasks++;
          completedTasks++;
          if (ag.enabled && ag.status === 'idle') ag.status = 'completed';
        } else if (t.status === 'failed') {
          ag.failedTasks++;
          failedTasks++;
          dayEntry.errors++;
          if (ag.enabled && ag.status !== 'active') ag.status = 'error';
        } else {
          ag.pendingTasks++;
        }
        if (typeof t.durationMs === 'number' && t.durationMs > 0) {
          latencyAcc[t.departmentId].sum += t.durationMs;
          latencyAcc[t.departmentId].count++;
        }
      } else {
        if (t.status === 'completed') completedTasks++;
        if (t.status === 'failed') failedTasks++;
      }

      // Build real hand-off edges from task dependencies (or Orchestrator -> root task)
      const deps = (t.dependsOn ?? []).filter((d) => taskById.has(d));
      const sources = deps.length > 0 ? deps.map((d) => taskById.get(d)!.departmentId) : ['command'];
      for (const srcDept of sources) {
        if (srcDept === t.departmentId) continue;
        const edgeId = `${srcDept}__${t.departmentId}`;
        const existing = edgeMap.get(edgeId);
        const mappedStatus: HandoffEdge['status'] =
          t.status === 'running'
            ? 'active'
            : t.status === 'failed'
              ? 'failed'
              : t.status === 'completed'
                ? 'completed'
                : 'pending';
        if (existing) {
          existing.count++;
          if (mappedStatus === 'active') existing.status = 'active';
          else if (mappedStatus === 'failed' && existing.status !== 'active') existing.status = 'failed';
        } else {
          edgeMap.set(edgeId, {
            id: edgeId,
            from: srcDept,
            to: t.departmentId,
            label: t.title,
            status: mappedStatus,
            count: 1,
            lastMissionTitle: m.title,
            lastTaskId: t.id,
          });
        }

        const ho = { from: srcDept, to: t.departmentId, taskTitle: t.title, missionTitle: m.title, status: t.status };
        if (agentMetrics[srcDept] && agentMetrics[srcDept].recentHandoffs.length < 6) {
          agentMetrics[srcDept].recentHandoffs.push(ho);
        }
        if (agentMetrics[t.departmentId] && agentMetrics[t.departmentId].recentHandoffs.length < 6) {
          agentMetrics[t.departmentId].recentHandoffs.push(ho);
        }
      }
    }

    totalTokens += missionToks;
    if (missionTime >= oneHourAgo || m.status === 'running' || m.status === 'planning') {
      sessionTokens += missionToks;
    }
    dayEntry.tokens += missionToks;
    dayEntry.cost += (missionToks / 1000) * costPer1k;
    dayBuckets.set(dayKey, dayEntry);
  }

  // Include standalone department reports saved outside missions
  for (const r of reports) {
    if (r.missionId) continue;
    const rToks = estimateTokens(r.content);
    totalTokens += rToks;
    const dept = r.departmentId && agentMetrics[r.departmentId];
    if (dept) dept.estimatedTokens += rToks;
  }

  for (const dept of DEPARTMENTS) {
    const ag = agentMetrics[dept.id];
    const settled = ag.completedTasks + ag.failedTasks;
    ag.successRate = settled > 0 ? Math.round((ag.completedTasks / settled) * 100) : null;
    const lat = latencyAcc[dept.id];
    ag.avgLatencyMs = lat.count > 0 ? Math.round(lat.sum / lat.count) : null;
    ag.estimatedCostUsd = (ag.estimatedTokens / 1000) * costPer1k;
  }

  // Ensure default structural links from Orchestrator to key departments when no missions exist yet
  if (edgeMap.size === 0) {
    const coreLinks = ['research', 'data', 'engineering', 'documents', 'business', 'finance', 'security', 'automation', 'projects', 'quality'];
    for (const target of coreLinks) {
      edgeMap.set(`command__${target}`, {
        id: `command__${target}`,
        from: 'command',
        to: target,
        label: 'Standby route',
        status: 'idle',
        count: 0,
      });
    }
  }

  const totalCostUsd = (totalTokens / 1000) * costPer1k;
  const sessionCostUsd = (sessionTokens / 1000) * costPer1k;
  const avgMissionCostUsd = missions.length > 0 ? totalCostUsd / missions.length : 0;
  const tokenUsagePct = Math.min(100, Math.round((totalTokens / Math.max(1, tokenBudget)) * 100));
  const remainingTokens = Math.max(0, tokenBudget - totalTokens);
  const burnRatePerMin = Math.round(sessionTokens / 60);

  const dailySeries = Array.from(dayBuckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-10)
    .map(([day, val]) => ({
      day,
      tokens: val.tokens,
      cost: Number(val.cost.toFixed(4)),
      missions: val.missions,
      errors: val.errors,
    }));

  const tokenSparkline = missions
    .slice(0, 12)
    .reverse()
    .map((m, idx) => ({
      idx: `#${idx + 1}`,
      tokens:
        estimateTokens(m.objective) +
        estimateTokens(m.finalReport) +
        (m.tasks ?? []).reduce((s, t) => s + estimateTokens(t.output), 0),
    }));

  return {
    totalTokens,
    sessionTokens,
    burnRatePerMin,
    totalCostUsd,
    sessionCostUsd,
    avgMissionCostUsd,
    tokenUsagePct,
    remainingTokens,
    totalTasks,
    completedTasks,
    failedTasks,
    activeMissions,
    pausedMissions,
    completedMissions,
    failedMissions,
    pendingApprovals,
    agentMetrics,
    handoffEdges: Array.from(edgeMap.values()),
    dailySeries,
    tokenSparkline,
  };
}

export function buildTerminalEntries(params: {
  liveEntries: LiveTerminalEntry[];
  missions: MissionRecord[];
  activities: ActivityRecord[];
}): LiveTerminalEntry[] {
  const { liveEntries, missions, activities } = params;
  const out: LiveTerminalEntry[] = [...liveEntries];

  // Append recent saved mission logs not already present in live stream
  const seen = new Set(out.map((e) => e.id));
  for (const m of missions.slice(0, 6)) {
    for (const log of (m.logs ?? []).slice(-18).reverse()) {
      const id = `${m.id}_${log.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        timestamp: log.timestamp,
        severity: log.level === 'success' ? 'success' : log.level === 'warning' ? 'warning' : log.level === 'error' ? 'error' : 'info',
        actor: log.actor,
        departmentId: log.departmentId,
        message: log.message,
        taskId: m.id.slice(0, 12),
        source: 'session',
      });
    }
  }

  // Append recent activities if terminal is sparse
  for (const act of activities.slice(0, 20)) {
    const id = `act_${act.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const tMs = getRecordTimeMs(act.createdAt);
    const ts = tMs ? new Date(tMs).toLocaleTimeString([], { hour12: false }) : '--:--:--';
    out.push({
      id,
      timestamp: ts,
      severity:
        act.status === 'success'
          ? 'success'
          : act.status === 'warning'
            ? 'warning'
            : act.status === 'error'
              ? 'error'
              : 'info',
      actor: act.actor,
      departmentId: act.departmentId,
      message: `${act.action}: ${act.summary}`,
      source: 'activity',
    });
  }

  return out.slice(0, 180);
}

export function getDeptLabel(deptId?: string): string {
  if (!deptId) return 'ORCHESTRATOR';
  return DEPARTMENT_MAP[deptId]?.shortName.toUpperCase() || deptId.toUpperCase();
}
