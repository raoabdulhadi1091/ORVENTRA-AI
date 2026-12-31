import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Download, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../shared/departments';
import type {
  AgentConfigRecord,
  MissionRecord,
  ReportRecord,
  ServerHealthResponse,
  ServerMetricsResponse,
} from '../shared/types';
import {
  DEFAULT_COST_PER_1K_TOKENS,
  DEFAULT_MONTHLY_COST_BUDGET,
  type OpsSummaryMetrics,
} from '../lib/agentOpsMetrics';
import { downloadCsv } from '../lib/exportUtils';
import { formatRelativeTime } from '../lib/firestoreStore';

function OpsEmpty({ msg }: { msg: string }) {
  return (
    <div className="p-8 rounded-xl bg-[var(--ov-surface)] border border-dashed border-[var(--ov-border)] text-center text-xs text-[var(--ov-text-muted)]">
      {msg}
    </div>
  );
}

export function ErrorAnalyticsView({
  missions,
  serverMetrics,
  onRefreshServerMetrics,
  onOpenMission,
}: {
  missions: MissionRecord[];
  serverMetrics?: ServerMetricsResponse | null;
  onRefreshServerMetrics?: () => Promise<void>;
  onOpenMission: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'Mission' | 'Task' | 'Server'>('all');

  const failures = useMemo(() => {
    const items: Array<{
      id: string;
      missionId?: string;
      scope: 'Mission' | 'Task' | 'Server';
      actor: string;
      message: string;
      time: string;
    }> = [];
    for (const m of missions) {
      if (m.status === 'failed' && m.errorMessage) {
        items.push({
          id: `m_${m.id}`,
          missionId: m.id,
          scope: 'Mission',
          actor: 'Orchestrator',
          message: m.errorMessage,
          time: formatRelativeTime(m.updatedAt),
        });
      }
      for (const t of m.tasks ?? []) {
        if (t.status === 'failed') {
          items.push({
            id: `t_${m.id}_${t.id}`,
            missionId: m.id,
            scope: 'Task',
            actor: DEPARTMENT_MAP[t.departmentId]?.shortName || t.departmentId,
            message: t.error || `Failed stage: ${t.title}`,
            time: formatRelativeTime(m.updatedAt),
          });
        }
      }
    }
    for (const se of serverMetrics?.recentErrors ?? []) {
      items.push({
        id: `s_${se.id}`,
        scope: 'Server',
        actor: `${se.route} (${se.status})`,
        message: se.message,
        time: formatRelativeTime(se.timestamp),
      });
    }
    return items;
  }, [missions, serverMetrics]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return failures.filter((f) => {
      if (scopeFilter !== 'all' && f.scope !== scopeFilter) return false;
      if (!q) return true;
      return (
        f.message.toLowerCase().includes(q) ||
        f.actor.toLowerCase().includes(q) ||
        f.scope.toLowerCase().includes(q)
      );
    });
  }, [failures, search, scopeFilter]);

  const byAgent = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of filtered) map.set(f.actor, (map.get(f.actor) || 0) + 1);
    return Array.from(map.entries()).map(([actor, count]) => ({ actor, count }));
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Error Analytics</h1>
          <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
            Real failed tasks, mission execution errors, and live server route errors.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onRefreshServerMetrics && (
            <button
              type="button"
              onClick={() => void onRefreshServerMetrics()}
              className="h-8 px-3 rounded-lg border border-[var(--ov-border)] font-mono-tech text-[10px] text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Server Feed
            </button>
          )}
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() =>
              downloadCsv(
                filtered.map((f) => ({
                  Scope: f.scope,
                  Actor: f.actor,
                  Message: f.message,
                  Time: f.time,
                })),
                'orventra-errors'
              )
            }
            className="h-8 px-3 rounded-lg border border-[var(--ov-border-strong)] font-mono-tech text-[10px] text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tech">
        <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Total Failures</div>
          <div className="text-2xl font-semibold text-[#E67D84] mt-1 tabular-nums">{failures.length}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Failed Missions</div>
          <div className="text-2xl font-semibold text-[var(--ov-text)] mt-1 tabular-nums">
            {missions.filter((m) => m.status === 'failed').length}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Server Errors</div>
          <div className="text-2xl font-semibold text-[var(--ov-warning)] mt-1 tabular-nums">
            {serverMetrics?.recentErrors?.length ?? 0}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Server Error Rate</div>
          <div className="text-2xl font-semibold text-[var(--ov-accent)] mt-1 tabular-nums">
            {serverMetrics ? `${serverMetrics.errorRatePct}%` : '—'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[var(--ov-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search error message, agent, or route..."
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
          />
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          {(['all', 'Mission', 'Task', 'Server'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScopeFilter(sc)}
              className={`px-2.5 py-1 rounded font-mono-tech text-[10px] uppercase cursor-pointer ${
                scopeFilter === sc
                  ? 'bg-[var(--ov-surface-elevated)] text-[var(--ov-accent)]'
                  : 'text-[var(--ov-text-muted)]'
              }`}
            >
              {sc}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <OpsEmpty msg="Zero execution or server errors match the current filter." />
      ) : (
        <div className="grid lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
            <div className="font-mono-tech text-[10px] uppercase text-[var(--ov-text-muted)] mb-3">
              Failures by Agent / Route
            </div>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byAgent.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,58,237,0.08)" />
                  <XAxis dataKey="actor" tick={{ fill: '#9E90A8', fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#9E90A8', fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: '#0B0814', border: '1px solid rgba(124,58,237,0.2)', fontSize: 11 }} />
                  <Bar dataKey="count" fill="#E67D84" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] divide-y divide-[var(--ov-border)] max-h-[320px] overflow-y-auto ov-scrollbar">
            {filtered.map((f) => (
              <div key={f.id} className="p-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono-tech text-[10px] text-[#E67D84] uppercase">
                    {f.scope} · {f.actor} · {f.time}
                  </div>
                  <p className="text-xs text-[var(--ov-text)] mt-1 break-words">{f.message}</p>
                </div>
                {f.missionId ? (
                  <button
                    type="button"
                    onClick={() => onOpenMission(f.missionId!)}
                    className="font-mono-tech text-[10px] text-[var(--ov-accent)] hover:underline shrink-0 cursor-pointer"
                  >
                    Inspect →
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ToolAnalyticsView({ metrics }: { metrics: OpsSummaryMetrics }) {
  const tools = useMemo(() => {
    const groups = [
      { tool: 'Search & URL Intel', depts: ['research', 'opportunities', 'marketing', 'business', 'quality'], color: '#F472B6' },
      { tool: 'Document & OCR', depts: ['documents', 'vision'], color: '#E8B464' },
      { tool: 'Data Profiling', depts: ['data', 'finance'], color: '#C4B5FD' },
      { tool: 'Code & Architecture', depts: ['engineering', 'automation', 'projects'], color: '#7DD99A' },
      { tool: 'Security & Knowledge', depts: ['security', 'knowledge'], color: '#A855F7' },
    ];
    return groups.map((g) => {
      let runs = 0;
      let ok = 0;
      let latSum = 0;
      let latCnt = 0;
      for (const id of g.depts) {
        const ag = metrics.agentMetrics[id];
        if (!ag) continue;
        runs += ag.totalTasks;
        ok += ag.completedTasks;
        if (ag.avgLatencyMs) {
          latSum += ag.avgLatencyMs;
          latCnt++;
        }
      }
      return {
        tool: g.tool,
        runs,
        successRate: runs > 0 ? Math.round((ok / runs) * 100) : 0,
        avgSec: latCnt > 0 ? Number((latSum / latCnt / 1000).toFixed(1)) : 0,
        color: g.color,
      };
    });
  }, [metrics]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Tool Analytics</h1>
        <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
          Capability invocation count, success rate, and average latency grouped by tool domain.
        </p>
      </div>

      <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={tools}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,58,237,0.08)" />
              <XAxis dataKey="tool" tick={{ fill: '#9E90A8', fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#9E90A8', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: '#0B0814', border: '1px solid rgba(124,58,237,0.2)', fontSize: 11 }} />
              <Bar dataKey="runs" radius={[4, 4, 0, 0]}>
                {tools.map((t) => (
                  <Cell key={t.tool} fill={t.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] overflow-x-auto">
        <table className="w-full text-left font-mono-tech text-[11px]">
          <thead className="border-b border-[var(--ov-border)] text-[10px] uppercase text-[var(--ov-text-subtle)]">
            <tr>
              <th className="py-2.5 px-3">Tool Group</th>
              <th className="py-2.5 px-3 text-right">Executions</th>
              <th className="py-2.5 px-3 text-right">Success Rate</th>
              <th className="py-2.5 px-3 text-right">Avg Latency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ov-border)]">
            {tools.map((t) => (
              <tr key={t.tool}>
                <td className="py-2.5 px-3 font-sans text-xs text-[var(--ov-text)]" style={{ color: t.color }}>
                  {t.tool}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ov-text)]">{t.runs}</td>
                <td className="py-2.5 px-3 text-right tabular-nums text-[#7DD99A]">
                  {t.runs > 0 ? `${t.successRate}%` : '—'}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ov-text-muted)]">
                  {t.avgSec > 0 ? `${t.avgSec}s` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CostOptimizerView({ metrics }: { metrics: OpsSummaryMetrics }) {
  const [rate, setRate] = useState(DEFAULT_COST_PER_1K_TOKENS);
  const [monthlyBudget, setMonthlyBudget] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('orventra_monthly_budget'));
      return Number.isFinite(saved) && saved > 0 ? saved : DEFAULT_MONTHLY_COST_BUDGET;
    } catch {
      return DEFAULT_MONTHLY_COST_BUDGET;
    }
  });

  const handleBudgetChange = (val: string) => {
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      setMonthlyBudget(num);
      try {
        localStorage.setItem('orventra_monthly_budget', String(num));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const byAgent = useMemo(
    () =>
      DEPARTMENTS.map((d) => {
        const ag = metrics.agentMetrics[d.id];
        return {
          name: d.shortName,
          tokens: ag?.estimatedTokens || 0,
          tasks: ag?.totalTasks || 0,
          cost: Number((((ag?.estimatedTokens || 0) / 1000) * rate).toFixed(5)),
          color: d.accentHex,
        };
      }).sort((a, b) => b.tokens - a.tokens),
    [metrics, rate]
  );

  const projectedTotal = (metrics.totalTokens / 1000) * rate;
  const topConsumer = byAgent[0];
  const recommendations = useMemo(() => {
    const recs: string[] = [];
    if (topConsumer && topConsumer.tokens > 0) {
      const share = metrics.totalTokens > 0 ? Math.round((topConsumer.tokens / metrics.totalTokens) * 100) : 0;
      recs.push(`${topConsumer.name} accounts for ~${share}% of estimated tokens (${topConsumer.tokens.toLocaleString()}). Consider concise output mode for routine runs.`);
    }
    if (rate > 0.00035 && metrics.totalTokens > 0) {
      const flashEst = (metrics.totalTokens / 1000) * 0.00035;
      recs.push(`Switching reference tier to Flash could reduce estimated spend from $${projectedTotal.toFixed(4)} to $${flashEst.toFixed(4)}.`);
    }
    if (monthlyBudget > 0 && projectedTotal > monthlyBudget * 0.75) {
      recs.push(`Estimated spend is above 75% of your $${monthlyBudget.toFixed(2)} budget target.`);
    }
    if (recs.length === 0) {
      recs.push('Run more missions to unlock department-level token optimization guidance.');
    }
    return recs;
  }, [topConsumer, metrics.totalTokens, rate, projectedTotal, monthlyBudget]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Cost Optimizer</h1>
          <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
            Calculated estimates from saved prompt/output size (~4 chars/token) — not measured provider billing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] text-xs">
            <span className="text-[var(--ov-text-muted)]">Budget $</span>
            <input
              type="number"
              min="1"
              step="5"
              value={monthlyBudget}
              onChange={(e) => handleBudgetChange(e.target.value)}
              className="w-16 bg-transparent font-mono-tech text-[var(--ov-text)] focus:outline-none"
            />
          </div>
          <select
            value={String(rate)}
            onChange={(e) => setRate(Number(e.target.value))}
            className="h-9 px-3 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] font-mono-tech text-[11px] text-[var(--ov-text)]"
          >
            <option value="0.00015">Lite Tier ($0.00015 / 1K est.)</option>
            <option value="0.00035">Flash Ref ($0.00035 / 1K est.)</option>
            <option value="0.00125">Pro Ref ($0.00125 / 1K est.)</option>
          </select>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                byAgent.map((r) => ({
                  Department: r.name,
                  Tasks: r.tasks,
                  EstimatedTokens: r.tokens,
                  EstimatedCostUSD: r.cost,
                })),
                'orventra-cost-estimates'
              )
            }
            className="h-9 px-3 rounded-lg border border-[var(--ov-border-strong)] font-mono-tech text-[10px] text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
        <strong>Estimated vs Measured Billing:</strong> Token counts and dollar figures below are client-calculated estimates derived from stored text length (~4 chars/token × selected rate). Connect your cloud provider billing console for measured invoices.
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono-tech">
        <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Est. Total Cost</div>
          <div className="text-2xl font-semibold text-[#A855F7] tabular-nums mt-1">
            ${projectedTotal.toFixed(4)}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Est. Tokens</div>
          <div className="text-2xl font-semibold text-[var(--ov-text)] tabular-nums mt-1">
            {metrics.totalTokens.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Budget Remaining</div>
          <div className="text-2xl font-semibold text-[#7DD99A] tabular-nums mt-1">
            ${Math.max(0, monthlyBudget - projectedTotal).toFixed(2)}
          </div>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] space-y-2">
        <div className="font-mono-tech text-[10px] uppercase text-[var(--ov-accent)]">
          Optimization Recommendations
        </div>
        {recommendations.map((rec, i) => (
          <div key={i} className="text-xs text-[var(--ov-text)]/90 flex items-start gap-2">
            <span className="text-[var(--ov-accent)]">•</span>
            <span>{rec}</span>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
        <div className="font-mono-tech text-[10px] uppercase text-[var(--ov-text-muted)] mb-3">
          Estimated Tokens by Department
        </div>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byAgent.slice(0, 10)}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,58,237,0.08)" />
              <XAxis dataKey="name" tick={{ fill: '#9E90A8', fontSize: 10 }} />
              <YAxis tick={{ fill: '#9E90A8', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: '#0B0814', border: '1px solid rgba(124,58,237,0.2)', fontSize: 11 }} />
              <Bar dataKey="tokens" radius={[3, 3, 0, 0]}>
                {byAgent.slice(0, 10).map((e) => (
                  <Cell key={e.name} fill={e.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export function CostForecastView({ metrics }: { metrics: OpsSummaryMetrics }) {
  const days = Math.max(1, metrics.dailySeries.length);
  const dailyAvgTokens = Math.round(metrics.totalTokens / days);
  const dailyAvgCost = metrics.totalCostUsd / days;
  const forecastData = [
    { label: 'Conservative (0.6×)', monthlyTokens: Math.round(dailyAvgTokens * 30 * 0.6), monthlyCost: Number((dailyAvgCost * 30 * 0.6).toFixed(2)) },
    { label: 'Baseline (1.0×)', monthlyTokens: Math.round(dailyAvgTokens * 30), monthlyCost: Number((dailyAvgCost * 30).toFixed(2)) },
    { label: 'Growth (1.8×)', monthlyTokens: Math.round(dailyAvgTokens * 30 * 1.8), monthlyCost: Number((dailyAvgCost * 30 * 1.8).toFixed(2)) },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Cost Forecast</h1>
        <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
          30-day token and spend scenarios projected from your observed daily mission history.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 font-mono-tech">
        {forecastData.map((s) => (
          <div key={s.label} className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
            <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">{s.label}</div>
            <div className="text-2xl font-semibold text-[var(--ov-accent)] mt-1 tabular-nums">
              ${s.monthlyCost.toFixed(2)}
            </div>
            <div className="text-[10px] text-[var(--ov-text-subtle)] mt-1 tabular-nums">
              ~{s.monthlyTokens.toLocaleString()} est. tokens/mo
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
        <div className="font-mono-tech text-[10px] uppercase text-[var(--ov-text-muted)] mb-3">
          Observed Daily Cost Trend (USD Est.)
        </div>
        {metrics.dailySeries.length > 0 ? (
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,58,237,0.08)" />
                <XAxis dataKey="day" tick={{ fill: '#9E90A8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#9E90A8', fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#0B0814', border: '1px solid rgba(124,58,237,0.2)', fontSize: 11 }} />
                <Area type="monotone" dataKey="cost" stroke="#A855F7" fill="#A855F7" fillOpacity={0.14} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <OpsEmpty msg="Historical cost trend will populate once missions execute." />
        )}
      </div>
    </div>
  );
}

export function ComplianceAuditView({
  missions,
  agentConfigs,
  onNotify,
}: {
  missions: MissionRecord[];
  agentConfigs: Record<string, AgentConfigRecord>;
  onNotify: (t: string, d?: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const rows = useMemo(() => {
    const out: Array<{ time: string; actor: string; action: string; mission: string; status: string }> = [];
    for (const m of missions) {
      out.push({
        time: formatRelativeTime(m.updatedAt),
        actor: 'Master Orchestrator',
        action: `Mission ${m.mode} mode`,
        mission: m.title,
        status: m.status,
      });
      for (const l of (m.logs ?? []).filter((x) => x.actor === 'User Control' || x.level === 'warning' || x.level === 'error')) {
        out.push({
          time: l.timestamp,
          actor: l.actor,
          action: l.message,
          mission: m.title,
          status: l.level,
        });
      }
    }
    return out;
  }, [missions]);

  const exportCsv = () => {
    const header = 'Time,Actor,Action,Mission,Status';
    const body = rows.map((r) =>
      [r.time, r.actor, r.action, r.mission, r.status]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[header, ...body].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orventra-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Audit CSV exported', `${rows.length} records saved.`, 'info');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Compliance & Audit</h1>
          <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
            Verifiable record of mission modes, user controls (pause/cancel), warnings, and agent permissions.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="h-8 px-3 rounded-lg border border-[var(--ov-border-strong)] font-mono-tech text-[10px] text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] flex flex-wrap gap-4 font-mono-tech text-[11px]">
        <span className="text-[var(--ov-text-muted)]">
          Enabled agents:{' '}
          <strong className="text-[var(--ov-accent)]">
            {DEPARTMENTS.filter((d) => agentConfigs[d.id]?.enabled !== false).length}/15
          </strong>
        </span>
        <span className="text-[var(--ov-text-muted)]">
          Approval-gated missions:{' '}
          <strong className="text-[var(--ov-warning)]">
            {missions.filter((m) => m.mode === 'approval').length}
          </strong>
        </span>
        <span className="text-[var(--ov-text-muted)]">
          Audit records: <strong className="text-[var(--ov-text)]">{rows.length}</strong>
        </span>
      </div>

      {rows.length === 0 ? (
        <OpsEmpty msg="No audit events logged yet." />
      ) : (
        <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] overflow-x-auto">
          <table className="w-full text-left font-mono-tech text-[11px]">
            <thead className="border-b border-[var(--ov-border)] text-[10px] uppercase text-[var(--ov-text-subtle)]">
              <tr>
                <th className="py-2.5 px-3">Time</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Event</th>
                <th className="py-2.5 px-3">Mission</th>
                <th className="py-2.5 px-3">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ov-border)]">
              {rows.slice(0, 80).map((r, i) => (
                <tr key={i}>
                  <td className="py-2.5 px-3 text-[var(--ov-text-subtle)] whitespace-nowrap">{r.time}</td>
                  <td className="py-2.5 px-3 text-[var(--ov-text)] whitespace-nowrap">{r.actor}</td>
                  <td className="py-2.5 px-3 font-sans text-xs text-[var(--ov-text)]/90 max-w-[260px] truncate">{r.action}</td>
                  <td className="py-2.5 px-3 text-[var(--ov-text-muted)] max-w-[180px] truncate">{r.mission}</td>
                  <td className="py-2.5 px-3 uppercase text-[10px] text-[var(--ov-accent)]">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AgentPerformanceView({ metrics }: { metrics: OpsSummaryMetrics }) {
  const [sortBy, setSortBy] = useState<'tasks' | 'success' | 'latency' | 'tokens'>('tasks');

  const rows = useMemo(() => {
    const base = DEPARTMENTS.map((d) => metrics.agentMetrics[d.id]).filter(Boolean);
    return [...base].sort((a, b) => {
      if (sortBy === 'success') return (b.successRate ?? -1) - (a.successRate ?? -1);
      if (sortBy === 'latency') return (b.avgLatencyMs ?? 0) - (a.avgLatencyMs ?? 0);
      if (sortBy === 'tokens') return b.estimatedTokens - a.estimatedTokens;
      return b.totalTasks - a.totalTasks;
    });
  }, [metrics, sortBy]);

  const chartData = useMemo(
    () =>
      rows.slice(0, 10).map((ag) => ({
        name: DEPARTMENT_MAP[ag.id]?.shortName || ag.name,
        tasks: ag.totalTasks,
        latencySec: ag.avgLatencyMs ? Number((ag.avgLatencyMs / 1000).toFixed(1)) : 0,
        color: ag.accentHex,
      })),
    [rows]
  );

  const slowest = [...rows].filter((r) => r.avgLatencyMs).sort((a, b) => (b.avgLatencyMs || 0) - (a.avgLatencyMs || 0))[0];
  const mostReliable = [...rows].filter((r) => r.successRate !== null && r.totalTasks > 0).sort((a, b) => (b.successRate || 0) - (a.successRate || 0))[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Agent Performance</h1>
          <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
            Observed completion rates, execution latencies, and estimated token footprint across all 15 agents.
          </p>
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          {(
            [
              { id: 'tasks', label: 'Tasks' },
              { id: 'success', label: 'Success' },
              { id: 'latency', label: 'Latency' },
              { id: 'tokens', label: 'Tokens' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id)}
              className={`px-2.5 py-1 rounded font-mono-tech text-[10px] uppercase cursor-pointer ${
                sortBy === opt.id
                  ? 'bg-[var(--ov-surface-elevated)] text-[var(--ov-accent)]'
                  : 'text-[var(--ov-text-muted)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {(slowest || mostReliable) && (
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          {mostReliable && (
            <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
              <div className="font-mono-tech text-[10px] uppercase text-[#7DD99A]">Top Reliability</div>
              <div className="mt-1 text-[var(--ov-text)]">
                <strong>{mostReliable.name}</strong> — {mostReliable.successRate}% success across {mostReliable.totalTasks} task(s).
              </div>
            </div>
          )}
          {slowest && (
            <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
              <div className="font-mono-tech text-[10px] uppercase text-[#E8B464]">Highest Latency</div>
              <div className="mt-1 text-[var(--ov-text)]">
                <strong>{slowest.name}</strong> — {((slowest.avgLatencyMs || 0) / 1000).toFixed(1)}s avg execution time.
              </div>
            </div>
          )}
        </div>
      )}

      <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
        <div className="font-mono-tech text-[10px] uppercase text-[var(--ov-text-muted)] mb-3">
          Task Volume & Avg Latency (s) Comparison
        </div>
        <div className="h-[230px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,58,237,0.08)" />
              <XAxis dataKey="name" tick={{ fill: '#9E90A8', fontSize: 10 }} />
              <YAxis tick={{ fill: '#9E90A8', fontSize: 10 }} />
              <Tooltip contentStyle={{ background: '#0B0814', border: '1px solid rgba(124,58,237,0.2)', fontSize: 11 }} />
              <Bar dataKey="tasks" name="Tasks" fill="#A855F7" radius={[3, 3, 0, 0]} />
              <Bar dataKey="latencySec" name="Avg Latency (s)" fill="#7C3AED" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] overflow-x-auto">
        <table className="w-full text-left font-mono-tech text-[11px]">
          <thead className="border-b border-[var(--ov-border)] text-[10px] uppercase text-[var(--ov-text-subtle)]">
            <tr>
              <th className="py-2.5 px-3">Agent</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Tasks</th>
              <th className="py-2.5 px-3 text-right">Success</th>
              <th className="py-2.5 px-3 text-right">Avg Latency</th>
              <th className="py-2.5 px-3 text-right">Est. Tokens</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ov-border)]">
            {rows.map((ag) => (
              <tr key={ag.id} className="hover:bg-[var(--ov-surface-elevated)]/45">
                <td className="py-2.5 px-3 font-medium" style={{ color: ag.enabled ? ag.accentHex : '#6F627A' }}>
                  {ag.name}
                </td>
                <td className="py-2.5 px-3 uppercase text-[10px] text-[var(--ov-text-muted)]">{ag.status}</td>
                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ov-text)]">{ag.totalTasks}</td>
                <td className="py-2.5 px-3 text-right tabular-nums text-[#7DD99A]">
                  {ag.successRate !== null ? `${ag.successRate}%` : '—'}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ov-text-muted)]">
                  {ag.avgLatencyMs ? `${(ag.avgLatencyMs / 1000).toFixed(1)}s` : '—'}
                </td>
                <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ov-accent)]">
                  {ag.estimatedTokens.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HallucinationDetectionView({
  missions,
  reports,
}: {
  missions: MissionRecord[];
  reports: ReportRecord[];
}) {
  const checks = useMemo(() => {
    const out: Array<{ title: string; sourceCount: number; fallbackWarning: boolean; qualityScore?: number; kind: string }> = [];
    for (const m of missions) {
      const sourceCount = (m.tasks ?? []).reduce((s, t) => s + (t.sources?.length || 0), 0);
      const fallbackWarning = (m.logs ?? []).some((l) =>
        /grounding.*unavailable|model knowledge/i.test(l.message)
      );
      out.push({
        title: m.title,
        sourceCount,
        fallbackWarning,
        qualityScore: m.qualityScore,
        kind: 'Mission',
      });
    }
    for (const r of reports.slice(0, 12)) {
      out.push({
        title: r.title,
        sourceCount: r.sources?.length || 0,
        fallbackWarning: false,
        kind: r.category,
      });
    }
    return out;
  }, [missions, reports]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">
          Hallucination Detection & Grounding Audit
        </h1>
        <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
          Transparent verification audit checking attached source citations, search fallback warnings, and verifier scores.
        </p>
      </div>

      {checks.length === 0 ? (
        <OpsEmpty msg="No saved missions or reports to audit for citation coverage yet." />
      ) : (
        <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] divide-y divide-[var(--ov-border)]">
          {checks.map((c, idx) => {
            const unverified = c.sourceCount === 0 || c.fallbackWarning;
            return (
              <div key={idx} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  {unverified ? (
                    <ShieldAlert className="w-4 h-4 text-[#E8B464] shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#7DD99A] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--ov-text)] truncate">{c.title}</div>
                    <div className="font-mono-tech text-[10px] text-[var(--ov-text-muted)] mt-0.5">
                      {c.kind} · {c.sourceCount} attached sources
                      {c.fallbackWarning ? ' · Model-knowledge fallback flagged' : ''}
                    </div>
                  </div>
                </div>
                <div className="font-mono-tech text-[10px] uppercase shrink-0">
                  {typeof c.qualityScore === 'number' ? (
                    <span className="text-[var(--ov-accent)] mr-3">Quality {c.qualityScore}/100</span>
                  ) : null}
                  <span className={unverified ? 'text-[#E8B464]' : 'text-[#7DD99A]'}>
                    {unverified ? 'Verify Independently' : 'Source-Backed'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function OpenTelemetryView({ missions }: { missions: MissionRecord[] }) {
  const [selectedId, setSelectedId] = useState(missions[0]?.id || '');
  const mission = missions.find((m) => m.id === selectedId) || missions[0] || null;
  const tasks = mission?.tasks ?? [];
  const totalMs = Math.max(1000, tasks.reduce((s, t) => s + (t.durationMs || 500), 0));

  let offset = 0;
  const spans = tasks.map((t) => {
    const dur = t.durationMs || 500;
    const leftPct = (offset / totalMs) * 100;
    const widthPct = Math.max(6, (dur / totalMs) * 100);
    offset += dur;
    return { t, dur, leftPct, widthPct };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">OpenTelemetry Traces</h1>
          <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
            Execution span waterfall derived from real task durations recorded during orchestration.
          </p>
        </div>
        {missions.length > 0 && (
          <select
            value={mission?.id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-9 px-3 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] max-w-xs"
          >
            {missions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {!mission || spans.length === 0 ? (
        <OpsEmpty msg="No task trace spans recorded yet. Run a mission to inspect real execution spans." />
      ) : (
        <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-4 space-y-2.5 font-mono-tech text-[10px]">
          <div className="flex justify-between text-[var(--ov-text-subtle)] pb-2 border-b border-[var(--ov-border)]">
            <span>TRACE ID: {mission.id}</span>
            <span>TOTAL: {(totalMs / 1000).toFixed(1)}s</span>
          </div>
          {spans.map(({ t, dur, leftPct, widthPct }) => {
            const dept = DEPARTMENT_MAP[t.departmentId];
            return (
              <div key={t.id} className="grid grid-cols-12 items-center gap-3">
                <div className="col-span-4 truncate text-[var(--ov-text)]">
                  <span style={{ color: dept?.accentHex || '#A855F7' }}>{dept?.shortName || t.departmentId}</span>
                  <span className="text-[var(--ov-text-subtle)]"> · {t.id}</span>
                </div>
                <div className="col-span-6 h-5 rounded bg-[var(--ov-bg-secondary)] relative overflow-hidden">
                  <div
                    className="h-full rounded absolute top-0"
                    style={{
                      left: `${Math.min(92, leftPct)}%`,
                      width: `${Math.min(100 - leftPct, widthPct)}%`,
                      backgroundColor: t.status === 'failed' ? '#E67D84' : dept?.accentHex || '#A855F7',
                      opacity: 0.78,
                    }}
                  />
                </div>
                <div className="col-span-2 text-right tabular-nums text-[var(--ov-text-muted)]">
                  {(dur / 1000).toFixed(1)}s
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function OutcomeMetricsView({
  missions,
  reports,
  metrics,
}: {
  missions: MissionRecord[];
  reports: ReportRecord[];
  metrics: OpsSummaryMetrics;
}) {
  const scored = missions.filter((m) => typeof m.qualityScore === 'number');
  const avgQuality =
    scored.length > 0
      ? Math.round(scored.reduce((s, m) => s + (m.qualityScore || 0), 0) / scored.length)
      : null;
  const completionRate =
    missions.length > 0
      ? Math.round((metrics.completedMissions / missions.length) * 100)
      : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Outcome Metrics</h1>
        <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
          Observed completion rate, verifier quality scores, and saved deliverables.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono-tech">
        <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Completion Rate</div>
          <div className="text-2xl font-semibold text-[#7DD99A] mt-1 tabular-nums">
            {completionRate !== null ? `${completionRate}%` : '—'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Avg Verifier Score</div>
          <div className="text-2xl font-semibold text-[#A855F7] mt-1 tabular-nums">
            {avgQuality !== null ? `${avgQuality}/100` : '—'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Saved Deliverables</div>
          <div className="text-2xl font-semibold text-[var(--ov-text)] mt-1 tabular-nums">{reports.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="text-[10px] uppercase text-[var(--ov-text-muted)]">Cost per Mission (Est.)</div>
          <div className="text-2xl font-semibold text-[#A855F7] mt-1 tabular-nums">
            ${metrics.avgMissionCostUsd.toFixed(4)}
          </div>
        </div>
      </div>

      {scored.length > 0 ? (
        <div className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          <div className="font-mono-tech text-[10px] uppercase text-[var(--ov-text-muted)] mb-3">
            Mission Quality Scores
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scored.slice(0, 12).map((m) => ({ name: m.title.slice(0, 14), score: m.qualityScore }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(124,58,237,0.08)" />
                <XAxis dataKey="name" tick={{ fill: '#9E90A8', fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#9E90A8', fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#0B0814', border: '1px solid rgba(124,58,237,0.2)', fontSize: 11 }} />
                <Bar dataKey="score" fill="#A855F7" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <OpsEmpty msg="Quality outcome chart appears once missions complete verification." />
      )}
    </div>
  );
}

export function IntegrationsView({
  health,
  dbState,
}: {
  health: ServerHealthResponse | null;
  dbState: 'checking' | 'connected' | 'offline' | 'restricted';
}) {
  const items = [
    { name: 'Google Gemini API (Server Proxy)', ok: Boolean(health?.geminiConfigured), detail: health?.geminiConfigured ? `Active · ${health.defaultModel}` : 'Set GEMINI_API_KEY in Settings > Secrets' },
    { name: 'Firebase Authentication', ok: true, detail: 'Google sign-in active for private workspace isolation' },
    { name: 'Cloud Firestore Database', ok: dbState === 'connected', detail: `Status: ${dbState}` },
    { name: 'Export Pipelines (.MD / .CSV / Print)', ok: true, detail: 'Client-side instant report & audit log downloads' },
    { name: 'External Webhooks / Slack / Notion', ok: false, detail: 'Not connected · configure custom endpoint in backend' },
  ];
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Integrations</h1>
        <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
          Live status of connected services, authentication, and server-side AI capabilities.
        </p>
      </div>
      <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] divide-y divide-[var(--ov-border)]">
        {items.map((item) => (
          <div key={item.name} className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-[var(--ov-text)]">{item.name}</div>
              <div className="text-xs text-[var(--ov-text-muted)] mt-0.5">{item.detail}</div>
            </div>
            <span className={`font-mono-tech text-[10px] uppercase ${item.ok ? 'text-[#7DD99A]' : 'text-[#E8B464]'}`}>
              {item.ok ? 'Connected' : 'Setup Needed'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ModelProvidersView({ health }: { health: ServerHealthResponse | null }) {
  const providers = [
    {
      name: 'Google Gemini',
      configured: Boolean(health?.geminiConfigured),
      models: `${health?.defaultModel || 'gemini-helium'} · fallback chain enabled`,
      note: 'Keys are managed securely server-side via AI Studio Secrets (GEMINI_API_KEY).',
    },
    {
      name: 'OpenAI (GPT)',
      configured: false,
      models: 'Not configured',
      note: 'No server-side OPENAI_API_KEY configured in this runtime.',
    },
    {
      name: 'Anthropic (Claude)',
      configured: false,
      models: 'Not configured',
      note: 'No server-side ANTHROPIC_API_KEY configured in this runtime.',
    },
    {
      name: 'Llama / Custom Provider',
      configured: false,
      models: 'Not configured',
      note: 'No external inference endpoint configured.',
    },
  ];
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Model Providers</h1>
        <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
          Honest server-side provider availability. API secrets never live in browser UI.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {providers.map((p) => (
          <div key={p.name} className="p-4 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[var(--ov-text)]">{p.name}</div>
              <span className={`font-mono-tech text-[10px] uppercase inline-flex items-center gap-1 ${p.configured ? 'text-[#7DD99A]' : 'text-[var(--ov-text-subtle)]'}`}>
                {p.configured ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                {p.configured ? 'Connected' : 'Not Configured'}
              </span>
            </div>
            <div className="font-mono-tech text-[11px] text-[var(--ov-accent)]">{p.models}</div>
            <p className="text-xs text-[var(--ov-text-muted)]">{p.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ApiConfigurationView({
  health,
  serverMetrics,
  onRefreshHealth,
}: {
  health: ServerHealthResponse | null;
  serverMetrics?: ServerMetricsResponse | null;
  onRefreshHealth: () => Promise<void>;
}) {
  const [testing, setTesting] = useState(false);
  const endpoints = [
    { method: 'GET', path: '/api/health', desc: 'Public runtime uptime, Gemini configuration & department count' },
    { method: 'GET', path: '/api/metrics/server', desc: 'Auth-protected telemetry, p95 latency, memory & error ring buffer' },
    { method: 'POST', path: '/api/orchestrator/execute', desc: 'Auth-protected SSE multi-agent DAG planner & executor' },
    { method: 'POST', path: '/api/research/run', desc: 'Auth-protected research synthesis with live search grounding' },
    { method: 'POST', path: '/api/data/analyze', desc: 'Auth-protected statistical profiling & Pearson correlation engine' },
    { method: 'POST', path: '/api/data/clean', desc: 'Auth-protected deduplication, trim & missing value cleaning pipeline' },
    { method: 'POST', path: '/api/document/analyze', desc: 'Auth-protected multimodal PDF/image OCR & Q&A processor' },
    { method: 'POST', path: '/api/department/run', desc: 'Auth-protected direct execution for any of the 15 departments' },
    { method: 'POST', path: '/api/workflow/validate', desc: 'Auth-protected DAG cycle, dependency & trigger validator' },
    { method: 'POST', path: '/api/workflow/run', desc: 'Auth-protected SSE streaming visual workflow runner' },
  ];

  const handleTest = async () => {
    setTesting(true);
    try {
      await onRefreshHealth();
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">API Configuration</h1>
          <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
            Active server-side Express proxy endpoints powering ORVENTRA AI. Protected routes verify Firebase ID tokens.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleTest()}
          className="h-8 px-3 rounded-lg border border-[var(--ov-border-strong)] font-mono-tech text-[10px] text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
          Refresh Health & Telemetry
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] font-mono-tech text-[11px] flex flex-wrap gap-4">
        <span className="text-[var(--ov-text-muted)]">Status: <strong className="text-[#7DD99A]">{health?.status || 'checking'}</strong></span>
        <span className="text-[var(--ov-text-muted)]">Runtime: <strong className="text-[var(--ov-text)]">{health?.runtime || '—'}</strong></span>
        <span className="text-[var(--ov-text-muted)]">Model: <strong className="text-[var(--ov-accent)]">{health?.defaultModel || '—'}</strong></span>
        {serverMetrics && (
          <>
            <span className="text-[var(--ov-text-muted)]">Requests: <strong className="text-[var(--ov-text)]">{serverMetrics.totalRequests}</strong></span>
            <span className="text-[var(--ov-text-muted)]">Error Rate: <strong className={serverMetrics.errorRatePct > 5 ? 'text-[#E67D84]' : 'text-[#7DD99A]'}>{serverMetrics.errorRatePct}%</strong></span>
            <span className="text-[var(--ov-text-muted)]">p95 Latency: <strong className="text-[var(--ov-accent)]">{serverMetrics.p95LatencyMs}ms</strong></span>
            <span className="text-[var(--ov-text-muted)]">RSS Memory: <strong className="text-[var(--ov-text)]">{serverMetrics.memoryRssMb} MB</strong></span>
            <span className="text-[var(--ov-text-muted)]">Active SSE: <strong className="text-[var(--ov-accent)]">{serverMetrics.activeSseStreams}</strong></span>
            <span className="text-[var(--ov-text-muted)]">Search Grounding: <strong className={serverMetrics.searchCoolingDown ? 'text-[#E8B464]' : 'text-[#7DD99A]'}>{serverMetrics.searchCoolingDown ? 'Cooldown' : 'Ready'}</strong></span>
          </>
        )}
      </div>

      <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] divide-y divide-[var(--ov-border)]">
        {endpoints.map((ep) => (
          <div key={ep.path} className="p-3.5 flex flex-wrap items-center gap-3">
            <span className="font-mono-tech text-[10px] font-semibold px-2 py-0.5 rounded bg-[#A855F7]/12 text-[#A855F7] w-14 text-center">
              {ep.method}
            </span>
            <span className="font-mono-tech text-xs text-[var(--ov-text)]">{ep.path}</span>
            <span className="text-xs text-[var(--ov-text-muted)] sm:ml-auto">{ep.desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
