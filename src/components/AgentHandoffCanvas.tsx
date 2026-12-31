import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Focus,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Scan,
  ScrollText,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DEPARTMENT_MAP } from '../shared/departments';
import type { NavSection, ServerHealthResponse } from '../shared/types';
import type { HandoffEdge, OpsSummaryMetrics } from '../lib/agentOpsMetrics';
import { DeptIcon } from './DeptIcon';

interface NodeLayout {
  id: string;
  label: string;
  x: number;
  y: number;
  r: number;
}

const NODE_LABELS: Record<string, string> = {
  command: 'ORCHESTRATOR',
  projects: 'PLANNER',
  research: 'RESEARCHER',
  engineering: 'CODER',
  data: 'DATA ANALYST',
  documents: 'DOCUMENT AGENT',
  business: 'BUSINESS ANALYST',
  finance: 'FINANCIAL ANALYST',
  vision: 'COMPUTER VISION',
  security: 'SECURITY AGENT',
  automation: 'AUTOMATION',
  opportunities: 'OPPORTUNITY',
  marketing: 'MARKETING',
  knowledge: 'KNOWLEDGE',
  quality: 'QUALITY VERIFIER',
};

const INNER_RING = ['research', 'projects', 'engineering', 'data', 'business', 'quality'];
const OUTER_RING = [
  'documents',
  'finance',
  'vision',
  'security',
  'automation',
  'opportunities',
  'marketing',
  'knowledge',
];

const CX = 480;
const CY = 290;

function computeCurvePath(a: NodeLayout, b: NodeLayout): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;
  const bend = Math.min(48, Math.max(16, dist * 0.14));
  const mx = (a.x + b.x) / 2 + nx * bend;
  const my = (a.y + b.y) / 2 + ny * bend;
  return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
}

export function AgentHandoffCanvas({
  metrics,
  health,
  liveActiveDeptIds = [],
  onToggleEnabled,
  onOpenDepartment,
  onNavigate,
  onFilterTerminalByAgent,
}: {
  metrics: OpsSummaryMetrics;
  health: ServerHealthResponse | null;
  liveActiveDeptIds?: string[];
  onToggleEnabled: (deptId: string, enabled: boolean) => Promise<void>;
  onOpenDepartment: (deptId: string) => void;
  onNavigate: (section: NavSection) => void;
  onFilterTerminalByAgent: (deptId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [focusMode, setFocusMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const nodes = useMemo<NodeLayout[]>(() => {
    const list: NodeLayout[] = [
      { id: 'command', label: NODE_LABELS.command, x: CX, y: CY, r: 36 },
    ];
    INNER_RING.forEach((id, i) => {
      const angle = (i / INNER_RING.length) * Math.PI * 2 - Math.PI / 2;
      list.push({
        id,
        label: NODE_LABELS[id] || id.toUpperCase(),
        x: CX + Math.cos(angle) * 165,
        y: CY + Math.sin(angle) * 132,
        r: 24,
      });
    });
    OUTER_RING.forEach((id, i) => {
      const angle = (i / OUTER_RING.length) * Math.PI * 2 - Math.PI / 2 + Math.PI / 8;
      list.push({
        id,
        label: NODE_LABELS[id] || id.toUpperCase(),
        x: CX + Math.cos(angle) * 332,
        y: CY + Math.sin(angle) * 224,
        r: 21,
      });
    });
    return list;
  }, []);

  const nodeMap = useMemo(() => {
    const map: Record<string, NodeLayout> = {};
    for (const n of nodes) map[n.id] = n;
    return map;
  }, [nodes]);

  const edges = useMemo<HandoffEdge[]>(() => {
    return metrics.handoffEdges.filter((e) => nodeMap[e.from] && nodeMap[e.to]);
  }, [metrics.handoffEdges, nodeMap]);

  const isStreaming = liveActiveDeptIds.length > 0 || metrics.activeMissions > 0;
  const selectedMetric = selectedId ? metrics.agentMetrics[selectedId] : null;
  const selectedDept = selectedId ? DEPARTMENT_MAP[selectedId] : null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, [data-node="true"]')) return;
    setDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: pan.x, oy: pan.y };
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setPan({
      x: dragStartRef.current.ox + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.oy + (e.clientY - dragStartRef.current.y),
    });
  };
  const handlePointerUp = () => setDragging(false);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      void containerRef.current.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      void document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col bg-[#040811] border border-[var(--ov-border)] rounded-xl overflow-hidden"
    >
      {/* Top Toolbar */}
      <div className="px-4 py-2.5 border-b border-[var(--ov-border)] bg-[var(--ov-surface)]/95 flex flex-wrap items-center justify-between gap-3 z-10">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-mono-tech text-xs font-semibold tracking-[0.12em] text-[var(--ov-text)] uppercase">
              Agent Hand-Off — Live
            </h2>
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[9px] uppercase text-[var(--ov-accent)]">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isStreaming ? 'bg-[#22D3EE] animate-pulse' : 'bg-[#34D399]'
                }`}
              />
              {isStreaming ? 'Active' : 'Standby'}
            </span>
          </div>
          <p className="text-[11px] text-[var(--ov-text-muted)] mt-0.5 truncate">
            Autonomous agent communication and task orchestration.
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setFocusMode((f) => !f)}
            className={`h-7 px-2.5 rounded border font-mono-tech text-[10px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
              focusMode
                ? 'border-[#22D3EE]/50 bg-[#22D3EE]/12 text-[#22D3EE]'
                : 'border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
            }`}
            title="Highlight active connections"
          >
            <Focus className="w-3 h-3" />
            <span className="hidden sm:inline">Focus</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            className="h-7 w-7 rounded border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] flex items-center justify-center cursor-pointer"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
            className="h-7 w-7 rounded border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] flex items-center justify-center cursor-pointer"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="h-7 w-7 rounded border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] flex items-center justify-center cursor-pointer"
            title="Fit network"
            aria-label="Fit network"
          >
            <Scan className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
              setSelectedId(null);
              setFocusMode(false);
            }}
            className="h-7 w-7 rounded border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] flex items-center justify-center cursor-pointer"
            title="Reset view"
            aria-label="Reset view"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="h-7 w-7 rounded border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] flex items-center justify-center cursor-pointer"
            title="Fullscreen"
            aria-label="Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Interactive Network Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            setZoom((z) =>
              Math.min(1.6, Math.max(0.65, Number((z + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2))))
            );
          }
        }}
        className={`relative w-full overflow-hidden ov-ops-grid select-none ${
          isFullscreen ? 'flex-1' : 'h-[470px] sm:h-[520px]'
        } ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <div
          className="absolute inset-0 flex items-center justify-center transition-transform duration-75"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <div className="relative w-[960px] h-[580px] shrink-0">
            {/* Curved Hand-Off SVG Layer */}
            <svg viewBox="0 0 960 580" className="absolute inset-0 w-full h-full pointer-events-none">
              <defs>
                <radialGradient id="opsCoreGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.24" />
                  <stop offset="55%" stopColor="#438DFF" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#040811" stopOpacity="0" />
                </radialGradient>
              </defs>

              <ellipse
                cx={CX}
                cy={CY}
                rx="165"
                ry="132"
                fill="none"
                stroke="rgba(34,211,238,0.11)"
                strokeDasharray="4 6"
              />
              <ellipse
                cx={CX}
                cy={CY}
                rx="332"
                ry="224"
                fill="none"
                stroke="rgba(56,189,248,0.09)"
                strokeDasharray="4 7"
              />
              <circle cx={CX} cy={CY} r="145" fill="url(#opsCoreGlow)" />

              {edges.map((edge) => {
                const a = nodeMap[edge.from];
                const b = nodeMap[edge.to];
                const pathD = computeCurvePath(a, b);
                const toDept = DEPARTMENT_MAP[edge.to];
                const isLive =
                  edge.status === 'active' ||
                  liveActiveDeptIds.includes(edge.to) ||
                  liveActiveDeptIds.includes(edge.from);
                const isHighlighted =
                  selectedId === edge.from || selectedId === edge.to;
                const dimmed =
                  (focusMode && !isLive && !isHighlighted) ||
                  (selectedId !== null && !isHighlighted);

                const strokeColor =
                  edge.status === 'failed'
                    ? '#FB7185'
                    : isLive || isHighlighted
                      ? toDept?.accentHex || '#22D3EE'
                      : 'rgba(143, 163, 189, 0.28)';

                return (
                  <g key={edge.id} opacity={dimmed ? 0.14 : isLive || isHighlighted ? 0.95 : 0.45}>
                    <path
                      id={`path_${edge.id}`}
                      d={pathD}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isLive || isHighlighted ? 1.8 : 1}
                      strokeDasharray={isLive ? '5 4' : undefined}
                    />
                    {(isLive || (isHighlighted && edge.count > 0)) && (
                      <circle r="3" fill={strokeColor}>
                        <animateMotion
                          dur={isLive ? '1.8s' : '3.2s'}
                          repeatCount="indefinite"
                          path={pathD}
                        />
                      </circle>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* 15 Interactive Circular Glowing Neon Nodes */}
            {nodes.map((node) => {
              const dept = DEPARTMENT_MAP[node.id];
              const m = metrics.agentMetrics[node.id];
              const enabled = m?.enabled !== false;
              const isSelected = selectedId === node.id;
              const isLive =
                liveActiveDeptIds.includes(node.id) || m?.status === 'active';
              const isError = m?.status === 'error';
              const color = !enabled
                ? '#475569'
                : isError
                  ? '#FB7185'
                  : dept?.accentHex || '#22D3EE';
              const connectedToSelected =
                selectedId === null ||
                isSelected ||
                edges.some(
                  (e) =>
                    (e.from === selectedId && e.to === node.id) ||
                    (e.to === selectedId && e.from === node.id)
                );

              return (
                <button
                  key={node.id}
                  data-node="true"
                  type="button"
                  onClick={() => setSelectedId(isSelected ? null : node.id)}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    transform: 'translate(-50%, -50%)',
                    opacity: focusMode && !isLive && !isSelected ? 0.3 : connectedToSelected ? 1 : 0.32,
                  }}
                  className="absolute flex flex-col items-center gap-1.5 cursor-pointer group transition-opacity"
                >
                  <div className="relative flex items-center justify-center">
                    {isLive && (
                      <span
                        className="absolute rounded-full animate-ping"
                        style={{
                          width: node.r * 2 + 14,
                          height: node.r * 2 + 14,
                          border: `1px solid ${color}`,
                          opacity: 0.4,
                        }}
                      />
                    )}
                    <div
                      className="rounded-full flex items-center justify-center bg-[#060C18]/90 transition-transform group-hover:scale-105"
                      style={{
                        width: node.r * 2,
                        height: node.r * 2,
                        border: `${isSelected ? 2 : 1.5}px solid ${color}`,
                        boxShadow: isSelected || isLive
                          ? `0 0 22px -2px ${color}80, inset 0 0 12px -4px ${color}40`
                          : `0 0 12px -4px ${color}55`,
                        color,
                      }}
                    >
                      <DeptIcon
                        name={dept?.iconName || 'Orbit'}
                        className={node.id === 'command' ? 'w-6 h-6' : 'w-4 h-4'}
                      />
                    </div>
                  </div>

                  <span className="font-mono-tech text-[9px] tracking-[0.06em] whitespace-nowrap px-1.5 py-0.5 rounded bg-[#040811]/85 text-[#E6EEF8]">
                    {node.label}
                  </span>
                  {enabled && (isLive || isError || (m && m.totalTasks > 0)) && (
                    <span
                      className="font-mono-tech text-[8px] -mt-1 tabular-nums"
                      style={{ color }}
                    >
                      {isLive ? 'WORKING' : isError ? 'ERROR' : `${m.totalTasks} tasks`}
                    </span>
                  )}
                  {!enabled && (
                    <span className="font-mono-tech text-[8px] -mt-1 text-[#64748B]">
                      DISABLED
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Canvas Hint */}
        <div className="pointer-events-none absolute bottom-2.5 left-3 font-mono-tech text-[9px] text-[var(--ov-text-subtle)] bg-[#040811]/80 px-2 py-1 rounded border border-[var(--ov-border)]">
          Drag to pan · Ctrl+Scroll to zoom · Click any node to inspect
        </div>

        {/* Slide-Over Agent Detail Inspector */}
        {selectedId && selectedMetric && selectedDept && (
          <div className="absolute top-3 right-3 bottom-3 w-[278px] max-w-[calc(100%-24px)] bg-[#070D19]/96 border border-[var(--ov-border-strong)] rounded-lg backdrop-blur-md flex flex-col overflow-hidden z-20 shadow-2xl">
            <div className="p-3 border-b border-[var(--ov-border)] flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-[#040811]"
                  style={{
                    border: `1.5px solid ${selectedDept.accentHex}`,
                    color: selectedDept.accentHex,
                  }}
                >
                  <DeptIcon name={selectedDept.iconName} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-mono-tech text-[10px] font-semibold text-[var(--ov-text)] truncate">
                    {NODE_LABELS[selectedId] || selectedDept.shortName}
                  </div>
                  <div className="text-[10px] text-[var(--ov-text-muted)] truncate">
                    {selectedDept.name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] cursor-pointer p-0.5"
                aria-label="Close inspector"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto ov-scrollbar p-3 space-y-3 font-mono-tech text-[10px]">
              <div className="grid grid-cols-2 gap-1.5">
                <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                  <div className="text-[9px] text-[var(--ov-text-subtle)]">STATUS</div>
                  <div className="text-[11px] uppercase mt-0.5" style={{ color: selectedDept.accentHex }}>
                    {selectedMetric.enabled ? selectedMetric.status : 'disabled'}
                  </div>
                </div>
                <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                  <div className="text-[9px] text-[var(--ov-text-subtle)]">PROVIDER</div>
                  <div className="text-[11px] text-[var(--ov-text)] mt-0.5 truncate">
                    {health?.geminiConfigured ? 'Gemini' : 'Unset'}
                  </div>
                </div>
                <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                  <div className="text-[9px] text-[var(--ov-text-subtle)]">EST. TOKENS</div>
                  <div className="text-[11px] text-[var(--ov-text)] tabular-nums mt-0.5">
                    {selectedMetric.estimatedTokens.toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                  <div className="text-[9px] text-[var(--ov-text-subtle)]">AVG LATENCY</div>
                  <div className="text-[11px] text-[var(--ov-text)] tabular-nums mt-0.5">
                    {selectedMetric.avgLatencyMs ? `${(selectedMetric.avgLatencyMs / 1000).toFixed(1)}s` : '—'}
                  </div>
                </div>
                <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                  <div className="text-[9px] text-[var(--ov-text-subtle)]">SUCCESS RATE</div>
                  <div className="text-[11px] text-[#34D399] tabular-nums mt-0.5">
                    {selectedMetric.successRate !== null ? `${selectedMetric.successRate}%` : '—'}
                  </div>
                </div>
                <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                  <div className="text-[9px] text-[var(--ov-text-subtle)]">TASKS</div>
                  <div className="text-[11px] text-[var(--ov-text)] tabular-nums mt-0.5">
                    {selectedMetric.totalTasks}
                  </div>
                </div>
              </div>

              {selectedMetric.lastTaskTitle && (
                <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                  <div className="text-[9px] text-[var(--ov-text-subtle)]">LATEST ASSIGNMENT</div>
                  <div className="font-sans text-[11px] text-[var(--ov-text)] mt-1">
                    {selectedMetric.lastTaskTitle}
                  </div>
                  <div className="text-[9px] text-[var(--ov-text-muted)] mt-0.5 truncate">
                    Mission: {selectedMetric.lastMissionTitle}
                  </div>
                </div>
              )}

              <div>
                <div className="text-[9px] text-[var(--ov-text-subtle)] mb-1.5">
                  RECENT HAND-OFFS
                </div>
                {selectedMetric.recentHandoffs.length === 0 ? (
                  <p className="text-[10px] text-[var(--ov-text-muted)] font-sans">
                    No hand-offs recorded yet for this agent.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedMetric.recentHandoffs.slice(0, 4).map((h, idx) => (
                      <div
                        key={idx}
                        className="p-1.5 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]"
                      >
                        <div className="text-[9px] text-[var(--ov-accent)] truncate">
                          {(NODE_LABELS[h.from] || h.from)} → {(NODE_LABELS[h.to] || h.to)}
                        </div>
                        <div className="font-sans text-[10px] text-[var(--ov-text-muted)] truncate mt-0.5">
                          {h.taskTitle}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-2.5 border-t border-[var(--ov-border)] grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onOpenDepartment(selectedDept.id)}
                className="h-8 px-2 rounded bg-[#22D3EE]/15 border border-[#22D3EE]/40 text-[#22D3EE] font-mono-tech text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer hover:bg-[#22D3EE]/25"
              >
                Inspect
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('command')}
                className="h-8 px-2 rounded border border-[var(--ov-border)] text-[var(--ov-text)] font-mono-tech text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer hover:border-[var(--ov-accent)]"
              >
                Assign Task
              </button>
              <button
                type="button"
                onClick={() => void onToggleEnabled(selectedDept.id, !selectedMetric.enabled)}
                className="h-8 px-2 rounded border border-[var(--ov-border)] text-[var(--ov-text)] font-mono-tech text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer hover:border-[var(--ov-warning)]"
              >
                {selectedMetric.enabled ? (
                  <>
                    <Pause className="w-3 h-3 text-[#FACC15]" />
                    Disable
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 text-[#34D399]" />
                    Resume
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onFilterTerminalByAgent(selectedDept.id)}
                className="h-8 px-2 rounded border border-[var(--ov-border)] text-[var(--ov-text)] font-mono-tech text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer hover:border-[var(--ov-accent)]"
              >
                <ScrollText className="w-3 h-3" />
                View Logs
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
