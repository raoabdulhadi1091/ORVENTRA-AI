import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileText,
  GitBranch,
  Globe,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { OrventraHumanoid3D, type RobotLifecycleState } from '../components/OrventraHumanoid3D';
import { postJson } from '../lib/api';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../shared/departments';
import type {
  AgentConfigRecord,
  MissionRecord,
  NavSection,
  ReportRecord,
  WorkspaceRecord,
} from '../shared/types';
import { OV_EASE } from '../components/MotionSystem';

interface SuggestedAction {
  type: 'navigate' | 'draft_mission' | 'open_approvals' | 'open_department';
  label: string;
  description?: string;
  targetSection?: string;
  targetDepartmentId?: string;
  missionTitle?: string;
  missionObjective?: string;
  missionMode?: 'standard' | 'deep' | 'approval' | 'autonomous';
}

interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: SuggestedAction | null;
  actionConfirmed?: boolean;
  error?: boolean;
}

interface AssistantApiResponse {
  reply: string;
  suggestedAction?: SuggestedAction | null;
  model?: string;
}

const STATE_BADGE: Record<RobotLifecycleState, { label: string; color: string; desc: string }> = {
  idle: { label: 'IDLE', color: '#22E6FF', desc: 'Observing workspace · cursor tracking active' },
  listening: { label: 'LISTENING', color: '#38BDF8', desc: 'Capturing operator instruction' },
  thinking: { label: 'THINKING', color: '#A78BFA', desc: 'Evaluating workspace context & tools' },
  responding: { label: 'RESPONDING', color: '#22E6FF', desc: 'Delivering grounded response' },
  executing: { label: 'EXECUTING', color: '#2EE5A8', desc: 'Routing confirmed action to module' },
  success: { label: 'SUCCESS', color: '#2EE5A8', desc: 'Completed without errors' },
  error: { label: 'ERROR', color: '#FB7185', desc: 'Backend returned an error — returning to idle' },
};

const QUICK_PROMPTS = [
  'Summarize my current workspace status',
  'Are any missions awaiting approval?',
  'Help me draft a market research mission',
  'Which specialist departments should I use for a PDF report?',
];

export function LiveAgentView({
  workspace,
  missions,
  reports,
  agentConfigs,
  liveActiveDeptIds,
  onNavigate,
  onOpenDepartment,
  onOpenMission,
  onNotify,
}: {
  workspace: WorkspaceRecord | null;
  missions: MissionRecord[];
  reports: ReportRecord[];
  agentConfigs: Record<string, AgentConfigRecord>;
  liveActiveDeptIds: string[];
  onNavigate: (section: NavSection) => void;
  onOpenDepartment: (deptId: string) => void;
  onOpenMission: (missionId: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [messages, setMessages] = useState<AgentMessage[]>([
    {
      id: 'init',
      role: 'assistant',
      content: `Authenticated Live Agent ready inside **${workspace?.name || 'Default Workspace'}**. I can review your real mission status, explain reports and approvals, recommend specialist agents, and help launch actions once you confirm.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [robotState, setRobotState] = useState<RobotLifecycleState>('idle');
  const [busy, setBusy] = useState(false);
  const [activationSignal, setActivationSignal] = useState(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const workspaceStats = useMemo(() => {
    const running = missions.filter((m) => m.status === 'running' || m.status === 'planning');
    const approvals = missions.filter((m) => m.status === 'awaiting_approval');
    const enabledDepts = DEPARTMENTS.filter((d) => agentConfigs[d.id]?.enabled !== false);
    return {
      total: missions.length,
      running: running.length,
      approvals: approvals.length,
      reports: reports.length,
      enabledDepts,
    };
  }, [missions, reports, agentConfigs]);

  const sendInstruction = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;

    const userMsg: AgentMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
    };
    const history = messages
      .filter((m) => m.id !== 'init' && !m.error)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);
    setRobotState('thinking');

    try {
      const response = await postJson<AssistantApiResponse>('/api/assistant/chat', {
        message: text,
        history,
        workspaceContext: {
          workspaceName: workspace?.name || 'Default Workspace',
          missionCount: workspaceStats.total,
          runningCount: workspaceStats.running,
          awaitingApprovalCount: workspaceStats.approvals,
          reportCount: workspaceStats.reports,
          enabledDepartmentIds: workspaceStats.enabledDepts.map((d) => d.id),
          recentMissions: missions.slice(0, 8).map((m) => ({
            title: m.title.slice(0, 140),
            status: m.status,
            progress: Math.round(m.progress || 0),
            qualityScore: m.qualityScore,
          })),
          recentReports: reports.slice(0, 6).map((r) => ({
            title: r.title.slice(0, 140),
            departmentName: r.departmentId ? DEPARTMENT_MAP[r.departmentId]?.name : undefined,
          })),
        },
      });

      setRobotState('responding');
      setActivationSignal((n) => n + 1);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: response.reply,
          action: response.suggestedAction ?? null,
        },
      ]);

      window.setTimeout(() => {
        setRobotState('success');
        window.setTimeout(() => setRobotState('idle'), 1600);
      }, 950);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to reach Live Agent API.';
      setRobotState('error');
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: errMsg,
          error: true,
        },
      ]);
      onNotify(errMsg, 'error');
      window.setTimeout(() => setRobotState('idle'), 2600);
    } finally {
      setBusy(false);
    }
  };

  const confirmAction = (msgId: string, action: SuggestedAction) => {
    setRobotState('executing');
    setActivationSignal((n) => n + 1);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionConfirmed: true } : m)),
    );

    if (action.type === 'open_approvals') {
      onNavigate('approvals');
      onNotify('Opened Approval Center.', 'info');
    } else if (action.type === 'open_department' && action.targetDepartmentId) {
      onOpenDepartment(action.targetDepartmentId);
      onNotify(`Opened ${DEPARTMENT_MAP[action.targetDepartmentId]?.name || action.targetDepartmentId}.`, 'info');
    } else if (action.type === 'draft_mission') {
      onNavigate('command');
      onNotify('Opened Command Center to configure and launch your mission.', 'success');
    } else if (action.type === 'navigate' && action.targetSection) {
      const allowed: NavSection[] = [
        'overview',
        'command',
        'network',
        'workflows',
        'research',
        'data',
        'documents',
        'reports',
        'approvals',
        'monitoring',
        'knowledge',
        'settings',
        'performance',
        'cost_opt',
        'errors',
      ];
      if (allowed.includes(action.targetSection as NavSection)) {
        onNavigate(action.targetSection as NavSection);
      }
    }

    window.setTimeout(() => {
      setRobotState('success');
      window.setTimeout(() => setRobotState('idle'), 1400);
    }, 650);
  };

  const badge = STATE_BADGE[robotState];

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tech text-[11px] tracking-[0.2em] text-[#22E6FF] uppercase flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: badge.color, boxShadow: `0 0 10px ${badge.color}` }}
              aria-hidden="true"
            />
            Authenticated Operational Live Agent
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)] tracking-tight mt-1">
            ORVENTRA Live Agent
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ov-text-muted)] mt-1">
            Connected to your real workspace context, Master Orchestrator, and {workspaceStats.enabledDepts.length} enabled departments.
          </p>
        </div>

        <div className="flex items-center gap-2.5 text-[11px] font-mono-tech">
          <span
            className="px-3 py-1.5 rounded-xl bg-[var(--ov-surface-elevated)] border flex items-center gap-2"
            style={{ borderColor: `${badge.color}55`, color: badge.color }}
          >
            <Activity className="w-3.5 h-3.5" />
            {badge.label}
          </span>
        </div>
      </div>

      {/* Main Split Console: 3D Humanoid + Real Workspace Context | Authenticated Chat */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Large Interactive 3D Humanoid Robot + Live Context */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div
            className="relative rounded-3xl ov-hud-frame border border-[rgba(186,214,255,0.16)] overflow-hidden p-4"
            style={{
              background:
                'linear-gradient(155deg, rgba(8,14,28,0.94) 0%, rgba(4,8,16,0.96) 100%)',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 62% 58% at 50% 42%, rgba(34,230,255,0.15) 0%, rgba(124,107,255,0.09) 46%, transparent 74%)',
              }}
            />

            <div className="relative z-10 flex items-center justify-between text-[11px] font-mono-tech text-[#93A4BD] mb-1 px-1">
              <span>{workspace?.name || 'Default Workspace'}</span>
              <span style={{ color: badge.color }}>{badge.desc}</span>
            </div>

            <div className="relative z-10">
              <OrventraHumanoid3D
                variant="showcase"
                state={robotState}
                activationSignal={activationSignal}
              />
            </div>

            {/* Real Connected Tools Bar */}
            <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {[
                { label: 'Missions', value: workspaceStats.total, icon: Bot, section: 'command' as NavSection },
                { label: 'Running', value: workspaceStats.running, icon: Activity, section: 'monitoring' as NavSection },
                { label: 'Approvals', value: workspaceStats.approvals, icon: ShieldCheck, section: 'approvals' as NavSection },
                { label: 'Reports', value: workspaceStats.reports, icon: FileText, section: 'reports' as NavSection },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <button
                    key={stat.label}
                    type="button"
                    onClick={() => onNavigate(stat.section)}
                    className="rounded-xl bg-[#0B1325]/90 border border-[rgba(186,214,255,0.12)] hover:border-[#22E6FF]/45 p-2.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[#93A4BD] text-[10px]">
                      <span>{stat.label}</span>
                      <Icon className="w-3 h-3 text-[#22E6FF]" />
                    </div>
                    <div className="font-display text-lg font-semibold text-[#F2F7FF] mt-0.5 tabular-nums">
                      {stat.value}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real Active & Recent Missions Panel */}
          <div className="rounded-2xl ov-glass p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ov-text-muted)]">
                Recent Workspace Missions
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('command')}
                className="text-[11px] text-[var(--ov-accent)] hover:underline cursor-pointer"
              >
                Open Command Center
              </button>
            </div>
            {missions.length === 0 ? (
              <p className="text-xs text-[var(--ov-text-subtle)] py-2">
                No missions recorded in this workspace yet. Launch your first mission from Command Center.
              </p>
            ) : (
              <div className="space-y-2">
                {missions.slice(0, 4).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onOpenMission(m.id)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] hover:border-[var(--ov-border-strong)] px-3 py-2 text-left transition-colors cursor-pointer"
                  >
                    <span className="text-xs text-[var(--ov-text)] truncate">{m.title}</span>
                    <span className="font-mono-tech text-[10px] text-[var(--ov-accent)] shrink-0">
                      {m.status} · {Math.round(m.progress || 0)}%
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Connected Module Quick Status */}
            <div className="pt-2 border-t border-[var(--ov-border)] flex flex-wrap gap-2 text-[10px] text-[var(--ov-text-muted)] font-mono-tech">
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3 h-3 text-[#22E6FF]" />
                Deep Research
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <GitBranch className="w-3 h-3 text-[#7C6BFF]" />
                Task Flows
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Activity className="w-3 h-3 text-[#2EE5A8]" />
                {liveActiveDeptIds.length} active right now
              </span>
            </div>
          </div>
        </div>

        {/* Right: Authenticated Conversation Console */}
        <div className="lg:col-span-7 flex flex-col rounded-3xl ov-glass overflow-hidden min-h-[540px]">
          <div className="px-5 py-3.5 border-b border-[var(--ov-border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--ov-accent)]" />
              <span className="font-display text-sm font-semibold text-[var(--ov-text)]">
                Coordinator Assistant Session
              </span>
            </div>
            <span className="font-mono-tech text-[10px] text-[var(--ov-text-subtle)]">
              Confirmation required for actions
            </span>
          </div>

          <div className="flex-1 overflow-y-auto ov-scrollbar p-5 space-y-4">
            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: OV_EASE }}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-gradient-to-br from-[#06B6D4]/24 to-[#3B82F6]/24 border border-[#22E6FF]/38 text-[var(--ov-text)]'
                      : m.error
                        ? 'bg-[#FB7185]/12 border border-[#FB7185]/40 text-[#FECDD3]'
                        : 'bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-[var(--ov-text)]'
                  }`}
                >
                  {m.content}
                </div>

                {/* Explicit Operator Confirmation Action Card */}
                {m.action && (
                  <div className="mt-2.5 max-w-[88%] rounded-2xl bg-[#0B1528]/92 border border-[#22E6FF]/38 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#F2F7FF]">
                      <span>{m.action.label}</span>
                      {m.actionConfirmed && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech text-[#2EE5A8]">
                          <CheckCircle2 className="w-3 h-3" />
                          Confirmed
                        </span>
                      )}
                    </div>
                    {(m.action.description || m.action.missionObjective) && (
                      <p className="text-[11px] text-[#93A4BD] leading-relaxed">
                        {m.action.description || m.action.missionObjective}
                      </p>
                    )}
                    {!m.actionConfirmed && (
                      <button
                        type="button"
                        onClick={() => confirmAction(m.id, m.action!)}
                        className="h-8 px-3.5 rounded-lg ov-accent-btn text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        Confirm &amp; Open
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            ))}

            <AnimatePresence>
              {busy && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] px-4 py-2.5 text-xs text-[var(--ov-text-muted)]"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#A78BFA] animate-pulse" />
                  Analyzing workspace context...
                </motion.div>
              )}
            </AnimatePresence>
            <div ref={endRef} />
          </div>

          {/* Quick Prompts */}
          <div className="px-5 pb-2 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={busy}
                onClick={() => void sendInstruction(q)}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] hover:border-[var(--ov-border-strong)] transition-colors cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendInstruction(input);
            }}
            className="p-4 border-t border-[var(--ov-border)] flex items-center gap-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (!busy) setRobotState(e.target.value.trim() ? 'listening' : 'idle');
              }}
              onFocus={() => {
                if (!busy) setRobotState('listening');
              }}
              onBlur={() => {
                if (!busy) setRobotState('idle');
              }}
              placeholder="Ask about missions, approvals, research, or draft an instruction..."
              maxLength={3000}
              className="flex-1 h-11 rounded-xl bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] px-4 text-xs sm:text-sm text-[var(--ov-text)] placeholder-[var(--ov-text-subtle)] ov-input-glow"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="h-11 px-5 rounded-xl ov-accent-btn text-xs sm:text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer shrink-0"
            >
              Send
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
