import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import {
  BarChart3,
  Bot,
  FileSearch,
  GitBranch,
  Globe,
  Network,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { OrventraLogo } from './OrventraLogo';
import { OV_EASE } from './MotionSystem';

interface OrbitItem {
  id: string;
  label: string;
  tag: string;
  description: string;
  accent: string;
  icon: React.FC<{ className?: string }>;
}

const ORBIT_ITEMS: OrbitItem[] = [
  {
    id: 'agents',
    label: 'AI Agents',
    tag: '15 Specialists',
    description: 'Dedicated department agents with custom instructions, tone controls, and direct task routing.',
    accent: '#22E6FF',
    icon: Bot,
  },
  {
    id: 'research',
    label: 'Research',
    tag: 'Deep Briefs',
    description: 'Multi-step research synthesis combining submitted context with structured citations.',
    accent: '#38BDF8',
    icon: Sparkles,
  },
  {
    id: 'web',
    label: 'Web Intelligence',
    tag: 'Live Grounding',
    description: 'Current web search and URL extraction for up-to-date market and technical signals.',
    accent: '#60A5FA',
    icon: Globe,
  },
  {
    id: 'docs',
    label: 'Document Analysis',
    tag: 'PDF & OCR',
    description: 'Parses uploaded PDFs, reports, and text artifacts directly into structured workspace records.',
    accent: '#7C6BFF',
    icon: FileSearch,
  },
  {
    id: 'automation',
    label: 'Task Automation',
    tag: 'Event Driven',
    description: 'Repeatable mission execution with optional human approval gates before key waves.',
    accent: '#2EE5A8',
    icon: Workflow,
  },
  {
    id: 'data',
    label: 'Data Processing',
    tag: 'CSV & XLSX',
    description: 'Profiles uploaded spreadsheets for distributions, correlations, and executive summaries.',
    accent: '#34D399',
    icon: BarChart3,
  },
  {
    id: 'coordination',
    label: 'AI Coordination',
    tag: 'Master Planner',
    description: 'Decomposes complex goals into dependency-ordered subtasks dispatched across parallel waves.',
    accent: '#818CF8',
    icon: Network,
  },
  {
    id: 'workflows',
    label: 'Intelligent Workflows',
    tag: 'Task Flows',
    description: 'Visual studio pipelines connecting triggers, specialist agents, and exportable deliverables.',
    accent: '#22D3EE',
    icon: GitBranch,
  },
];

export function OrbitalCards3D() {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const angleRef = useRef(0);
  const speedBoostRef = useRef(0);
  const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const hoveredRef = useRef(false);
  const cardElsRef = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const scrollSpread = useTransform(scrollYProgress, [0, 0.5, 1], [0.78, 1.06, 0.86]);
  const scrollSpreadRef = useRef(1);

  useEffect(() => {
    return scrollSpread.on('change', (v) => {
      scrollSpreadRef.current = v;
    });
  }, [scrollSpread]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();

    const positionCards = () => {
      const count = ORBIT_ITEMS.length;
      const spread = scrollSpreadRef.current;
      const isNarrow = window.innerWidth < 640;
      const isTablet = window.innerWidth < 1024;
      const rx = (isNarrow ? 142 : isTablet ? 260 : 390) * spread;
      const ry = (isNarrow ? 88 : isTablet ? 115 : 132) * spread;
      const rz = isNarrow ? 120 : 210;

      for (let i = 0; i < count; i++) {
        const el = cardElsRef.current[i];
        if (!el) continue;
        const theta = angleRef.current + (i / count) * Math.PI * 2;
        const x = Math.cos(theta) * rx;
        const y = Math.sin(theta) * ry;
        const depth = Math.sin(theta); // -1 (back) .. +1 (front)
        const norm = (depth + 1) * 0.5; // 0..1

        const z = depth * rz;
        const scale = (isNarrow ? 0.68 : 0.72) + norm * (isNarrow ? 0.28 : 0.34);
        const opacity = 0.38 + norm * 0.62;
        const rotY = -Math.cos(theta) * 18;
        const rotX = -Math.sin(theta) * 7;

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg) rotateX(${rotX.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(Math.round(10 + norm * 40));
      }
    };

    positionCards();
    if (prefersReduced) return;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;

      if (!hoveredRef.current && !dragRef.current.active) {
        angleRef.current += dt * (0.24 + speedBoostRef.current);
      }
      speedBoostRef.current *= 0.92;
      positionCards();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('resize', positionCards, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', positionCards);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, lastX: e.clientX };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    angleRef.current -= dx * 0.0055;
    speedBoostRef.current = Math.max(-0.8, Math.min(0.8, -dx * 0.015));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const activeItem = ORBIT_ITEMS[activeIdx] ?? ORBIT_ITEMS[0];
  const ActiveIcon = activeItem.icon;

  return (
    <div ref={sectionRef} className="relative w-full">
      {/* 3D Orbital Stage */}
      <div
        className="relative h-[410px] sm:h-[460px] lg:h-[500px] w-full flex items-center justify-center overflow-hidden select-none cursor-grab active:cursor-grabbing"
        style={{ perspective: '1300px' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
          hoveredRef.current = false;
          setIsPaused(false);
        }}
        onPointerEnter={() => {
          hoveredRef.current = true;
          setIsPaused(true);
        }}
      >
        {/* Subtle atmospheric orbital ellipses */}
        <svg
          aria-hidden="true"
          viewBox="0 0 920 340"
          className="pointer-events-none absolute w-[94%] max-w-[920px] h-auto opacity-55"
        >
          <defs>
            <linearGradient id="ovOrbitStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(34,230,255,0.08)" />
              <stop offset="35%" stopColor="rgba(34,230,255,0.55)" />
              <stop offset="70%" stopColor="rgba(124,107,255,0.55)" />
              <stop offset="100%" stopColor="rgba(124,107,255,0.08)" />
            </linearGradient>
          </defs>
          <ellipse
            cx="460"
            cy="170"
            rx="390"
            ry="132"
            fill="none"
            stroke="url(#ovOrbitStroke)"
            strokeWidth="1.2"
            strokeDasharray="6 8"
          />
          <ellipse
            cx="460"
            cy="170"
            rx="275"
            ry="94"
            fill="none"
            stroke="rgba(59,130,246,0.22)"
            strokeWidth="1"
          />
        </svg>

        {/* Central Readable Intelligence Core */}
        <div
          className="relative z-20 flex flex-col items-center justify-center text-center pointer-events-none px-5 py-5 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(6,10,19,0.94) 0%, rgba(6,10,19,0.68) 62%, transparent 100%)',
          }}
        >
          <div className="relative mb-2">
            <span
              aria-hidden="true"
              className="absolute -inset-4 rounded-full blur-2xl opacity-55"
              style={{ backgroundColor: activeItem.accent }}
            />
            <div className="relative">
              <OrventraLogo size={42} showWordmark={false} />
            </div>
          </div>
          <span className="font-mono-tech text-[10px] tracking-[0.22em] text-[#22E6FF] uppercase">
            Central Core
          </span>
          <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F2F7FF] tracking-tight mt-0.5">
            ORVENTRA AI
          </h3>
          <p className="text-[11px] text-[#93A4BD] mt-0.5 max-w-[165px]">
            {isPaused ? 'Paused — drag or inspect' : '8 interconnected systems'}
          </p>
        </div>

        {/* 8 Floating Orbiting 3D Glass Cards */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {ORBIT_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isSelected = idx === activeIdx;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  cardElsRef.current[idx] = el;
                }}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIdx(idx);
                }}
                onMouseEnter={() => setActiveIdx(idx)}
                style={{
                  borderColor: isSelected ? `${item.accent}88` : 'rgba(186,214,255,0.16)',
                  boxShadow: isSelected
                    ? `0 20px 44px -18px ${item.accent}66, inset 0 1px 0 rgba(255,255,255,0.14)`
                    : '0 18px 40px -22px rgba(0,0,0,0.88), inset 0 1px 0 rgba(226,240,255,0.08)',
                }}
                className="pointer-events-auto absolute w-[150px] sm:w-[178px] rounded-2xl bg-[#070C17]/88 border px-3.5 py-3 text-left backdrop-blur-xl transition-[border-color,box-shadow] duration-200 cursor-pointer will-change-transform"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center border border-white/10"
                    style={{
                      backgroundColor: `${item.accent}1A`,
                      color: item.accent,
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: item.accent, boxShadow: `0 0 8px ${item.accent}` }}
                    aria-hidden="true"
                  />
                </div>
                <div className="font-display text-xs sm:text-[13px] font-semibold text-[#F2F7FF] leading-tight">
                  {item.label}
                </div>
                <div className="font-mono-tech text-[10px] text-[#93A4BD] mt-1">{item.tag}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Orbit Card Readout */}
      <div className="max-w-2xl mx-auto px-2 mt-2">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeItem.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: OV_EASE }}
            className="rounded-2xl bg-[#070C17]/84 border p-4 sm:p-5 flex items-start gap-4 backdrop-blur-xl"
            style={{ borderColor: `${activeItem.accent}42` }}
          >
            <div
              className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border border-white/10"
              style={{ backgroundColor: `${activeItem.accent}18`, color: activeItem.accent }}
            >
              <ActiveIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-display text-sm sm:text-base font-semibold text-[#F2F7FF]">
                  {activeItem.label}
                </h4>
                <span
                  className="font-mono-tech text-[10px] uppercase tracking-[0.14em]"
                  style={{ color: activeItem.accent }}
                >
                  {activeItem.tag}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#93A4BD] mt-1 leading-relaxed">
                {activeItem.description}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
