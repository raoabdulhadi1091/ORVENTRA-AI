import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  FileText,
  Gauge,
  Globe2,
  ShieldCheck,
} from 'lucide-react';
import { OV_EASE, OV_SPRING } from './MotionSystem';

interface VisionSlide {
  id: string;
  chapter: string;
  title: string;
  summary: string;
  metricLabel: string;
  accent: string;
  icon: React.FC<{ className?: string }>;
  highlights: string[];
}

const VISION_SLIDES: VisionSlide[] = [
  {
    id: 'unified-ops',
    chapter: '01 · Orchestration',
    title: 'Multi-Agent Operations Without Fragmentation',
    summary:
      'Replace disconnected prompt tabs with a coordinated workspace where one objective spawns parallel specialist waves.',
    metricLabel: 'Coordinator + 15 Departments',
    accent: '#A855F7',
    icon: Cpu,
    highlights: ['Dependency-ordered task graphs', 'Live SSE execution streams'],
  },
  {
    id: 'grounded-research',
    chapter: '02 · Discovery',
    title: 'Research Grounded in Current Web Intelligence',
    summary:
      'Retrieve up-to-date facts, analyze submitted URLs, and assemble citation-backed briefs ready for decision-makers.',
    metricLabel: 'Search & URL Extraction',
    accent: '#F0EBEB',
    icon: Globe2,
    highlights: ['Structured source notes', 'Quota-safe model routing'],
  },
  {
    id: 'doc-intel',
    chapter: '03 · Comprehension',
    title: 'Instant Understanding of Dense Documents',
    summary:
      'Upload PDFs, reports, and CSV/XLSX files to extract key findings, structured tables, and executive syntheses.',
    metricLabel: 'PDF · OCR · Spreadsheets',
    accent: '#7C3AED',
    icon: FileText,
    highlights: ['Workspace knowledge persistence', 'Statistical dataset profiling'],
  },
  {
    id: 'human-control',
    chapter: '04 · Governance',
    title: 'Autonomy Designed Around Human Approval',
    summary:
      'Pause execution in Approval mode so operators inspect planned specialist actions before approving or halting runs.',
    metricLabel: 'Interactive Approval Center',
    accent: '#7DD99A',
    icon: ShieldCheck,
    highlights: ['Explicit plan sign-off', 'Auditable workspace activity'],
  },
  {
    id: 'telemetry',
    chapter: '05 · Visibility',
    title: 'Real Operational Telemetry & Cost Forecasting',
    summary:
      'Measure actual task latency, estimated token usage, and completion health computed directly from stored mission records.',
    metricLabel: 'Zero Placeholder Metrics',
    accent: '#C4B5FD',
    icon: Gauge,
    highlights: ['Per-stage duration tracking', 'Reference cost estimates'],
  },
  {
    id: 'future-os',
    chapter: '06 · Vision',
    title: 'Built as a Living Workspace You Return To',
    summary:
      'Persistent multi-workspace accounts sync missions, reports, workflows, and department configurations in real time.',
    metricLabel: 'Firebase Auth & Firestore',
    accent: '#B794F6',
    icon: Eye,
    highlights: ['Workspace isolation', 'Custom agent configuration'],
  },
];

export function CurvedVisionCarousel() {
  const [active, setActive] = useState(1);
  const dragStartX = useRef<number | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start end', 'end start'],
  });
  const arcDriftX = useTransform(scrollYProgress, [0, 1], [24, -24]);

  const count = VISION_SLIDES.length;

  const shift = (delta: number) => {
    setActive((prev) => (prev + delta + count) % count);
  };

  const getWrappedOffset = (idx: number) => {
    let diff = idx - active;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    return diff;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartX.current = e.clientX;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) > 48) {
      shift(dx < 0 ? 1 : -1);
    }
  };

  return (
    <div ref={wrapperRef} className="relative w-full">
      {/* Curved 3D Horizontal Arc Stage */}
      <motion.div
        style={{ x: arcDriftX, perspective: '1350px' }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerLeave={() => {
          dragStartX.current = null;
        }}
        className="relative h-[370px] sm:h-[395px] flex items-center justify-center overflow-hidden select-none cursor-grab active:cursor-grabbing"
      >
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {VISION_SLIDES.map((slide, idx) => {
            const offset = getWrappedOffset(idx);
            const abs = Math.abs(offset);
            if (abs > 2) return null;

            const isCenter = offset === 0;
            const tx = offset * 285;
            const tz = -abs * 155;
            const ty = abs * abs * 14;
            const rotY = -offset * 22;
            const scale = isCenter ? 1 : abs === 1 ? 0.88 : 0.76;
            const opacity = isCenter ? 1 : abs === 1 ? 0.72 : 0.36;
            const Icon = slide.icon;

            return (
              <motion.button
                key={slide.id}
                type="button"
                onClick={() => setActive(idx)}
                animate={{
                  x: tx,
                  y: ty,
                  z: tz,
                  rotateY: rotY,
                  scale,
                  opacity,
                }}
                transition={OV_SPRING}
                style={{
                  zIndex: 30 - abs * 10,
                  borderColor: isCenter ? `${slide.accent}52` : 'rgba(255,255,255,0.09)',
                  boxShadow: isCenter
                    ? `0 28px 70px -24px ${slide.accent}28, 0 24px 60px -26px rgba(0,0,0,0.96), inset 0 1px 0 rgba(255,255,255,0.10)`
                    : '0 22px 54px -26px rgba(0,0,0,0.94)',
                }}
                className="group absolute w-[285px] sm:w-[330px] h-[310px] sm:h-[328px] rounded-2xl bg-[#020107]/97 border p-6 sm:p-7 text-left flex flex-col justify-between cursor-pointer overflow-hidden will-change-transform"
              >
                {/* Soft internal gradient aura */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-16 w-48 h-48 rounded-full blur-3xl opacity-12 group-hover:opacity-22 transition-opacity"
                  style={{ backgroundColor: slide.accent }}
                />

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center border border-[rgba(255,255,255,0.12)] transition-transform duration-300 group-hover:scale-105"
                      style={{
                        backgroundColor: `${slide.accent}1A`,
                        color: slide.accent,
                      }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[#9E90A8] uppercase">
                      {slide.chapter}
                    </span>
                  </div>

                  <h3 className="font-display text-lg sm:text-[19px] font-semibold text-[#F0EBEB] leading-snug tracking-tight">
                    {slide.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#9E90A8] mt-2.5 leading-relaxed">
                    {slide.summary}
                  </p>
                </div>

                <div className="relative z-10 pt-4 border-t border-[rgba(255,255,255,0.10)] space-y-2">
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#F0EBEB]">
                    {slide.highlights.map((h) => (
                      <span key={h} className="inline-flex items-center gap-1.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: slide.accent }}
                          aria-hidden="true"
                        />
                        {h}
                      </span>
                    ))}
                  </div>
                  <div
                    className="font-mono-tech text-[10px] tracking-[0.14em] uppercase"
                    style={{ color: slide.accent }}
                  >
                    {slide.metricLabel}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      {/* Carousel Controls */}
      <div className="flex items-center justify-center gap-4 mt-4">
        <button
          type="button"
          onClick={() => shift(-1)}
          aria-label="Previous vision card"
          className="h-9 w-9 rounded-full bg-[#020107] border border-white/[0.11] flex items-center justify-center text-[#9E90A8] hover:text-[#F4F1F8] hover:border-[#A855F7]/50 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          {VISION_SLIDES.map((s, idx) => {
            const isCurrent = idx === active;
            return (
              <motion.button
                key={s.id}
                type="button"
                aria-label={`View ${s.title}`}
                onClick={() => setActive(idx)}
                animate={{
                  width: isCurrent ? 26 : 8,
                  backgroundColor: isCurrent ? s.accent : 'rgba(255,255,255,0.22)',
                }}
                transition={{ duration: 0.25, ease: OV_EASE }}
                className="h-2 rounded-full cursor-pointer"
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => shift(1)}
          aria-label="Next vision card"
          className="h-9 w-9 rounded-full bg-[#020107] border border-white/[0.11] flex items-center justify-center text-[#9E90A8] hover:text-[#F4F1F8] hover:border-[#A855F7]/50 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
