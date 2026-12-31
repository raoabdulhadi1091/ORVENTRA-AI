import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Search,
  X,
} from 'lucide-react';
import { DEPARTMENT_MAP } from '../shared/departments';
import type { MissionRecord } from '../shared/types';
import type { OpsSummaryMetrics } from '../lib/agentOpsMetrics';
import { downloadJson } from '../lib/exportUtils';
import { formatRelativeTime } from '../lib/firestoreStore';

function EmptyOpsState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="p-10 rounded-xl bg-[var(--ov-surface)] border border-dashed border-[var(--ov-border)] text-center">
      <div className="text-sm font-medium text-[var(--ov-text)]">{title}</div>
      <p className="text-xs text-[var(--ov-text-muted)] mt-1 max-w-md mx-auto">{detail}</p>
    </div>
  );
}

export function AgentCommunicationView({
  missions,
  metrics,
  onOpenMission,
}: {
  missions: MissionRecord[];
  metrics: OpsSummaryMetrics;
  onOpenMission: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'active' | 'failed' | 'pending'>('all');
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(null);

  const transfers = useMemo(() => {
    const rows: Array<{
      id: string;
      missionId: string;
      missionTitle: string;
      from: string;
      to: string;
      taskId: string;
      taskTitle: string;
      taskDescription: string;
      outputExcerpt?: string;
      error?: string;
      status: string;
      durationMs?: number;
    }> = [];

    for (const m of missions) {
      const taskMap = new Map((m.tasks ?? []).map((t) => [t.id, t]));
      for (const t of m.tasks ?? []) {
        const deps = (t.dependsOn ?? []).filter((d) => taskMap.has(d));
        const senders = deps.length > 0 ? deps.map((d) => taskMap.get(d)!.departmentId) : ['command'];
        for (const from of senders) {
          if (from === t.departmentId) continue;
          rows.push({
            id: `${m.id}_${from}_${t.id}`,
            missionId: m.id,
            missionTitle: m.title,
            from,
            to: t.departmentId,
            taskId: t.id,
            taskTitle: t.title,
            taskDescription: t.description || '',
            outputExcerpt: t.output ? t.output.slice(0, 600) : undefined,
            error: t.error,
            status: t.status,
            durationMs: t.durationMs,
          });
        }
      }
    }
    return rows;
  }, [missions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transfers.filter((r) => {
      if (statusFilter !== 'all') {
        const mapped = r.status === 'running' ? 'active' : r.status;
        if (mapped !== statusFilter) return false;
      }
      if (!q) return true;
      return (
        r.taskTitle.toLowerCase().includes(q) ||
        r.missionTitle.toLowerCase().includes(q) ||
        r.from.toLowerCase().includes(q) ||
        r.to.toLowerCase().includes(q)
      );
    });
  }, [transfers, query, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">
            Agent Communication
          </h1>
          <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
            Sender-to-receiver task hand-offs extracted directly from mission dependency graphs.
          </p>
        </div>
        <div className="font-mono-tech text-[11px] text-[var(--ov-accent)] tabular-nums">
          {transfers.length} hand-offs · {metrics.handoffEdges.length} active routes
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-[var(--ov-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sender, receiver, task..."
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
          />
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)]">
          {(['all', 'completed', 'active', 'pending', 'failed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded font-mono-tech text-[10px] uppercase cursor-pointer ${
                statusFilter === st
                  ? 'bg-[var(--ov-surface-elevated)] text-[var(--ov-accent)]'
                  : 'text-[var(--ov-text-muted)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyOpsState
          title="No hand-off messages recorded"
          detail="Run a multi-agent mission in Orchestration to record real sender-to-receiver agent transfers and dependency routes."
        />
      ) : (
        <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] overflow-x-auto">
          <table className="w-full text-left font-mono-tech text-[11px]">
            <thead className="border-b border-[var(--ov-border)] text-[10px] uppercase text-[var(--ov-text-subtle)]">
              <tr>
                <th className="py-2.5 px-3">Route</th>
                <th className="py-2.5 px-3">Task Transfer</th>
                <th className="py-2.5 px-3">Mission</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ov-border)]">
              {filtered.slice(0, 80).map((row) => {
                const fromD = DEPARTMENT_MAP[row.from];
                const toD = DEPARTMENT_MAP[row.to];
                const isSelected = selectedTransferId === row.id;
                return (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedTransferId(isSelected ? null : row.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[var(--ov-accent)]/10' : 'hover:bg-[var(--ov-surface-elevated)]/50'
                    }`}
                  >
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span style={{ color: fromD?.accentHex || '#22D3EE' }}>
                          {fromD?.shortName || row.from}
                        </span>
                        <ArrowRight className="w-3 h-3 text-[var(--ov-text-subtle)]" />
                        <span style={{ color: toD?.accentHex || '#38BDF8' }}>
                          {toD?.shortName || row.to}
                        </span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-sans text-xs text-[var(--ov-text)] max-w-[280px] truncate">
                      {row.taskTitle}
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenMission(row.missionId);
                        }}
                        className="text-[var(--ov-text-muted)] hover:text-[var(--ov-accent)] hover:underline truncate max-w-[180px] block cursor-pointer"
                      >
                        {row.missionTitle}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 uppercase text-[10px]">
                      <span
                        className={
                          row.status === 'completed'
                            ? 'text-[#34D399]'
                            : row.status === 'failed'
                              ? 'text-[#FB7185]'
                              : row.status === 'running'
                                ? 'text-[#22D3EE]'
                                : 'text-[var(--ov-text-muted)]'
                        }
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[var(--ov-text-muted)]">
                      {row.durationMs ? `${(row.durationMs / 1000).toFixed(1)}s` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(() => {
        const selected = filtered.find((r) => r.id === selectedTransferId);
        if (!selected) return null;
        return (
          <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border-strong)] p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono-tech text-[10px] uppercase text-[var(--ov-accent)]">
                  Hand-off Detail · {selected.from} → {selected.to} · {selected.status}
                </div>
                <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mt-0.5">
                  {selected.taskTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTransferId(null)}
                className="p-1 text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {selected.taskDescription && (
              <p className="text-xs text-[var(--ov-text-muted)] leading-relaxed">
                {selected.taskDescription}
              </p>
            )}
            {selected.error && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                {selected.error}
              </div>
            )}
            {selected.outputExcerpt && (
              <div className="p-3 rounded-lg bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]/90 whitespace-pre-wrap max-h-48 overflow-y-auto ov-scrollbar">
                {selected.outputExcerpt}
              </div>
            )}
            <div className="flex items-center justify-between text-[11px] font-mono-tech text-[var(--ov-text-subtle)] pt-1">
              <span>Latency: {selected.durationMs ? `${(selected.durationMs / 1000).toFixed(2)}s` : 'Pending / N/A'}</span>
              <button
                type="button"
                onClick={() => onOpenMission(selected.missionId)}
                className="text-[var(--ov-accent)] hover:underline cursor-pointer"
              >
                Inspect Full Mission →
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export function SessionReplayView({
  missions,
  onOpenMission,
}: {
  missions: MissionRecord[];
  onOpenMission: (id: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(missions[0]?.id || '');
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [errorsOnly, setErrorsOnly] = useState(false);

  const mission = useMemo(
    () => missions.find((m) => m.id === selectedId) || missions[0] || null,
    [missions, selectedId]
  );

  const timeline = useMemo(() => {
    if (!mission) return [];
    const events: Array<{
      id: string;
      kind: 'log' | 'task';
      title: string;
      detail: string;
      actor: string;
      status: string;
      timestamp?: string;
    }> = [];
    for (const log of mission.logs ?? []) {
      events.push({
        id: `log_${log.id}`,
        kind: 'log',
        title: log.actor,
        detail: log.message,
        actor: log.actor,
        status: log.level,
        timestamp: log.timestamp,
      });
    }
    for (const t of mission.tasks ?? []) {
      events.push({
        id: `task_${t.id}`,
        kind: 'task',
        title: t.title,
        detail: t.output ? t.output.slice(0, 600) : t.description,
        actor: DEPARTMENT_MAP[t.departmentId]?.shortName || t.departmentId,
        status: t.status,
      });
    }
    if (errorsOnly) {
      return events.filter((e) => e.status === 'error' || e.status === 'failed' || e.status === 'warning');
    }
    return events;
  }, [mission, errorsOnly]);

  useEffect(() => {
    if (!playing || timeline.length === 0) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= timeline.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 950);
    return () => clearInterval(timer);
  }, [playing, timeline.length]);

  useEffect(() => {
    setStepIdx(0);
    setPlaying(false);
  }, [selectedId, errorsOnly]);

  if (missions.length === 0 || !mission) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Session Replay</h1>
        <EmptyOpsState
          title="No recorded mission sessions yet"
          detail="Complete or run a mission in Orchestration to replay every log event and stage transition step-by-step."
        />
      </div>
    );
  }

  const currentEvent = timeline[stepIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-[var(--ov-text)]">Session Replay</h1>
          <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
            Step through saved mission logs, agent transitions, and outputs in chronological order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ov-text-muted)] px-2.5 h-9 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={errorsOnly}
              onChange={(e) => setErrorsOnly(e.target.checked)}
              className="accent-[#FB7185]"
            />
            Errors/Warnings Only
          </label>
          <button
            type="button"
            onClick={() =>
              downloadJson(
                {
                  missionId: mission.id,
                  title: mission.title,
                  status: mission.status,
                  exportedAt: new Date().toISOString(),
                  timeline,
                },
                `session-${mission.id}`
              )
            }
            className="h-9 px-3 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] hover:border-[var(--ov-accent)] text-xs text-[var(--ov-text)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <select
            value={mission.id}
            onChange={(e) => setSelectedId(e.target.value)}
            className="h-9 px-3 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] max-w-xs"
          >
            {missions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title} ({m.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="p-3.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="h-8 w-8 rounded border border-[var(--ov-border)] flex items-center justify-center text-[var(--ov-text)] hover:border-[var(--ov-accent)] cursor-pointer"
            aria-label="Previous event"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            disabled={timeline.length === 0}
            className="h-8 px-3 rounded bg-gradient-to-r from-[#22D3EE] to-[#6366F1] text-[#04060B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.min(Math.max(0, timeline.length - 1), i + 1))}
            className="h-8 w-8 rounded border border-[var(--ov-border)] flex items-center justify-center text-[var(--ov-text)] hover:border-[var(--ov-accent)] cursor-pointer"
            aria-label="Next event"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx(0);
            }}
            className="h-8 w-8 rounded border border-[var(--ov-border)] flex items-center justify-center text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] cursor-pointer"
            aria-label="Reset replay"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, timeline.length - 1)}
          value={stepIdx}
          onChange={(e) => setStepIdx(Number(e.target.value))}
          className="flex-1 min-w-[140px] accent-[#22D3EE]"
        />

        <span className="font-mono-tech text-[11px] text-[var(--ov-accent)] tabular-nums">
          {timeline.length > 0 ? `${stepIdx + 1} / ${timeline.length}` : '0 / 0'}
        </span>
        <button
          type="button"
          onClick={() => onOpenMission(mission.id)}
          className="font-mono-tech text-[10px] text-[var(--ov-text-muted)] hover:text-[var(--ov-accent)] cursor-pointer"
        >
          Open Mission →
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-3 max-h-[420px] overflow-y-auto ov-scrollbar space-y-1.5 font-mono-tech text-[10px]">
          <div className="text-[9px] uppercase text-[var(--ov-text-subtle)] px-1 pb-1">
            Recorded Events · {formatRelativeTime(mission.updatedAt)}
          </div>
          {timeline.map((ev, idx) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`w-full text-left p-2 rounded border transition-colors cursor-pointer ${
                idx === stepIdx
                  ? 'bg-[#22D3EE]/12 border-[#22D3EE]/50 text-[var(--ov-text)]'
                  : idx < stepIdx
                    ? 'bg-[var(--ov-bg-secondary)] border-[var(--ov-border)] text-[var(--ov-text-muted)]'
                    : 'border-transparent text-[var(--ov-text-subtle)] hover:bg-[var(--ov-bg-secondary)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">{ev.actor}</span>
                <span className="uppercase text-[9px] shrink-0">{ev.status}</span>
              </div>
              <div className="font-sans text-[11px] truncate mt-0.5">{ev.title}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-5 space-y-3">
          {currentEvent ? (
            <>
              <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px] uppercase">
                <span className="text-[var(--ov-accent)]">
                  {currentEvent.kind} · {currentEvent.actor}
                </span>
                <span className="text-[var(--ov-text-muted)]">
                  {currentEvent.timestamp || currentEvent.status}
                </span>
              </div>
              <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
                {currentEvent.title}
              </h2>
              <div className="p-3.5 rounded-lg bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]/90 whitespace-pre-wrap leading-relaxed max-h-[300px] overflow-y-auto ov-scrollbar">
                {currentEvent.detail}
              </div>
            </>
          ) : (
            <div className="text-xs text-[var(--ov-text-muted)]">No events recorded for this mission.</div>
          )}
        </div>
      </div>
    </div>
  );
}
