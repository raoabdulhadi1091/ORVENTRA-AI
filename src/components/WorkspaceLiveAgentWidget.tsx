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
import { IntelligenceOrb } from './IntelligenceOrb';
import type { RobotLifecycleState } from './OrventraHumanoid3D';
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
  idle: { label: 'READY', color: '#F0EBEB' },
  listening: { label: 'LISTENING', color: '#A855F7' },
  thinking: { label: 'THINKING', color: '#D4A87E' },
  responding: { label: 'RESPONDING', color: '#F0EBEB' },
  executing: { label: 'EXECUTING', color: '#7DD99A' },
  success: { label: 'COMPLETE', color: '#7DD99A' },
  error: { label: 'ERROR', color: '#E67D84' },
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
      {/* Glowing Circular Floating Live Agent Button on Bottom-Right of Dashboard */}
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
            {/* Unclipped subtle hover label sliding in to the left */}
            <span
              aria-hidden="true"
              className="pointer-events-none hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0B0814]/95 border border-[rgba(255,255,255,0.22)] text-[11.5px] font-medium text-[#F0EBEB] shadow-[0_12px_32px_-10px_rgba(0,0,0,0.85)] opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 whitespace-nowrap"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#7DD99A]" />
              Live Agent
            </span>

            <motion.button
              type="button"
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => setIsOpen(true)}
              aria-label="Open Live Agent"
              title="Open Live Agent"
              className="relative w-16 h-16 sm:w-[68px] sm:h-[68px] rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0EBEB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05040A]"
            >
              {/* Soft pulsing electric purple atmospheric aura */}
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.18, 1], opacity: [0.65, 0.98, 0.65] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -inset-3 rounded-full blur-xl"
                style={{
                  background:
                    'radial-gradient(circle, rgba(168,85,247,0.72) 0%, rgba(124,58,237,0.52) 44%, rgba(79,27,226,0.40) 70%, transparent 86%)',
                }}
              />

              {/* Rotating glowing purple / electric violet ring */}
              <motion.span
                aria-hidden="true"
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  background:
                    'conic-gradient(from 0deg, #C4B5FD 0deg, #A855F7 90deg, #4F1BE2 195deg, #7C3AED 285deg, #C4B5FD 360deg)',
                  boxShadow:
                    '0 0 28px -4px rgba(168,85,247,0.68), 0 0 46px -10px rgba(79,27,226,0.72)',
                }}
              />

              {/* Deep obsidian circular glass core */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[2.5px] rounded-full shadow-[inset_0_1px_2px_rgba(255,255,255,0.22),inset_0_-8px_18px_rgba(124,58,237,0.16)]"
                style={{
                  background:
                    'radial-gradient(circle at 35% 28%, rgba(30,15,68,0.96) 0%, rgba(7,5,15,0.98) 58%, rgba(2,2,7,1) 100%)',
                }}
              />

              {/* Centered ORVENTRA AI Emblem */}
              <span className="relative z-10 flex items-center justify-center">
                <OrventraLogo size={36} showWordmark={false} variant="icon" glow />
              </span>

              {/* Online sage pulse indicator */}
              <span
                aria-hidden="true"
                className="absolute top-0.5 right-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#020207] border border-[rgba(125,217,154,0.65)]"
              >
                <span className="h-2 w-2 rounded-full bg-[#7DD99A] shadow-[0_0_8px_#7DD99A]" />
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
            initial={{ opacity: 0, y: 26, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.95 }}
            transition={{ duration: 0.34, ease: OV_EASE }}
            style={{ transformOrigin: 'bottom right' }}
            className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[410px] max-h-[min(640px,calc(100svh-5rem))] flex flex-col rounded-2xl border border-[rgba(255,255,255,0.10)] bg-[#020107]/98 backdrop-blur-xl shadow-[0_32px_96px_-20px_rgba(0,0,0,0.98),0_0_26px_-18px_rgba(124,58,237,0.14)] overflow-hidden no-print"
          >
            {/* Header + Compact Obsidian Royal Robot Mascot */}
            <div className="relative border-b border-[rgba(255,255,255,0.08)] px-4 pt-3 pb-2 bg-[#010104] overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse 68% 85% at 50% 42%, rgba(124,58,237,0.08) 0%, rgba(79,27,226,0.05) 52%, transparent 82%)',
                }}
              />
              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <motion.span
                    animate={{ scale: [1, 1.28, 1], opacity: [0.75, 1, 0.75] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: stateMeta.color, boxShadow: `0 0 8px ${stateMeta.color}` }}
                    aria-hidden="true"
                  />
                  <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[#F0EBEB] truncate">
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
                    className="h-7 px-2 rounded-lg bg-[#030208] hover:bg-[#44384E]/50 border border-[rgba(255,255,255,0.10)] flex items-center gap-1 text-[10px] text-[#F0EBEB] hover:text-[#F0EBEB] transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Full</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close Live Agent"
                    className="h-7 w-7 rounded-lg bg-[#030208] hover:bg-[#44384E]/50 border border-[rgba(255,255,255,0.10)] flex items-center justify-center text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <IntelligenceOrb variant="compact" state={agentState} className="mt-2" />
            </div>

            {/* Live Workspace Snapshot Strip */}
            <div className="px-4 py-2 bg-[#030208]/90 border-b border-[rgba(255,255,255,0.08)] flex items-center justify-between gap-2 text-[10px] font-mono-tech text-[#9E90A8]">
              <span className="truncate">{workspace?.name || 'Default Workspace'}</span>
              <span className="shrink-0">
                {stats.total} missions · {stats.approvals} approvals
              </span>
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 min-h-[160px] overflow-y-auto ov-scrollbar px-4 py-3 space-y-3 bg-[#020107]">
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 10, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.28, ease: OV_EASE }}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#A855F7]/16 border border-[#A855F7]/34 text-[#F0EBEB]'
                        : m.error
                          ? 'bg-[#E67D84]/14 border border-[#E67D84]/38 text-[#F0C8CA]'
                          : 'bg-[#04030A] border border-[rgba(255,255,255,0.09)] text-[#F0EBEB]/92'
                    }`}
                  >
                    {m.content}
                  </div>
                  {m.action && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24, delay: 0.06, ease: OV_EASE }}
                      className="mt-2 max-w-[88%] rounded-xl bg-[#04030A] border border-[#A855F7]/35 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#F0EBEB]">
                        <span>{m.action.label}</span>
                        {m.actionConfirmed && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono-tech text-[#7DD99A]">
                            <CheckCircle2 className="w-3 h-3" />
                            Opened
                          </span>
                        )}
                      </div>
                      {!m.actionConfirmed && (
                        <button
                          type="button"
                          onClick={() => confirmAction(m.id, m.action!)}
                          className="h-7 px-3 rounded-full ov-accent-btn text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          Confirm &amp; Open
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </motion.div>
                  )}
                </motion.div>
              ))}
              {busy && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: OV_EASE }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#04030A] border border-[rgba(255,255,255,0.09)] px-3.5 py-2 text-xs text-[#9E90A8]"
                >
                  <Sparkles className="w-3 h-3 text-[#A855F7] animate-pulse" />
                  <span>Thinking</span>
                  <span className="inline-flex gap-0.5" aria-hidden="true">
                    {[0, 0.16, 0.32].map((d) => (
                      <motion.span
                        key={d}
                        animate={{ opacity: [0.25, 1, 0.25] }}
                        transition={{ duration: 1.1, repeat: Infinity, delay: d }}
                        className="w-1 h-1 rounded-full bg-[#F0EBEB]"
                      />
                    ))}
                  </span>
                </motion.div>
              )}
              <div ref={endRef} />
            </div>

            {/* Quick Prompts */}
            {messages.length <= 2 && (
              <div className="px-4 pb-2 flex flex-wrap gap-1.5 bg-[#020107]">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={busy}
                    onClick={() => void sendMessage(q)}
                    className="text-[10.5px] px-2.5 py-1 rounded-lg bg-[#04030A] border border-[rgba(255,255,255,0.10)] text-[#F0EBEB] hover:text-[#F0EBEB] hover:border-[#A855F7]/45 transition-colors cursor-pointer disabled:opacity-50"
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
              className="p-3 border-t border-[rgba(255,255,255,0.08)] bg-[#010104] flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4 text-[#6F627A] shrink-0 ml-1" />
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
                className="flex-1 bg-transparent text-xs text-[#F0EBEB] placeholder-[#6F627A] focus:outline-none"
              />
              <motion.button
                type="submit"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="h-8 w-8 rounded-full ov-accent-btn flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </motion.button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
