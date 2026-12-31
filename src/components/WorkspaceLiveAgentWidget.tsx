import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Maximize2,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { OrventraHumanoid3D, type RobotLifecycleState } from './OrventraHumanoid3D';
import { OrventraLogo } from './OrventraLogo';
import { postJson } from '../lib/api';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../shared/departments';
import type {
  AgentConfigRecord,
  MissionRecord,
  NavSection,
  ReportRecord,
  WorkspaceRecord,
} from '../shared/types';
import { OV_EASE } from './MotionSystem';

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

interface WidgetMessage {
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
}

const STATE_LABELS: Record<RobotLifecycleState, { label: string; color: string }> = {
  idle: { label: 'READY', color: '#22E6FF' },
  listening: { label: 'LISTENING', color: '#38BDF8' },
  thinking: { label: 'THINKING', color: '#A78BFA' },
  responding: { label: 'RESPONDING', color: '#22E6FF' },
  executing: { label: 'EXECUTING', color: '#2EE5A8' },
  success: { label: 'COMPLETE', color: '#2EE5A8' },
  error: { label: 'ERROR', color: '#FB7185' },
};

const QUICK_PROMPTS = [
  'Workspace summary',
  'Pending approvals?',
  'Draft a mission',
  'Best agent for PDFs?',
];

export function WorkspaceLiveAgentWidget({
  workspace,
  missions,
  reports,
  agentConfigs,
  onNavigate,
  onOpenDepartment,
  onNotify,
  hidden = false,
}: {
  workspace: WorkspaceRecord | null;
  missions: MissionRecord[];
  reports: ReportRecord[];
  agentConfigs: Record<string, AgentConfigRecord>;
  onNavigate: (section: NavSection) => void;
  onOpenDepartment: (deptId: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  hidden?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<WidgetMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Connected to ${workspace?.name || 'Default Workspace'}. Ask about your missions, approvals, reports, or let me guide you to the right module.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [agentState, setAgentState] = useState<RobotLifecycleState>('idle');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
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

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 200);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [isOpen]);

  if (hidden) return null;

  const sendMessage = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;

    const userMsg: WidgetMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
    };
    const history = messages
      .filter((m) => m.id !== 'welcome' && !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);
    setAgentState('thinking');

    try {
      const response = await postJson<AssistantApiResponse>('/api/assistant/chat', {
        message: text,
        history,
        workspaceContext: {
          workspaceName: workspace?.name || 'Default Workspace',
          missionCount: stats.total,
          runningCount: stats.running,
          awaitingApprovalCount: stats.approvals,
          reportCount: stats.reports,
          enabledDepartmentIds: stats.enabledDepts.map((d) => d.id),
          recentMissions: missions.slice(0, 6).map((m) => ({
            title: m.title.slice(0, 140),
            status: m.status,
            progress: Math.round(m.progress || 0),
            qualityScore: m.qualityScore,
          })),
          recentReports: reports.slice(0, 5).map((r) => ({
            title: r.title.slice(0, 140),
            departmentName: r.departmentId ? DEPARTMENT_MAP[r.departmentId]?.name : undefined,
          })),
        },
      });

      setAgentState('responding');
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
        setAgentState('success');
        window.setTimeout(() => setAgentState('idle'), 1500);
      }, 900);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Live Agent.';
      setAgentState('error');
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: msg,
          error: true,
        },
      ]);
      onNotify(msg, 'error');
      window.setTimeout(() => setAgentState('idle'), 2400);
    } finally {
      setBusy(false);
    }
  };

  const confirmAction = (msgId: string, action: SuggestedAction) => {
    setAgentState('executing');
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, actionConfirmed: true } : m)),
    );

    if (action.type === 'open_approvals') {
      onNavigate('approvals');
    } else if (action.type === 'open_department' && action.targetDepartmentId) {
      onOpenDepartment(action.targetDepartmentId);
    } else if (action.type === 'draft_mission') {
      onNavigate('command');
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
        'live_agent',
      ];
      if (allowed.includes(action.targetSection as NavSection)) {
        onNavigate(action.targetSection as NavSection);
      }
    }

    onNotify(`Opened ${action.label}.`, 'info');
    setIsOpen(false);
    window.setTimeout(() => setAgentState('idle'), 600);
  };

  const stateMeta = STATE_LABELS[agentState];

  return (
    <>
      {/* Glowing Circular Floating Live Agent Button inside the Main Working Dashboard */}
      <AnimatePresence>
        {!isOpen && (
          <motion.div
            key="ws-live-agent-circle-wrap"
            initial={{ opacity: 0, scale: 0.72, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.78, y: 10 }}
            transition={{ duration: 0.28, ease: OV_EASE }}
            className="fixed bottom-6 right-5 sm:right-6 z-40 group flex items-center gap-3 no-print"
          >
            {/* Subtle hover label sliding in to the left of the glowing circle */}
            <span
              aria-hidden="true"
              className="pointer-events-none hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#060B16]/95 border border-[rgba(34,230,255,0.28)] text-[11.5px] font-medium text-[#E2F0FF] shadow-[0_12px_32px_-10px_rgba(0,0,0,0.85)] opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 whitespace-nowrap"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#2EE5A8] shadow-[0_0_8px_#2EE5A8]" />
              Live Agent
            </span>

            <motion.button
              type="button"
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => setIsOpen(true)}
              aria-label="Open Live Agent"
              title="Open Live Agent"
              className="relative w-16 h-16 sm:w-[68px] sm:h-[68px] rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22E6FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#020408]"
            >
              {/* Outer pulsing atmospheric glow */}
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.16, 1], opacity: [0.65, 0.95, 0.65] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-2.5 rounded-full blur-xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(34,230,255,0.52) 0%, rgba(46,229,168,0.22) 42%, rgba(124,107,255,0.34) 68%, transparent 82%)',
                }}
              />

              {/* Rotating luminous conic border ring */}
              <motion.span
                aria-hidden="true"
                animate={{ rotate: 360 }}
                transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  background:
                    'conic-gradient(from 0deg, #22E6FF 0deg, #2EE5A8 90deg, #3B82F6 180deg, #7C6BFF 270deg, #22E6FF 360deg)',
                  boxShadow: '0 0 26px -4px rgba(34,230,255,0.7), 0 0 42px -12px rgba(124,107,255,0.55)',
                }}
              />

              {/* Deep obsidian circular glass core */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[2.5px] rounded-full bg-[#050A16] shadow-[inset_0_1px_2px_rgba(255,255,255,0.24),inset_0_-8px_18px_rgba(34,230,255,0.18)]"
                style={{
                  background:
                    'radial-gradient(circle at 35% 28%, rgba(28,58,96,0.92) 0%, rgba(6,12,24,0.98) 58%, rgba(2,5,12,1) 100%)',
                }}
              />

              {/* Centered ORVENTRA AI Emblem */}
              <span className="relative z-10 flex items-center justify-center">
                <OrventraLogo size={36} showWordmark={false} variant="icon" glow />
              </span>

              {/* Online emerald pulse dot */}
              <span
                aria-hidden="true"
                className="absolute top-0.5 right-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#050A16] border border-[rgba(46,229,168,0.55)]"
              >
                <span className="h-2 w-2 rounded-full bg-[#2EE5A8] shadow-[0_0_8px_#2EE5A8]" />
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-Up Authenticated Quick Live Agent Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="ws-live-agent-drawer"
            role="dialog"
            aria-label="ORVENTRA Live Agent Assistant"
            initial={{ opacity: 0, y: 22, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.28, ease: OV_EASE }}
            className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[410px] max-h-[min(640px,calc(100svh-5rem))] flex flex-col rounded-3xl border border-[rgba(186,214,255,0.2)] bg-[#060B16]/97 shadow-[0_32px_96px_-20px_rgba(0,0,0,0.96),0_0_48px_-18px_rgba(34,230,255,0.34)] overflow-hidden no-print"
          >
            {/* Header + Compact 3D Humanoid Avatar */}
            <div className="relative border-b border-[rgba(186,214,255,0.12)] px-4 pt-3 pb-2 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 68% 85% at 50% 42%, rgba(34,230,255,0.18) 0%, rgba(124,107,255,0.08) 52%, transparent 82%)',
                }}
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: stateMeta.color, boxShadow: `0 0 8px ${stateMeta.color}` }}
                    aria-hidden="true"
                  />
                  <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[#F2F7FF] truncate">
                    LIVE AGENT · <span style={{ color: stateMeta.color }}>{stateMeta.label}</span>
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onNavigate('live_agent');
                    }}
                    title="Open Full Live Agent Studio"
                    className="h-7 px-2 rounded-full bg-white/6 hover:bg-white/12 flex items-center gap-1 text-[10px] text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Full</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close Live Agent"
                    className="h-7 w-7 rounded-full bg-white/6 hover:bg-white/12 flex items-center justify-center text-[#93A4BD] hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <OrventraHumanoid3D variant="compact" state={agentState} className="mt-1" />
            </div>

            {/* Live Workspace Snapshot Strip */}
            <div className="px-4 py-2 bg-[#0A1324]/92 border-b border-[rgba(186,214,255,0.08)] flex items-center justify-between gap-2 text-[10px] font-mono-tech text-[#93A4BD]">
              <span className="truncate">{workspace?.name || 'Default Workspace'}</span>
              <span className="shrink-0">
                {stats.total} missions · {stats.approvals} approvals
              </span>
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 min-h-[160px] overflow-y-auto ov-scrollbar px-4 py-3 space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-gradient-to-br from-[#06B6D4]/26 to-[#3B82F6]/26 border border-[#22E6FF]/38 text-[#F2F7FF]'
                        : m.error
                          ? 'bg-[#FB7185]/14 border border-[#FB7185]/38 text-[#FECDD3]'
                          : 'bg-[#0C1424]/94 border border-[rgba(186,214,255,0.12)] text-[#E2E8F0]'
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.action && (
                    <div className="mt-2 max-w-[88%] rounded-xl bg-[#0B1528] border border-[#22E6FF]/35 p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#F2F7FF]">
                        <span>{m.action.label}</span>
                        {m.actionConfirmed && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech text-[#2EE5A8]">
                            <CheckCircle2 className="w-3 h-3" />
                            Opened
                          </span>
                        )}
                      </div>
                      {!m.actionConfirmed && (
                        <button
                          type="button"
                          onClick={() => confirmAction(m.id, m.action!)}
                          className="h-7 px-3 rounded-lg bg-white text-[#050811] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#EAF8FF] transition-colors"
                        >
                          Confirm &amp; Open
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {busy && (
                <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0C1424] border border-[rgba(186,214,255,0.12)] px-3.5 py-2 text-xs text-[#93A4BD]">
                  <Sparkles className="w-3 h-3 text-[#A78BFA] animate-pulse" />
                  Thinking...
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Prompts */}
            {messages.length <= 2 && (
              <div className="px-4 pb-2 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendMessage(q)}
                    className="text-[10.5px] px-2.5 py-1 rounded-full bg-[#0D1628] border border-[rgba(186,214,255,0.14)] text-[#CBD5E1] hover:text-white hover:border-[#22E6FF]/45 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="p-3 border-t border-[rgba(186,214,255,0.12)] bg-[#050A14] flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4 text-[#5C6E8A] shrink-0 ml-1" />
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (!busy) setAgentState(e.target.value.trim() ? 'listening' : 'idle');
                }}
                onFocus={() => {
                  if (!busy) setAgentState('listening');
                }}
                onBlur={() => {
                  if (!busy) setAgentState('idle');
                }}
                placeholder="Ask your workspace Live Agent..."
                maxLength={2000}
                className="flex-1 bg-transparent text-xs text-[#F2F7FF] placeholder-[#5C6E8A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="h-8 w-8 rounded-full bg-white text-[#050811] hover:bg-[#EAF8FF] flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
