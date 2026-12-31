import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Orbit,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
  AlertCircle,
} from 'lucide-react';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../shared/departments';
import type { MissionRecord, NavSection, ServerHealthResponse } from '../shared/types';
import type { OpsSummaryMetrics } from '../lib/agentOpsMetrics';
import { formatRelativeTime } from '../lib/firestoreStore';
import { DeptIcon } from '../components/DeptIcon';
import { CountUpMetric, OV_EASE, SpotlightCard, StaggerGrid, StaggerItem } from '../components/MotionSystem';

function RingGauge({
  value,
  color,
  label,
  sublabel,
}: {
  value: number;
  color: string;
  label: string;
  sublabel: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const r = 34;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-[84px] h-[84px] shrink-0">
        <svg viewBox="0 0 84 84" className="w-full h-full -rotate-90">
          <circle cx="42" cy="42" r={r} fill="none" stroke="var(--ov-track)" strokeWidth="6.5" />
          <motion.circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: OV_EASE }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-mono-tech text-[15px] font-semibold text-[var(--ov-text)] tabular-nums">
            <CountUpMetric value={clamped} suffix="%" />
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium text-[var(--ov-text)] truncate">{label}</div>
        <div className="text-xs text-[var(--ov-text-muted)] mt-1 tabular-nums">{sublabel}</div>
      </div>
    </div>
  );
}

const CX = 360;
const CY = 215;

export function OverviewView({
  missions,
  metrics,
  health,
  liveActiveDeptIds,
  userName,
  onNavigate,
  onOpenDepartment,
  onOpenMission,
  onOpenSearch,
}: {
  missions: MissionRecord[];
  metrics: OpsSummaryMetrics;
  health: ServerHealthResponse | null;
  liveActiveDeptIds: string[];
  userName: string;
  onNavigate: (section: NavSection) => void;
  onOpenDepartment: (deptId: string) => void;
  onOpenMission: (missionId: string) => void;
  onOpenSearch: () => void;
}) {
  const [filterQuery, setFilterQuery] = useState('');
  const [zoom, setZoom] = useState(1);
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);

  const enabledAgents = DEPARTMENTS.filter((d) => metrics.agentMetrics[d.id]?.enabled !== false);
  const engagedAgentsCount = DEPARTMENTS.filter(
    (d) => (metrics.agentMetrics[d.id]?.totalTasks ?? 0) > 0
  ).length;
  const utilizationPct = Math.round((enabledAgents.length / DEPARTMENTS.length) * 100);

  const scoredMissions = missions.filter((m) => typeof m.qualityScore === 'number');
  const avgQualityScore =
    scoredMissions.length > 0
      ? Math.round(
          scoredMissions.reduce((sum, m) => sum + (m.qualityScore || 0), 0) / scoredMissions.length
        )
      : null;
  const overallPerformancePct =
    avgQualityScore !== null
      ? avgQualityScore
      : metrics.totalTasks > 0
        ? Math.round((metrics.completedTasks / metrics.totalTasks) * 100)
        : 0;

  const taskCompletionPct =
    metrics.totalTasks > 0 ? Math.round((metrics.completedTasks / metrics.totalTasks) * 100) : 0;

  const citationCount = missions.reduce(
    (acc, m) => acc + (m.tasks ?? []).reduce((s, t) => s + (t.sources?.length || 0), 0),
    0
  );
  const groundingPct =
    missions.length > 0
      ? Math.round(
          (missions.filter((m) => (m.tasks ?? []).some((t) => (t.sources?.length || 0) > 0)).length /
            missions.length) *
            100
        )
      : 0;

  const orbitalNodes = useMemo(() => {
    const inner = ['command', 'research', 'engineering', 'data', 'business', 'quality'];
    const outer = DEPARTMENTS.filter((d) => !inner.includes(d.id)).map((d) => d.id);
    const items: Array<{ id: string; x: number; y: number; r: number }> = [
      { id: 'command', x: CX, y: CY, r: 35 },
    ];
    inner.slice(1).forEach((id, i) => {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      items.push({ id, x: CX + Math.cos(angle) * 124, y: CY + Math.sin(angle) * 98, r: 21 });
    });
    outer.forEach((id, i) => {
      const angle = (i / outer.length) * Math.PI * 2 - Math.PI / 2 + Math.PI / 9;
      items.push({ id, x: CX + Math.cos(angle) * 246, y: CY + Math.sin(angle) * 158, r: 17 });
    });
    return items;
  }, []);

  const nodeMap = useMemo(() => {
    const map: Record<string, { id: string; x: number; y: number; r: number }> = {};
    for (const n of orbitalNodes) map[n.id] = n;
    return map;
  }, [orbitalNodes]);

  const rankedAgents = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return DEPARTMENTS.map((d) => metrics.agentMetrics[d.id])
      .filter(Boolean)
      .filter((a) => !q || a.name.toLowerCase().includes(q) || a.shortName.toLowerCase().includes(q))
      .sort((a, b) => b.totalTasks - a.totalTasks || Number(b.enabled) - Number(a.enabled));
  }, [metrics.agentMetrics, filterQuery]);

  const filteredMissions = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return missions.filter(
      (m) => !q || m.title.toLowerCase().includes(q) || m.status.toLowerCase().includes(q)
    );
  }, [missions, filterQuery]);

  const activeNode = selectedDeptId ? metrics.agentMetrics[selectedDeptId] : null;
  const activeDept = selectedDeptId ? DEPARTMENT_MAP[selectedDeptId] : null;

  return (
    <div className="space-y-5">
      {/* Main Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-[var(--ov-text)] tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-[var(--ov-text-muted)] mt-0.5">
            Real-time multi-agent orchestration, autonomous scores, and telemetry overview.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-[260px]">
            <Search className="w-4 h-4 text-[var(--ov-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filter agents or missions..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--ov-surface)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] placeholder:text-[var(--ov-text-subtle)] ov-input-glow"
            />
          </div>
          <button
            type="button"
            onClick={onOpenSearch}
            className="hidden sm:inline-flex h-9 px-3 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-xs text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] hover:border-[var(--ov-border-strong)] transition-colors items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <span>{userName.split(' ')[0]}</span>
            <span aria-hidden="true">·</span>
            <span className={health?.geminiConfigured ? 'text-[var(--ov-emerald)]' : 'text-[var(--ov-warning)]'}>
              {health?.geminiConfigured ? 'Ready' : 'Setup'}
            </span>
          </button>
        </div>
      </div>

      {/* Top KPI Row with Staggered Choreographed Entrance */}
      <StaggerGrid stagger={0.07} delay={0.05} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StaggerItem>
          <SpotlightCard maxTilt={3.5} className="h-full rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-5 ov-panel-interactive">
            <div className="text-xs font-medium text-[var(--ov-text-muted)] mb-3">
              Agent Utilization
            </div>
            <RingGauge
              value={utilizationPct}
              color="var(--ov-accent)"
              label={`${enabledAgents.length} / ${DEPARTMENTS.length} Enabled`}
              sublabel={`${engagedAgentsCount} active in history`}
            />
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard
            maxTilt={3.5}
            glowColor="rgba(125,217,154, 0.08)"
            borderGlow="rgba(125,217,154, 0.34)"
            className="h-full rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-5 ov-panel-interactive"
          >
            <div className="text-xs font-medium text-[var(--ov-text-muted)] mb-3">
              Overall Performance
            </div>
            <RingGauge
              value={overallPerformancePct}
              color="var(--ov-emerald)"
              label={avgQualityScore !== null ? 'Verifier Score' : 'Task Reliability'}
              sublabel={
                scoredMissions.length > 0
                  ? `Avg across ${scoredMissions.length} missions`
                  : `${metrics.completedTasks} settled tasks`
              }
            />
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard
            maxTilt={3.5}
            glowColor="rgba(168,85,247, 0.08)"
            borderGlow="rgba(168,85,247, 0.34)"
            className="h-full rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-5 ov-panel-interactive flex flex-col justify-between"
          >
            <div className="text-xs font-medium text-[var(--ov-text-muted)] mb-3">
              Autonomous Scores
            </div>
            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Task Success', pct: taskCompletionPct, color: 'var(--ov-accent)' },
                {
                  label: 'Citation Grounding',
                  pct: groundingPct,
                  color: 'var(--ov-blue)',
                  hint: `${citationCount} refs`,
                },
                { label: 'Token Budget Used', pct: metrics.tokenUsagePct, color: 'var(--ov-emerald)' },
              ].map((bar, idx) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--ov-text-muted)]">{bar.label}</span>
                    <span className="font-mono-tech text-[var(--ov-text)] font-medium tabular-nums">
                      {bar.pct}%{bar.hint ? ` · ${bar.hint}` : ''}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--ov-track)] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${bar.pct}%` }}
                      transition={{ duration: 0.9, delay: 0.16 + idx * 0.1, ease: OV_EASE }}
                      className="relative h-full rounded-full ov-shimmer-bar overflow-hidden"
                      style={{ backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard
            maxTilt={3.5}
            glowColor="rgba(124,58,237, 0.08)"
            borderGlow="rgba(124,58,237, 0.34)"
            className="h-full rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-5 ov-panel-interactive"
          >
            <div className="text-xs font-medium text-[var(--ov-text-muted)] mb-3">
              Task Completion
            </div>
            <RingGauge
              value={taskCompletionPct}
              color="var(--ov-blue)"
              label={`${metrics.completedTasks} / ${metrics.totalTasks || 0} Done`}
              sublabel={`${metrics.failedTasks} failed · ${metrics.pendingApprovals} pending`}
            />
          </SpotlightCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Center Hero Visualization + Right Rail */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.56, delay: 0.24, ease: OV_EASE }}
        className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch"
      >
        {/* Center Hero Visualization Card */}
        <div className="xl:col-span-8 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] flex flex-col overflow-hidden min-h-[480px]">
          <div className="px-5 py-3.5 border-b border-[var(--ov-border)] flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[var(--ov-text)]">
                Agent Orchestration Telemetry
              </h2>
              <p className="text-xs text-[var(--ov-text-muted)] mt-0.5">
                Orbital network mapping live hand-offs across 15 specialized agents.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('command')}
              className="h-8 px-3.5 rounded-lg ov-accent-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Orbit className="w-3.5 h-3.5" />
              Launch Mission
            </button>
          </div>

          {/* Orbital SVG Canvas */}
          <div className="relative flex-1 bg-[var(--ov-canvas)] ov-ops-grid overflow-hidden flex items-center justify-center min-h-[360px]">
            <div
              className="ov-drift absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(124,58,237,0.16) 0%, rgba(168,85,247,0.08) 34%, transparent 66%)',
              }}
            />

            <svg
              viewBox="0 0 720 430"
              className="w-full h-full max-h-[440px] select-none transition-transform duration-150"
              style={{ transform: `scale(${zoom})` }}
            >
              {/* Orbital rings */}
              <ellipse
                cx={CX}
                cy={CY}
                rx="124"
                ry="98"
                fill="none"
                stroke="var(--ov-canvas-ring)"
                strokeDasharray="4 6"
              />
              <ellipse
                cx={CX}
                cy={CY}
                rx="246"
                ry="158"
                fill="none"
                stroke="var(--ov-canvas-ring-outer)"
                strokeDasharray="4 8"
              />

              {/* Real hand-off edges */}
              {metrics.handoffEdges.map((edge) => {
                const a = nodeMap[edge.from];
                const b = nodeMap[edge.to];
                if (!a || !b) return null;
                const isLive =
                  edge.status === 'active' ||
                  liveActiveDeptIds.includes(edge.from) ||
                  liveActiveDeptIds.includes(edge.to);
                const stroke = isLive
                  ? 'var(--ov-accent)'
                  : edge.status === 'failed'
                    ? 'var(--ov-danger)'
                    : 'var(--ov-canvas-ring)';
                return (
                  <g key={edge.id}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={stroke}
                      strokeWidth={isLive ? 1.8 : 1.1}
                      strokeDasharray={isLive ? '5 4' : undefined}
                    />
                    {isLive && (
                      <circle r="3" fill="var(--ov-accent-bright)">
                        <animateMotion
                          dur="2s"
                          repeatCount="indefinite"
                          path={`M ${a.x} ${a.y} L ${b.x} ${b.y}`}
                        />
                      </circle>
                    )}
                  </g>
                );
              })}

              {/* Circular Agent Nodes */}
              {orbitalNodes.map((n) => {
                const dept = DEPARTMENT_MAP[n.id];
                const ag = metrics.agentMetrics[n.id];
                const isHub = n.id === 'command';
                const isLive = liveActiveDeptIds.includes(n.id) || ag?.status === 'active';
                const isSelected = selectedDeptId === n.id;
                const ringColor = isHub
                  ? 'var(--ov-accent)'
                  : !ag?.enabled
                    ? 'var(--ov-text-subtle)'
                    : ag?.status === 'error'
                      ? 'var(--ov-danger)'
                      : isLive
                        ? 'var(--ov-emerald)'
                        : isSelected
                          ? 'var(--ov-accent-bright)'
                          : 'var(--ov-accent)';

                return (
                  <g
                    key={n.id}
                    transform={`translate(${n.x}, ${n.y})`}
                    onClick={() => setSelectedDeptId(isSelected ? null : n.id)}
                    className="cursor-pointer"
                  >
                    {(isHub || isLive || isSelected) && (
                      <circle
                        r={n.r + 7}
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="1"
                        opacity="0.38"
                      />
                    )}
                    <circle
                      r={n.r}
                      fill={isHub ? 'var(--ov-surface-elevated)' : 'var(--ov-surface)'}
                      stroke={ringColor}
                      strokeWidth={isHub || isSelected ? 2 : 1.25}
                      strokeOpacity={isHub || isLive || isSelected ? 1 : 0.65}
                    />
                    <text
                      y={3.5}
                      textAnchor="middle"
                      fill={isHub ? 'var(--ov-accent)' : 'var(--ov-text)'}
                      fontSize={isHub ? 9.5 : 7.5}
                      fontWeight={600}
                    >
                      {isHub ? 'ORV' : dept?.number || ''}
                    </text>
                    <text
                      y={n.r + 12.5}
                      textAnchor="middle"
                      fill="var(--ov-text-muted)"
                      fontSize={isHub ? 9.5 : 8}
                      fontWeight={500}
                    >
                      {isHub ? 'Orchestrator' : dept?.shortName || n.id}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Selected Agent Floating Card */}
            {activeNode && activeDept && (
              <div className="absolute top-3 right-3 w-[236px] rounded-xl bg-[var(--ov-surface)]/95 border border-[var(--ov-border-strong)] p-3.5 shadow-xl backdrop-blur-md">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--ov-accent)]/12 text-[var(--ov-accent)] flex items-center justify-center shrink-0">
                    <DeptIcon name={activeDept.iconName} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--ov-text)] truncate">
                      {activeDept.name}
                    </div>
                    <div className="text-[11px] text-[var(--ov-text-muted)] capitalize tabular-nums">
                      {activeNode.status} · {activeNode.totalTasks} tasks
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDepartment(activeDept.id)}
                  className="mt-3 w-full h-8 rounded-lg ov-accent-btn text-[11px] font-semibold cursor-pointer"
                >
                  Open Workspace
                </button>
              </div>
            )}
          </div>

          {/* Bottom Control / Status Bar */}
          <div className="px-5 py-2.5 border-t border-[var(--ov-border)] bg-[var(--ov-bg-secondary)] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-[var(--ov-text-muted)] tabular-nums">
              <span className="font-medium text-[var(--ov-text)]">
                {metrics.activeMissions > 0 ? `${metrics.activeMissions} running` : 'Ready'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{metrics.handoffEdges.length} routes</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tech">{metrics.totalTokens.toLocaleString()} est. tokens</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.1).toFixed(2))))}
                className="h-7 w-7 rounded-md bg-[var(--ov-surface)] border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] hover:border-[var(--ov-border-strong)] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                className="h-7 w-7 rounded-md bg-[var(--ov-surface)] border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] hover:border-[var(--ov-border-strong)] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setSelectedDeptId(null);
                }}
                className="h-7 px-2.5 rounded-md bg-[var(--ov-surface)] border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] hover:border-[var(--ov-border-strong)] inline-flex items-center gap-1 text-[11px] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Right Rail (2 Stacked Panels) */}
        <div className="xl:col-span-4 flex flex-col gap-4">
          <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] flex flex-col overflow-hidden flex-1">
            <div className="px-4 py-3 border-b border-[var(--ov-border)] flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[var(--ov-text)]">Top Agents</h2>
              <button
                type="button"
                onClick={() => onNavigate('network')}
                className="text-xs font-medium text-[var(--ov-accent)] hover:underline cursor-pointer"
              >
                View all
              </button>
            </div>

            <div className="divide-y divide-[var(--ov-border)] overflow-y-auto max-h-[240px] ov-scrollbar">
              {rankedAgents.slice(0, 6).map((ag) => {
                const dept = DEPARTMENT_MAP[ag.id];
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => onOpenDepartment(ag.id)}
                    className="group w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--ov-surface-elevated)] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] flex items-center justify-center text-[var(--ov-accent)] shrink-0 transition-transform duration-200 group-hover:scale-110">
                        <DeptIcon name={dept?.iconName || 'Orbit'} className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--ov-text)] truncate">
                          {ag.shortName}
                        </div>
                        <div className="text-[11px] text-[var(--ov-text-subtle)] capitalize">
                          {ag.enabled ? ag.status : 'disabled'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono-tech text-xs font-medium text-[var(--ov-text)] tabular-nums">
                        {ag.totalTasks}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--ov-text-subtle)] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[var(--ov-accent)]" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] flex flex-col overflow-hidden flex-1">
            <div className="px-4 py-3 border-b border-[var(--ov-border)] flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[var(--ov-text)]">Mission Queue</h2>
              <button
                type="button"
                onClick={() => onNavigate('replay')}
                className="text-xs font-medium text-[var(--ov-accent)] hover:underline cursor-pointer"
              >
                Replay
              </button>
            </div>

            {filteredMissions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-[var(--ov-text-muted)]">
                <span>No missions queued yet.</span>
                <button
                  type="button"
                  onClick={() => onNavigate('command')}
                  className="mt-2 font-medium text-[var(--ov-accent)] hover:underline cursor-pointer"
                >
                  Launch your first mission
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--ov-border)] overflow-y-auto max-h-[240px] ov-scrollbar">
                {filteredMissions.slice(0, 6).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onOpenMission(m.id)}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--ov-surface-elevated)] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] flex items-center justify-center shrink-0">
                        {m.status === 'completed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ov-emerald)]" />
                        ) : m.status === 'failed' ? (
                          <AlertCircle className="w-3.5 h-3.5 text-[var(--ov-danger)]" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-[var(--ov-accent)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--ov-text)] truncate">
                          {m.title}
                        </div>
                        <div className="text-[11px] text-[var(--ov-text-subtle)] capitalize">
                          {m.status.replace('_', ' ')} · {formatRelativeTime(m.updatedAt)}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tech text-xs font-medium text-[var(--ov-accent)] tabular-nums shrink-0">
                      {m.progress}%
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.section>
    </div>
  );
}
