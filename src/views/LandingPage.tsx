import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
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
import { DeptIcon } from '../components/DeptIcon';
import { FlipShowcaseCard, ScrollReveal, TiltCard } from '../components/ShowcaseCards';
import {
  AmbientCursor,
  CinematicLineReveal,
  CountUpMetric,
  MagneticButton,
  OV_EASE,
  OV_SPRING,
  ParallaxLayer,
  ScrollProgressBar,
  SplitTextReveal,
  SpotlightCard,
} from '../components/MotionSystem';
import { useOrventraScrollChoreography } from '../lib/gsap';

export type PublicRoute = '/' | '/login' | '/signup' | '/forgot-password';

const CORE_ROLES = [
  {
    idx: 0,
    title: 'Coordinator',
    short: 'Plans & delegates',
    accent: '#A855F7',
    detail: 'Splits complex objectives into dependency-ordered subtasks and assigns specialist agents across parallel waves.',
  },
  {
    idx: 1,
    title: 'Web Research',
    short: 'Live search & URLs',
    accent: '#F0EBEB',
    detail: 'Gathers current facts, inspects submitted URLs, and builds cited research briefs with quota-safe failover.',
  },
  {
    idx: 2,
    title: 'Documents',
    short: 'PDF, OCR & tables',
    accent: '#7C3AED',
    detail: 'Extracts structured content and metrics from attached PDFs, reports, and text files inside the workspace.',
  },
  {
    idx: 3,
    title: 'Data Lab',
    short: 'CSV & XLSX profiling',
    accent: '#C4B5FD',
    detail: 'Runs statistical profiling, correlation scans, and chart summaries over uploaded spreadsheets.',
  },
  {
    idx: 4,
    title: 'Synthesis',
    short: 'Structured reports',
    accent: '#7DD99A',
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
      <TiltCard glowColor="rgba(124,58,237,0.14)" borderGlow="rgba(255,255,255,0.40)" maxTilt={4}>
        <div className="h-full rounded-xl bg-[#020107]/96 border border-[rgba(255,255,255,0.09)] p-6">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono-tech text-xs text-[#6F627A] tabular-nums">
              {String(idx + 1).padStart(2, '0')}
            </span>
          </div>
          <h3 className="font-display text-base font-semibold text-[#F0EBEB]">{item.label}</h3>
          <p className="text-sm text-[#9E90A8] mt-2 leading-relaxed">{item.detail}</p>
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
    accent: '#A855F7',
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
    accent: '#F0EBEB',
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
    accent: '#7C3AED',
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
    accent: '#C4B5FD',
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
    accent: '#7DD99A',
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
    accent: '#B794F6',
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
    color: '#F0EBEB',
  },
  {
    step: '02',
    title: 'Planning & Delegation',
    desc: 'The Coordinator builds a dependency-ordered execution plan and assigns specialist departments.',
    color: '#A855F7',
  },
  {
    step: '03',
    title: 'Live Execution',
    desc: 'Agents run in parallel waves, streaming status logs, research citations, and outputs via SSE.',
    color: '#C4B5FD',
  },
  {
    step: '04',
    title: 'Human Approval',
    desc: 'In Approval mode, missions pause for operator sign-off before proceeding with execution.',
    color: '#7C3AED',
  },
  {
    step: '05',
    title: 'Synthesis & Results',
    desc: 'The Synthesis Engine delivers a structured report with review notes and measured run metrics.',
    color: '#7DD99A',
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
  { id: 'web', y: 26, label: 'WEB SEARCH AGENT', sub: 'Current sources & URLs', color: '#F0EBEB', pathIn: 'M 190 170 C 245 170, 245 64, 305 64', pathOut: 'M 465 64 C 505 64, 505 128, 520 128' },
  { id: 'doc', y: 132, label: 'DOCUMENT PARSER', sub: 'PDF, OCR & datasets', color: '#A855F7', pathIn: 'M 190 170 C 245 170, 245 170, 305 170', pathOut: 'M 465 170 L 520 170' },
  { id: 'obs', y: 238, label: 'OBSERVABILITY ENGINE', sub: 'Tokens, latency & traces', color: '#7C3AED', pathIn: 'M 190 170 C 245 170, 245 276, 305 276', pathOut: 'M 465 276 C 505 276, 505 212, 520 212' },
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

const DEPT_CONNECTIONS: Record<string, string[]> = {
  command: ['research', 'data', 'engineering', 'business', 'documents', 'security', 'opportunities', 'marketing'],
  research: ['command', 'documents', 'business', 'marketing', 'opportunities'],
  data: ['command', 'engineering', 'business', 'documents'],
  engineering: ['command', 'data', 'security', 'documents'],
  business: ['command', 'research', 'data', 'marketing'],
  documents: ['command', 'research', 'data', 'security'],
  security: ['command', 'engineering', 'documents'],
  opportunities: ['command', 'research', 'business', 'marketing'],
  marketing: ['command', 'research', 'business', 'opportunities'],
};

const MARQUEE_ITEMS = [
  { label: 'Multi-Agent Core', role: 'Orchestration' },
  { label: 'Cloud Firestore', role: 'Scoped State' },
  { label: 'Firebase Auth', role: 'Identity' },
  { label: 'Real-Time SSE', role: 'Live Streams' },
  { label: 'Deep Research', role: 'Grounded Citations' },
  { label: 'Data Lab', role: 'CSV & XLSX Profiling' },
  { label: 'Document Intelligence', role: 'PDF & OCR' },
  { label: 'Approval Gates', role: 'Human Oversight' },
  { label: 'Executive Synthesis', role: 'Verified Reports' },
  { label: 'Zod Validation', role: 'Typed Contracts' },
];

const TERMINAL_LINES = [
  'coordinator.plan("Q4 Launch Brief") -> delegating 3 parallel waves...',
  'research.ground("competitor benchmarks") -> 4 verified sources attached',
  'approval.gate("wave_2") -> operator sign-off confirmed · resuming',
  'synthesis.compile("executive_brief") -> deliverable saved to Archive',
];

function LiveTerminalLine({ reduced }: { reduced: boolean }) {
  const [lineIdx, setLineIdx] = useState(0);
  const [charCount, setCharCount] = useState(reduced ? TERMINAL_LINES[0].length : 0);

  useEffect(() => {
    if (reduced) return;
    const currentLine = TERMINAL_LINES[lineIdx];
    if (charCount < currentLine.length) {
      const t = window.setTimeout(() => setCharCount((c) => c + 1), 28);
      return () => window.clearTimeout(t);
    }
    const pause = window.setTimeout(() => {
      setCharCount(0);
      setLineIdx((i) => (i + 1) % TERMINAL_LINES.length);
    }, 2400);
    return () => window.clearTimeout(pause);
  }, [charCount, lineIdx, reduced]);

  const text = reduced ? TERMINAL_LINES[0] : TERMINAL_LINES[lineIdx].slice(0, charCount);

  return (
    <div className="mb-4 rounded-xl bg-[#020207]/90 border border-white/[0.08] px-3.5 py-2 flex items-center gap-2.5 text-left overflow-hidden">
      <span className="font-mono-tech text-[11px] text-[#F5C76B] shrink-0">&gt;</span>
      <span className="font-mono-tech text-[11px] text-[#DDD4E8] truncate">{text}</span>
      {!reduced && (
        <span
          aria-hidden="true"
          className="inline-block w-[6px] h-[13px] bg-[#A855F7] animate-pulse shrink-0 rounded-[1px]"
        />
      )}
    </div>
  );
}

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
    accent: '#F0EBEB',
  },
  {
    index: '02',
    phase: 'Planning Engine',
    title: 'Dependency-ordered task DAG',
    detail:
      'The Master Orchestrator decomposes complex goals into ordered subtasks, assigns specialist departments, and optionally pauses for human approval.',
    spec: 'DAG · APPROVAL GATE · ROUTING',
    accent: '#A855F7',
  },
  {
    index: '03',
    phase: 'Execution Mesh',
    title: 'Parallel autonomous departments',
    detail:
      '15 specialized agents research, architect, audit, and analyze in parallel with live server-sent telemetry streamed straight to your Command Center.',
    spec: '15 AGENTS · LIVE SSE · ISOLATED',
    accent: '#7C3AED',
  },
  {
    index: '04',
    phase: 'Verification Core',
    title: 'Unified synthesis & scoring',
    detail:
      'Quality assurance cross-checks findings, attaches cited sources, scores completeness, and saves an export-ready executive brief to your archive.',
    spec: 'QA SCORE · CITATIONS · EXPORTS',
    accent: '#7DD99A',
  },
];

function HorizontalStoryBand() {
  const bandRef = useRef<HTMLDivElement | null>(null);
  const stepRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [activeStage, setActiveStage] = useState(0);

  const { scrollYProgress } = useScroll({
    target: bandRef,
    offset: ['start 70%', 'end 68%'],
  });
  const railScaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.55 });
  const railDotTop = useTransform(railScaleY, [0, 1], ['0%', '96%']);

  useEffect(() => {
    const els = stepRefs.current.filter((el): el is HTMLDivElement => el !== null);
    if (!els.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            const idxAttr = entry.target.getAttribute('data-stage-index');
            const parsed = idxAttr ? Number(idxAttr) : -1;
            if (parsed >= 0) {
              bestIdx = parsed;
              bestRatio = entry.intersectionRatio;
            }
          }
        }
        if (bestIdx >= 0) setActiveStage(bestIdx);
      },
      { threshold: [0.15, 0.4, 0.7], rootMargin: '-26% 0px -36% 0px' },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const current = HORIZON_STAGES[activeStage] ?? HORIZON_STAGES[0];

  return (
    <section
      ref={bandRef}
      aria-label="Execution pipeline walkthrough"
      className="relative py-24 sm:py-28 px-5 sm:px-8 border-t border-white/[0.08]"
    >
      <div className="max-w-7xl mx-auto">
        <ScrollReveal variant="depth" className="flex flex-wrap items-end justify-between gap-6 mb-14">
          <div className="max-w-2xl">
            <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
              Execution Pipeline
            </p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold text-[#F2EEF6] tracking-[-0.03em] leading-[1.08]">
              <CinematicLineReveal>From raw directive to verified deliverable.</CinematicLineReveal>
            </h2>
            <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
              Every mission moves through four disciplined stages—from intake context to parallel
              specialist execution and scored synthesis.
            </p>
          </div>
          <p className="text-xs font-mono-tech tracking-[0.16em] text-[#E6C88A] tabular-nums">
            0{activeStage + 1} / 04
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Sticky Left Inspection Panel with Luminous Gold Progress Rail */}
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <div className="relative rounded-3xl ov-glass-panel border border-white/[0.11] p-6 sm:p-8 overflow-hidden shadow-[0_28px_72px_-26px_rgba(79,27,226,0.34)]">
              {/* Vertical Gold & Purple Scroll Progress Rail + Glowing Tracking Bead */}
              <div
                aria-hidden="true"
                className="absolute left-2.5 top-6 bottom-6 w-[4px] rounded-full bg-white/[0.08]"
              >
                <motion.div
                  style={{ scaleY: railScaleY, transformOrigin: '50% 0%' }}
                  className="w-full h-full rounded-full bg-gradient-to-b from-[#7C3AED] via-[#A855F7] to-[#F5C76B] shadow-[0_0_16px_rgba(245,199,107,0.65)]"
                />
                <motion.div
                  style={{ top: railDotTop }}
                  className="absolute left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#F5C76B] shadow-[0_0_14px_rgba(245,199,107,0.95),0_0_24px_rgba(168,85,247,0.65)] border border-[#FFF3C4]"
                />
              </div>

              <div className="pl-5 space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.2em] text-[#E6C88A]">
                    Active Stage · {current.index}
                  </span>
                  <span className="font-mono-tech text-[10.5px] tracking-[0.14em] uppercase text-[#A698B4]">
                    {current.phase}
                  </span>
                </div>

                {/* Abstract Stage Orbital Telemetry Graphic */}
                <div className="relative h-44 rounded-2xl bg-[#070512]/90 border border-white/[0.08] flex items-center justify-center overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 50%, rgba(124,58,237,0.22) 0%, rgba(245,199,107,0.08) 46%, transparent 74%)',
                    }}
                  />
                  <svg viewBox="0 0 260 150" className="w-56 h-36 relative z-10" aria-hidden="true">
                    <circle
                      cx="130"
                      cy="75"
                      r="54"
                      fill="none"
                      stroke="rgba(255,255,255,0.09)"
                      strokeWidth="1"
                    />
                    <circle
                      cx="130"
                      cy="75"
                      r="54"
                      fill="none"
                      stroke="rgba(168,85,247,0.34)"
                      strokeWidth="1"
                      strokeDasharray="6 14"
                      className="ov-dash-flow"
                    />
                    <motion.circle
                      cx="130"
                      cy="75"
                      r="42"
                      fill="none"
                      stroke="#F5C76B"
                      strokeOpacity="0.65"
                      strokeWidth="1.4"
                      strokeDasharray="264"
                      animate={{ strokeDashoffset: 264 - ((activeStage + 1) / 4) * 264 }}
                      transition={{ duration: 0.65, ease: OV_EASE }}
                      transform="rotate(-90 130 75)"
                    />
                    {/* Traveling glowing data packet around stage ring */}
                    <circle r="3.4" fill="#F5C76B">
                      <animateMotion dur="4.2s" repeatCount="indefinite" path="M 130 21 A 54 54 0 1 1 129.9 21 Z" />
                    </circle>
                    <circle r="2.6" fill="#C4B5FD">
                      <animateMotion dur="4.2s" begin="-2.1s" repeatCount="indefinite" path="M 130 21 A 54 54 0 1 1 129.9 21 Z" />
                    </circle>
                    <circle
                      cx="130"
                      cy="75"
                      r="26"
                      fill="rgba(79,27,226,0.18)"
                      stroke="rgba(168,85,247,0.55)"
                      strokeWidth="1.2"
                    />
                    <text
                      x="130"
                      y="79"
                      textAnchor="middle"
                      fill="#F2EEF6"
                      fontSize="14"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {current.index}
                    </text>
                  </svg>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={current.index}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.34, ease: OV_EASE }}
                    className="space-y-2.5"
                  >
                    <h3 className="font-display text-xl font-semibold text-[#F2EEF6] tracking-tight">
                      {current.title}
                    </h3>
                    <p className="text-sm text-[#A698B4] leading-relaxed">{current.detail}</p>
                    <div className="pt-3 border-t border-white/[0.08] font-mono-tech text-[10.5px] tracking-[0.16em] text-[#E6C88A]">
                      {current.spec}
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Subtle Stage Progress Dots */}
                <div className="flex items-center gap-2 pt-1">
                  {HORIZON_STAGES.map((stage, idx) => {
                    const isActive = idx === activeStage;
                    return (
                      <button
                        key={stage.index}
                        type="button"
                        onClick={() => {
                          setActiveStage(idx);
                          stepRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }}
                        aria-label={`Inspect stage ${stage.index}: ${stage.title}`}
                        className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                          isActive ? 'w-8 bg-[#F5C76B]' : 'w-2.5 bg-white/[0.16] hover:bg-white/[0.32]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Scrolling Step Cards */}
          <div className="lg:col-span-7 space-y-7">
            {HORIZON_STAGES.map((stage, i) => {
              const isCurrent = i === activeStage;
              return (
                <div
                  key={stage.index}
                  ref={(el) => {
                    stepRefs.current[i] = el;
                  }}
                  data-stage-index={i}
                >
                  <ScrollReveal variant="settle" delay={i * 0.05}>
                    <button
                      type="button"
                      onClick={() => setActiveStage(i)}
                      className={`w-full text-left rounded-2xl p-6 sm:p-8 border transition-all duration-300 cursor-pointer backdrop-blur-xl ${
                        isCurrent
                          ? 'bg-[linear-gradient(155deg,rgba(91,33,182,0.10)_0%,rgba(4,3,10,0.94)_60%,rgba(1,1,4,0.98)_100%)] border-[#F5C76B]/40 shadow-[0_22px_54px_-24px_rgba(124,58,237,0.28)]'
                          : 'bg-[rgba(3,2,8,0.84)] border-white/[0.08] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-4">
                        <span
                          className={`font-mono-tech text-xl font-medium tracking-tight tabular-nums ${
                            isCurrent ? 'text-[#F5C76B]' : 'text-[#8C7CA2]'
                          }`}
                        >
                          {stage.index}
                        </span>
                        <span className="font-mono-tech text-[10.5px] tracking-[0.18em] uppercase text-[#9E90A8]">
                          {stage.phase}
                        </span>
                      </div>
                      <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F2EEF6] tracking-tight">
                        {stage.title}
                      </h3>
                      <p className="text-sm text-[#A698B4] mt-2 leading-relaxed">{stage.detail}</p>
                      <div className="mt-5 pt-3.5 border-t border-white/[0.07] flex items-center justify-between font-mono-tech text-[10px] tracking-[0.14em] text-[#7D6E8F]">
                        <span>{stage.spec}</span>
                        {isCurrent && <span className="text-[#E6C88A]">ACTIVE STAGE</span>}
                      </div>
                    </button>
                  </ScrollReveal>
                </div>
              );
            })}
          </div>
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
  const [activeNav, setActiveNav] = useState<string>('Features');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [modalDoc, setModalDoc] = useState<'docs' | 'privacy' | 'terms' | 'sales' | null>(null);
  const prefersReducedMotion = useReducedMotion();

  // Interactive 3D Humanoid Robot state & live agent sync
  const [showcaseHovered, setShowcaseHovered] = useState(false);
  const [showcaseModeIdx, setShowcaseModeIdx] = useState(0);
  const [publicRobotState, setPublicRobotState] = useState<RobotLifecycleState>('idle');

  // Interactive Architecture diagram & Department Constellation focus
  const [activeArchId, setActiveArchId] = useState<string | null>(null);
  const [hoveredDeptId, setHoveredDeptId] = useState<string | null>(null);

  // Interactive preview state (Chapter 04)
  const [demoStep, setDemoStep] = useState(0);
  const [demoRunning, setDemoRunning] = useState(false);

  // Interactive approval preview state (Chapter 06)
  const [previewDecision, setPreviewDecision] = useState<'pending' | 'approved' | 'rejected'>('pending');

  // Scroll-linked & pointer-parallax refs
  const pageRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const heroDashboardRef = useRef<HTMLDivElement | null>(null);
  const problemRef = useRef<HTMLDivElement | null>(null);
  const workflowRef = useRef<HTMLDivElement | null>(null);
  useOrventraScrollChoreography(pageRef);

  const heroPtrX = useMotionValue(0);
  const heroPtrY = useMotionValue(0);
  const heroCardX = useSpring(heroPtrX, { stiffness: 110, damping: 24, mass: 0.6 });
  const heroCardY = useSpring(heroPtrY, { stiffness: 110, damping: 24, mass: 0.6 });

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroY = useTransform(heroProgress, [0, 1], [0, 62]);
  const heroOpacity = useTransform(heroProgress, [0, 0.85], [1, 0.24]);
  const heroCoreY = useTransform(heroProgress, [0, 1], [0, -34]);
  const heroCoreScale = useTransform(heroProgress, [0, 1], [1, 1.06]);

  // 5(a) Hero dashboard starts visibly tilted in 3D perspective and flattens/scales smoothly on scroll
  const { scrollYProgress: dashScrollProgress } = useScroll({
    target: heroDashboardRef,
    offset: ['start 96%', 'center 46%'],
  });
  const dashRotateX = useSpring(useTransform(dashScrollProgress, [0, 1], [24, 0]), {
    stiffness: 135,
    damping: 22,
    mass: 0.55,
  });
  const dashScale = useSpring(useTransform(dashScrollProgress, [0, 1], [0.87, 1]), {
    stiffness: 135,
    damping: 22,
    mass: 0.55,
  });
  const dashY = useSpring(useTransform(dashScrollProgress, [0, 1], [32, 0]), {
    stiffness: 135,
    damping: 22,
    mass: 0.55,
  });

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

  // Scroll-spy for top floating glass pill navbar (works reliably on tall sections too)
  useEffect(() => {
    const navSections: Array<{ id: string; label: string }> = [
      { id: 'feature-panels', label: 'Features' },
      { id: 'intelligence-showcase', label: 'Inspector' },
      { id: 'live-agent-section', label: 'Live Agent' },
      { id: 'chapter-02', label: 'Architecture' },
      { id: 'chapter-03', label: 'Workflow' },
      { id: 'pricing', label: 'Pricing' },
    ];
    const activeMap = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            activeMap.set(entry.target.id, entry.intersectionRatio);
          } else {
            activeMap.delete(entry.target.id);
          }
        }
        let bestId = '';
        let bestRatio = -1;
        for (const [id, ratio] of activeMap.entries()) {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id;
          }
        }
        if (bestId) {
          const match = navSections.find((s) => s.id === bestId);
          if (match) setActiveNav(match.label);
        }
      },
      { threshold: [0, 0.08, 0.2, 0.4], rootMargin: '-20% 0px -48% 0px' },
    );
    navSections.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  // Subtle desktop pointer parallax inside hero
  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (prefersReducedMotion || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    heroPtrX.set(nx * -12);
    heroPtrY.set(ny * -8);
  };

  const handleHeroPointerLeave = () => {
    heroPtrX.set(0);
    heroPtrY.set(0);
  };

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
    <div ref={pageRef} className="min-h-screen bg-[#010104] text-[#F4F1F8] overflow-x-clip relative">
      {/* Subtle Matte Surface Grain */}
      <div aria-hidden="true" className="ov-grain fixed inset-0 pointer-events-none z-0" />
      {/* Global Desktop Cursor Spotlight */}
      <AmbientCursor isDark />
      {/* Global Scroll Progress Rail */}
      <ScrollProgressBar />
      {/* Atmospheric Deep-Space Violet Background */}
      <NeuralBackground enabled isDark intensity="full" showGrid={false} showBeams />

      {/* A. Slim Floating Frosted Glass Pill Navbar */}
      <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-6 pt-3 sm:pt-4 pointer-events-none">
        <div
          className={`pointer-events-auto max-w-6xl mx-auto h-[58px] px-4 sm:px-5 rounded-full flex items-center justify-between gap-4 transition-all duration-300 ${
            scrolled ? 'ov-nav-glass-scrolled' : 'ov-nav-glass'
          }`}
        >
          {/* LEFT: ORVENTRA AI Emblem & Wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="group cursor-pointer shrink-0 transition-opacity duration-200 hover:opacity-90"
            aria-label="ORVENTRA AI Home"
          >
            <OrventraLogo size={28} />
          </button>

          {/* CENTER: Balanced Navigation Links with Scroll-Spy Active Pill */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5"
            onMouseLeave={() => setHoveredNav(null)}
          >
            {[
              { label: 'Features', target: 'feature-panels' },
              { label: 'Inspector', target: 'intelligence-showcase' },
              { label: 'Live Agent', target: 'live-agent-section' },
              { label: 'Architecture', target: 'chapter-02' },
              { label: 'Workflow', target: 'chapter-03' },
              { label: 'Pricing', target: 'pricing' },
            ].map((item) => {
              const currentTarget = hoveredNav ?? activeNav;
              const isHighlighted = currentTarget === item.label;
              const isActiveScroll = activeNav === item.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onMouseEnter={() => setHoveredNav(item.label)}
                  onClick={() => {
                    setActiveNav(item.label);
                    scrollToSection(item.target);
                  }}
                  className={`relative px-3.5 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-full ${
                    isHighlighted || isActiveScroll ? 'text-[#FFFFFF]' : 'text-[#C6B8D6] hover:text-[#FFFFFF]'
                  }`}
                >
                  {isHighlighted && (
                    <motion.span
                      layoutId="publicNavActivePill"
                      transition={{ duration: 0.34, ease: OV_EASE }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-[#4F1BE2]/32 via-[#7C3AED]/26 to-[#F5C76B]/14 border border-[#C4B5FD]/30 shadow-[0_0_18px_rgba(124,58,237,0.34)]"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* RIGHT: Login ghost + Gradient purple pill CTA */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => onNavigateAuth('/login')}
                className="h-9 px-4 rounded-full text-[12.5px] font-medium text-[#E5DCF0] hover:text-[#FFFFFF] hover:bg-white/[0.08] border border-transparent hover:border-white/[0.14] transition-all whitespace-nowrap cursor-pointer"
              >
                Login
              </button>
            )}
            <MagneticButton strength={0.18}>
              <button
                type="button"
                onClick={primaryAction}
                className="group h-9 px-5 rounded-full ov-accent-btn text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Console</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            </MagneticButton>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="lg:hidden p-2 rounded-full border border-[#C4B5FD]/25 bg-[#4F1BE2]/20 text-[#F0EBEB] hover:bg-[#7C3AED]/30 transition-colors cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2, ease: OV_EASE }}
              className="pointer-events-auto lg:hidden mt-2 max-w-6xl mx-auto rounded-2xl ov-nav-glass-scrolled px-5 py-4 space-y-1"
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
                    className="block w-full text-left py-2.5 px-2.5 rounded-lg text-sm text-[#D2C5E2] hover:text-[#FFFFFF] hover:bg-[#A855F7]/18 transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              <div className="pt-3 mt-2 border-t border-white/12 flex items-center gap-2.5">
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      onNavigateAuth('/login');
                    }}
                    className="flex-1 h-10 rounded-full ov-ghost-btn text-sm font-medium text-[#F0EBEB] cursor-pointer"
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
                  className="flex-1 h-10 rounded-full ov-accent-btn text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
        {/* B. Deep-Space Violet Glass Hero + Luminous Cosmic Orb + 3D Scroll-Flatten Dashboard */}
        <section
          ref={heroRef}
          onPointerMove={handleHeroPointerMove}
          onPointerLeave={handleHeroPointerLeave}
          className="relative min-h-[100svh] flex flex-col items-center justify-center pt-24 sm:pt-28 pb-16 px-5 sm:px-8 overflow-hidden"
        >
          {/* Softly blurred deep-space starfield & breathing masked architectural grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 ov-starfield ov-twinkle opacity-76 blur-[0.4px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 ov-ops-grid ov-grid-pulse opacity-34 blur-[0.5px] [mask-image:radial-gradient(ellipse_78%_62%_at_50%_26%,#000_0%,transparent_80%)]"
          />

          {/* Restrained atmospheric deep-obsidian top wash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 inset-x-0 h-[760px] z-0 blur-[24px]"
            style={{
              background:
                'radial-gradient(ellipse 75% 58% at 50% 8%, rgba(67,22,196,0.16) 0%, rgba(49,16,138,0.09) 36%, rgba(124,58,237,0.04) 60%, transparent 78%)',
            }}
          />

          {/* Softly blurred cosmic glowing violet orb/planet behind the hero */}
          <motion.div
            style={{ y: heroCoreY, scale: heroCoreScale }}
            data-gsap-parallax="54"
            aria-hidden="true"
            className="pointer-events-none absolute top-[14%] sm:top-[11%] left-1/2 -translate-x-1/2 w-[500px] sm:w-[760px] lg:w-[980px] aspect-square z-0 opacity-72 blur-[7px] will-change-transform"
          >
            {/* Outer restrained nebula bloom */}
            <div
              className="ov-orb-pulse absolute -inset-12 sm:-inset-20 rounded-full blur-[100px]"
              style={{
                background:
                  'radial-gradient(circle at 50% 34%, rgba(147,51,234,0.22) 0%, rgba(91,33,182,0.16) 34%, rgba(67,22,196,0.11) 56%, transparent 78%)',
              }}
            />
            {/* Soft luminous planet sphere rim */}
            <div className="ov-cosmic-orb absolute inset-0 opacity-76" />
            {/* Soft specular upper crescent arc */}
            <div
              className="absolute inset-x-[12%] top-0 h-[2px] rounded-full blur-[2px] opacity-72"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(196,181,253,0.40) 20%, rgba(245,199,107,0.58) 50%, rgba(196,181,253,0.40) 80%, transparent 100%)',
              }}
            />
          </motion.div>

          {/* Clearly visible blurred concentric orbital rings + orbiting glowing nodes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[8%] left-1/2 -translate-x-1/2 w-[560px] sm:w-[820px] lg:w-[1040px] aspect-square z-[1] rounded-full border border-[#C4B5FD]/[0.16] blur-[0.8px] ov-arch-rotate"
          >
            <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#F5C76B] shadow-[0_0_22px_rgba(245,199,107,0.9),0_0_40px_rgba(168,85,247,0.75)] blur-[0.5px]" />
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#C4B5FD] shadow-[0_0_18px_rgba(196,181,253,0.85)] blur-[0.5px]" />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[3%] left-1/2 -translate-x-1/2 w-[700px] sm:w-[1020px] lg:w-[1280px] aspect-square z-[1] rounded-full border border-[#A855F7]/[0.12] border-dashed blur-[0.8px] ov-arch-rotate-rev"
          >
            <span className="absolute top-1/2 -right-2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#A855F7] shadow-[0_0_22px_rgba(168,85,247,0.95)] blur-[0.5px]" />
            <span className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#F5C76B] shadow-[0_0_18px_rgba(245,199,107,0.85)] blur-[0.5px]" />
          </div>

          {/* Protective deep obsidian scrim behind hero text for exhibition contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[2]"
            style={{
              background:
                'radial-gradient(ellipse 60% 42% at 50% 34%, rgba(1,1,4,0.80) 0%, rgba(1,1,4,0.46) 54%, transparent 82%)',
            }}
          />

          {/* Centered Focal Stack — Unmistakable ~1.1s Staggered Load Reveal */}
          <motion.div
            style={{ y: heroY, opacity: heroOpacity }}
            className="relative z-10 w-full max-w-5xl mx-auto flex flex-col items-center text-center will-change-transform"
          >
            {/* Centred Brand Emblem + Agent Orbit Constellation + Gold-Tinted Tagline */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 28, scale: 0.88, filter: 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.78, delay: 0.06, ease: OV_EASE }}
              className="mb-4 flex flex-col items-center text-center"
            >
              <div className="relative w-[176px] h-[176px] sm:w-[196px] sm:h-[196px] flex items-center justify-center mb-1.5">
                {/* Ambient core glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-6 rounded-full blur-2xl opacity-65 bg-[radial-gradient(circle,rgba(147,51,234,0.30)_0%,rgba(245,199,107,0.14)_55%,transparent_75%)]"
                />
                {/* Connecting SVG radial tether lines + pulsing signal rings */}
                <svg
                  viewBox="0 0 200 200"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                >
                  <circle cx="100" cy="100" r="64" fill="none" stroke="rgba(196,181,253,0.18)" strokeWidth="1" strokeDasharray="3 5" />
                  <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(245,199,107,0.16)" strokeWidth="1" strokeDasharray="6 8" />
                  <line x1="100" y1="12" x2="100" y2="188" stroke="rgba(168,85,247,0.16)" strokeWidth="0.9" />
                  <line x1="12" y1="100" x2="188" y2="100" stroke="rgba(245,199,107,0.14)" strokeWidth="0.9" />
                </svg>
                {/* Inner Agent Orbit (4 mini agent satellites orbiting emblem) */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute w-[128px] h-[128px] sm:w-[140px] sm:h-[140px] rounded-full border border-[#A855F7]/30 ov-arch-rotate ${
                    prefersReducedMotion ? 'ov-paused' : ''
                  }`}
                >
                  <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#F5C76B] shadow-[0_0_14px_rgba(245,199,107,0.95)]" />
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#C4B5FD] shadow-[0_0_12px_rgba(196,181,253,0.9)]" />
                </div>
                {/* Outer Agent Orbit (counter-rotating mini nodes) */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute w-[172px] h-[172px] sm:w-[190px] sm:h-[190px] rounded-full border border-[#F5C76B]/22 ov-arch-rotate-rev ${
                    prefersReducedMotion ? 'ov-paused' : ''
                  }`}
                >
                  <span className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-3 rounded-full bg-[#A855F7] shadow-[0_0_16px_rgba(168,85,247,0.95)]" />
                  <span className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#7DD99A] shadow-[0_0_14px_rgba(125,217,154,0.9)]" />
                </div>
                <OrventraLogo
                  size={76}
                  showWordmark={false}
                  variant="icon"
                  glow
                  className="relative z-10 [&>svg]:w-16 [&>svg]:h-16 sm:[&>svg]:w-20 sm:[&>svg]:h-20"
                />
              </div>
              <p className="px-2 font-mono-tech text-[10px] sm:text-[11px] font-medium tracking-[0.18em] sm:tracking-[0.26em] text-[#E6C88A] uppercase drop-shadow-[0_2px_10px_rgba(3,3,8,0.75)]">
                WHERE AGENTS THINK AS ONE
              </p>
            </motion.div>

            {/* 1. Small translucent glass pill badge */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.94, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.72, delay: 0.18, ease: OV_EASE }}
              className="mb-5 inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[rgba(3,2,8,0.92)] border border-[#E6C88A]/28 backdrop-blur-xl shadow-[0_0_20px_-10px_rgba(124,58,237,0.22),inset_0_1px_0_rgba(255,255,255,0.10)]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F5C76B]" />
              <span className="font-mono-tech text-[10.5px] sm:text-[11px] font-medium tracking-[0.2em] text-[#EDE5F8] uppercase">
                Multi-Agent Intelligence Platform
              </span>
            </motion.div>

            {/* 2. Huge bold headline: crisp white + gold-foil word + purple-gradient phrase */}
            <h1
              className="font-display font-extrabold tracking-[-0.04em] leading-[1.03] text-[#F2EEF6] drop-shadow-[0_10px_32px_rgba(3,3,8,0.72)]"
              style={{ fontSize: 'clamp(2.4rem, 5.8vw, 4.9rem)', textWrap: 'balance' }}
            >
              <CinematicLineReveal immediate delay={0.30}>
                <span>INTELLIGENCE, </span>
                <span className="ov-gold-text">REIMAGINED</span>
              </CinematicLineReveal>
              <CinematicLineReveal immediate delay={0.44}>
                <span className="ov-gradient-text">BY FIFTEEN MINDS.</span>
              </CinematicLineReveal>
            </h1>

            {/* 3. High-contrast lavender-tinted subtext */}
            <motion.p
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 26, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.78, delay: 0.58, ease: OV_EASE }}
              className="mt-5 max-w-2xl text-[15px] sm:text-[17px] leading-[1.68] text-[#C6B8D6] font-normal drop-shadow-[0_2px_12px_rgba(3,3,8,0.65)]"
            >
              Transform complex research and operations into intelligent, coordinated AI workflows.
              Discover, orchestrate and deploy autonomous agents from one unified platform.
            </motion.p>

            {/* 4. Gradient purple primary pill + glass outline secondary pill */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.94, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.72, delay: 0.70, ease: OV_EASE }}
              className="mt-8 flex flex-wrap items-center justify-center gap-4"
            >
              <MagneticButton strength={0.22}>
                <button
                  type="button"
                  onClick={primaryAction}
                  className="group h-12 px-8 rounded-full ov-accent-btn text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <span>Open Console</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </MagneticButton>
              <MagneticButton strength={0.16}>
                <button
                  type="button"
                  onClick={() => scrollToSection('intelligence-showcase')}
                  className="group h-12 px-7 rounded-full ov-ghost-btn text-sm font-medium text-[#F2EEF6] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer border-[#C4B5FD]/25"
                >
                  Explore Platform
                </button>
              </MagneticButton>
            </motion.div>
          </motion.div>

          {/* 5(a). Large Tilted 3D Perspective Dashboard -> Clearly Flattens Smoothly on Scroll + Pointer Parallax */}
          <div
            ref={heroDashboardRef}
            style={{ perspective: '1050px' }}
            className="relative z-10 mt-10 sm:mt-12 w-full max-w-5xl mx-auto"
          >
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 48, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.88, delay: 0.80, ease: OV_EASE }}
              style={
                prefersReducedMotion
                  ? undefined
                  : {
                      rotateX: dashRotateX,
                      scale: dashScale,
                      y: dashY,
                      x: heroCardX,
                      transformOrigin: '50% 42%',
                    }
              }
              className="relative will-change-transform"
            >
              {/* Restrained focal aura bloom behind preview console */}
              <div
                aria-hidden="true"
                className="ov-orb-pulse pointer-events-none absolute -inset-4 sm:-inset-8 rounded-[36px] blur-3xl opacity-20"
                style={{
                  background:
                    'radial-gradient(ellipse 72% 62% at 50% 42%, rgba(124,58,237,0.22), rgba(79,27,226,0.12) 44%, rgba(245,199,107,0.06) 64%, transparent 82%)',
                }}
              />

              <SpotlightCard
                glowColor="rgba(168,85,247,0.13)"
                borderGlow="rgba(245,199,107,0.46)"
                maxTilt={1.6}
                className="rounded-3xl"
              >
                <div className="relative rounded-3xl ov-border-beam bg-[rgba(2,1,6,0.95)] backdrop-blur-2xl border border-white/[0.095] p-4 sm:p-6 shadow-[0_34px_88px_-26px_rgba(0,0,0,0.98),0_18px_46px_-28px_rgba(79,27,226,0.14),inset_0_1px_0_rgba(255,255,255,0.08)]">
                  {/* Quiet precision window chrome */}
                  <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-white/[0.14]" />
                      <span className="ml-3 font-mono-tech text-[11px] text-[#9E90A8] hidden sm:inline">
                        orventra.ai / command-console
                      </span>
                    </div>
                    <span className="font-mono-tech text-[10.5px] tracking-[0.14em] text-[#E6C88A]">
                      {health?.geminiConfigured ? 'Orchestrator Ready' : 'Setup Ready'}
                    </span>
                  </div>

                  {/* Live Typing Terminal Line */}
                  <LiveTerminalLine reduced={Boolean(prefersReducedMotion)} />

                  {/* 4 KPI Stat Cards with Clear Viewport Count-Up Metrics */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
                  {[
                    { label: 'Active Agents', numeric: health?.departmentCount || 15, delta: 'Departments', accent: '#C084FC' },
                    { label: 'Pipeline Stages', numeric: 5, delta: 'Parallel SSE', accent: '#DDD6FE' },
                    { label: 'Data Isolation', numeric: 100, suffix: '%', delta: 'UID Scoped Rules', accent: '#7DD99A' },
                    { label: 'Execution Model', value: 'Grounded', delta: 'Cited Sources', accent: '#F5C76B' },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-2xl bg-[rgba(255,255,255,0.024)] border border-white/[0.085] p-3.5 text-left hover:border-[#A855F7]/40 hover:bg-[#7C3AED]/[0.07] transition-all duration-300"
                    >
                      <p className="text-[11px] text-[#B8A9C7] font-medium">{stat.label}</p>
                      <p className="mt-1.5 text-lg sm:text-xl font-bold text-[#F4F1F8] tracking-tight tabular-nums">
                        {'numeric' in stat && typeof stat.numeric === 'number' ? (
                          <CountUpMetric value={stat.numeric} suffix={'suffix' in stat ? stat.suffix : ''} duration={1450} />
                        ) : (
                          stat.value
                        )}
                      </p>
                      <p className="mt-0.5 text-[10px] font-mono-tech uppercase tracking-wider" style={{ color: stat.accent }}>
                        {stat.delta}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Telemetry Chart (Gold + Purple Bar & Line Draw) + Department Bars */}
                <div className="grid lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-8 rounded-2xl bg-[rgba(255,255,255,0.022)] border border-white/[0.085] p-4 sm:p-5 text-left">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div>
                        <p className="text-xs font-semibold text-[#F4F1F8]">Orchestration Throughput</p>
                        <p className="text-[11px] text-[#9E90A8]">Coordinated waves across specialized departments</p>
                      </div>
                      <span className="font-mono-tech text-[10px] px-2.5 py-1 rounded-full bg-[#4F1BE2]/20 border border-[#F5C76B]/28 text-[#F5E7C4]">
                        Live Preview
                      </span>
                    </div>
                    <svg viewBox="0 0 600 165" className="w-full h-36 sm:h-40 overflow-visible" aria-hidden="true">
                      <defs>
                        <linearGradient id="ovHeroArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#A855F7" stopOpacity="0.48" />
                          <stop offset="55%" stopColor="#7C3AED" stopOpacity="0.18" />
                          <stop offset="100%" stopColor="#4F1BE2" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id="ovHeroBar" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#F5C76B" stopOpacity="0.42" />
                          <stop offset="45%" stopColor="#A855F7" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#4F1BE2" stopOpacity="0.06" />
                        </linearGradient>
                        <linearGradient id="ovHeroStroke" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#4F1BE2" />
                          <stop offset="48%" stopColor="#A855F7" />
                          <stop offset="100%" stopColor="#F5C76B" />
                        </linearGradient>
                      </defs>
                      {[30, 70, 110, 145].map((y) => (
                        <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="rgba(216,180,254,0.10)" strokeDasharray="4 6" />
                      ))}
                      {/* Animated Gold & Purple Histogram Bars Drawing Upward */}
                      {[
                        [24, 34],
                        [76, 48],
                        [128, 66],
                        [180, 58],
                        [232, 82],
                        [284, 74],
                        [336, 94],
                        [388, 108],
                        [440, 102],
                        [492, 118],
                        [544, 132],
                      ].map(([bx, bh], bi) => (
                        <motion.rect
                          key={bx}
                          x={bx}
                          y={160 - bh}
                          width="22"
                          height={bh}
                          rx="4"
                          fill="url(#ovHeroBar)"
                          initial={{ scaleY: 0, opacity: 0.2 }}
                          whileInView={{ scaleY: 1, opacity: 1 }}
                          viewport={{ once: true, amount: 0.1 }}
                          transition={{ duration: 0.85, delay: 0.08 + bi * 0.055, ease: OV_EASE }}
                          style={{ transformOrigin: `${bx + 11}px 160px` }}
                        />
                      ))}
                      <motion.path
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        viewport={{ once: true, amount: 0.1 }}
                        transition={{ duration: 1.0, delay: 0.2, ease: OV_EASE }}
                        d="M0 132 C 55 122, 95 88, 150 96 C 210 105, 250 62, 310 68 C 370 74, 415 36, 475 44 C 525 50, 560 22, 600 26 L600 160 L0 160 Z"
                        fill="url(#ovHeroArea)"
                      />
                      <motion.path
                        initial={{ pathLength: 0, opacity: 0.35 }}
                        whileInView={{ pathLength: 1, opacity: 1 }}
                        viewport={{ once: true, amount: 0.1 }}
                        transition={{ duration: 1.65, delay: 0.15, ease: OV_EASE }}
                        d="M0 132 C 55 122, 95 88, 150 96 C 210 105, 250 62, 310 68 C 370 74, 415 36, 475 44 C 525 50, 560 22, 600 26"
                        fill="none"
                        stroke="url(#ovHeroStroke)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      {[
                        [150, 96, '#A855F7'],
                        [310, 68, '#C084FC'],
                        [475, 44, '#E6C88A'],
                        [596, 26, '#F5C76B'],
                      ].map(([cx, cy, color], idx) => (
                        <g key={idx}>
                          <motion.circle
                            cx={cx as number}
                            cy={cy as number}
                            r="9"
                            fill={idx >= 2 ? 'rgba(245,199,107,0.34)' : 'rgba(192,132,252,0.34)'}
                            animate={{ r: [7, 13, 7], opacity: [0.7, 0.22, 0.7] }}
                            transition={{ duration: 2.8, delay: idx * 0.4, repeat: Infinity, ease: 'easeInOut' }}
                          />
                          <circle cx={cx as number} cy={cy as number} r="3.8" fill={color as string} />
                        </g>
                      ))}
                    </svg>
                  </div>

                  <div className="lg:col-span-4 rounded-2xl bg-[rgba(255,255,255,0.022)] border border-white/[0.085] p-4 sm:p-5 text-left flex flex-col justify-between">
                    <p className="text-xs font-semibold text-[#F2EEF6] mb-3">Module Allocation</p>
                    <div className="space-y-3.5">
                      {[
                        { name: 'Research & Intel', pct: 88 },
                        { name: 'Data & Analytics', pct: 74 },
                        { name: 'Engineering Lab', pct: 82 },
                        { name: 'QA Verification', pct: 94 },
                      ].map((row, idx) => (
                        <div key={row.name} className="space-y-1.5">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-[#B8A9C7]">{row.name}</span>
                            <span className="font-mono-tech text-[#F2EEF6]">
                              <CountUpMetric value={row.pct} suffix="%" duration={1400} />
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              whileInView={{ width: `${row.pct}%` }}
                              viewport={{ once: true, amount: 0.1 }}
                              transition={{ duration: 1.35, delay: 0.16 + idx * 0.12, ease: OV_EASE }}
                              className="relative h-full rounded-full ov-shimmer-bar overflow-hidden"
                              style={{
                                background:
                                  idx % 2 === 0
                                    ? 'linear-gradient(90deg, #4F1BE2 0%, #A855F7 65%, #F5C76B 100%)'
                                    : 'linear-gradient(90deg, #4F1BE2 0%, #7C3AED 55%, #C084FC 100%)',
                                boxShadow: '0 0 12px rgba(168,85,247,0.45)',
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                </div>
              </SpotlightCard>
            </motion.div>
          </div>

          {/* 5. Smooth Hover-Pausing Infrastructure & Capabilities Marquee Strip */}
          <div className="relative z-10 mt-14 w-full max-w-6xl mx-auto">
            <p className="text-center font-mono-tech text-[10px] tracking-[0.26em] uppercase text-[#E6C88A]/85 mb-5">
              Powered by production-grade infrastructure
            </p>
            <div className="ov-marquee-group relative overflow-hidden [mask-image:linear-gradient(90deg,transparent_0%,#000_8%,#000_92%,transparent_100%)]">
              <div className={`ov-marquee-track gap-3 py-1 ${prefersReducedMotion ? 'ov-paused' : ''}`}>
                {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
                  <div
                    key={`${item.label}_${idx}`}
                    className="h-11 px-4 rounded-xl bg-[rgba(3,2,8,0.90)] backdrop-blur-xl border border-white/[0.092] flex items-center gap-2.5 shrink-0 text-[12px] font-medium text-[#D6C8E8] hover:text-[#FFFFFF] hover:border-[#A855F7]/50 hover:shadow-[0_0_20px_-8px_rgba(124,58,237,0.34)] transition-all"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#A855F7]" aria-hidden="true" />
                    <span className="whitespace-nowrap">{item.label}</span>
                    <span className="text-[#6F627A]" aria-hidden="true">·</span>
                    <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#E6C88A]/85 whitespace-nowrap">
                      {item.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* B1. Three Dark-Glass Feature & CTA Panels (Purple 3D Robot + AI Visuals) */}
        <section
          id="feature-panels"
          className="relative py-16 sm:py-24 px-5 sm:px-8 border-t border-white/[0.075] overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[520px] rounded-full blur-[165px] bg-[#240D6E]/10"
          />
          <div className="relative z-10 max-w-7xl mx-auto space-y-5">
            {/* Panel 1 — Full-width Dark-Glass Feature/CTA Panel with 3D-style Violet Robot/AI Visual */}
            <ScrollReveal variant="depth">
              <div className="relative rounded-[28px] ov-glass-panel ov-border-beam overflow-hidden p-7 sm:p-10 lg:p-12">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-24 top-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-[120px] bg-[#3B1388]/12"
                />
                <div className="relative z-10 grid lg:grid-cols-12 items-center gap-8">
                  <div className="lg:col-span-6 space-y-5 text-left">
                    <span className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A]">
                      Autonomous Command Layer
                    </span>
                    <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.08] tracking-[-0.03em]">
                      <CinematicLineReveal>
                        <span className="text-[#F2EEF6]">Deploy Intelligence. </span>
                        <span className="ov-gradient-text">Scale Every Team.</span>
                      </CinematicLineReveal>
                    </h2>
                    <p className="text-sm sm:text-base text-[#A698B4] leading-relaxed max-w-xl">
                      One unified workspace connects strategic planning, grounded web research,
                      document intelligence, data analytics, and human-approved execution—all
                      choreographed in real time by the Orventra Master Orchestrator.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <MagneticButton strength={0.22}>
                        <button
                          type="button"
                          onClick={primaryAction}
                          className="group h-11 px-7 rounded-full ov-accent-btn text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                        >
                          Launch Console
                          <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </button>
                      </MagneticButton>
                      <button
                        type="button"
                        onClick={() => scrollToSection('chapter-02')}
                        className="h-11 px-6 rounded-full ov-ghost-btn text-sm font-medium text-[#F0EBEB] cursor-pointer"
                      >
                        See Architecture
                      </button>
                    </div>
                  </div>

                  {/* Full-Body Metallic Purple Humanoid Robot & Holographic Chamber HUD */}
                  <div className="lg:col-span-6 relative min-h-[390px] sm:min-h-[450px] lg:min-h-[500px] flex items-center justify-center">
                    {/* Subtle 3D orbital chamber floor ring */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-[250px] sm:w-[320px] aspect-square flex items-center justify-center"
                      style={{ transform: 'perspective(650px) rotateX(68deg)' }}
                    >
                      <div
                        className="w-full h-full rounded-full border border-[#A855F7]/26 ov-arch-rotate"
                        style={{
                          boxShadow: '0 0 36px -8px rgba(139,92,246,0.42)',
                        }}
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-[196px] sm:w-[254px] aspect-square rounded-full border border-[#E6C88A]/18 ov-arch-rotate-rev"
                    />
                    {/* Central muted obsidian-purple chamber ambient glow */}
                    <div
                      aria-hidden="true"
                      className="ov-orb-pulse pointer-events-none absolute w-48 sm:w-64 aspect-square rounded-full blur-2xl bg-[radial-gradient(circle,rgba(124,58,237,0.22)_0%,rgba(67,22,196,0.12)_50%,transparent_76%)]"
                    />
                    <div className="relative z-10 w-full max-w-[420px]">
                      <OrventraHumanoid3D
                        variant="showcase"
                        focusIndex={1}
                        state="responding"
                      />
                    </div>
                    {/* Restrained floating glass context labels tucked at outer corners */}
                    <div className="ov-float-delayed hidden sm:flex items-center gap-2 absolute top-4 right-1 lg:right-2 px-3.5 py-1.5 rounded-xl bg-[rgba(4,3,10,0.88)] backdrop-blur-xl border border-white/[0.11] text-[11px] font-medium text-[#E5DCF0]">
                      15 Active Agents
                    </div>
                    <div className="ov-float-slow hidden sm:flex items-center gap-2 absolute bottom-5 left-1 lg:left-2 px-3.5 py-1.5 rounded-xl bg-[rgba(4,3,10,0.88)] backdrop-blur-xl border border-white/[0.11] text-[11px] font-medium text-[#E5DCF0]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#7DD99A]" />
                      Grounded Output
                    </div>
                  </div>
                </div>
              </div>
            </ScrollReveal>

            {/* Panels 2 & 3 — Dual Dark-Glass Feature/CTA Panels */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Panel 2: Real-Time Routing Network */}
              <ScrollReveal variant="left" delay={0.05}>
                <div className="group h-full rounded-[28px] ov-glass-panel p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full blur-[115px] bg-[#3B1388]/8 group-hover:bg-[#5B21B6]/14 transition-colors duration-500"
                  />
                  <div className="relative z-10 space-y-4">
                    <span className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A]">
                      Live Coordination
                    </span>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight tracking-[-0.03em]">
                      <span className="text-[#F4F1F8]">Parallel Routing. </span>
                      <span className="ov-gradient-text">Zero Bottlenecks.</span>
                    </h3>
                    <p className="text-sm text-[#A69BB5] leading-relaxed">
                      Stream answers live through the public or private Live Agent while specialist
                      nodes execute research, analysis, and verification waves concurrently.
                    </p>
                  </div>

                  {/* Pure CSS/SVG Glowing Purple Node Mesh */}
                  <div className="relative z-10 my-7 h-36 rounded-2xl bg-[#020107]/95 border border-white/[0.085] overflow-hidden flex items-center justify-center">
                    <svg viewBox="0 0 420 140" className="w-full h-full" aria-hidden="true">
                      <defs>
                        <linearGradient id="ovMeshGrad" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#4F1BE2" />
                          <stop offset="50%" stopColor="#A855F7" />
                          <stop offset="100%" stopColor="#E9D5FF" />
                        </linearGradient>
                      </defs>
                      <path d="M58 70 C 120 26, 150 26, 210 70 C 270 114, 300 114, 362 70" fill="none" stroke="url(#ovMeshGrad)" strokeWidth="2" strokeDasharray="5 9" className="ov-dash-flow" />
                      <path d="M58 70 C 120 114, 150 114, 210 70 C 270 26, 300 26, 362 70" fill="none" stroke="rgba(196,181,253,0.45)" strokeWidth="1.6" />
                      {[
                        [58, 70, 12],
                        [210, 70, 18],
                        [362, 70, 12],
                      ].map(([cx, cy, r], i) => (
                        <g key={i}>
                          <motion.circle
                            cx={cx}
                            cy={cy}
                            r={r + 8}
                            fill="rgba(168,85,247,0.22)"
                            animate={{ opacity: [0.35, 0.85, 0.35], r: [r + 6, r + 14, r + 6] }}
                            transition={{ duration: 3, delay: i * 0.4, repeat: Infinity, ease: 'easeInOut' }}
                          />
                          <circle cx={cx} cy={cy} r={r} fill="#160E34" stroke="#C084FC" strokeWidth="2" />
                          <circle cx={cx} cy={cy} r="3.5" fill="#FFFFFF" />
                        </g>
                      ))}
                    </svg>
                  </div>

                  <div className="relative z-10">
                    <MagneticButton strength={0.2}>
                      <button
                        type="button"
                        onClick={() => scrollToSection('live-agent-section')}
                        className="group h-10 px-6 rounded-full ov-accent-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        Try Live Agent
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </MagneticButton>
                  </div>
                </div>
              </ScrollReveal>

              {/* Panel 3: Security & Grounded Proof */}
              <ScrollReveal variant="right" delay={0.1}>
                <div className="group h-full rounded-[28px] ov-glass-panel p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-20 -left-16 w-72 h-72 rounded-full blur-[115px] bg-[#240D6E]/10 group-hover:bg-[#4316C4]/15 transition-colors duration-500"
                  />
                  <div className="relative z-10 space-y-4">
                    <span className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A]">
                      Security &amp; Oversight
                    </span>
                    <h3 className="font-display text-2xl sm:text-3xl font-bold leading-tight tracking-[-0.03em]">
                      <span className="text-[#F4F1F8]">Private by Design. </span>
                      <span className="ov-gradient-text">Verified Always.</span>
                    </h3>
                    <p className="text-sm text-[#A69BB5] leading-relaxed">
                      Every workspace is UID-scoped in Cloud Firestore, secrets remain strictly
                      server-side behind Express routes, and high-stakes runs pause for approval.
                    </p>
                  </div>

                  {/* Pure CSS Animated Purple Signal Telemetry Bars */}
                  <div className="relative z-10 my-7 h-36 rounded-2xl bg-[#020107]/95 border border-white/[0.085] px-6 flex items-end justify-between gap-2.5 overflow-hidden">
                    {[42, 68, 54, 88, 62, 95, 72, 84, 58, 78, 92, 64].map((h, i) => (
                      <motion.div
                        key={i}
                        initial={{ scaleY: 0.4 }}
                        animate={{ scaleY: [0.55, 1, 0.65] }}
                        transition={{ duration: 2.6 + (i % 4) * 0.4, delay: i * 0.08, repeat: Infinity, ease: 'easeInOut' }}
                        className="flex-1 rounded-t-md origin-bottom"
                        style={{
                          height: `${h}%`,
                          background: 'linear-gradient(180deg, #E9D5FF 0%, #A855F7 36%, #4F1BE2 100%)',
                          boxShadow: '0 0 14px -2px rgba(168,85,247,0.5)',
                          opacity: 0.85,
                        }}
                      />
                    ))}
                  </div>

                  <div className="relative z-10">
                    <button
                      type="button"
                      onClick={() => scrollToSection('chapter-08')}
                      className="group h-10 px-6 rounded-full ov-ghost-btn text-xs font-semibold text-[#F0EBEB] inline-flex items-center gap-1.5 border-[#C4B5FD]/25 cursor-pointer"
                    >
                      Inspect Safeguards
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* B2. Interactive Orchestration Mode Inspector (clean SaaS UI panel, no duplicate robot) */}
        <section
          id="intelligence-showcase"
          className="py-20 sm:py-24 px-5 sm:px-8 border-t border-white/[0.08]"
        >
          <div className="max-w-7xl mx-auto">
            <div data-gsap-curtain="" className="rounded-3xl">
              <div
                onPointerEnter={() => setShowcaseHovered(true)}
                onPointerLeave={() => setShowcaseHovered(false)}
                className="relative rounded-3xl ov-glass-panel overflow-hidden transition-colors duration-300"
              >
                {/* Subtle ambient interior wash */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                    style={{
                      opacity: showcaseHovered ? 0.8 : 0.45,
                      background:
                        'radial-gradient(ellipse 46% 56% at 76% 50%, rgba(109,40,217,0.11) 0%, transparent 74%)',
                    }}
                  />

                <div className="relative z-10 grid lg:grid-cols-12 items-stretch gap-8 p-6 sm:p-10 lg:p-12">
                  <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
                    <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A]">
                      Orchestration Inspector
                    </p>
                    <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4F1F8] leading-tight tracking-[-0.03em]">
                      <CinematicLineReveal>
                        Built to coordinate, reason, and respond in real time.
                      </CinematicLineReveal>
                    </h2>
                    <p className="text-sm sm:text-base text-[#A69BB5] leading-relaxed max-w-xl">
                      Select an intelligence layer below to inspect how the workspace decomposes
                      objectives and routes research, documents, data, and approvals.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      {CORE_ROLES.slice(0, 4).map((mode) => {
                        const active = showcaseModeIdx === mode.idx;
                        return (
                          <button
                            key={mode.title}
                            type="button"
                            onClick={() => setShowcaseModeIdx(mode.idx)}
                            className={`relative rounded-xl border border-white/[0.085] px-4 py-3 text-left transition-colors cursor-pointer overflow-hidden ${
                              active
                                ? 'text-[#F4F1F8]'
                                : 'bg-white/[0.015] text-[#9E90A8] hover:text-[#F4F1F8] hover:bg-white/[0.035]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="inspectorModePill"
                                transition={{ duration: 0.34, ease: OV_EASE }}
                                className="absolute inset-0 rounded-xl bg-[linear-gradient(155deg,rgba(91,33,182,0.10)_0%,rgba(2,1,6,0.96)_100%)] border border-[#F5C76B]/32"
                              />
                            )}
                            <div className="relative z-10 text-xs font-semibold text-[#F4F1F8]">
                              {mode.title}
                            </div>
                            <p className="relative z-10 text-[11px] text-[#9E90A8] mt-1">{mode.short}</p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={primaryAction}
                        className="group h-11 px-6 rounded-full ov-accent-btn text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      >
                        Enter Command Center
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  </div>

                  {/* Clean Linear-style Interactive Routing Console Panel */}
                  <div className="lg:col-span-6 flex">
                    {(() => {
                      const activeMode = CORE_ROLES[showcaseModeIdx] ?? CORE_ROLES[0];
                      const routingSteps = [
                        { step: '01', label: 'Intake & Schema Check', meta: 'Zod validated' },
                        { step: '02', label: `${activeMode.title} Dispatch`, meta: activeMode.short },
                        { step: '03', label: 'Grounded Execution', meta: 'Live SSE stream' },
                        { step: '04', label: 'Synthesis & Archive', meta: 'Firestore record' },
                      ];
                      return (
                        <div className="w-full rounded-2xl bg-[#020107]/96 border border-white/[0.09] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[0_24px_56px_-26px_rgba(0,0,0,0.96)]">
                          <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
                            <div>
                              <p className="font-mono-tech text-[10px] tracking-[0.18em] uppercase text-[#9E90A8]">
                                Active Layer · {String(activeMode.idx + 1).padStart(2, '0')}
                              </p>
                              <h3 className="font-display text-lg font-semibold text-[#F0EBEB] mt-0.5">
                                {activeMode.title}
                              </h3>
                            </div>
                            <span
                              className="font-mono-tech text-[10.5px] px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.10]"
                              style={{ color: activeMode.accent }}
                            >
                              {publicRobotState === 'idle' ? 'Standby' : publicRobotState}
                            </span>
                          </div>

                          <AnimatePresence mode="wait">
                            <motion.div
                              key={activeMode.title}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{ duration: 0.22, ease: OV_EASE }}
                              className="space-y-4"
                            >
                              <p className="text-sm text-[#C6B8D6] leading-relaxed">
                                {activeMode.detail}
                              </p>

                              <div className="space-y-2">
                                {routingSteps.map((row, idx) => (
                                  <div
                                    key={row.step}
                                    className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.025] border border-white/[0.07] px-3.5 py-2.5"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <span
                                        className="font-mono-tech text-[11px] tabular-nums shrink-0"
                                        style={{ color: idx === 1 ? activeMode.accent : '#6F627A' }}
                                      >
                                        {row.step}
                                      </span>
                                      <span className="text-xs font-medium text-[#E5DCF0] truncate">
                                        {row.label}
                                      </span>
                                    </div>
                                    <span className="font-mono-tech text-[10.5px] text-[#7D6E8F] whitespace-nowrap shrink-0">
                                      {row.meta}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          </AnimatePresence>

                          <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between text-[11px] font-mono-tech text-[#7D6E8F]">
                            <span>Endpoint · /api/orchestrator/plan</span>
                            <span className="text-[#A855F7]">UID-isolated</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* B2b. Large Embedded Square Public Live AI Agent Section */}
        <section
          id="live-agent-section"
          className="py-20 sm:py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="text-center max-w-2xl mx-auto mb-10">
              <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#E6C88A] mb-3 uppercase">
                Live AI Agent
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>Talk directly with ORVENTRA AI.</CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
                Ask about our multi-agent architecture, specialist departments, workflows, or
                security controls—streamed live in real time.
              </p>
            </ScrollReveal>

            <div data-gsap-curtain="" className="rounded-3xl">
              <PublicLiveAgent
                onStateChange={setPublicRobotState}
                onOpenConsole={primaryAction}
              />
            </div>
          </div>
        </section>

        {/* B3. Signature 3D Orbital Card Installation */}
        <section
          id="orbital-systems"
          className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="text-center max-w-2xl mx-auto mb-6">
              <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#E6C88A] mb-3 uppercase">
                Connected Capabilities
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>Eight intelligence layers in continuous orbit.</CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
                Hover to pause, drag horizontally to rotate the orbit, or select any capability to
                inspect how it connects inside ORVENTRA AI.
              </p>
            </ScrollReveal>

            <OrbitalCards3D />
          </div>
        </section>

        {/* C. Interactive 3D Intelligence Showcase */}
        <section id="showcase" className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="max-w-2xl mb-12">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                Intelligence Capabilities
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>Six core systems engineered to work as one.</CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
                Move across any card for spatial depth, or click to flip and inspect how each layer
                operates inside ORVENTRA AI.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {SHOWCASE_CARDS.map((card, i) => (
                <ScrollReveal key={card.index} variant="settle" delay={i * 0.055}>
                  <FlipShowcaseCard {...card} />
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* C1. Curved 3D Vision Carousel */}
        <section
          id="vision"
          className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="text-center max-w-2xl mx-auto mb-10">
              <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#E6C88A] mb-3 uppercase">
                Explore Our Vision
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>
                  Engineered as a calm, controllable AI operating system.
                </CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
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
          className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="max-w-2xl mb-14">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                Chapter 01 · The Problem
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>
                  Complex work deserves more than a simple chatbot.
                </CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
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
        <section id="chapter-02" className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="max-w-2xl mb-12">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                Chapter 02 · Architecture
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>One coordinator. Multiple specialized minds.</CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
                Hover any specialist node below to illuminate its live signal path from the
                Coordinator through to final synthesis.
              </p>
            </ScrollReveal>

            <ParallaxLayer offset={14}>
              <ScrollReveal variant="depth">
                <div className="rounded-3xl ov-glass-panel ov-border-beam p-6 sm:p-10 overflow-hidden">
                  <div className="grid lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-7">
                      <svg viewBox="0 0 640 340" className="w-full h-auto select-none">
                        <defs>
                          <linearGradient id="archLine" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.95" />
                            <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.95" />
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
                                    stroke={focused ? node.color : 'rgba(255,255,255,0.22)'}
                                    strokeWidth={focused ? 2.4 : 1.5}
                                    initial={{ pathLength: 0 }}
                                    whileInView={{ pathLength: 1 }}
                                    viewport={{ once: true, amount: 0.1 }}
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
                                  <circle r={focused ? 4 : 2.8} fill="#F0EBEB" filter="url(#softGlow)">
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
                            stroke="#A855F7"
                            strokeWidth="1.2"
                            animate={{ opacity: [0.18, 0.52, 0.18], scale: [1, 1.03, 1] }}
                            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                            style={{ transformOrigin: '105px 170px' }}
                          />
                          <rect x="20" y="124" width="170" height="92" rx="16" fill="#020107" stroke="#A855F7" strokeWidth="1.6" />
                          <text x="105" y="160" textAnchor="middle" fill="#A855F7" fontSize="11" fontWeight="600">
                            COORDINATOR AGENT
                          </text>
                          <text x="105" y="182" textAnchor="middle" fill="#9E90A8" fontSize="10">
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
                              viewport={{ once: true, amount: 0.1 }}
                              transition={{ duration: 0.5, delay: 0.2 + i * 0.12, ease: OV_EASE }}
                            >
                              <rect
                                x="305"
                                y={node.y}
                                width="160"
                                height="76"
                                rx="14"
                                fill={focused ? '#04030A' : '#020107'}
                                stroke={node.color}
                                strokeWidth={focused ? 2.0 : 1.2}
                                filter={focused ? 'url(#softGlow)' : undefined}
                              />
                              <text x="385" y={node.y + 32} textAnchor="middle" fill={node.color} fontSize="10.5" fontWeight="600">
                                {node.label}
                              </text>
                              <text x="385" y={node.y + 52} textAnchor="middle" fill="#9E90A8" fontSize="9.5">
                                {node.sub}
                              </text>
                            </motion.g>
                          );
                        })}

                        {/* Synthesis Output Node */}
                        <motion.g
                          initial={{ opacity: 0, scale: 0.92 }}
                          whileInView={{ opacity: 1, scale: 1 }}
                          viewport={{ once: true, amount: 0.1 }}
                          transition={{ duration: 0.55, delay: 0.5, ease: OV_EASE }}
                          style={{ transformOrigin: '573px 170px' }}
                        >
                          <rect x="520" y="114" width="106" height="112" rx="16" fill="#020107" stroke="#7DD99A" strokeWidth="1.6" />
                          <text x="573" y="162" textAnchor="middle" fill="#7DD99A" fontSize="10.5" fontWeight="600">
                            SYNTHESIS
                          </text>
                          <text x="573" y="180" textAnchor="middle" fill="#C7BCB6" fontSize="9.5">
                            Final report
                          </text>
                          <text x="573" y="196" textAnchor="middle" fill="#9E90A8" fontSize="9">
                            &amp; citations
                          </text>
                        </motion.g>
                      </svg>
                    </div>

                    {/* Architecture Breakdown */}
                    <div className="lg:col-span-5 space-y-2.5">
                      {[
                        { id: null, title: 'Coordinator Agent', color: '#A855F7', desc: 'Decomposes your request into a dependency-ordered task plan and assigns the right departments.' },
                        { id: 'web', title: 'Web Search Agent', color: '#A855F7', desc: 'Finds relevant market context, news, and URL extracts with citations when grounding is available.' },
                        { id: 'doc', title: 'PDF / Document Parser', color: '#C4B5FD', desc: 'Extracts facts and metrics from uploaded reports, PDFs, and CSV/Excel spreadsheets.' },
                        { id: 'obs', title: 'Synthesis & Observability', color: '#C4B5FD', desc: 'Combines findings into structured outputs while recording durations, token estimates, and logs.' },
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
                                ? 'bg-[#030208]/97 border-[rgba(168,85,247,0.34)] translate-x-1'
                                : 'bg-transparent border-transparent hover:bg-[#020107]/80 hover:border-white/[0.09]'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: row.color, boxShadow: focused ? `0 0 10px ${row.color}` : undefined }}
                                aria-hidden="true"
                              />
                              <h3 className="text-sm font-semibold text-[#F0EBEB]">{row.title}</h3>
                            </div>
                            <p className="text-xs text-[#9E90A8] mt-1 leading-relaxed pl-3.5">{row.desc}</p>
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
          className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]"
        >
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="max-w-2xl mb-12">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                Chapter 03 · Workflow
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>Five stages. One intelligent workflow.</CinematicLineReveal>
              </h2>
            </ScrollReveal>

            {/* Progressive Scroll-Drawn Connector Line + Glowing Traveling Data Packets */}
            <div className="hidden md:block relative h-[3px] mb-6 mx-8 rounded-full bg-[rgba(255,255,255,0.12)] overflow-visible">
              <motion.div
                style={{
                  scaleX: workflowProgress,
                  transformOrigin: '0% 50%',
                  background: 'linear-gradient(90deg, #A855F7 0%, #C4B5FD 35%, #7C3AED 70%, #F5C76B 100%)',
                }}
                className="h-full w-full rounded-full shadow-[0_0_16px_rgba(124,58,237,0.8)]"
              />
              {!prefersReducedMotion && (
                <>
                  <span
                    aria-hidden="true"
                    className="ov-packet-travel absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#F5C76B] shadow-[0_0_14px_rgba(245,199,107,0.95),0_0_24px_rgba(168,85,247,0.7)] pointer-events-none"
                  />
                  <span
                    aria-hidden="true"
                    className="ov-packet-travel-delayed absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#C4B5FD] shadow-[0_0_12px_rgba(196,181,253,0.95)] pointer-events-none"
                  />
                </>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {WORKFLOW_STAGES.map((stage, i) => (
                <ScrollReveal key={stage.step} variant="depth" delay={i * 0.08}>
                  <TiltCard glowColor={`${stage.color}28`} borderGlow={`${stage.color}99`} maxTilt={6} className="h-full">
                    <div className="h-full rounded-2xl ov-glass-panel p-5 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-mono-tech text-xs font-semibold tabular-nums" style={{ color: stage.color }}>
                            {stage.step}
                          </span>
                        </div>
                        <h3 className="font-display text-sm font-semibold text-[#F0EBEB]">
                          {stage.title}
                        </h3>
                        <p className="text-xs text-[#9E90A8] mt-2 leading-relaxed">{stage.desc}</p>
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
        <section id="chapter-04" className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-wrap items-end justify-between gap-6 mb-10">
              <ScrollReveal variant="depth" className="max-w-2xl">
                <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                  Chapter 04 · Interactive Preview
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                  <CinematicLineReveal>Watch intelligence work in real time.</CinematicLineReveal>
                </h2>
                <p className="text-sm text-[#A698B4] mt-2">
                  Simulated walkthrough of the exact five-stage flow used inside the live workspace.
                </p>
              </ScrollReveal>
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
                  className="h-10 px-3.5 rounded-lg ov-ghost-btn bg-[#020107] border border-white/[0.12] text-xs text-[#C7BCB6] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            </div>

            <ScrollReveal variant="depth">
              <div className="rounded-3xl ov-glass-panel overflow-hidden shadow-[0_28px_84px_-28px_rgba(0,0,0,0.92)]">
                <div className="px-5 py-3 border-b border-white/[0.09] flex flex-wrap items-center justify-between gap-2 text-xs text-[#9E90A8]">
                  <span className="font-medium text-[#F4F1F8]">
                    Simulated Walkthrough · Launch Brief Comparison
                  </span>
                  <span className="font-mono-tech text-[11px] text-[#A855F7]">
                    Step {demoStep + 1} / {DEMO_STEPS.length}
                  </span>
                </div>

                {/* Animated Progress Beam */}
                <div className="h-[2px] w-full bg-white/[0.07] overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-[#A855F7] via-[#C4B5FD] to-[#7DD99A]"
                    animate={{ width: `${((demoStep + 1) / DEMO_STEPS.length) * 100}%` }}
                    transition={{ duration: 0.45, ease: OV_EASE }}
                  />
                </div>

                <div className="divide-y divide-white/[0.07]">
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
                        className="relative w-full px-5 py-4 flex flex-wrap sm:flex-nowrap items-start justify-between gap-4 text-left transition-colors cursor-pointer hover:bg-[#020107]/85"
                      >
                        {active && (
                          <motion.div
                            layoutId="demoStepActive"
                            transition={OV_SPRING}
                            className="absolute inset-0 bg-[#030208]/92 border border-[#A855F7]/30"
                          />
                        )}
                        <div className="relative z-10 flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 shrink-0">
                            {completed ? (
                              <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={OV_SPRING}>
                                <CheckCircle2 className="w-4 h-4 text-[#7DD99A]" />
                              </motion.div>
                            ) : active ? (
                              <Sparkles className="w-4 h-4 text-[#A855F7] animate-pulse" />
                            ) : (
                              <Clock className="w-4 h-4 text-[#584C66]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-[#F4F1F8]">{st.actor}</span>
                              <span className="text-[#6F627A]" aria-hidden="true">·</span>
                              <span className={active ? 'text-[#A855F7]' : completed ? 'text-[#7DD99A]' : 'text-[#6F627A]'}>
                                {st.status}
                              </span>
                            </div>
                            <p className="text-xs text-[#9E90A8] mt-1 leading-relaxed">{st.trace}</p>
                          </div>
                        </div>
                        <span className="relative z-10 font-mono-tech text-[11px] text-[#6F627A] shrink-0">
                          {st.duration}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="px-5 py-3.5 bg-[#020207]/95 border-t border-white/[0.09] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-[#6F627A]">
                    Preview only — sign in to run live missions connected to the real backend orchestrator.
                  </span>
                  <button
                    type="button"
                    onClick={primaryAction}
                    className="group font-medium text-[#A855F7] hover:text-[#F0EBEB] inline-flex items-center gap-1 cursor-pointer"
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
        <section id="chapter-05" className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-wrap items-end justify-between gap-6 mb-12">
              <ScrollReveal variant="depth" className="max-w-2xl">
                <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                  Chapter 05 · Agent Ecosystem
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                  <CinematicLineReveal>
                    {DEPARTMENTS.length} specialized departments under one roof.
                  </CinematicLineReveal>
                </h2>
                <p className="text-sm text-[#A698B4] mt-2">
                  Each department has custom instructions, output style controls, dedicated prompts,
                  and direct routing from the Master Coordinator.
                </p>
              </ScrollReveal>
              <button
                type="button"
                onClick={primaryAction}
                className="group text-sm font-medium text-[#A855F7] hover:text-[#F0EBEB] inline-flex items-center gap-1.5 cursor-pointer"
              >
                Explore all {DEPARTMENTS.length} agents
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </div>

            {/* Interactive Department Constellation Status Bar */}
            <div className="mb-5 rounded-xl bg-[rgba(2,1,7,0.92)] border border-white/[0.085] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              {(() => {
                const activeDept = specialistHighlight.find((d) => d.id === hoveredDeptId);
                const peers = hoveredDeptId ? DEPT_CONNECTIONS[hoveredDeptId] ?? [] : [];
                const peerNames = specialistHighlight
                  .filter((d) => peers.includes(d.id))
                  .map((d) => d.shortName);
                return activeDept ? (
                  <>
                    <span className="font-mono-tech text-[11px] text-[#E6C88A]">
                      {activeDept.name} <span className="text-[#6F627A]">-&gt;</span>{' '}
                      <span className="text-[#D8B4FE]">{peerNames.join(' · ')}</span>
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#7DD99A]">
                      {peers.length} active connections
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-mono-tech text-[11px] text-[#9E90A8]">
                      Hover any department card to inspect its live orchestration connections
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#E6C88A]/85">
                      Constellation Mesh Ready
                    </span>
                  </>
                );
              })()}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {specialistHighlight.map((dept, i) => {
                const isSelected = hoveredDeptId === dept.id;
                const isConnected =
                  hoveredDeptId !== null && (DEPT_CONNECTIONS[hoveredDeptId] ?? []).includes(dept.id);
                const isDimmed = hoveredDeptId !== null && !isSelected && !isConnected;
                return (
                  <ScrollReveal key={dept.id} variant="settle" delay={i * 0.05}>
                    <div
                      onPointerEnter={() => setHoveredDeptId(dept.id)}
                      onPointerLeave={() => setHoveredDeptId(null)}
                      onFocus={() => setHoveredDeptId(dept.id)}
                      onBlur={() => setHoveredDeptId(null)}
                      tabIndex={0}
                      className={`h-full transition-all duration-300 rounded-2xl focus:outline-none ${
                        isDimmed ? 'opacity-45 scale-[0.985]' : 'opacity-100'
                      }`}
                    >
                      <TiltCard
                        glowColor={isSelected || isConnected ? 'rgba(245,199,107,0.18)' : 'rgba(168,85,247,0.15)'}
                        borderGlow={isSelected ? 'rgba(245,199,107,0.75)' : isConnected ? 'rgba(168,85,247,0.75)' : 'rgba(192,132,252,0.52)'}
                        maxTilt={4.5}
                        className="h-full"
                      >
                        <div
                          className={`group h-full rounded-2xl ov-glass-panel p-5 flex flex-col justify-between transition-all duration-300 ${
                            isSelected
                              ? 'border-[#F5C76B]/60 shadow-[0_0_34px_-12px_rgba(245,199,107,0.45)]'
                              : isConnected
                                ? 'border-[#A855F7]/60 shadow-[0_0_30px_-12px_rgba(168,85,247,0.52)]'
                                : ''
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-4">
                              <div
                                className="w-10 h-10 rounded-xl bg-[#020107] border border-white/[0.11] flex items-center justify-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                                style={{ color: dept.accentHex }}
                              >
                                <DeptIcon name={dept.iconName} className="w-4.5 h-4.5" />
                              </div>
                              <div className="flex items-center gap-2">
                                {isSelected && (
                                  <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#F5C76B]">
                                    Selected
                                  </span>
                                )}
                                {isConnected && (
                                  <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#C4B5FD]">
                                    Linked
                                  </span>
                                )}
                                <span className="font-mono-tech text-xs text-[#6F627A] tabular-nums">{dept.number}</span>
                              </div>
                            </div>
                            <h3 className="font-display text-base font-semibold text-[#F0EBEB]">
                              {dept.name}
                            </h3>
                            <p className="text-xs text-[#9E90A8] mt-1.5 leading-relaxed">
                              {dept.tagline}
                            </p>
                          </div>
                          <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.08)] flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#6F627A] group-hover:text-[#C7BCB6] transition-colors">
                            {dept.capabilities.slice(0, 2).map((cap, ci) => (
                              <span key={cap} className="inline-flex items-center gap-2">
                                {ci > 0 && <span aria-hidden="true">·</span>}
                                {cap}
                              </span>
                            ))}
                          </div>
                        </div>
                      </TiltCard>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Chapter 06 — Human Oversight */}
        <section id="chapter-06" className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
            <ScrollReveal variant="left" className="lg:col-span-5">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                Chapter 06 · Human Oversight
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>Autonomy with human control.</CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
                Whenever you run a mission in Approval mode, the Coordinator pauses before executing
                specialist waves. Inspect the plan in the Approval Center and decide whether to
                approve or reject.
              </p>
              <button
                type="button"
                onClick={primaryAction}
                className="mt-6 h-10 px-5 rounded-lg ov-ghost-btn bg-[#020107] border border-[rgba(125,217,154,0.34)] text-xs font-semibold text-[#7DD99A] hover:bg-[#7DD99A]/10 cursor-pointer"
              >
                Open Approval Center after sign-in
              </button>
            </ScrollReveal>

            <ScrollReveal variant="right" delay={0.08} className="lg:col-span-7">
              <motion.div
                animate={{
                  borderColor:
                    previewDecision === 'approved'
                      ? 'rgba(125,217,154,0.55)'
                      : previewDecision === 'rejected'
                        ? 'rgba(230,125,132,0.52)'
                        : 'rgba(255,255,255,0.12)',
                  boxShadow:
                    previewDecision === 'approved'
                      ? '0 0 44px -18px rgba(125,217,154,0.45)'
                      : previewDecision === 'rejected'
                        ? '0 0 44px -18px rgba(230,125,132,0.4)'
                        : '0 24px 64px -30px rgba(0,0,0,0.92)',
                }}
                transition={{ duration: 0.35 }}
                className="rounded-3xl ov-glass-panel border p-6 sm:p-8 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F4F1F8]">Interactive Approval Preview</span>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={previewDecision}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      className={`font-mono-tech ${
                        previewDecision === 'approved'
                          ? 'text-[#7DD99A]'
                          : previewDecision === 'rejected'
                            ? 'text-[#E67D84]'
                            : 'text-[#E8B464]'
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

                <div className="rounded-2xl bg-[#020107] border border-white/[0.09] p-5 space-y-2">
                  <div className="text-sm font-semibold text-[#F0EBEB]">
                    Market Analysis &amp; Competitor Comparison Plan
                  </div>
                  <p className="text-xs text-[#9E90A8] leading-relaxed">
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
                    className="h-10 px-5 rounded-lg bg-[#7DD99A] text-[#05040A] text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_24px_-8px_rgba(125,217,154,0.65)] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve &amp; Continue
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setPreviewDecision('rejected')}
                    className="h-10 px-5 rounded-lg bg-[#E67D84]/12 border border-[#E67D84]/35 text-[#E67D84] text-xs font-semibold hover:bg-[#E67D84]/20 cursor-pointer"
                  >
                    Reject Plan
                  </motion.button>
                  {previewDecision !== 'pending' && (
                    <button
                      type="button"
                      onClick={() => setPreviewDecision('pending')}
                      className="text-xs text-[#9E90A8] hover:text-white ml-auto cursor-pointer"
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
        <section id="chapter-07" className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="max-w-2xl mb-12">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                Chapter 07 · Observability
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>Every operation. Measurable.</CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
                Inside your authenticated workspace, ORVENTRA AI computes real operational metrics
                directly from your stored mission records—no placeholder numbers.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Estimated Tokens', desc: 'Computed from mission task inputs and generated outputs against your configured reference budget.', accent: '#A855F7', pct: 78 },
                { label: 'Task Latency', desc: 'Records execution duration in milliseconds per agent stage inside every completed run.', accent: '#F5C76B', pct: 64 },
                { label: 'Completion & Failure Rates', desc: 'Tracks settled, failed, paused, and pending-approval tasks across all 15 departments.', accent: '#7DD99A', pct: 88 },
                { label: 'Reference Cost Estimate', desc: 'Uses a transparent Flash-class reference rate per 1K tokens for planning and forecasting.', accent: '#C4B5FD', pct: 56 },
              ].map((m, i) => (
                <ScrollReveal key={m.label} variant="settle" delay={i * 0.06}>
                  <TiltCard glowColor={`${m.accent}20`} borderGlow={`${m.accent}88`} maxTilt={4.5} className="h-full">
                    <div className="h-full rounded-2xl ov-glass-panel p-6 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#7D6E8F]">
                            Signal 0{i + 1}
                          </span>
                          <span className="font-mono-tech text-xs font-semibold tabular-nums" style={{ color: m.accent }}>
                            <CountUpMetric value={m.pct} suffix="%" duration={1400} />
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[rgba(255,255,255,0.10)] mb-5 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: `${m.pct}%` }}
                            viewport={{ once: true, amount: 0.1 }}
                            transition={{ duration: 1.25, delay: 0.14 + i * 0.09, ease: OV_EASE }}
                            className="relative h-full rounded-full ov-shimmer-bar overflow-hidden"
                            style={{ backgroundColor: m.accent, boxShadow: `0 0 12px ${m.accent}66` }}
                          />
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#F0EBEB]">{m.label}</h3>
                        <p className="text-xs text-[#9E90A8] mt-2 leading-relaxed">{m.desc}</p>
                      </div>
                    </div>
                  </TiltCard>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Chapter 08 — Security & Reliability */}
        <section id="chapter-08" className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]">
          <div className="max-w-7xl mx-auto">
            <div className="grid lg:grid-cols-12 gap-10 items-center mb-12">
              <ScrollReveal variant="left" className="lg:col-span-6">
                <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#E6C88A] mb-3 uppercase">
                  Chapter 08 · Security &amp; Reliability
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                  <CinematicLineReveal>Practical safeguards built into the stack.</CinematicLineReveal>
                </h2>
                <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed max-w-xl">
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
                      'radial-gradient(circle at 50% 50%, rgba(125,217,154,0.14) 0%, rgba(124,58,237,0.08) 42%, transparent 72%)',
                  }}
                />
                <ViewportMount
                  className="h-[300px] sm:h-[340px] lg:h-[380px] flex items-center justify-center"
                  rootMargin="320px 0px"
                  fallback={
                    <div className="w-full h-full flex items-center justify-center" aria-hidden="true">
                      <div className="w-36 h-36 rounded-full border border-[rgba(125,217,154,0.22)] bg-[radial-gradient(circle,rgba(125,217,154,0.12)_0%,transparent_72%)] animate-pulse" />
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
                  <ScrollReveal key={item.title} variant="settle" delay={i * 0.05}>
                    <TiltCard glowColor="rgba(124,58,237,0.16)" borderGlow="rgba(124,58,237,0.52)" maxTilt={4.5} className="h-full">
                      <div className="group h-full rounded-2xl ov-glass-panel p-6">
                        <div className="w-10 h-10 rounded-xl bg-[#020107] border border-white/[0.10] flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                          <Icon className="w-5 h-5 text-[#A855F7]" />
                        </div>
                        <h3 className="font-display text-sm font-semibold text-[#F0EBEB]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#9E90A8] mt-2 leading-relaxed">{item.detail}</p>
                      </div>
                    </TiltCard>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pricing — Exactly 3 Plans: Starter, Professional (Most Popular), Custom */}
        <section id="pricing" className="py-20 sm:py-24 px-5 sm:px-8 border-t border-white/[0.08]">
          <div className="max-w-7xl mx-auto">
            <ScrollReveal variant="depth" className="text-center max-w-2xl mx-auto mb-14">
              <p className="font-mono-tech text-[11px] tracking-[0.22em] text-[#E6C88A] mb-3 uppercase">
                Pricing
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>Simple plans built to scale with your team.</CinematicLineReveal>
              </h2>
              <p className="text-sm sm:text-base text-[#A698B4] mt-3 leading-relaxed">
                Start with core agents, upgrade to the full 15-department workspace, or tailor a
                dedicated deployment around your organization.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {[
                {
                  tier: 'Starter',
                  price: '$14',
                  period: '/month',
                  subtitle: 'For individuals getting started with coordinated AI workflows.',
                  featured: false,
                  features: [
                    'Core AI agents access',
                    'Limited monthly missions & tasks',
                    'Live Agent chat',
                    'Basic research & document tools',
                    'Standard support',
                    'Community templates',
                  ],
                  cta: 'Start with Starter',
                  onClick: primaryAction,
                },
                {
                  tier: 'Professional',
                  price: '$69',
                  period: '/month',
                  subtitle: 'For operators and teams running multi-agent intelligence at scale.',
                  featured: true,
                  features: [
                    'All 15 specialist departments & agents',
                    'Higher monthly missions & tasks',
                    'Deep Research, Data Lab & Document Intelligence',
                    'Workflows & approval gates',
                    'Priority support',
                    'Advanced analytics & reports',
                    'Team workspace',
                  ],
                  cta: 'Choose Professional',
                  onClick: primaryAction,
                },
                {
                  tier: 'Custom',
                  price: 'Custom',
                  period: '',
                  subtitle: 'Tailored deployment, isolation, and dedicated engineering support.',
                  featured: false,
                  features: [
                    'Everything in Professional',
                    'Unlimited or custom limits',
                    'Dedicated agents & workflows',
                    'Private deployment & data isolation options',
                    'Custom integrations & API',
                    'SLA & dedicated support/onboarding',
                  ],
                  cta: 'Contact Sales',
                  onClick: () => setModalDoc('sales'),
                },
              ].map((plan, i) => (
                <ScrollReveal
                  key={plan.tier}
                  variant="depth"
                  delay={i * 0.08}
                  className={`h-full ${plan.featured ? 'lg:-translate-y-2' : ''}`}
                >
                  <motion.div
                    whileHover={prefersReducedMotion ? undefined : { y: -10, scale: 1.015 }}
                    transition={{ duration: 0.36, ease: OV_EASE }}
                    className="h-full"
                  >
                    <TiltCard
                      glowColor={plan.featured ? 'rgba(168,85,247,0.22)' : 'rgba(124,58,237,0.14)'}
                      borderGlow={plan.featured ? 'rgba(245,199,107,0.58)' : 'rgba(192,132,252,0.44)'}
                      maxTilt={4.5}
                      className="h-full"
                    >
                      <div
                        className={`relative h-full rounded-3xl p-7 sm:p-8 flex flex-col justify-between backdrop-blur-2xl border transition-all duration-300 ${
                          plan.featured
                            ? 'ov-border-beam bg-[linear-gradient(165deg,rgba(67,22,196,0.09)_0%,rgba(4,3,10,0.96)_45%,rgba(1,1,4,0.99)_100%)] border-[#A855F7]/45 shadow-[0_32px_84px_-24px_rgba(0,0,0,0.98),0_18px_46px_-22px_rgba(124,58,237,0.28),inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-[#F5C76B]/55 hover:shadow-[0_38px_96px_-20px_rgba(0,0,0,0.99),0_22px_62px_-16px_rgba(168,85,247,0.42)]'
                            : 'bg-[linear-gradient(165deg,rgba(5,4,12,0.90)_0%,rgba(2,2,7,0.96)_50%,rgba(1,1,4,0.99)_100%)] border-white/[0.095] shadow-[0_22px_54px_-28px_rgba(0,0,0,0.97),inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-[#A855F7]/45 hover:shadow-[0_30px_76px_-22px_rgba(0,0,0,0.98),0_16px_44px_-18px_rgba(124,58,237,0.28)]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-3 mb-5">
                            <h3 className="font-display text-lg font-semibold text-[#F2EEF6]">
                              {plan.tier}
                            </h3>
                            {plan.featured && (
                              <span className="font-mono-tech text-[10.5px] font-medium tracking-[0.14em] uppercase px-2.5 py-1 rounded-full bg-[#7C3AED]/25 border border-[#C4B5FD]/40 text-[#E9D5FF] shadow-[0_0_18px_-4px_rgba(168,85,247,0.55)]">
                                Most Popular
                              </span>
                            )}
                          </div>

                          <div className="flex items-baseline gap-1.5">
                            <span className="font-display text-4xl sm:text-[2.65rem] font-bold tracking-tight text-[#F2EEF6] tabular-nums">
                              {plan.price}
                            </span>
                            {plan.period && (
                              <span className="text-sm text-[#9E90A8]">{plan.period}</span>
                            )}
                          </div>

                          <p className="text-xs sm:text-[13px] text-[#A698B4] mt-3 leading-relaxed">
                            {plan.subtitle}
                          </p>

                          <div className="my-6 h-px bg-white/[0.08]" />

                          <ul className="space-y-3">
                            {plan.features.map((feature) => (
                              <li
                                key={feature}
                                className="text-xs sm:text-[13px] text-[#DDD4E8] flex items-start gap-2.5 leading-snug"
                              >
                                <Check
                                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                                    plan.featured ? 'text-[#C084FC]' : 'text-[#A855F7]/85'
                                  }`}
                                />
                                <span>{feature}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          onClick={plan.onClick}
                          className={`group mt-8 h-11 w-full rounded-full text-xs sm:text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 ${
                            plan.featured
                              ? 'ov-accent-btn'
                              : 'ov-ghost-btn text-[#F2EEF6] border-white/[0.14] hover:border-[#A855F7]/50'
                          }`}
                        >
                          <span>{plan.cta}</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </button>
                      </div>
                    </TiltCard>
                  </motion.div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* Chapter 09 — FAQ & Final CTA */}
        <section id="chapter-09" className="py-24 px-5 sm:px-8 border-t border-[rgba(255,255,255,0.08)]">
          <div className="max-w-4xl mx-auto">
            <ScrollReveal variant="depth" className="text-center mb-12">
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                Chapter 09 · Questions
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F2EEF6] tracking-[-0.03em]">
                <CinematicLineReveal>Frequently asked questions.</CinematicLineReveal>
              </h2>
            </ScrollReveal>

            <div className="space-y-3">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <motion.div
                    key={faq.q}
                    animate={{
                      borderColor: isOpen ? 'rgba(168,85,247,0.50)' : 'rgba(255,255,255,0.10)',
                      boxShadow: isOpen
                        ? '0 20px 52px -18px rgba(0,0,0,0.97), 0 0 28px -16px rgba(124,58,237,0.32)'
                        : '0 10px 30px -22px rgba(0,0,0,0.95)',
                    }}
                    transition={{ duration: 0.3, ease: OV_EASE }}
                    className="rounded-2xl bg-[rgba(3,2,8,0.92)] border overflow-hidden backdrop-blur-xl transition-colors hover:border-[rgba(168,85,247,0.36)]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-6 py-4.5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                    >
                      <span
                        className={`font-display text-sm sm:text-base font-medium transition-colors duration-200 ${
                          isOpen ? 'text-[#FFFFFF]' : 'text-[#F0EBEB] group-hover:text-white'
                        }`}
                      >
                        {faq.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                          isOpen ? 'rotate-180 text-[#F5C76B]' : 'text-[#9E90A8] group-hover:text-[#C4B5FD]'
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.34, ease: OV_EASE }}
                          className="overflow-hidden"
                        >
                          <motion.p
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.26, delay: 0.04, ease: OV_EASE }}
                            className="px-6 pb-5 text-sm text-[#A698B4] leading-relaxed"
                          >
                            {faq.a}
                          </motion.p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>

            {/* Final CTA Banner — Bookending the Signature Gold + Deep Purple Aurora Silk */}
            <div data-gsap-line="" className="mt-20 mb-10 h-px w-full bg-gradient-to-r from-transparent via-[#E6C88A]/40 to-transparent" />
            <div data-gsap-curtain="" className="rounded-3xl">
              <div className="rounded-3xl ov-border-beam ov-glass-panel border border-white/[0.11] p-10 sm:p-16 text-center relative overflow-hidden shadow-[0_30px_86px_-26px_rgba(0,0,0,0.94),0_16px_44px_-24px_rgba(109,40,217,0.26)]">
                {/* Soft blurred deep-obsidian + subtle gold aurora silk bookend */}
                <div
                  aria-hidden="true"
                  className="ov-silk-veil absolute -inset-x-10 -top-10 h-60 rounded-full blur-[96px] pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(96deg, transparent 8%, rgba(67,22,196,0.18) 32%, rgba(124,58,237,0.14) 54%, rgba(245,199,107,0.11) 72%, transparent 92%)',
                  }}
                />
                <svg
                  viewBox="0 0 900 320"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-75 blur-[0.4px]"
                >
                  <defs>
                    <linearGradient id="ovCtaGoldCurve" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="rgba(245,199,107,0)" />
                      <stop offset="32%" stopColor="rgba(245,199,107,0.22)" />
                      <stop offset="64%" stopColor="rgba(168,85,247,0.24)" />
                      <stop offset="100%" stopColor="rgba(245,199,107,0)" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M -20 260 C 220 120, 560 280, 920 110"
                    fill="none"
                    stroke="url(#ovCtaGoldCurve)"
                    strokeWidth="1"
                    strokeDasharray="160 80"
                    className="ov-gold-thread"
                  />
                  <path
                    d="M -20 90 C 280 230, 620 60, 920 230"
                    fill="none"
                    stroke="url(#ovCtaGoldCurve)"
                    strokeWidth="0.85"
                    strokeDasharray="120 100"
                    className="ov-gold-thread"
                  />
                </svg>
                <div className="relative z-10 max-w-2xl mx-auto">
                  <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-[#E6C88A] mb-3">
                    Begin Orchestration
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#F2EEF6] leading-tight tracking-[-0.03em]">
                    <SplitTextReveal
                      text="Your next operation starts"
                      gradientTail="with intelligence."
                      delay={0.05}
                    />
                  </h2>
                  <p className="text-sm sm:text-base text-[#A698B4] mt-4">
                    Turn complex tasks into coordinated AI workflows.
                  </p>
                  <div className="mt-8 flex justify-center">
                    <MagneticButton strength={0.3}>
                      <button
                        type="button"
                        onClick={primaryAction}
                        className="group h-12 px-9 rounded-full ov-accent-btn text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>Open Console</span>
                        <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </MagneticButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.075] bg-[#010104]/98 backdrop-blur-xl px-5 sm:px-8 pt-14 pb-10">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-12 gap-8 pb-10">
          <div className="col-span-2 md:col-span-4 space-y-3">
            <OrventraLogo size={28} />
            <p className="text-xs text-[#9E90A8] leading-relaxed max-w-xs">
              Autonomous multi-agent operations environment with real-time orchestration, grounded
              citations, and human-in-the-loop oversight.
            </p>
          </div>

          <div className="md:col-span-2 space-y-2.5 text-xs">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C4B5FD] mb-3">
              Platform
            </p>
            <button type="button" onClick={() => scrollToSection('intelligence-showcase')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Inspector
            </button>
            <button type="button" onClick={() => scrollToSection('live-agent-section')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Live Agent
            </button>
            <button type="button" onClick={() => scrollToSection('orbital-systems')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Capabilities
            </button>
            <button type="button" onClick={() => scrollToSection('pricing')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Pricing
            </button>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C4B5FD] mb-3">
              Architecture
            </p>
            <button type="button" onClick={() => scrollToSection('chapter-02')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Multi-Agent System
            </button>
            <button type="button" onClick={() => scrollToSection('chapter-03')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Execution Workflow
            </button>
            <button type="button" onClick={() => scrollToSection('chapter-08')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Security &amp; Isolation
            </button>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C4B5FD] mb-3">
              Resources
            </p>
            <button type="button" onClick={() => setModalDoc('docs')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Documentation
            </button>
            <button type="button" onClick={() => setModalDoc('privacy')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Privacy Overview
            </button>
            <button type="button" onClick={() => setModalDoc('terms')} className="block text-[#9E90A8] hover:text-[#F0EBEB] transition-colors cursor-pointer">
              Terms of Use
            </button>
            <button type="button" onClick={() => onNavigateAuth('/login')} className="block text-[#A855F7] hover:text-[#C4B5FD] transition-colors cursor-pointer">
              Open Login →
            </button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto pt-6 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6F627A]">
          <span>© {new Date().getFullYear()} ORVENTRA AI. All rights reserved.</span>
          <span className="inline-flex items-center gap-1.5">
            <Network className="w-3.5 h-3.5 text-[#A855F7]" />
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
              className="relative z-10 max-w-lg w-full rounded-2xl ov-border-beam bg-[#020107] border border-white/[0.11] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#F2EEF6]">
                  {modalDoc === 'docs'
                    ? 'Platform Documentation'
                    : modalDoc === 'privacy'
                      ? 'Privacy Overview'
                      : modalDoc === 'sales'
                        ? 'Contact Sales'
                        : 'Terms of Use'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalDoc(null)}
                  className="p-1 text-[#A698B4] hover:text-white cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {modalDoc === 'docs' && (
                <div className="space-y-3 text-xs text-[#A698B4] leading-relaxed">
                  <p>
                    ORVENTRA AI runs an Express API with Zod validation and server-side model
                    orchestration paired with Firebase Authentication and Cloud Firestore.
                  </p>
                  <p>
                    Key routes: <code className="text-[#A855F7]">/api/health</code>,{' '}
                    <code className="text-[#A855F7]">/api/orchestrator/plan</code>, and SSE
                    execution streaming inside the private Command Center.
                  </p>
                  <p>
                    Sign in to access New Mission, Approval Center, Document Intelligence, Data
                    Intelligence, Deep Research, Workflows, Reports, and Analytics.
                  </p>
                </div>
              )}
              {modalDoc === 'privacy' && (
                <p className="text-xs text-[#A698B4] leading-relaxed">
                  Your workspaces, missions, knowledge documents, and reports are stored in your
                  configured Firebase Firestore database and isolated by owner UID under the
                  repository security rules.
                </p>
              )}
              {modalDoc === 'sales' && (
                <div className="space-y-3 text-xs text-[#A698B4] leading-relaxed">
                  <p>
                    Looking for dedicated agents, custom task limits, private deployment, or SLA
                    onboarding? Reach out with your team size and workflow goals.
                  </p>
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.09] px-4 py-3 text-[#E5DCF0]">
                    Email:{' '}
                    <a
                      href="mailto:sales@orventra.ai?subject=ORVENTRA%20AI%20Custom%20Plan%20Inquiry"
                      className="text-[#C084FC] hover:text-white underline underline-offset-4"
                    >
                      sales@orventra.ai
                    </a>
                  </div>
                  <p className="text-[11px] text-[#7D6E8F]">
                    You can also open a workspace right away to evaluate the platform before
                    discussing a custom deployment.
                  </p>
                </div>
              )}
              {modalDoc === 'terms' && (
                <p className="text-xs text-[#A698B4] leading-relaxed">
                  Operators remain responsible for reviewing AI-generated reports, research
                  citations, and approval-gated plans before relying on outputs in production
                  decisions.
                </p>
              )}
              <div className="pt-2 flex justify-end gap-2">
                {modalDoc === 'sales' && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalDoc(null);
                      primaryAction();
                    }}
                    className="h-9 px-4 rounded-full ov-accent-btn text-xs font-semibold cursor-pointer"
                  >
                    Open Console
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalDoc(null)}
                  className="h-9 px-4 rounded-full ov-ghost-btn bg-[#030208] border border-white/[0.12] text-xs font-medium text-[#F2EEF6] hover:text-white cursor-pointer"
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
