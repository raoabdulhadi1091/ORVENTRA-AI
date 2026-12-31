import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { motion } from 'framer-motion';
import { ArrowRight, Layers } from 'lucide-react';
import { DEPARTMENTS } from '../shared/departments';
import type { AgentConfigRecord, MissionRecord } from '../shared/types';
import { DeptIcon } from '../components/DeptIcon';
import { CountUpMetric, OV_SPRING, SpotlightCard } from '../components/MotionSystem';

export const AGENT_CLUSTERS = [
  { id: 'research', label: 'Research', color: '#22E6FF', depts: ['research', 'opportunities', 'business'] },
  { id: 'planning', label: 'Planning', color: '#3B82F6', depts: ['command', 'projects', 'finance'] },
  { id: 'data', label: 'Data Intelligence', color: '#38BDF8', depts: ['data', 'documents', 'vision'] },
  { id: 'development', label: 'Development', color: '#7C6BFF', depts: ['engineering', 'security'] },
  { id: 'automation', label: 'Automation', color: '#2EE5A8', depts: ['automation', 'marketing', 'knowledge'] },
  { id: 'verification', label: 'Verification', color: '#FBBF24', depts: ['quality'] },
] as const;

export function ClusterAnalyticsView({
  missions,
  agentConfigs,
  onOpenDepartment,
}: {
  missions: MissionRecord[];
  agentConfigs: Record<string, AgentConfigRecord>;
  onOpenDepartment: (deptId: string) => void;
}) {
  const [sortBy, setSortBy] = useState<'tasks' | 'completed' | 'avgSec'>('tasks');

  const analytics = useMemo(() => {
    const deptStats: Record<
      string,
      { total: number; completed: number; failed: number; totalMs: number; timedCount: number }
    > = {};
    for (const d of DEPARTMENTS) {
      deptStats[d.id] = { total: 0, completed: 0, failed: 0, totalMs: 0, timedCount: 0 };
    }

    for (const m of missions) {
      for (const t of m.tasks ?? []) {
        const s = deptStats[t.departmentId];
        if (!s) continue;
        s.total += 1;
        if (t.status === 'completed') s.completed += 1;
        if (t.status === 'failed') s.failed += 1;
        if (typeof t.durationMs === 'number' && t.durationMs > 0) {
          s.totalMs += t.durationMs;
          s.timedCount += 1;
        }
      }
    }

    const clusters = AGENT_CLUSTERS.map((c) => {
      let total = 0;
      let completed = 0;
      let failed = 0;
      let totalMs = 0;
      let timedCount = 0;
      for (const dId of c.depts) {
        const s = deptStats[dId];
        if (!s) continue;
        total += s.total;
        completed += s.completed;
        failed += s.failed;
        totalMs += s.totalMs;
        timedCount += s.timedCount;
      }
      return {
        ...c,
        total,
        completed,
        failed,
        avgSec: timedCount > 0 ? Number((totalMs / timedCount / 1000).toFixed(1)) : 0,
        successRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      };
    });

    const rows = DEPARTMENTS.map((d) => {
      const s = deptStats[d.id];
      const cluster = AGENT_CLUSTERS.find((c) => (c.depts as readonly string[]).includes(d.id));
      return {
        dept: d,
        clusterLabel: cluster?.label ?? 'Core',
        clusterColor: cluster?.color ?? '#38BDF8',
        enabled: agentConfigs[d.id]?.enabled !== false,
        tasks: s.total,
        completed: s.completed,
        failed: s.failed,
        avgSec: s.timedCount > 0 ? Number((s.totalMs / s.timedCount / 1000).toFixed(1)) : 0,
      };
    }).sort((a, b) => b[sortBy] - a[sortBy]);

    return { clusters, rows };
  }, [missions, agentConfigs, sortBy]);

  const totalTasks = analytics.rows.reduce((sum, r) => sum + r.tasks, 0);
  const completedTasks = analytics.rows.reduce((sum, r) => sum + r.completed, 0);
  const failedTasks = analytics.rows.reduce((sum, r) => sum + r.failed, 0);

  return (
    <div className="space-y-6">
      {/* Cluster KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Clusters', value: AGENT_CLUSTERS.length, sub: '6 functional domains', accent: '#22E6FF', glow: 'rgba(34,230,255,0.16)' },
          { label: 'Total Executed Tasks', value: totalTasks, sub: 'Across all missions', accent: '#3B82F6', glow: 'rgba(59,130,246,0.16)' },
          { label: 'Completed Tasks', value: completedTasks, sub: 'Verified deliverables', accent: '#2EE5A8', glow: 'rgba(46,229,168,0.16)' },
          { label: 'Failed Tasks', value: failedTasks, sub: 'Require retry or review', accent: '#FB7185', glow: 'rgba(251,113,133,0.16)' },
        ].map((item) => (
          <SpotlightCard
            key={item.label}
            glowColor={item.glow}
            borderGlow={`${item.accent}88`}
            className="ov-panel rounded-2xl p-5"
          >
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--ov-text-muted)]">
              <span>{item.label}</span>
              <Layers className="w-3.5 h-3.5" style={{ color: item.accent }} />
            </div>
            <div className="font-mono-tech text-3xl font-semibold text-[var(--ov-text)] mt-2.5 tabular-nums">
              <CountUpMetric value={item.value} />
            </div>
            <div className="text-[11px] text-[var(--ov-text-subtle)] mt-1">{item.sub}</div>
          </SpotlightCard>
        ))}
      </section>

      {/* Cluster Chart */}
      <section className="ov-panel ov-hud-frame rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
              Cluster Workload Distribution
            </h2>
            <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
              Aggregated task volume across all 6 multi-agent execution clusters.
            </p>
          </div>
        </div>

        {totalTasks > 0 ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.clusters} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 179, 235,0.08)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(34, 230, 255, 0.05)' }}
                  contentStyle={{
                    backgroundColor: 'rgba(6, 10, 19, 0.92)',
                    backdropFilter: 'blur(16px)',
                    border: '1px solid rgba(34, 230, 255, 0.28)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F2F7FF',
                    boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55)',
                  }}
                />
                <Bar dataKey="total" name="Assigned Tasks" radius={[6, 6, 0, 0]}>
                  {analytics.clusters.map((entry) => (
                    <Cell key={entry.id} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-56 rounded-xl border border-dashed border-[var(--ov-border)] flex flex-col items-center justify-center text-center p-6">
            <p className="text-sm font-medium text-[var(--ov-text)]">No cluster telemetry yet</p>
            <p className="text-xs text-[var(--ov-text-muted)] mt-1 max-w-sm">
              Run missions in the AI Command Center to populate real execution volume, duration, and cluster success metrics.
            </p>
          </div>
        )}
      </section>

      {/* Per-Department Performance Table */}
      <section className="ov-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
            Department Execution Matrix
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
            {(
              [
                { id: 'tasks', label: 'Volume' },
                { id: 'completed', label: 'Completed' },
                { id: 'avgSec', label: 'Avg Duration' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                className={`relative px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  sortBy === opt.id
                    ? 'text-[var(--ov-accent)]'
                    : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                }`}
              >
                {sortBy === opt.id && (
                  <motion.span
                    layoutId="clusterSortPill"
                    transition={OV_SPRING}
                    className="absolute inset-0 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border-strong)]"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto ov-scrollbar">
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead>
              <tr className="border-b border-[var(--ov-border)] text-[var(--ov-text-subtle)] uppercase tracking-wider text-[10px]">
                <th className="py-3 pr-4 font-medium">Department</th>
                <th className="py-3 px-3 font-medium">Cluster</th>
                <th className="py-3 px-3 font-medium">State</th>
                <th className="py-3 px-3 font-medium text-right">Tasks</th>
                <th className="py-3 px-3 font-medium text-right">Completed</th>
                <th className="py-3 px-3 font-medium text-right">Failed</th>
                <th className="py-3 px-3 font-medium text-right">Avg Time</th>
                <th className="py-3 pl-3 font-medium text-right">Workspace</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ov-border)]">
              {analytics.rows.map((row) => (
                <tr key={row.dept.id} className="hover:bg-[var(--ov-surface-elevated)]/60 transition-colors">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2.5">
                      <DeptIcon
                        name={row.dept.iconName}
                        className="w-4 h-4 shrink-0"
                        style={{ color: row.enabled ? row.clusterColor : '#64748B' }}
                      />
                      <span className="font-medium text-[var(--ov-text)]">{row.dept.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-[var(--ov-text-muted)]">{row.clusterLabel}</td>
                  <td className="py-3 px-3">
                    <span className={row.enabled ? 'text-[var(--ov-emerald)]' : 'text-[var(--ov-text-subtle)]'}>
                      {row.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono-tech tabular-nums text-[var(--ov-text)]">
                    {row.tasks}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-tech tabular-nums text-[var(--ov-emerald)]">
                    {row.completed}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-tech tabular-nums text-[var(--ov-danger)]">
                    {row.failed}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-tech tabular-nums text-[var(--ov-text-muted)]">
                    {row.avgSec > 0 ? `${row.avgSec}s` : '—'}
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenDepartment(row.dept.id)}
                      className="inline-flex items-center gap-1 text-[var(--ov-accent)] hover:underline cursor-pointer font-medium"
                    >
                      Open
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
