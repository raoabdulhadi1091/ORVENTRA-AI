import { RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { DEPARTMENTS } from '../shared/departments';
import type {
  ActivityRecord,
  AgentConfigRecord,
  MissionRecord,
  ServerHealthResponse,
  ServerMetricsResponse,
} from '../shared/types';
import { formatRelativeTime } from '../lib/firestoreStore';

export function MonitoringCenterView({
  health,
  dbState,
  missions,
  activities,
  agentConfigs,
  serverMetrics,
  onRefreshHealth,
}: {
  health: ServerHealthResponse | null;
  dbState: 'checking' | 'connected' | 'offline' | 'restricted';
  missions: MissionRecord[];
  activities: ActivityRecord[];
  agentConfigs: Record<string, AgentConfigRecord>;
  serverMetrics?: ServerMetricsResponse | null;
  onRefreshHealth: () => Promise<void>;
}) {
  const failedMissions = missions.filter((m) => m.status === 'failed');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
            Monitoring Center
          </h1>
          <p className="text-sm text-[var(--ov-text-muted)] mt-1">
            Live backend health diagnostics, AI provider readiness, department availability, and
            execution audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onRefreshHealth()}
          className="h-9 px-4 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Run Health Check
        </button>
      </div>

      {/* Live Service Diagnostics */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ov-panel rounded-2xl p-5">
          <div className="text-xs text-[var(--ov-text-muted)]">Backend API</div>
          <div className="flex items-center gap-2 mt-2">
            {health ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--ov-emerald)]" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400" />
            )}
            <span className="font-display text-lg font-semibold text-[var(--ov-text)]">
              {health ? 'Reachable' : 'Unavailable'}
            </span>
          </div>
          <div className="text-[11px] font-mono-tech text-[var(--ov-text-muted)] mt-1">
            {health ? `Uptime ${health.uptimeSeconds}s · ${health.runtime}` : 'Check server'}
          </div>
        </div>

        <div className="ov-panel rounded-2xl p-5">
          <div className="text-xs text-[var(--ov-text-muted)]">AI Provider (Gemini)</div>
          <div className="flex items-center gap-2 mt-2">
            {health?.geminiConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--ov-emerald)]" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-400" />
            )}
            <span className="font-display text-lg font-semibold text-[var(--ov-text)]">
              {health?.geminiConfigured ? 'Configured' : 'Needs Key'}
            </span>
          </div>
          <div className="text-[11px] font-mono-tech text-[var(--ov-text-muted)] mt-1">
            {health?.geminiConfigured ? health.defaultModel : 'Add GEMINI_API_KEY in Secrets'}
          </div>
        </div>

        <div className="ov-panel rounded-2xl p-5">
          <div className="text-xs text-[var(--ov-text-muted)]">Firestore Persistence</div>
          <div className="flex items-center gap-2 mt-2">
            {dbState === 'offline' ? (
              <AlertCircle className="w-4 h-4 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[var(--ov-emerald)]" />
            )}
            <span className="font-display text-lg font-semibold text-[var(--ov-text)] capitalize">
              {dbState === 'offline' ? 'Offline' : 'Online'}
            </span>
          </div>
          <div className="text-[11px] font-mono-tech text-[var(--ov-text-muted)] mt-1">
            Scoped per authenticated user
          </div>
        </div>

        <div className="ov-panel rounded-2xl p-5">
          <div className="text-xs text-[var(--ov-text-muted)]">Failed Missions</div>
          <div className="font-display text-2xl font-semibold text-[var(--ov-text)] mt-2 tabular-nums">
            {failedMissions.length}
          </div>
          <div className="text-[11px] font-mono-tech text-[var(--ov-text-muted)] mt-1">
            of {missions.length} total recorded
          </div>
        </div>
      </div>

      {serverMetrics && (
        <div className="ov-panel rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono-tech text-xs">
          <div>
            <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">API Requests</div>
            <div className="text-lg font-semibold text-[var(--ov-text)] mt-0.5 tabular-nums">{serverMetrics.totalRequests}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Error Rate</div>
            <div className={`text-lg font-semibold mt-0.5 tabular-nums ${serverMetrics.errorRatePct > 5 ? 'text-[#FB7185]' : 'text-[#34D399]'}`}>
              {serverMetrics.errorRatePct}%
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">p95 Latency</div>
            <div className="text-lg font-semibold text-[var(--ov-accent)] mt-0.5 tabular-nums">{serverMetrics.p95LatencyMs}ms</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Memory (RSS)</div>
            <div className="text-lg font-semibold text-[var(--ov-text)] mt-0.5 tabular-nums">{serverMetrics.memoryRssMb} MB</div>
          </div>
          <div>
            <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Active SSE</div>
            <div className="text-lg font-semibold text-[var(--ov-accent)] mt-0.5 tabular-nums">{serverMetrics.activeSseStreams}</div>
          </div>
        </div>
      )}

      {/* Department Readiness Table */}
      <div className="ov-panel rounded-2xl p-6 overflow-x-auto">
        <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mb-4">
          15-Department Readiness Matrix
        </h2>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--ov-border)] text-[var(--ov-text-muted)]">
              <th className="py-2 px-3 text-left font-medium">#</th>
              <th className="py-2 px-3 text-left font-medium">Department</th>
              <th className="py-2 px-3 text-left font-medium">Orchestrator State</th>
              <th className="py-2 px-3 text-left font-medium">Style</th>
              <th className="py-2 px-3 text-left font-medium">Capabilities</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ov-border)]">
            {DEPARTMENTS.map((dept) => {
              const cfg = agentConfigs[dept.id];
              const enabled = cfg?.enabled !== false;
              return (
                <tr key={dept.id}>
                  <td className="py-2.5 px-3 font-mono-tech text-[var(--ov-text-muted)]">{dept.number}</td>
                  <td className="py-2.5 px-3 font-medium text-[var(--ov-text)]">{dept.name}</td>
                  <td className="py-2.5 px-3">
                    <span className={enabled ? 'text-[var(--ov-emerald)]' : 'text-[var(--ov-text-muted)]'}>
                      {enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 capitalize text-[var(--ov-text-muted)]">
                    {cfg?.outputStyle || 'executive'}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--ov-text-muted)]">
                    {dept.capabilities.slice(0, 3).join(' · ')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Execution & Audit Log */}
      <div className="ov-panel rounded-2xl p-6">
        <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mb-4">
          Execution Audit Log
        </h2>
        {activities.length === 0 ? (
          <p className="text-xs text-[var(--ov-text-muted)] py-8 text-center border border-dashed border-[var(--ov-border)] rounded-xl">
            No logged events yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--ov-border)] max-h-80 overflow-y-auto ov-scrollbar">
            {activities.map((a) => (
              <div key={a.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-[var(--ov-text)]">
                    {a.actor} · {a.action}
                  </div>
                  <p className="text-[var(--ov-text-muted)] mt-0.5">{a.summary}</p>
                </div>
                <span className="font-mono-tech text-[11px] text-[var(--ov-text-muted)] shrink-0">
                  {formatRelativeTime(a.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
