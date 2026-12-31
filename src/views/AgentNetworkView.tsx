import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Settings2, Power } from 'lucide-react';
import { DEPARTMENTS } from '../shared/departments';
import type { AgentConfigRecord, MissionRecord } from '../shared/types';
import { DeptIcon } from '../components/DeptIcon';
import { OV_EASE, OV_SPRING, SpotlightCard } from '../components/MotionSystem';

type FilterType = 'all' | 'active' | 'idle' | 'completed' | 'error';

export function AgentNetworkView({
  missions,
  agentConfigs,
  onOpenDepartment,
  onToggleEnabled,
}: {
  missions: MissionRecord[];
  agentConfigs: Record<string, AgentConfigRecord>;
  onOpenDepartment: (deptId: string) => void;
  onToggleEnabled: (deptId: string, enabled: boolean) => Promise<void>;
}) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [viewMode, setViewMode] = useState<'constellation' | 'grid'>('constellation');
  const [selectedId, setSelectedId] = useState<string>(DEPARTMENTS[0].id);

  // Derive real live status per department from missions
  const deptStatus = useMemo(() => {
    const map: Record<
      string,
      { status: FilterType; taskCount: number; lastTask?: string; failedCount: number }
    > = {};
    for (const d of DEPARTMENTS) {
      map[d.id] = { status: 'idle', taskCount: 0, failedCount: 0 };
    }
    for (const m of missions) {
      for (const t of m.tasks ?? []) {
        const entry = map[t.departmentId];
        if (!entry) continue;
        entry.taskCount++;
        if (!entry.lastTask) entry.lastTask = t.title;
        if (t.status === 'running') entry.status = 'active';
        else if (t.status === 'failed') {
          entry.failedCount++;
          if (entry.status !== 'active') entry.status = 'error';
        } else if (t.status === 'completed' && entry.status === 'idle') {
          entry.status = 'completed';
        }
      }
    }
    return map;
  }, [missions]);

  const filteredDepts = useMemo(() => {
    if (filter === 'all') return DEPARTMENTS;
    return DEPARTMENTS.filter((d) => deptStatus[d.id]?.status === filter);
  }, [filter, deptStatus]);

  const selectedDept = DEPARTMENTS.find((d) => d.id === selectedId) ?? DEPARTMENTS[0];
  const selectedStat = deptStatus[selectedDept.id];
  const selectedEnabled = agentConfigs[selectedDept.id]?.enabled !== false;

  // Dual-ring constellation layout around (420, 310)
  const cx = 420;
  const cy = 310;
  const nodePositions = useMemo(() => {
    return DEPARTMENTS.map((dept, i) => {
      const inner = i < 6;
      const ringCount = inner ? 6 : 9;
      const idxInRing = inner ? i : i - 6;
      const angle = (idxInRing / ringCount) * Math.PI * 2 - Math.PI / 2;
      const rx = inner ? 158 : 292;
      const ry = inner ? 128 : 228;
      return {
        dept,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      };
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
            Agent Network
          </h1>
          <p className="text-sm text-[var(--ov-text-muted)] mt-1">
            15 specialized AI departments connected around the central ORVENTRA intelligence core.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
            {(['all', 'active', 'idle', 'completed', 'error'] as FilterType[]).map((f) => {
              const active = filter === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer transition-colors ${
                    active
                      ? 'text-[var(--ov-accent)]'
                      : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="agentFilterPill"
                      transition={OV_SPRING}
                      className="absolute inset-0 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border-strong)]/50"
                    />
                  )}
                  <span className="relative z-10">{f}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center p-1 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)]">
            {(['constellation', 'grid'] as const).map((mode) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    active ? 'text-[var(--ov-text)]' : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="agentViewPill"
                      transition={OV_SPRING}
                      className="absolute inset-0 rounded-lg bg-[var(--ov-surface-elevated)]"
                    />
                  )}
                  <span className="relative z-10">{mode === 'constellation' ? 'Network' : 'Directory'}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {viewMode === 'constellation' ? (
        <div className="grid xl:grid-cols-12 gap-6 items-start">
          {/* Interactive Constellation SVG */}
          <div className="xl:col-span-8 ov-panel rounded-3xl p-4 sm:p-6 overflow-x-auto bg-gradient-to-br from-[#04060B] via-[#070E10] to-[#04060B]">
            <svg viewBox="0 0 840 620" className="w-full min-w-[640px] h-auto select-none">
              <defs>
                <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
                  <stop offset="48%" stopColor="#438DFF" stopOpacity="0.09" />
                  <stop offset="100%" stopColor="#04060B" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Orbital guide ellipses */}
              <ellipse cx={cx} cy={cy} rx="158" ry="128" fill="none" stroke="rgba(148, 179, 235,0.09)" strokeDasharray="4 6" />
              <ellipse cx={cx} cy={cy} rx="292" ry="228" fill="none" stroke="rgba(148, 179, 235,0.07)" strokeDasharray="4 6" />
              <circle cx={cx} cy={cy} r="152" fill="url(#coreGlow)" />

              {/* Connections from Core to all 15 Departments */}
              {nodePositions.map(({ dept, x, y }) => {
                const st = deptStatus[dept.id];
                const isSelected = selectedId === dept.id;
                const isMatch = filter === 'all' || st?.status === filter;
                const isActive = st?.status === 'active';
                return (
                  <g key={`link_${dept.id}`}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={x}
                      y2={y}
                      stroke={isSelected || isActive ? dept.accentHex : 'rgba(130,145,165,0.22)'}
                      strokeWidth={isSelected ? 2 : isActive ? 1.8 : 1}
                      strokeDasharray={isActive ? '6 4' : undefined}
                      opacity={isMatch ? (isSelected ? 0.9 : 0.55) : 0.12}
                    >
                      {isActive && (
                        <animate
                          attributeName="stroke-dashoffset"
                          from="20"
                          to="0"
                          dur="1s"
                          repeatCount="indefinite"
                        />
                      )}
                    </line>
                  </g>
                );
              })}

              {/* Center Core Node with Pulsing Halo */}
              <g>
                <motion.circle
                  cx={cx}
                  cy={cy}
                  r="64"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="1"
                  animate={{ r: [56, 78, 56], opacity: [0.42, 0.08, 0.42] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                />
                <circle cx={cx} cy={cy} r="52" fill="#0C1220" stroke="#38BDF8" strokeWidth="1.8" />
                <circle cx={cx} cy={cy} r="38" fill="none" stroke="#438DFF" strokeWidth="1" opacity="0.5" />
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  fill="#F2F7F6"
                  fontSize="12"
                  fontWeight="600"
                  letterSpacing="2"
                  fontFamily="Space Grotesk, sans-serif"
                >
                  ORVENTRA
                </text>
                <text
                  x={cx}
                  y={cy + 14}
                  textAnchor="middle"
                  fill="#38BDF8"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                >
                  AI CORE
                </text>
              </g>

              {/* 15 Department Nodes */}
              {nodePositions.map(({ dept, x, y }) => {
                const st = deptStatus[dept.id];
                const enabled = agentConfigs[dept.id]?.enabled !== false;
                const isSelected = selectedId === dept.id;
                const isMatch = filter === 'all' || st?.status === filter;

                return (
                  <g
                    key={dept.id}
                    transform={`translate(${x}, ${y})`}
                    onClick={() => setSelectedId(dept.id)}
                    className="cursor-pointer"
                    opacity={isMatch ? 1 : 0.25}
                  >
                    <rect
                      x="-58"
                      y="-24"
                      width="116"
                      height="48"
                      rx="12"
                      fill={isSelected ? '#111A2E' : '#0C1220'}
                      stroke={isSelected ? '#38BDF8' : enabled ? 'rgba(148, 179, 235,0.16)' : 'rgba(148, 179, 235,0.06)'}
                      strokeWidth={isSelected ? 1.8 : 1}
                    />
                    <text
                      x="0"
                      y="-4"
                      textAnchor="middle"
                      fill={enabled ? '#F2F7F6' : '#64748B'}
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="DM Sans, sans-serif"
                    >
                      {dept.shortName}
                    </text>
                    <text
                      x="0"
                      y="12"
                      textAnchor="middle"
                      fill={enabled ? (st.status === 'error' ? '#FB7185' : st.status === 'active' ? '#22E6FF' : '#94A3B8') : '#64748B'}
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {dept.number} · {enabled ? (st.status === 'active' ? 'WORKING' : st.status.toUpperCase()) : 'DISABLED'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Department Inspector */}
          <motion.aside
            key={selectedDept.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="xl:col-span-4 ov-panel rounded-3xl p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)]"
                  style={{ color: selectedDept.accentHex }}
                >
                  <DeptIcon name={selectedDept.iconName} className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-mono-tech text-[var(--ov-text-muted)]">
                    Department {selectedDept.number}
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[var(--ov-text)]">
                    {selectedDept.name}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onToggleEnabled(selectedDept.id, !selectedEnabled)}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  selectedEnabled
                    ? 'border-[var(--ov-emerald)]/40 text-[var(--ov-emerald)] bg-[var(--ov-emerald)]/10'
                    : 'border-[var(--ov-border)] text-[var(--ov-text-muted)]'
                }`}
                title={selectedEnabled ? 'Disable in orchestrator' : 'Enable in orchestrator'}
              >
                <Power className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[var(--ov-text-muted)] leading-relaxed">
              {selectedDept.description}
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--ov-border)]">
              <div>
                <div className="text-[11px] text-[var(--ov-text-muted)]">Status</div>
                <div className="text-sm font-medium text-[var(--ov-text)] capitalize mt-0.5">
                  {selectedEnabled ? selectedStat.status : 'Disabled'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--ov-text-muted)]">Assigned Tasks</div>
                <div className="text-sm font-medium text-[var(--ov-text)] tabular-nums mt-0.5">
                  {selectedStat.taskCount}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[var(--ov-text-muted)] mb-2">
                Core Capabilities
              </div>
              <ul className="space-y-1.5 text-xs text-[var(--ov-text)]/90">
                {selectedDept.capabilities.map((cap) => (
                  <li key={cap} className="flex items-center gap-2">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: selectedDept.accentHex }}
                    />
                    {cap}
                  </li>
                ))}
              </ul>
            </div>

            {selectedStat.lastTask && (
              <div className="p-3 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs">
                <div className="text-[var(--ov-text-muted)]">Most Recent Assignment</div>
                <div className="text-[var(--ov-text)] mt-1">{selectedStat.lastTask}</div>
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenDepartment(selectedDept.id)}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#6366F1] text-[#04060B] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:brightness-105 cursor-pointer ov-glow-mint"
            >
              <Settings2 className="w-4 h-4" />
              Open Department Workspace
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.aside>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDepts.map((dept, i) => {
            const st = deptStatus[dept.id];
            const enabled = agentConfigs[dept.id]?.enabled !== false;
            return (
              <motion.div
                key={dept.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: i * 0.03, ease: OV_EASE }}
              >
                <SpotlightCard
                  maxTilt={5}
                  glowColor={`${dept.accentHex}20`}
                  borderGlow={`${dept.accentHex}88`}
                  className="group h-full ov-panel rounded-2xl p-5 flex flex-col justify-between gap-4 ov-panel-interactive"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
                        style={{ color: dept.accentHex }}
                      >
                        <DeptIcon name={dept.iconName} className="w-5 h-5" />
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech text-[var(--ov-text-muted)]">
                        {enabled && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${st.status === 'active' ? 'animate-pulse' : ''}`}
                            style={{ backgroundColor: st.status === 'error' ? '#FB7185' : dept.accentHex }}
                            aria-hidden="true"
                          />
                        )}
                        {dept.number} · {enabled ? st.status : 'disabled'}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[var(--ov-text)] mt-3">
                      {dept.name}
                    </h3>
                    <p className="text-xs text-[var(--ov-text-muted)] mt-1 leading-relaxed">
                      {dept.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--ov-border)]">
                    <span className="text-xs text-[var(--ov-text-muted)] tabular-nums">
                      {st.taskCount} tasks executed
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenDepartment(dept.id)}
                      className="text-xs font-medium text-[var(--ov-accent)] inline-flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      Open Workspace
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
