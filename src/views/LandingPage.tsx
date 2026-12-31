import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Globe,
  Layers,
  Lock,
  Menu,
  Network,
  Orbit,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { DEPARTMENTS } from '../shared/departments';
import type { ServerHealthResponse } from '../shared/types';
import { OrventraLogo } from '../components/OrventraLogo';
import { OrventraHumanoid3D, type RobotLifecycleState } from '../components/OrventraHumanoid3D';
import { OrbitalCards3D } from '../components/OrbitalCards3D';
import { CurvedVisionCarousel } from '../components/CurvedVisionCarousel';
import { PublicLiveAgent } from '../components/PublicLiveAgent';
import { NeuralBackground } from '../components/NeuralBackground';
import { ViewportMount } from '../components/ViewportMount';
import { lazyWithRetry } from '../lib/lazyWithRetry';

const SecurityCore3D = lazyWithRetry(() =>
  import('../components/SecurityCore3D').then((m) => ({ default: m.SecurityCore3D })),
);
const HeroIntelligenceStructure3D = lazyWithRetry(() =>
  import('../components/HeroIntelligenceStructure3D').then((m) => ({
    default: m.HeroIntelligenceStructure3D,
  })),
);
import { DeptIcon } from '../components/DeptIcon';
import { FlipShowcaseCard, ScrollReveal, TiltCard } from '../components/ShowcaseCards';
import {
  AmbientCursor,
  MagneticButton,
  OV_EASE,
  OV_SPRING,
  ParallaxLayer,
  ScrollProgressBar,
  SplitTextReveal,
} from '../components/MotionSystem';

export type PublicRoute = '/' | '/login' | '/signup' | '/forgot-password';

const CORE_ROLES = [
  {
    idx: 0,
    title: 'Coordinator',
    short: 'Plans & delegates',
    accent: '#38BDF8',
    detail: 'Splits complex objectives into dependency-ordered subtasks and assigns specialist agents across parallel waves.',
  },
  {
    idx: 1,
    title: 'Web Research',
    short: 'Live search & URLs',
    accent: '#22D3EE',
    detail: 'Gathers current facts, inspects submitted URLs, and builds cited research briefs with quota-safe failover.',
  },
  {
    idx: 2,
    title: 'Documents',
    short: 'PDF, OCR & tables',
    accent: '#A78BFA',
    detail: 'Extracts structured content and metrics from attached PDFs, reports, and text files inside the workspace.',
  },
  {
    idx: 3,
    title: 'Data Lab',
    short: 'CSV & XLSX profiling',
    accent: '#60A5FA',
    detail: 'Runs statistical profiling, correlation scans, and chart summaries over uploaded spreadsheets.',
  },
  {
    idx: 4,
    title: 'Synthesis',
    short: 'Structured reports',
    accent: '#34D399',
    detail: 'Consolidates specialist outputs into briefs, technical specs, or roadmaps with quality review notes.',
  },
];

function ProblemCard({
  item,
  idx,
  alignFactor,
}: {
  item: { label: string; detail: string; x: number; y: number; r: number };
  idx: number;
  alignFactor: ReturnType<typeof useTransform<number, number>>;
}) {
  const x = useTransform(alignFactor, [0, 1], [0, item.x]);
  const y = useTransform(alignFactor, [0, 1], [0, item.y]);
  const rotate = useTransform(alignFactor, [0, 1], [0, item.r]);
  return (
    <motion.div style={{ x, y, rotate }} className="will-change-transform">
      <TiltCard glowColor="rgba(56,189,248,0.16)" borderGlow="rgba(56,189,248,0.52)" maxTilt={5}>
        <div className="h-full rounded-2xl bg-[#0C1220]/88 border border-[rgba(148,179,235,0.14)] p-6 backdrop-blur-md">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono-tech text-xs text-[#64748B]">
              {String(idx + 1).padStart(2, '0')}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]/55" aria-hidden="true" />
          </div>
          <h3 className="font-display text-base font-semibold text-[#F1F5F9]">{item.label}</h3>
          <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">{item.detail}</p>
        </div>
      </TiltCard>
    </motion.div>
  );
}

const SHOWCASE_CARDS = [
  {
    index: '01',
    title: 'Coordinator Intelligence',
    subtitle: 'Decomposes complex goals into dependency-ordered plans and routes tasks to specialist agents.',
    accent: '#38BDF8',
    icon: <Orbit className="w-5 h-5" />,
    backSummary:
      'Acts as the central mission planner via /api/orchestrator/plan, generating structured subtask DAGs and coordinating execution waves.',
    capabilities: [
      'Automatic task decomposition',
      'Dependency-aware wave scheduling',
      'Parallel specialist delegation',
      'Final cross-agent synthesis',
    ],
  },
  {
    index: '02',
    title: 'Web Research',
    subtitle: 'Gathers current facts, evaluates submitted URLs, and builds cited intelligence briefs.',
    accent: '#22D3EE',
    icon: <Globe className="w-5 h-5" />,
    backSummary:
      'Runs focused, standard, or exhaustive research flows with live search grounding when available and honest fallback notices when quota is capped.',
    capabilities: [
      'Multi-source grounded research',
      'URL content extraction',
      'Inline source citations',
      'Quota-safe fast failover',
    ],
  },
  {
    index: '03',
    title: 'Document Intelligence',
    subtitle: 'Extracts facts, tables, and structured summaries from uploaded PDFs, reports, and datasets.',
    accent: '#A78BFA',
    icon: <FileText className="w-5 h-5" />,
    backSummary:
      'Parses attached documents and CSV/Excel datasets directly in the mission and Document Intelligence workspaces.',
    capabilities: [
      'PDF and report text extraction',
      'OCR & structured summarization',
      'CSV/XLSX statistical profiling',
      'Direct knowledge base saving',
    ],
  },
  {
    index: '04',
    title: 'Synthesis Engine',
    subtitle: 'Merges outputs from multiple agents into coherent reports, briefs, technical specs, or roadmaps.',
    accent: '#60A5FA',
    icon: <Layers className="w-5 h-5" />,
    backSummary:
      'Consolidates every completed subtask output with quality review notes so executives receive a single structured deliverable.',
    capabilities: [
      'Report, brief, technical & roadmap formats',
      'Automated quality review score',
      'Exportable Markdown, CSV, JSON & HTML',
      'Persistent report archive',
    ],
  },
  {
    index: '05',
    title: 'Human Oversight',
    subtitle: 'Pauses missions in approval mode so operators inspect the plan before execution runs.',
    accent: '#34D399',
    icon: <UserCheck className="w-5 h-5" />,
    backSummary:
      'When approval mode is selected, ORVENTRA halts at awaiting_approval and waits for an explicit Approve or Reject decision persisted in Firestore.',
    capabilities: [
      'Plan inspection prior to execution',
      'Dedicated Approval Center view',
      'Pause & Cancel controls mid-flight',
      'Audit trail of mission status changes',
    ],
  },
  {
    index: '06',
    title: 'Observability',
    subtitle: 'Tracks estimated token consumption, task durations, hand-offs, and errors across every mission.',
    accent: '#818CF8',
    icon: <Activity className="w-5 h-5" />,
    backSummary:
      'Computes transparent metrics directly from real Firestore mission records—including task success rates, latency, and estimated token usage.',
    capabilities: [
      'Per-agent task & latency metrics',
      'Hand-off graph & session replay',
      'Error & cost reference analytics',
      'Real-time SSE execution logs',
    ],
  },
];

const PROBLEM_CARDS = [
  { label: 'Scattered Research', detail: 'Tabs, links, and competitor notes spread across a dozen tools.', x: -34, y: -22, r: -5 },
  { label: 'Buried Documents', detail: 'Key facts trapped inside lengthy PDFs, reports, and spreadsheets.', x: 24, y: -16, r: 4 },
  { label: 'Manual Analysis', detail: 'Repeated copy-pasting between chat windows and slide decks.', x: -22, y: 18, r: 3.5 },
  { label: 'Disconnected Tools', detail: 'No single workflow linking planning, research, and deliverables.', x: 28, y: 12, r: -4 },
  { label: 'Opaque AI Steps', detail: 'Single-turn chatbots hide how answers were gathered or verified.', x: -18, y: -10, r: -3 },
  { label: 'Missing Oversight', detail: 'No clean pause gate for reviewing a plan before agents execute.', x: 22, y: 20, r: 4.5 },
];

const WORKFLOW_STAGES = [
  {
    step: '01',
    title: 'Task Input',
    desc: 'Submit a complex objective, target URLs, and optional PDF or spreadsheet attachments.',
    color: '#22D3EE',
  },
  {
    step: '02',
    title: 'Planning & Delegation',
    desc: 'The Coordinator builds a dependency-ordered execution plan and assigns specialist departments.',
    color: '#38BDF8',
  },
  {
    step: '03',
    title: 'Live Execution',
    desc: 'Agents run in parallel waves, streaming status logs, research citations, and outputs via SSE.',
    color: '#3B82F6',
  },
  {
    step: '04',
    title: 'Human Approval',
    desc: 'In Approval mode, missions pause for operator sign-off before proceeding with execution.',
    color: '#8B5CF6',
  },
  {
    step: '05',
    title: 'Synthesis & Results',
    desc: 'The Synthesis Engine delivers a structured report with review notes and measured run metrics.',
    color: '#34D399',
  },
];

const DEMO_STEPS = [
  {
    id: 'input',
    actor: 'Operator',
    status: 'Task submitted',
    trace: 'Objective: "Summarize Q4 product launch brief and compare with recent market news." · Attachment: launch-brief.pdf',
    duration: '0.1s',
  },
  {
    id: 'plan',
    actor: 'Coordinator Agent',
    status: 'Planning DAG',
    trace: 'Created 3 subtasks: (1) Document extraction, (2) Market research, (3) Executive synthesis.',
    duration: '1.2s',
  },
  {
    id: 'approval',
    actor: 'Approval Gate',
    status: 'Awaiting operator sign-off',
    trace: 'Paused before external research wave. Waiting for Approve / Reject decision.',
    duration: 'Paused',
  },
  {
    id: 'exec',
    actor: 'Research + Documents',
    status: 'Executing parallel wave',
    trace: 'Extracting metrics from launch-brief.pdf while running web intelligence lookup.',
    duration: '2.8s',
  },
  {
    id: 'synth',
    actor: 'Synthesis Engine',
    status: 'Report completed',
    trace: 'Merged findings into an executive brief with cited notes saved to Reports.',
    duration: '1.6s',
  },
];

const ARCH_NODES = [
  { id: 'web', y: 26, label: 'WEB SEARCH AGENT', sub: 'Current sources & URLs', color: '#22D3EE', pathIn: 'M 190 170 C 245 170, 245 64, 305 64', pathOut: 'M 465 64 C 505 64, 505 128, 520 128' },
  { id: 'doc', y: 132, label: 'DOCUMENT PARSER', sub: 'PDF, OCR & datasets', color: '#60A5FA', pathIn: 'M 190 170 C 245 170, 245 170, 305 170', pathOut: 'M 465 170 L 520 170' },
  { id: 'obs', y: 238, label: 'OBSERVABILITY ENGINE', sub: 'Tokens, latency & traces', color: '#A78BFA', pathIn: 'M 190 170 C 245 170, 245 276, 305 276', pathOut: 'M 465 276 C 505 276, 505 212, 520 212' },
];

const SECURITY_ITEMS = [
  {
    icon: ShieldCheck,
    title: 'Firebase Authentication',
    detail: 'Account access is managed by Firebase Auth with Google Sign-In, email/password, and email verification checks.',
  },
  {
    icon: Lock,
    title: 'Owner-Isolated Firestore Rules',
    detail: 'Every mission, workspace, workflow, document, and report enforces request.auth.uid == ownerId on read and write.',
  },
  {
    icon: UserCheck,
    title: 'Human Approval Gates',
    detail: 'Missions launched in Approval mode halt at awaiting_approval until explicitly approved or rejected by the owner.',
  },
  {
    icon: Activity,
    title: 'Server-Side API Protection',
    detail: 'AI model API keys remain strictly server-side behind Express routes with Zod payload validation and per-IP rate limiting.',
  },
  {
    icon: Clock,
    title: 'Activity & Mission Audit Logs',
    detail: 'Execution timelines, task errors, status transitions, and operator actions are logged per workspace in Firestore.',
  },
  {
    icon: FileText,
    title: 'Scoped Document Handling',
    detail: 'Uploaded attachments are validated for size and processed through typed server endpoints for the signed-in owner.',
  },
];

const FAQS = [
  {
    q: 'How is ORVENTRA AI different from a standard chatbot?',
    a: 'Instead of answering everything inside a single message thread, ORVENTRA AI routes objectives through a Master Coordinator that breaks work into dependency-ordered subtasks across 15 specialized department agents, streams live execution traces, and saves structured deliverables.',
  },
  {
    q: 'Does human approval actually pause real missions?',
    a: 'Yes. Choosing Approval mode persists the mission at awaiting_approval in Firestore so you can review the plan inside the Command Center or Approval Center and decide whether to approve execution or reject it.',
  },
  {
    q: 'Are the telemetry metrics and charts real?',
    a: 'Inside the private workspace, every KPI, agent task count, latency average, and token estimate is computed directly from your Firestore mission and report records. On this public overview page, interactive previews are clearly labeled as simulated walkthroughs.',
  },
  {
    q: 'What document formats are supported?',
    a: 'You can attach text documents, PDFs, and CSV/Excel spreadsheets in Document Intelligence, Data Intelligence, and Command Center missions to ground outputs in your own files.',
  },
  {
    q: 'Where are my AI API keys stored?',
    a: 'Model credentials stay on the Express server environment and are never sent to or exposed in frontend code.',
  },
];
const HORIZON_STAGES = [
  {
    index: '01',
    phase: 'Perception Layer',
    title: 'Multi-modal objective ingestion',
    detail:
      'Natural language directives, uploaded PDFs, spreadsheets, and live reference URLs are normalized into a structured mission context.',
    spec: 'DOCS · URLS · DIRECTIVE',
    accent: '#22E6FF',
  },
  {
    index: '02',
    phase: 'Planning Engine',
    title: 'Dependency-ordered task DAG',
    detail:
      'The Master Orchestrator decomposes complex goals into ordered subtasks, assigns specialist departments, and optionally pauses for human approval.',
    spec: 'DAG · APPROVAL GATE · ROUTING',
    accent: '#3B82F6',
  },
  {
    index: '03',
    phase: 'Execution Mesh',
    title: 'Parallel autonomous departments',
    detail:
      '15 specialized agents research, architect, audit, and analyze in parallel with live server-sent telemetry streamed straight to your Command Center.',
    spec: '15 AGENTS · LIVE SSE · ISOLATED',
    accent: '#7C6BFF',
  },
  {
    index: '04',
    phase: 'Verification Core',
    title: 'Unified synthesis & scoring',
    detail:
      'Quality assurance cross-checks findings, attaches cited sources, scores completeness, and saves an export-ready executive brief to your archive.',
    spec: 'QA SCORE · CITATIONS · EXPORTS',
    accent: '#2EE5A8',
  },
];

function HorizontalStoryBand() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });
  const x = useTransform(scrollYProgress, [0, 1], ['0%', '-62%']);
  const progressScale = useTransform(scrollYProgress, [0, 1], [0.06, 1]);

  return (
    <section
      ref={trackRef}
      aria-label="Execution pipeline walkthrough"
      className="relative border-t border-[rgba(148,179,235,0.08)] lg:h-[240vh]"
    >
      {/* Desktop Sticky Horizontal Track */}
      <div className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen flex-col justify-center overflow-hidden">
        <div className="max-w-7xl w-full mx-auto px-8 mb-10 flex items-end justify-between gap-8">
          <div className="max-w-2xl">
            <p className="font-mono-tech text-xs tracking-[0.22em] text-[#22E6FF] mb-3">
              System Horizon · Scroll Pipeline
            </p>
            <h2 className="font-display text-4xl xl:text-5xl font-semibold text-[#F2F7FF] tracking-tight leading-[1.06]">
              From raw directive to verified deliverable.
            </h2>
          </div>
          <div className="w-56 shrink-0 pb-2">
            <div className="flex items-center justify-between text-[11px] font-mono-tech text-[#8CA2C4] mb-2">
              <span>PIPELINE</span>
              <span>01 — 04</span>
            </div>
            <div className="h-[2px] w-full bg-[rgba(148,184,255,0.14)] overflow-hidden rounded-full">
              <motion.div
                style={{ scaleX: progressScale, transformOrigin: '0% 50%' }}
                className="h-full w-full"
                initial={false}
              >
                <div
                  className="h-full w-full"
                  style={{
                    background: 'linear-gradient(90deg, #22E6FF 0%, #3B82F6 45%, #7C6BFF 78%, #2EE5A8 100%)',
                  }}
                />
              </motion.div>
            </div>
          </div>
        </div>

        <motion.div
          style={{ x }}
          className="flex gap-6 pl-[max(2rem,calc((100vw-80rem)/2+2rem))] pr-24 will-change-transform"
        >
          {HORIZON_STAGES.map((stage) => (
            <div
              key={stage.index}
              className="ov-hud-frame ov-glass w-[44vw] max-w-[580px] shrink-0 rounded-3xl p-8 xl:p-10 relative overflow-hidden group"
            >
              <div
                aria-hidden="true"
                className="absolute -top-24 -right-24 w-64 h-64 rounded-full pointer-events-none opacity-25 group-hover:opacity-45 transition-opacity duration-500 blur-3xl"
                style={{ backgroundColor: stage.accent }}
              />
              <div className="relative z-10 flex items-center justify-between gap-4 mb-10">
                <span
                  className="font-mono-tech text-5xl xl:text-6xl font-light tracking-tight leading-none"
                  style={{ color: stage.accent }}
                >
                  {stage.index}
                </span>
                <span className="font-mono-tech text-[10px] tracking-[0.2em] text-[#8CA2C4] border border-[rgba(148,184,255,0.16)] bg-[#020408]/60 px-3 py-1.5 rounded-lg">
                  {stage.spec}
                </span>
              </div>
              <div className="relative z-10">
                <p
                  className="font-mono-tech text-xs tracking-[0.18em] uppercase mb-2"
                  style={{ color: stage.accent }}
                >
                  {stage.phase}
                </p>
                <h3 className="font-display text-2xl xl:text-3xl font-semibold text-[#F2F7FF] tracking-tight">
                  {stage.title}
                </h3>
                <p className="text-sm xl:text-base text-[#94A3B8] mt-3 leading-relaxed">
                  {stage.detail}
                </p>
              </div>
              <div
                className="relative z-10 mt-10 h-[1px] w-full opacity-55"
                style={{
                  background: `linear-gradient(90deg, ${stage.accent} 0%, transparent 100%)`,
                }}
              />
            </div>
          ))}
        </motion.div>
      </div>

      {/* Tablet / Mobile Fallback Grid */}
      <div className="lg:hidden py-20 px-5 sm:px-8 max-w-7xl mx-auto">
        <div className="max-w-xl mb-10">
          <p className="font-mono-tech text-xs tracking-[0.22em] text-[#22E6FF] mb-3">
            System Horizon · Pipeline
          </p>
          <h2 className="font-display text-3xl font-semibold text-[#F2F7FF] tracking-tight">
            From raw directive to verified deliverable.
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {HORIZON_STAGES.map((stage) => (
            <div
              key={stage.index}
              className="ov-hud-frame ov-glass rounded-2xl p-6 relative overflow-hidden"
            >
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono-tech text-3xl font-light" style={{ color: stage.accent }}>
                  {stage.index}
                </span>
                <span className="font-mono-tech text-[10px] tracking-[0.16em] text-[#8CA2C4]">
                  {stage.phase}
                </span>
              </div>
              <h3 className="font-display text-xl font-semibold text-[#F2F7FF]">{stage.title}</h3>
              <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">{stage.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export function LandingPage({
  health,
  isAuthenticated,
  onNavigateAuth,
  onEnterWorkspace,
}: {
  health: ServerHealthResponse | null;
  isAuthenticated: boolean;
  onNavigateAuth: (route: PublicRoute) => void;
  onEnterWorkspace: () => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [modalDoc, setModalDoc] = useState<'docs' | 'privacy' | 'terms' | null>(null);

  // Interactive 3D Humanoid Robot state & live agent sync
  const [showcaseHovered, setShowcaseHovered] = useState(false);
  const [showcaseModeIdx, setShowcaseModeIdx] = useState(0);
  const [publicRobotState, setPublicRobotState] = useState<RobotLifecycleState>('idle');

  // Interactive Architecture diagram focus
  const [activeArchId, setActiveArchId] = useState<string | null>(null);

  // Interactive preview state (Chapter 04)
  const [demoStep, setDemoStep] = useState(0);
  const [demoRunning, setDemoRunning] = useState(false);

  // Interactive approval preview state (Chapter 06)
  const [previewDecision, setPreviewDecision] = useState<'pending' | 'approved' | 'rejected'>('pending');

  // Scroll-linked refs
  const heroRef = useRef<HTMLDivElement | null>(null);
  const problemRef = useRef<HTMLDivElement | null>(null);
  const workflowRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroY = useTransform(heroProgress, [0, 1], [0, 68]);
  const heroOpacity = useTransform(heroProgress, [0, 0.85], [1, 0.22]);
  const heroCoreY = useTransform(heroProgress, [0, 1], [0, -34]);
  const heroCoreScale = useTransform(heroProgress, [0, 1], [1, 1.06]);

  const { scrollYProgress: problemProgress } = useScroll({
    target: problemRef,
    offset: ['start end', 'center center'],
  });
  const alignFactor = useTransform(problemProgress, [0, 1], [1, 0]);

  const { scrollYProgress: workflowProgress } = useScroll({
    target: workflowRef,
    offset: ['start 82%', 'end 68%'],
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!demoRunning) return;
    if (demoStep >= DEMO_STEPS.length - 1) {
      setDemoRunning(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setDemoStep((s) => s + 1);
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [demoRunning, demoStep]);

  const startDemo = () => {
    setDemoStep(0);
    setDemoRunning(true);
  };

  const primaryAction = () => {
    if (isAuthenticated) onEnterWorkspace();
    else onNavigateAuth('/signup');
  };

  const scrollToSection = (id: string) => {
    setMobileNavOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const specialistHighlight = useMemo(() => DEPARTMENTS.slice(0, 9), []);

  const leftNavItems: Array<{ label: string; target?: string; action?: () => void }> = [
    { label: '3D Animation', target: 'intelligence-showcase' },
    { label: 'Live Agent', target: 'live-agent-section' },
    { label: 'Architecture', target: 'chapter-02' },
    { label: 'Workflow', target: 'chapter-03' },
    { label: 'Security', target: 'chapter-08' },
  ];
  const rightNavItems: Array<{ label: string; target?: string; action?: () => void }> = [
    { label: 'Capabilities', target: 'orbital-systems' },
    { label: 'Pricing', target: 'pricing' },
    { label: 'Docs', action: () => setModalDoc('docs') },
    ...(isAuthenticated ? [] : [{ label: 'Login', action: () => onNavigateAuth('/login') }]),
  ];
  const allMobileNavItems = [...leftNavItems, ...rightNavItems];

  return (
    <div className="min-h-screen bg-[#020408] text-[#F2F7FF] overflow-x-clip relative">
      {/* Matte Glass Surface Grain */}
      <div aria-hidden="true" className="ov-grain fixed inset-0 pointer-events-none z-0" />
      {/* Global Desktop Cursor Spotlight */}
      <AmbientCursor isDark />
      {/* Global Scroll Progress Rail */}
      <ScrollProgressBar />
      {/* Full-Site Living Atmospheric Neural Network */}
      <NeuralBackground enabled isDark intensity="full" showGrid showBeams />

      {/* A. Top Navigation Bar */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-[#020408]/80 backdrop-blur-xl border-b border-[rgba(255,255,255,0.09)] shadow-[0_14px_40px_-20px_rgba(0,0,0,0.95)]'
            : 'bg-gradient-to-b from-[#020408]/75 via-[#020408]/35 to-transparent border-b border-[rgba(255,255,255,0.05)]'
        }`}
      >
        <div className="max-w-[1440px] mx-auto h-[74px] px-5 sm:px-7 flex items-center justify-between gap-4">
          {/* LEFT: Official ORVENTRA AI Emblem & Wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="group cursor-pointer shrink-0 transition-transform duration-200 hover:scale-[1.03]"
            aria-label="ORVENTRA AI Home"
          >
            <OrventraLogo size={32} />
          </button>

          {/* CENTER-LEFT Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5 rounded-full px-1.5 py-1 bg-[rgba(255,255,255,0.025)] border border-[rgba(255,255,255,0.07)] backdrop-blur-md"
            onMouseLeave={() => setHoveredNav(null)}
          >
            {leftNavItems.map((item) => {
              const isHovered = hoveredNav === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onMouseEnter={() => setHoveredNav(item.label)}
                  onClick={() => (item.action ? item.action() : scrollToSection(item.target!))}
                  className="relative px-3.5 py-1.5 text-[12.5px] font-medium text-[#A3B2C8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-full"
                >
                  {isHovered && (
                    <motion.span
                      layoutId="publicNavLeftHover"
                      transition={OV_SPRING}
                      className="absolute inset-0 rounded-full bg-[rgba(255,255,255,0.075)] border border-[rgba(255,255,255,0.12)]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                  <motion.span
                    aria-hidden="true"
                    animate={{ scaleX: isHovered ? 1 : 0, opacity: isHovered ? 1 : 0 }}
                    transition={{ duration: 0.2, ease: OV_EASE }}
                    className="absolute left-3.5 right-3.5 bottom-0.5 h-[1.5px] bg-gradient-to-r from-[#22E6FF] via-[#2EE5A8] to-[#7C6BFF] origin-center"
                  />
                </button>
              );
            })}
          </nav>

          {/* CENTER/RIGHT: Signature White Pill Open Console + Right Navigation Items */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <MagneticButton strength={0.2}>
              <button
                type="button"
                onClick={primaryAction}
                className="group h-10 px-5 rounded-full bg-white text-[#050811] hover:bg-[#EAF8FF] text-[13px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_28px_-10px_rgba(255,255,255,0.42)] hover:shadow-[0_12px_34px_-8px_rgba(34,230,255,0.45)] transition-all duration-200"
              >
                <span>Open Console</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </MagneticButton>

            <div className="hidden xl:flex items-center gap-0.5 rounded-full px-1.5 py-1 bg-[rgba(255,255,255,0.025)] border border-[rgba(255,255,255,0.07)] backdrop-blur-md">
              {rightNavItems.map((item) => {
                const isHovered = hoveredNav === item.label;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onMouseEnter={() => setHoveredNav(item.label)}
                    onMouseLeave={() => setHoveredNav(null)}
                    onClick={() => (item.action ? item.action() : scrollToSection(item.target!))}
                    className="relative px-3 py-1.5 text-[12.5px] font-medium text-[#A3B2C8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-full"
                  >
                    {isHovered && (
                      <motion.span
                        layoutId="publicNavRightHover"
                        transition={OV_SPRING}
                        className="absolute inset-0 rounded-full bg-[rgba(255,255,255,0.075)] border border-[rgba(255,255,255,0.12)]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="lg:hidden p-2 rounded-full border border-[rgba(255,255,255,0.14)] text-[#E2E8F0] hover:bg-white/5 transition-colors cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: OV_EASE }}
              className="lg:hidden bg-[#04070E]/96 backdrop-blur-xl border-b border-[rgba(255,255,255,0.10)] px-5 py-4 space-y-1.5"
            >
              {allMobileNavItems
                .filter((i) => i.label !== 'Login')
                .map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      if (item.action) item.action();
                      else scrollToSection(item.target!);
                    }}
                    className="block w-full text-left py-2.5 px-2 text-sm text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              <div className="pt-3 border-t border-[rgba(255,255,255,0.10)] flex items-center gap-3">
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      onNavigateAuth('/login');
                    }}
                    className="flex-1 h-10 rounded-full border border-[rgba(255,255,255,0.18)] text-sm font-medium text-[#E2E8F0] cursor-pointer"
                  >
                    Login
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    primaryAction();
                  }}
                  className="flex-1 h-10 rounded-full bg-white text-[#050811] text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  Open Console
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="relative z-10">
        {/* B. Cinematic Centered Hero Section */}
        <section
          ref={heroRef}
          className="relative min-h-[100svh] flex flex-col items-center justify-center pt-24 pb-10 px-5 sm:px-8 overflow-hidden"
        >
          {/* Deep Atmospheric Radial Lighting */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 60% 52% at 50% 40%, rgba(34, 230, 255, 0.13) 0%, rgba(59, 130, 246, 0.06) 38%, transparent 72%), radial-gradient(ellipse 46% 38% at 58% 48%, rgba(124, 107, 255, 0.12) 0%, transparent 72%), radial-gradient(ellipse 42% 30% at 40% 24%, rgba(46, 229, 168, 0.06) 0%, transparent 70%)',
            }}
          />

          {/* Abstract 3D Intelligence Structure behind the floating emblem */}
          <motion.div
            style={{ y: heroCoreY, scale: heroCoreScale }}
            className="pointer-events-none absolute inset-0 z-0 will-change-transform opacity-90"
            aria-hidden="true"
          >
            <Suspense fallback={null}>
              <HeroIntelligenceStructure3D />
            </Suspense>
          </motion.div>

          {/* Subtle Precision Concentric Orbital Rings framing the Hero */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[44%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] sm:w-[760px] lg:w-[940px] aspect-square z-0"
          >
            <div className="absolute inset-0 rounded-full border border-[rgba(255,255,255,0.045)]" />
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 72, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-[9%] rounded-full border border-dashed border-[rgba(34,230,255,0.12)]"
            />
            <motion.div
              animate={{ rotate: -360 }}
              transition={{ duration: 54, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-[21%] rounded-full border border-[rgba(124,107,255,0.10)]"
            />
            <div className="absolute inset-[34%] rounded-full border border-[rgba(46,229,168,0.08)]" />
          </div>

          {/* Soft vignette so headline contrast stays ultra-crisp against depth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#020408] via-[#020408]/65 to-transparent z-[1]"
          />

          {/* Centered Focal Stack */}
          <motion.div
            style={{ y: heroY, opacity: heroOpacity }}
            className="relative z-10 w-full max-w-5xl mx-auto flex flex-col items-center text-center will-change-transform"
          >
            {/* Large Floating Animated Circular Glass ORVENTRA AI Emblem */}
            <motion.div
              initial={{ opacity: 0, scale: 0.84, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.85, ease: OV_EASE }}
              className="relative mb-6"
            >
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut' }}
                className="relative flex items-center justify-center will-change-transform"
              >
                {/* Luminous outer atmospheric aura */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-7 rounded-full blur-2xl opacity-75"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(34,230,255,0.34) 0%, rgba(46,229,168,0.14) 40%, rgba(124,107,255,0.22) 66%, transparent 78%)',
                  }}
                />
                {/* Machined rotating rim halo */}
                <motion.div
                  aria-hidden="true"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
                  className="pointer-events-none absolute -inset-2.5 rounded-full border border-[rgba(255,255,255,0.14)]"
                  style={{
                    background:
                      'conic-gradient(from 0deg, transparent 0deg, rgba(34,230,255,0.32) 70deg, transparent 150deg, rgba(124,107,255,0.28) 230deg, transparent 310deg)',
                    WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1px))',
                    mask: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1px))',
                  }}
                />
                <div className="relative rounded-full p-1 bg-[rgba(4,9,18,0.68)] border border-[rgba(255,255,255,0.16)] shadow-[0_24px_70px_-12px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.22)]">
                  <div className="hidden sm:block">
                    <OrventraLogo size={118} variant="icon" glow />
                  </div>
                  <div className="sm:hidden">
                    <OrventraLogo size={92} variant="icon" glow />
                  </div>
                </div>
              </motion.div>
            </motion.div>

            {/* Outlined Capsule */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.14, ease: OV_EASE }}
              className="mb-5 inline-flex items-center px-4 sm:px-5 py-1.5 rounded-full border border-[rgba(255,255,255,0.18)] bg-[rgba(6,10,19,0.58)] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
            >
              <span className="font-mono-tech text-[10.5px] sm:text-[11px] font-medium tracking-[0.24em] text-[#D7E4F5] uppercase whitespace-nowrap">
                MULTI-AGENT INTELLIGENCE PLATFORM
              </span>
            </motion.div>

            {/* Massive Centered Silver-White Headline */}
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.72, delay: 0.24, ease: OV_EASE }}
              className="font-display font-bold uppercase tracking-[-0.04em] leading-[0.95] select-none"
              style={{ fontSize: 'clamp(2.45rem, 6.2vw, 5.2rem)' }}
            >
              <span className="block bg-gradient-to-b from-[#FFFFFF] via-[#E8EFF8] to-[#9AAEC7] bg-clip-text text-transparent">
                INTELLIGENCE.
              </span>
              <span className="block bg-gradient-to-b from-[#FFFFFF] via-[#E3EEF9] to-[#8DA4C2] bg-clip-text text-transparent">
                REIMAGINED.
              </span>
              <span className="block bg-gradient-to-r from-[#DCEBFF] via-[#FFFFFF] to-[#98B4D8] bg-clip-text text-transparent">
                WITH ORVENTRA AI.
              </span>
            </motion.h1>

            {/* Supporting Paragraph */}
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.62, delay: 0.38, ease: OV_EASE }}
              className="mt-5 sm:mt-6 max-w-2xl text-[15px] sm:text-[16.5px] leading-[1.6] text-[#9EB0C8] font-normal"
            >
              Transform complex research and operations into intelligent, coordinated AI workflows.
              Discover, orchestrate and deploy autonomous agents from one unified platform.
            </motion.p>

            {/* Two Centered Magnetic Pill CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.58, delay: 0.5, ease: OV_EASE }}
              className="mt-7 sm:mt-8 flex flex-wrap items-center justify-center gap-3.5"
            >
              <MagneticButton strength={0.22}>
                <button
                  type="button"
                  onClick={() => scrollToSection('intelligence-showcase')}
                  className="group h-12 px-7 rounded-full bg-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,255,255,0.11)] border border-[rgba(255,255,255,0.20)] hover:border-[rgba(34,230,255,0.52)] text-sm font-medium text-[#F2F7FF] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer backdrop-blur-md transition-all duration-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                >
                  Explore Platform
                </button>
              </MagneticButton>
              <MagneticButton strength={0.26}>
                <button
                  type="button"
                  onClick={primaryAction}
                  className="group h-12 px-7 rounded-full bg-white text-[#050811] hover:bg-[#EAF8FF] text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shadow-[0_12px_36px_-10px_rgba(255,255,255,0.42)] hover:shadow-[0_16px_42px_-10px_rgba(34,230,255,0.48)] transition-all duration-200"
                >
                  <span>Open Console</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </MagneticButton>
            </motion.div>
          </motion.div>

          {/* Subtle Scroll Indicator */}
          <motion.button
            type="button"
            onClick={() => scrollToSection('intelligence-showcase')}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.72 }}
            transition={{ duration: 0.8, delay: 0.78 }}
            aria-label="Scroll to 3D Studio"
            className="relative z-10 mt-9 sm:mt-11 inline-flex flex-col items-center gap-1.5 text-[11px] font-mono-tech tracking-[0.22em] text-[#7D90AB] hover:text-[#E2F0FF] uppercase transition-colors cursor-pointer"
          >
            <span>Scroll</span>
            <motion.span
              animate={{ y: [0, 5, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="block w-px h-6 bg-gradient-to-b from-[#22E6FF]/70 to-transparent"
            />
          </motion.button>
        </section>

        {/* B2. Interactive 3D AI Intelligence Showcase */}
        <section
          id="intelligence-showcase"
          className="py-20 sm:py-24 px-5 sm:px-8 border-t border-[rgba(186,214,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth">
              <div
                onPointerEnter={() => setShowcaseHovered(true)}
                onPointerLeave={() => setShowcaseHovered(false)}
                className="relative rounded-[32px] ov-hud-frame ov-border-beam border border-[rgba(186,214,255,0.16)] overflow-hidden shadow-[0_36px_110px_-32px_rgba(34,230,255,0.22)] transition-colors duration-300"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(8,14,28,0.92) 0%, rgba(4,8,16,0.96) 60%, rgba(9,16,32,0.9) 100%)',
                }}
              >
                {/* Ambient interior glow shifting subtly with container hover */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                  style={{
                    opacity: showcaseHovered ? 1 : 0.65,
                    background:
                      'radial-gradient(ellipse 50% 60% at 74% 50%, rgba(34,230,255,0.16) 0%, rgba(124,107,255,0.10) 44%, transparent 74%)',
                  }}
                />

                <div className="relative z-10 grid lg:grid-cols-12 items-center gap-6 p-6 sm:p-10 lg:p-12">
                  <div className="lg:col-span-6 space-y-5">
                    <p className="font-mono-tech text-xs tracking-[0.22em] text-[#22E6FF] uppercase">
                      Interactive 3D Intelligence
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2F7FF] leading-tight tracking-tight">
                      An AI assistant built to coordinate, reason, and respond in real time.
                    </h2>
                    <p className="text-sm sm:text-base text-[#93A4BD] leading-relaxed max-w-xl">
                      Move your cursor across the showcase or switch intelligence modes below. The
                      ORVENTRA humanoid adapts its posture and optic focus to reflect how your
                      workspace routes research, documents, data, and approvals.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                      {CORE_ROLES.slice(0, 4).map((mode) => {
                        const active = showcaseModeIdx === mode.idx;
                        return (
                          <button
                            key={mode.title}
                            type="button"
                            onClick={() => setShowcaseModeIdx(mode.idx)}
                            className={`rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-[#0C1628]/95 text-[#F2F7FF]'
                                : 'bg-[#070C17]/70 text-[#93A4BD] hover:text-[#E2E8F0] hover:border-[rgba(186,214,255,0.28)]'
                            }`}
                            style={{
                              borderColor: active ? `${mode.accent}70` : 'rgba(186,214,255,0.12)',
                              boxShadow: active ? `0 12px 30px -16px ${mode.accent}88` : undefined,
                            }}
                          >
                            <div className="flex items-center gap-2 text-xs font-semibold">
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: mode.accent }}
                                aria-hidden="true"
                              />
                              <span>{mode.title}</span>
                            </div>
                            <p className="text-[11px] text-[#93A4BD] mt-1">{mode.short}</p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={primaryAction}
                        className="h-11 px-6 rounded-xl ov-accent-btn text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      >
                        Enter Command Center
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6 relative">
                    <ViewportMount
                      className="h-[360px] sm:h-[420px] lg:h-[460px] flex items-center justify-center"
                      rootMargin="320px 0px"
                      fallback={
                        <div className="w-full h-full flex items-center justify-center" aria-hidden="true">
                          <div className="w-44 h-44 rounded-full border border-[rgba(34,230,255,0.18)] bg-[radial-gradient(circle,rgba(34,230,255,0.12)_0%,transparent_72%)] animate-pulse" />
                        </div>
                      }
                    >
                      <OrventraHumanoid3D
                        variant="showcase"
                        focusIndex={showcaseModeIdx}
                        activationSignal={showcaseModeIdx + (showcaseHovered ? 100 : 0)}
                        containerHovered={showcaseHovered}
                        state={publicRobotState}
                      />
                    </ViewportMount>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* B2b. Large Embedded Square Public Live AI Agent Section */}
        <section
          id="live-agent-section"
          className="py-20 sm:py-24 px-5 sm:px-8 border-t border-[rgba(186,214,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="mask" className="text-center max-w-2xl mx-auto mb-10">
              <p className="font-mono-tech text-xs tracking-[0.22em] text-[#22E6FF] mb-3 uppercase">
                Live AI Agent
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2F7FF] tracking-tight">
                Talk directly with ORVENTRA AI.
              </h2>
              <p className="text-sm sm:text-base text-[#93A4BD] mt-3 leading-relaxed">
                Ask about our multi-agent architecture, specialist departments, workflows, or
                security controls—streamed live in real time.
              </p>
            </ScrollReveal>

            <ScrollReveal variant="depth">
              <PublicLiveAgent
                onStateChange={setPublicRobotState}
                onOpenConsole={primaryAction}
              />
            </ScrollReveal>
          </div>
        </section>

        {/* B3. Signature 3D Orbital Card Installation */}
        <section
          id="orbital-systems"
          className="py-24 px-5 sm:px-8 border-t border-[rgba(186,214,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="mask" className="text-center max-w-2xl mx-auto mb-6">
              <p className="font-mono-tech text-xs tracking-[0.22em] text-[#22E6FF] mb-3 uppercase">
                Connected Capabilities
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2F7FF] tracking-tight">
                Eight intelligence layers in continuous orbit.
              </h2>
              <p className="text-sm sm:text-base text-[#93A4BD] mt-3 leading-relaxed">
                Hover to pause, drag horizontally to rotate the orbit, or select any capability to
                inspect how it connects inside ORVENTRA AI.
              </p>
            </ScrollReveal>

            <OrbitalCards3D />
          </div>
        </section>

        {/* C. Interactive 3D Intelligence Showcase */}
        <section id="showcase" className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="mask" className="max-w-2xl mb-12">
              <p className="font-mono-tech text-xs tracking-[0.2em] text-[#22D3EE] mb-3">
                Intelligence Capabilities
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                Six core systems engineered to work as one.
              </h2>
              <p className="text-sm sm:text-base text-[#94A3B8] mt-3 leading-relaxed">
                Move across any card for spatial depth, or click to flip and inspect how each layer
                operates inside ORVENTRA AI.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {SHOWCASE_CARDS.map((card, i) => (
                <ScrollReveal key={card.index} variant="depth" delay={i * 0.06}>
                  <FlipShowcaseCard {...card} />
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* C1. Curved 3D Vision Carousel */}
        <section
          id="vision"
          className="py-24 px-5 sm:px-8 border-t border-[rgba(186,214,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="mask" className="text-center max-w-2xl mx-auto mb-10">
              <p className="font-mono-tech text-xs tracking-[0.22em] text-[#7C6BFF] mb-3 uppercase">
                Explore Our Vision
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2F7FF] tracking-tight">
                Engineered as a calm, controllable AI operating system.
              </h2>
              <p className="text-sm sm:text-base text-[#93A4BD] mt-3 leading-relaxed">
                Swipe, drag, or step through the core principles shaping how ORVENTRA AI coordinates
                autonomous work.
              </p>
            </ScrollReveal>

            <CurvedVisionCarousel />
          </div>
        </section>

        {/* C2. Scroll-Linked Horizontal Storytelling Band */}
        <HorizontalStoryBand />

        {/* D. Chapter 01 — The Problem (Scroll-linked Convergence) */}
        <section
          ref={problemRef}
          id="chapter-01"
          className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="left" className="max-w-2xl mb-14">
              <p className="font-mono-tech text-xs tracking-[0.2em] text-[#38BDF8] mb-3">
                Chapter 01 · The Problem
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                Complex work deserves more than a simple chatbot.
              </h2>
              <p className="text-sm sm:text-base text-[#94A3B8] mt-3 leading-relaxed">
                As you scroll, notice how fragmented workflows converge into a single structured
                operating system.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {PROBLEM_CARDS.map((item, idx) => (
                <ProblemCard key={item.label} item={item} idx={idx} alignFactor={alignFactor} />
              ))}
            </div>
          </div>
        </section>

        {/* Chapter 02 — The Intelligence Engine (Scroll-triggered SVG path drawing + interactive hover) */}
        <section id="chapter-02" className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="mask" className="max-w-2xl mb-12">
              <p className="font-mono-tech text-xs tracking-[0.2em] text-[#A78BFA] mb-3">
                Chapter 02 · Architecture
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                One coordinator. Multiple specialized minds.
              </h2>
              <p className="text-sm sm:text-base text-[#94A3B8] mt-3 leading-relaxed">
                Hover any specialist node below to illuminate its live signal path from the
                Coordinator through to final synthesis.
              </p>
            </ScrollReveal>

            <ParallaxLayer offset={14}>
              <ScrollReveal variant="depth">
                <div className="rounded-3xl ov-border-beam bg-[#080C16]/88 border border-[rgba(148,179,235,0.16)] p-6 sm:p-10 backdrop-blur-xl overflow-hidden">
                  <div className="grid lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-7">
                      <svg viewBox="0 0 640 340" className="w-full h-auto select-none">
                        <defs>
                          <linearGradient id="archLine" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.95" />
                            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.95" />
                          </linearGradient>
                          <filter id="softGlow" x="-40%" y="-40%" width="180%" height="180%">
                            <feGaussianBlur stdDeviation="3.5" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>

                        {/* Scroll-drawn connector paths + traveling signal particles */}
                        {ARCH_NODES.map((node, i) => {
                          const focused = activeArchId === node.id;
                          const dimmed = activeArchId !== null && !focused;
                          return (
                            <g key={node.id} style={{ opacity: dimmed ? 0.22 : 1, transition: 'opacity 0.25s ease' }}>
                              {[node.pathIn, node.pathOut].map((d, pi) => (
                                <g key={pi}>
                                  <motion.path
                                    d={d}
                                    fill="none"
                                    stroke={focused ? node.color : 'rgba(148,179,235,0.22)'}
                                    strokeWidth={focused ? 2.4 : 1.5}
                                    initial={{ pathLength: 0 }}
                                    whileInView={{ pathLength: 1 }}
                                    viewport={{ once: true, amount: 0.3 }}
                                    transition={{ duration: 0.9, delay: 0.15 + i * 0.14 + pi * 0.25, ease: OV_EASE }}
                                  />
                                  <path
                                    d={d}
                                    fill="none"
                                    stroke={focused ? node.color : 'url(#archLine)'}
                                    strokeWidth={focused ? 2.6 : 1.8}
                                    strokeDasharray="6 14"
                                    className="ov-dash-flow"
                                    filter={focused ? 'url(#softGlow)' : undefined}
                                  />
                                  <circle r={focused ? 4 : 2.8} fill="#E0F2FE" filter="url(#softGlow)">
                                    <animateMotion
                                      dur={`${2.2 + i * 0.35}s`}
                                      repeatCount="indefinite"
                                      path={d}
                                    />
                                  </circle>
                                </g>
                              ))}
                            </g>
                          );
                        })}

                        {/* Central Coordinator Node with Pulsing Halo */}
                        <g className="cursor-pointer" onMouseEnter={() => setActiveArchId(null)}>
                          <motion.rect
                            x="14"
                            y="118"
                            width="182"
                            height="104"
                            rx="20"
                            fill="none"
                            stroke="#38BDF8"
                            strokeWidth="1.2"
                            animate={{ opacity: [0.18, 0.52, 0.18], scale: [1, 1.03, 1] }}
                            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                            style={{ transformOrigin: '105px 170px' }}
                          />
                          <rect x="20" y="124" width="170" height="92" rx="16" fill="#0C1220" stroke="#38BDF8" strokeWidth="1.8" />
                          <text x="105" y="160" textAnchor="middle" fill="#38BDF8" fontSize="11" fontWeight="600">
                            COORDINATOR AGENT
                          </text>
                          <text x="105" y="182" textAnchor="middle" fill="#94A3B8" fontSize="10">
                            Plans, splits &amp; delegates
                          </text>
                        </g>

                        {/* Interactive Specialist Nodes */}
                        {ARCH_NODES.map((node, i) => {
                          const focused = activeArchId === node.id;
                          return (
                            <motion.g
                              key={node.label}
                              className="cursor-pointer"
                              onMouseEnter={() => setActiveArchId(node.id)}
                              onMouseLeave={() => setActiveArchId(null)}
                              onClick={() => setActiveArchId(focused ? null : node.id)}
                              initial={{ opacity: 0, x: -12 }}
                              whileInView={{ opacity: 1, x: 0 }}
                              viewport={{ once: true, amount: 0.3 }}
                              transition={{ duration: 0.5, delay: 0.2 + i * 0.12, ease: OV_EASE }}
                            >
                              <rect
                                x="305"
                                y={node.y}
                                width="160"
                                height="76"
                                rx="14"
                                fill={focused ? '#111A2E' : '#0C1220'}
                                stroke={node.color}
                                strokeWidth={focused ? 2.2 : 1.3}
                                filter={focused ? 'url(#softGlow)' : undefined}
                              />
                              <text x="385" y={node.y + 32} textAnchor="middle" fill={node.color} fontSize="10.5" fontWeight="600">
                                {node.label}
                              </text>
                              <text x="385" y={node.y + 52} textAnchor="middle" fill="#94A3B8" fontSize="9.5">
                                {node.sub}
                              </text>
                            </motion.g>
                          );
                        })}

                        {/* Synthesis Output Node */}
                        <motion.g
                          initial={{ opacity: 0, scale: 0.92 }}
                          whileInView={{ opacity: 1, scale: 1 }}
                          viewport={{ once: true, amount: 0.3 }}
                          transition={{ duration: 0.55, delay: 0.5, ease: OV_EASE }}
                          style={{ transformOrigin: '573px 170px' }}
                        >
                          <rect x="520" y="114" width="106" height="112" rx="16" fill="#111A2E" stroke="#34D399" strokeWidth="1.8" />
                          <text x="573" y="162" textAnchor="middle" fill="#34D399" fontSize="10.5" fontWeight="600">
                            SYNTHESIS
                          </text>
                          <text x="573" y="180" textAnchor="middle" fill="#CBD5E1" fontSize="9.5">
                            Final report
                          </text>
                          <text x="573" y="196" textAnchor="middle" fill="#94A3B8" fontSize="9">
                            &amp; citations
                          </text>
                        </motion.g>
                      </svg>
                    </div>

                    {/* Architecture Breakdown */}
                    <div className="lg:col-span-5 space-y-2.5">
                      {[
                        { id: null, title: 'Coordinator Agent', color: '#38BDF8', desc: 'Decomposes your request into a dependency-ordered task plan and assigns the right departments.' },
                        { id: 'web', title: 'Web Search Agent', color: '#22D3EE', desc: 'Finds relevant market context, news, and URL extracts with citations when grounding is available.' },
                        { id: 'doc', title: 'PDF / Document Parser', color: '#60A5FA', desc: 'Extracts facts and metrics from uploaded reports, PDFs, and CSV/Excel spreadsheets.' },
                        { id: 'obs', title: 'Synthesis & Observability', color: '#A78BFA', desc: 'Combines findings into structured outputs while recording durations, token estimates, and logs.' },
                      ].map((row) => {
                        const focused = activeArchId !== null && activeArchId === row.id;
                        return (
                          <button
                            key={row.title}
                            type="button"
                            onMouseEnter={() => setActiveArchId(row.id)}
                            onMouseLeave={() => setActiveArchId(null)}
                            className={`w-full text-left p-3.5 rounded-xl border transition-all duration-200 cursor-pointer ${
                              focused
                                ? 'bg-[#111A2E]/90 border-[rgba(56,189,248,0.42)] translate-x-1'
                                : 'bg-transparent border-transparent hover:bg-[#0C1220]/60 hover:border-[rgba(148,179,235,0.12)]'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: row.color, boxShadow: focused ? `0 0 10px ${row.color}` : undefined }}
                                aria-hidden="true"
                              />
                              <h3 className="text-sm font-semibold text-[#F1F5F9]">{row.title}</h3>
                            </div>
                            <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed pl-3.5">{row.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </ParallaxLayer>
          </div>
        </section>

        {/* Chapter 03 — Five Stages with Progressive Scroll Timeline */}
        <section
          ref={workflowRef}
          id="chapter-03"
          className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="mask" className="max-w-2xl mb-12">
              <p className="font-mono-tech text-xs tracking-[0.2em] text-[#38BDF8] mb-3">
                Chapter 03 · Workflow
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                Five stages. One intelligent workflow.
              </h2>
            </ScrollReveal>

            {/* Progressive Scroll-Drawn Connector Line */}
            <div className="hidden md:block relative h-[2px] mb-6 mx-8 rounded-full bg-[rgba(148,179,235,0.12)] overflow-hidden">
              <motion.div
                style={{
                  scaleX: workflowProgress,
                  transformOrigin: '0% 50%',
                  background: 'linear-gradient(90deg, #22D3EE 0%, #3B82F6 35%, #8B5CF6 70%, #34D399 100%)',
                }}
                className="h-full w-full shadow-[0_0_16px_rgba(56,189,248,0.8)]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {WORKFLOW_STAGES.map((stage, i) => (
                <ScrollReveal key={stage.step} variant="depth" delay={i * 0.08}>
                  <TiltCard glowColor={`${stage.color}28`} borderGlow={`${stage.color}99`} maxTilt={6} className="h-full">
                    <div className="h-full rounded-2xl bg-[#0C1220]/90 border border-[rgba(148,179,235,0.14)] p-5 flex flex-col justify-between backdrop-blur-md">
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-mono-tech text-xs font-semibold" style={{ color: stage.color }}>
                            {stage.step}
                          </span>
                          <span className="relative flex h-2 w-2">
                            <span
                              className="ov-pulse-ring absolute inline-flex h-full w-full rounded-full opacity-60"
                              style={{ backgroundColor: stage.color, animationDelay: `${i * 0.35}s` }}
                            />
                            <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: stage.color }} />
                          </span>
                        </div>
                        <h3 className="font-display text-sm font-semibold text-[#F1F5F9]">
                          {stage.title}
                        </h3>
                        <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">{stage.desc}</p>
                      </div>
                      <div
                        className="mt-5 h-0.5 w-full rounded-full opacity-65"
                        style={{ background: `linear-gradient(90deg, ${stage.color}, transparent)` }}
                        aria-hidden="true"
                      />
                    </div>
                  </TiltCard>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Chapter 04 — Interactive Intelligence Showcase */}
        <section id="chapter-04" className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal className="flex flex-wrap items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <p className="font-mono-tech text-xs tracking-[0.2em] text-[#22D3EE] mb-3">
                  Chapter 04 · Interactive Preview
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                  Watch intelligence work in real time.
                </h2>
                <p className="text-sm text-[#94A3B8] mt-2">
                  Simulated walkthrough of the exact five-stage flow used inside the live workspace.
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <MagneticButton strength={0.2}>
                  <button
                    type="button"
                    onClick={startDemo}
                    className="h-10 px-5 rounded-lg ov-accent-btn text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {demoRunning ? 'Running Preview...' : 'Run Preview'}
                  </button>
                </MagneticButton>
                <button
                  type="button"
                  onClick={() => {
                    setDemoRunning(false);
                    setDemoStep(0);
                  }}
                  className="h-10 px-3.5 rounded-lg ov-ghost-btn bg-[#0C1220] border border-[rgba(148,179,235,0.16)] text-xs text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </ScrollReveal>

            <ScrollReveal variant="depth">
              <div className="rounded-3xl bg-[#080C16]/90 border border-[rgba(148,179,235,0.16)] backdrop-blur-xl overflow-hidden shadow-[0_28px_80px_-34px_rgba(37,99,235,0.38)]">
                <div className="px-5 py-3 border-b border-[rgba(148,179,235,0.12)] flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                  <span className="font-medium text-[#E2E8F0]">
                    Simulated Walkthrough · Launch Brief Comparison
                  </span>
                  <span className="font-mono-tech text-[11px] text-[#38BDF8]">
                    Step {demoStep + 1} / {DEMO_STEPS.length}
                  </span>
                </div>

                {/* Animated Progress Beam */}
                <div className="h-[2px] w-full bg-[rgba(148,179,235,0.08)] overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-[#22D3EE] via-[#3B82F6] to-[#34D399]"
                    animate={{ width: `${((demoStep + 1) / DEMO_STEPS.length) * 100}%` }}
                    transition={{ duration: 0.45, ease: OV_EASE }}
                  />
                </div>

                <div className="divide-y divide-[rgba(148,179,235,0.08)]">
                  {DEMO_STEPS.map((st, idx) => {
                    const completed = idx < demoStep;
                    const active = idx === demoStep;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setDemoRunning(false);
                          setDemoStep(idx);
                        }}
                        className="relative w-full px-5 py-4 flex flex-wrap sm:flex-nowrap items-start justify-between gap-4 text-left transition-colors cursor-pointer hover:bg-[#0C1220]/70"
                      >
                        {active && (
                          <motion.div
                            layoutId="demoStepActive"
                            transition={OV_SPRING}
                            className="absolute inset-0 bg-[#111A2E]/75 border-l-2 border-[#38BDF8]"
                          />
                        )}
                        <div className="relative z-10 flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 shrink-0">
                            {completed ? (
                              <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={OV_SPRING}>
                                <CheckCircle2 className="w-4 h-4 text-[#34D399]" />
                              </motion.div>
                            ) : active ? (
                              <Sparkles className="w-4 h-4 text-[#38BDF8] animate-pulse" />
                            ) : (
                              <Clock className="w-4 h-4 text-[#475569]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-[#F1F5F9]">{st.actor}</span>
                              <span className="text-[#64748B]" aria-hidden="true">·</span>
                              <span className={active ? 'text-[#38BDF8]' : completed ? 'text-[#34D399]' : 'text-[#64748B]'}>
                                {st.status}
                              </span>
                            </div>
                            <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">{st.trace}</p>
                          </div>
                        </div>
                        <span className="relative z-10 font-mono-tech text-[11px] text-[#64748B] shrink-0">
                          {st.duration}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="px-5 py-3.5 bg-[#060913]/90 border-t border-[rgba(148,179,235,0.12)] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">
                    Preview only — sign in to run live missions connected to the real backend orchestrator.
                  </span>
                  <button
                    type="button"
                    onClick={primaryAction}
                    className="group font-medium text-[#38BDF8] hover:text-[#7DD3FC] inline-flex items-center gap-1 cursor-pointer"
                  >
                    Launch Real Workspace
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* Chapter 05 — The Agent Network */}
        <section id="chapter-05" className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal className="flex flex-wrap items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <p className="font-mono-tech text-xs tracking-[0.2em] text-[#A78BFA] mb-3">
                  Chapter 05 · Agent Ecosystem
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                  {DEPARTMENTS.length} specialized departments under one roof.
                </h2>
                <p className="text-sm text-[#94A3B8] mt-2">
                  Each department has custom instructions, output style controls, dedicated prompts,
                  and direct routing from the Master Coordinator.
                </p>
              </div>
              <button
                type="button"
                onClick={primaryAction}
                className="group text-sm font-medium text-[#38BDF8] hover:text-[#7DD3FC] inline-flex items-center gap-1.5 cursor-pointer"
              >
                Explore all {DEPARTMENTS.length} agents
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {specialistHighlight.map((dept, i) => (
                <ScrollReveal key={dept.id} variant="depth" delay={i * 0.045}>
                  <TiltCard
                    glowColor={`${dept.accentHex}24`}
                    borderGlow={`${dept.accentHex}99`}
                    maxTilt={5.5}
                    className="h-full"
                  >
                    <div className="group h-full rounded-2xl bg-[#0C1220]/90 border border-[rgba(148,179,235,0.12)] p-5 flex flex-col justify-between backdrop-blur-md">
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <div
                            className="w-10 h-10 rounded-xl bg-[#111A2E] border border-[rgba(148,179,235,0.14)] flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1.32,0.36,1)] group-hover:scale-110 group-hover:rotate-3"
                            style={{ color: dept.accentHex }}
                          >
                            <DeptIcon name={dept.iconName} className="w-4.5 h-4.5" />
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className="w-1.5 h-1.5 rounded-full animate-pulse"
                              style={{ backgroundColor: dept.accentHex, boxShadow: `0 0 8px ${dept.accentHex}` }}
                              aria-hidden="true"
                            />
                            <span className="font-mono-tech text-xs text-[#64748B]">{dept.number}</span>
                          </div>
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#F1F5F9]">
                          {dept.name}
                        </h3>
                        <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">
                          {dept.tagline}
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-[rgba(148,179,235,0.08)] flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#64748B] group-hover:text-[#CBD5E1] transition-colors">
                        {dept.capabilities.slice(0, 2).map((cap, ci) => (
                          <span key={cap} className="inline-flex items-center gap-2">
                            {ci > 0 && <span aria-hidden="true">·</span>}
                            {cap}
                          </span>
                        ))}
                      </div>
                    </div>
                  </TiltCard>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Chapter 06 — Human Oversight */}
        <section id="chapter-06" className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
            <ScrollReveal variant="left" className="lg:col-span-5">
              <p className="font-mono-tech text-xs tracking-[0.2em] text-[#34D399] mb-3">
                Chapter 06 · Human Oversight
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                Autonomy with human control.
              </h2>
              <p className="text-sm sm:text-base text-[#94A3B8] mt-3 leading-relaxed">
                Whenever you run a mission in Approval mode, the Coordinator pauses before executing
                specialist waves. Inspect the plan in the Approval Center and decide whether to
                approve or reject.
              </p>
              <button
                type="button"
                onClick={primaryAction}
                className="mt-6 h-10 px-5 rounded-lg ov-ghost-btn bg-[#0C1220] border border-[rgba(52,211,153,0.38)] text-xs font-semibold text-[#34D399] hover:bg-[#34D399]/10 cursor-pointer"
              >
                Open Approval Center after sign-in
              </button>
            </ScrollReveal>

            <ScrollReveal variant="right" delay={0.08} className="lg:col-span-7">
              <motion.div
                animate={{
                  borderColor:
                    previewDecision === 'approved'
                      ? 'rgba(52,211,153,0.55)'
                      : previewDecision === 'rejected'
                        ? 'rgba(251,113,133,0.52)'
                        : 'rgba(148,179,235,0.16)',
                  boxShadow:
                    previewDecision === 'approved'
                      ? '0 0 44px -18px rgba(52,211,153,0.45)'
                      : previewDecision === 'rejected'
                        ? '0 0 44px -18px rgba(251,113,133,0.4)'
                        : '0 24px 64px -30px rgba(0,0,0,0.85)',
                }}
                transition={{ duration: 0.35 }}
                className="rounded-3xl bg-[#080C16]/92 border p-6 sm:p-8 space-y-5 backdrop-blur-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F1F5F9]">Interactive Approval Preview</span>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={previewDecision}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      className={`font-mono-tech ${
                        previewDecision === 'approved'
                          ? 'text-[#34D399]'
                          : previewDecision === 'rejected'
                            ? 'text-[#FB7185]'
                            : 'text-[#FBBF24]'
                      }`}
                    >
                      {previewDecision === 'pending'
                        ? 'awaiting_approval'
                        : previewDecision === 'approved'
                          ? 'approved · continuing'
                          : 'rejected · halted'}
                    </motion.span>
                  </AnimatePresence>
                </div>

                <div className="rounded-2xl bg-[#0C1220] border border-[rgba(148,179,235,0.12)] p-5 space-y-2">
                  <div className="text-sm font-semibold text-[#F1F5F9]">
                    Market Analysis &amp; Competitor Comparison Plan
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    Reason for pause: Approval mode requires explicit operator review before
                    dispatching Research, Data Lab, and Executive Strategy tasks.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <motion.button
                    type="button"
                    whileHover={{ y: -1, scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setPreviewDecision('approved')}
                    className="h-10 px-5 rounded-lg bg-[#34D399] text-[#04120C] text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_24px_-8px_rgba(52,211,153,0.65)] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve &amp; Continue
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setPreviewDecision('rejected')}
                    className="h-10 px-5 rounded-lg bg-[#FB7185]/12 border border-[#FB7185]/35 text-[#FB7185] text-xs font-semibold hover:bg-[#FB7185]/20 cursor-pointer"
                  >
                    Reject Plan
                  </motion.button>
                  {previewDecision !== 'pending' && (
                    <button
                      type="button"
                      onClick={() => setPreviewDecision('pending')}
                      className="text-xs text-[#94A3B8] hover:text-white ml-auto cursor-pointer"
                    >
                      Reset preview
                    </button>
                  )}
                </div>
              </motion.div>
            </ScrollReveal>
          </div>
        </section>

        {/* Chapter 07 — Telemetry */}
        <section id="chapter-07" className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="mask" className="max-w-2xl mb-12">
              <p className="font-mono-tech text-xs tracking-[0.2em] text-[#60A5FA] mb-3">
                Chapter 07 · Observability
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                Every operation. Measurable.
              </h2>
              <p className="text-sm sm:text-base text-[#94A3B8] mt-3 leading-relaxed">
                Inside your authenticated workspace, ORVENTRA AI computes real operational metrics
                directly from your stored mission records—no placeholder numbers.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Estimated Tokens', desc: 'Computed from mission task inputs and generated outputs against your configured reference budget.', accent: '#38BDF8', w: '78%' },
                { label: 'Task Latency', desc: 'Records execution duration in milliseconds per agent stage inside every completed run.', accent: '#22D3EE', w: '64%' },
                { label: 'Completion & Failure Rates', desc: 'Tracks settled, failed, paused, and pending-approval tasks across all 15 departments.', accent: '#34D399', w: '88%' },
                { label: 'Reference Cost Estimate', desc: 'Uses a transparent Flash-class reference rate per 1K tokens for planning and forecasting.', accent: '#A78BFA', w: '56%' },
              ].map((m, i) => (
                <ScrollReveal key={m.label} variant="depth" delay={i * 0.06}>
                  <TiltCard glowColor={`${m.accent}20`} borderGlow={`${m.accent}88`} maxTilt={5} className="h-full">
                    <div className="h-full rounded-2xl bg-[#0C1220]/90 border border-[rgba(148,179,235,0.14)] p-6 flex flex-col justify-between backdrop-blur-md">
                      <div>
                        <div className="h-1 w-full rounded-full bg-[rgba(148,179,235,0.10)] mb-5 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: m.w }}
                            viewport={{ once: true, amount: 0.4 }}
                            transition={{ duration: 0.9, delay: 0.15 + i * 0.08, ease: OV_EASE }}
                            className="relative h-full rounded-full ov-shimmer-bar overflow-hidden"
                            style={{ backgroundColor: m.accent }}
                          />
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#F1F5F9]">{m.label}</h3>
                        <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">{m.desc}</p>
                      </div>
                    </div>
                  </TiltCard>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Chapter 08 — Security & Reliability */}
        <section id="chapter-08" className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]">
          <div className="max-w-7xl mx-auto">
            <div className="grid lg:grid-cols-12 gap-10 items-center mb-12">
              <ScrollReveal variant="mask" className="lg:col-span-6">
                <p className="font-mono-tech text-xs tracking-[0.2em] text-[#22E6FF] mb-3 uppercase">
                  Chapter 08 · Security &amp; Reliability
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2F7FF] tracking-tight">
                  Practical safeguards built into the stack.
                </h2>
                <p className="text-sm sm:text-base text-[#93A4BD] mt-3 leading-relaxed max-w-xl">
                  Every safeguard below reflects security controls implemented directly inside this
                  repository—authenticated API routes, isolated workspaces, server-side secret
                  handling, and explicit human approval gates.
                </p>
              </ScrollReveal>

              <ScrollReveal variant="depth" delay={0.08} className="lg:col-span-6 relative">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-4"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 50%, rgba(46,229,168,0.14) 0%, rgba(34,230,255,0.08) 42%, transparent 72%)',
                  }}
                />
                <ViewportMount
                  className="h-[300px] sm:h-[340px] lg:h-[380px] flex items-center justify-center"
                  rootMargin="320px 0px"
                  fallback={
                    <div className="w-full h-full flex items-center justify-center" aria-hidden="true">
                      <div className="w-36 h-36 rounded-full border border-[rgba(46,229,168,0.22)] bg-[radial-gradient(circle,rgba(46,229,168,0.12)_0%,transparent_72%)] animate-pulse" />
                    </div>
                  }
                >
                  <Suspense fallback={<div className="h-[300px] sm:h-[340px] lg:h-[380px]" />}>
                    <SecurityCore3D />
                  </Suspense>
                </ViewportMount>
              </ScrollReveal>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {SECURITY_ITEMS.map((item, i) => {
                const Icon = item.icon;
                return (
                  <ScrollReveal key={item.title} variant="mask" delay={i * 0.05}>
                    <TiltCard glowColor="rgba(34,230,255,0.16)" borderGlow="rgba(34,230,255,0.52)" maxTilt={4.5} className="h-full">
                      <div className="group h-full rounded-2xl ov-glass-panel p-6">
                        <div className="w-10 h-10 rounded-xl bg-[#0E182B] border border-[rgba(34,230,255,0.24)] flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                          <Icon className="w-5 h-5 text-[#22E6FF]" />
                        </div>
                        <h3 className="font-display text-sm font-semibold text-[#F2F7FF]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#93A4BD] mt-2 leading-relaxed">{item.detail}</p>
                      </div>
                    </TiltCard>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pricing / Workspace Access */}
        <section id="pricing" className="py-24 px-5 sm:px-8 border-t border-[rgba(186,214,255,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="mask" className="text-center max-w-2xl mx-auto mb-12">
              <p className="font-mono-tech text-xs tracking-[0.22em] text-[#22E6FF] mb-3 uppercase">
                Workspace Access
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2F7FF] tracking-tight">
                Transparent access built around your own deployment.
              </h2>
              <p className="text-sm sm:text-base text-[#93A4BD] mt-3 leading-relaxed">
                ORVENTRA AI runs directly inside your workspace with Firebase Authentication,
                Firestore persistence, and server-side AI routing.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  tier: 'Public Explorer',
                  price: 'Open Access',
                  subtitle: 'Discover ORVENTRA AI before signing in.',
                  accent: '#38BDF8',
                  features: [
                    'Interactive 3D humanoid showcase',
                    'Live public AI assistant (SSE)',
                    'Architecture & workflow walkthrough',
                    'Zero private workspace exposure',
                  ],
                  cta: 'Try Live Agent',
                  onClick: () => scrollToSection('live-agent-section'),
                },
                {
                  tier: 'Operator Console',
                  price: 'Your Account',
                  subtitle: 'Full authenticated multi-agent intelligence OS.',
                  accent: '#22E6FF',
                  featured: true,
                  features: [
                    `Master Orchestrator + ${DEPARTMENTS.length} departments`,
                    'Private Live Agent with mission context',
                    'Deep Research, Documents & Data Lab',
                    'Approval Center & real-time telemetry',
                  ],
                  cta: 'Open Console',
                  onClick: primaryAction,
                },
                {
                  tier: 'Team Workspaces',
                  price: 'Custom Setup',
                  subtitle: 'Isolated multi-workspace deployment on your Firebase project.',
                  accent: '#7C6BFF',
                  features: [
                    'Owner-scoped Firestore isolation',
                    'Server-side secret & API key handling',
                    'Configurable model failover chain',
                    'Exportable reports & audit trails',
                  ],
                  cta: 'Read Docs',
                  onClick: () => setModalDoc('docs'),
                },
              ].map((plan, i) => (
                <ScrollReveal key={plan.tier} variant="depth" delay={i * 0.06}>
                  <TiltCard
                    glowColor={`${plan.accent}22`}
                    borderGlow={`${plan.accent}88`}
                    maxTilt={4.5}
                    className="h-full"
                  >
                    <div
                      className={`h-full rounded-3xl p-7 flex flex-col justify-between ov-glass-panel ${
                        plan.featured ? 'ov-border-beam border-[#22E6FF]/45' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <span
                            className="font-mono-tech text-[11px] uppercase tracking-[0.16em]"
                            style={{ color: plan.accent }}
                          >
                            {plan.tier}
                          </span>
                          {plan.featured && (
                            <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#22E6FF]">
                              Recommended
                            </span>
                          )}
                        </div>
                        <div className="font-display text-2xl sm:text-3xl font-semibold text-[#F2F7FF]">
                          {plan.price}
                        </div>
                        <p className="text-xs text-[#93A4BD] mt-2 leading-relaxed">{plan.subtitle}</p>
                        <ul className="mt-6 space-y-2.5">
                          {plan.features.map((f) => (
                            <li key={f} className="text-xs text-[#CBD5E1] flex items-center gap-2.5">
                              <CheckCircle2
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ color: plan.accent }}
                              />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={plan.onClick}
                        className={`mt-7 h-10 w-full rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-200 ${
                          plan.featured
                            ? 'bg-white text-[#050811] hover:bg-[#EAF8FF] shadow-[0_8px_28px_-10px_rgba(255,255,255,0.42)]'
                            : 'bg-[rgba(255,255,255,0.04)] hover:bg-[rgba(255,255,255,0.09)] border border-[rgba(255,255,255,0.16)] hover:border-[rgba(34,230,255,0.45)] text-[#E2E8F0] hover:text-white'
                        }`}
                      >
                        {plan.cta}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </TiltCard>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Chapter 09 — FAQ & Final CTA */}
        <section id="chapter-09" className="py-24 px-5 sm:px-8 border-t border-[rgba(148,179,235,0.08)]">
          <div className="max-w-4xl mx-auto">
            <ScrollReveal className="text-center mb-12">
              <p className="font-mono-tech text-xs tracking-[0.2em] text-[#22D3EE] mb-3">
                Chapter 09 · Questions
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F8FAFC] tracking-tight">
                Frequently asked questions.
              </h2>
            </ScrollReveal>

            <div className="space-y-3">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <motion.div
                    key={faq.q}
                    animate={{
                      borderColor: isOpen ? 'rgba(56,189,248,0.42)' : 'rgba(148,179,235,0.14)',
                    }}
                    className="rounded-2xl bg-[#0C1220]/90 border overflow-hidden backdrop-blur-md transition-colors hover:border-[rgba(56,189,248,0.3)]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="font-display text-sm sm:text-base font-medium text-[#F1F5F9]">
                        {faq.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#94A3B8] shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isOpen ? 'rotate-180 text-[#38BDF8]' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.28, ease: OV_EASE }}
                          className="overflow-hidden"
                        >
                          <p className="px-6 pb-5 text-sm text-[#94A3B8] leading-relaxed">
                            {faq.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>

            {/* Final CTA Banner */}
            <ScrollReveal variant="depth" className="mt-20">
              <div className="rounded-3xl ov-border-beam bg-gradient-to-br from-[#0C1428] via-[#0B1220] to-[#13102A] border border-[rgba(56,189,248,0.32)] p-10 sm:p-14 text-center relative overflow-hidden shadow-[0_32px_96px_-36px_rgba(56,189,248,0.45)]">
                <div
                  aria-hidden="true"
                  className="ov-drift absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'radial-gradient(ellipse 68% 58% at 50% 0%, rgba(56,189,248,0.24), transparent 72%)',
                  }}
                />
                <div className="relative z-10 max-w-2xl mx-auto">
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#F8FAFC] leading-tight tracking-tight">
                    <SplitTextReveal
                      text="Your next operation starts"
                      gradientTail="with intelligence."
                      delay={0.05}
                    />
                  </h2>
                  <p className="text-sm sm:text-base text-[#94A3B8] mt-4">
                    Turn complex tasks into coordinated AI workflows.
                  </p>
                  <div className="mt-8 flex justify-center">
                    <MagneticButton strength={0.3}>
                      <button
                        type="button"
                        onClick={primaryAction}
                        className="group h-12 px-9 rounded-full bg-white text-[#050811] hover:bg-[#EAF8FF] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer shadow-[0_12px_36px_-10px_rgba(255,255,255,0.45)] hover:shadow-[0_16px_42px_-10px_rgba(34,230,255,0.5)] transition-all duration-200"
                      >
                        <span>Open Console</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </MagneticButton>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[rgba(148,179,235,0.10)] bg-[#020408]/90 backdrop-blur-md px-5 sm:px-8 py-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <OrventraLogo size={26} />
            <p className="text-xs text-[#64748B] mt-3 max-w-xs">
              Autonomous multi-agent operations environment with real-time orchestration and human
              oversight.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#94A3B8]">
            <button type="button" onClick={() => scrollToSection('showcase')} className="hover:text-white transition-colors cursor-pointer">
              Product
            </button>
            <button type="button" onClick={() => scrollToSection('chapter-02')} className="hover:text-white transition-colors cursor-pointer">
              Architecture
            </button>
            <button type="button" onClick={() => setModalDoc('docs')} className="hover:text-white transition-colors cursor-pointer">
              Documentation
            </button>
            <button type="button" onClick={() => setModalDoc('privacy')} className="hover:text-white transition-colors cursor-pointer">
              Privacy
            </button>
            <button type="button" onClick={() => setModalDoc('terms')} className="hover:text-white transition-colors cursor-pointer">
              Terms
            </button>
            <button type="button" onClick={() => onNavigateAuth('/login')} className="hover:text-white transition-colors cursor-pointer">
              Login
            </button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-[rgba(148,179,235,0.08)] flex flex-wrap items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>© {new Date().getFullYear()} ORVENTRA AI. All rights reserved.</span>
          <span className="inline-flex items-center gap-1.5">
            <Network className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{health?.geminiConfigured ? 'Orchestrator engine ready' : 'Configure model key in Secrets'}</span>
          </span>
        </div>
      </footer>

      {/* Docs / Privacy / Terms Modal */}
      <AnimatePresence>
        {modalDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalDoc(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: OV_EASE }}
              className="relative z-10 max-w-lg w-full rounded-2xl ov-border-beam bg-[#0C1220] border border-[rgba(148,179,235,0.18)] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#F1F5F9]">
                  {modalDoc === 'docs'
                    ? 'Platform Documentation'
                    : modalDoc === 'privacy'
                      ? 'Privacy Overview'
                      : 'Terms of Use'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalDoc(null)}
                  className="p-1 text-[#94A3B8] hover:text-white cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {modalDoc === 'docs' && (
                <div className="space-y-3 text-xs text-[#94A3B8] leading-relaxed">
                  <p>
                    ORVENTRA AI runs an Express API with Zod validation and server-side model
                    orchestration paired with Firebase Authentication and Cloud Firestore.
                  </p>
                  <p>
                    Key routes: <code className="text-[#38BDF8]">/api/health</code>,{' '}
                    <code className="text-[#38BDF8]">/api/orchestrator/plan</code>, and SSE
                    execution streaming inside the private Command Center.
                  </p>
                  <p>
                    Sign in to access New Mission, Approval Center, Document Intelligence, Data
                    Intelligence, Deep Research, Workflows, Reports, and Analytics.
                  </p>
                </div>
              )}
              {modalDoc === 'privacy' && (
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Your workspaces, missions, knowledge documents, and reports are stored in your
                  configured Firebase Firestore database and isolated by owner UID under the
                  repository security rules.
                </p>
              )}
              {modalDoc === 'terms' && (
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Operators remain responsible for reviewing AI-generated reports, research
                  citations, and approval-gated plans before relying on outputs in production
                  decisions.
                </p>
              )}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setModalDoc(null)}
                  className="h-9 px-4 rounded-lg ov-ghost-btn bg-[#111A2E] border border-[rgba(148,179,235,0.16)] text-xs font-medium text-[#E2E8F0] hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Public Live Agent is embedded inside #live-agent-section above */}
    </div>
  );
}
