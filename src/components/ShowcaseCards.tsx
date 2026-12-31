import { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { RotateCw } from 'lucide-react';
import { OV_EASE } from './MotionSystem';

export interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
  borderGlow?: string;
  maxTilt?: number;
}

/**
 * Silky 60fps 3D perspective tilt card powered by Framer Motion values (no re-renders per move).
 * Features moving radial spotlight, illuminated border highlight, and spring return.
 */
export function TiltCard({
  children,
  className = '',
  glowColor = 'rgba(56, 189, 248, 0.18)',
  borderGlow = 'rgba(56, 189, 248, 0.6)',
  maxTilt = 6.5,
}: TiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(false);

  const rxRaw = useMotionValue(0);
  const ryRaw = useMotionValue(0);
  const mxRaw = useMotionValue(50);
  const myRaw = useMotionValue(50);

  const rx = useSpring(rxRaw, { stiffness: 250, damping: 22, mass: 0.55 });
  const ry = useSpring(ryRaw, { stiffness: 250, damping: 22, mass: 0.55 });
  const mx = useSpring(mxRaw, { stiffness: 320, damping: 30 });
  const my = useSpring(myRaw, { stiffness: 320, damping: 30 });

  const sheenBg = useTransform(
    [mx, my],
    ([x, y]) => `radial-gradient(360px circle at ${x}% ${y}%, ${glowColor}, transparent 60%)`
  );
  const borderBg = useTransform(
    [mx, my],
    ([x, y]) => `radial-gradient(260px circle at ${x}% ${y}%, ${borderGlow}, transparent 64%)`
  );

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    rxRaw.set((0.5 - py) * maxTilt * 2);
    ryRaw.set((px - 0.5) * maxTilt * 2);
    mxRaw.set(px * 100);
    myRaw.set(py * 100);
    setActive(true);
  };

  const handleLeave = () => {
    rxRaw.set(0);
    ryRaw.set(0);
    setActive(false);
  };

  return (
    <motion.div
      ref={ref}
      data-cursor="card"
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        rotateX: rx,
        rotateY: ry,
        transformPerspective: 1050,
      }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.25, ease: OV_EASE }}
      className={`relative rounded-2xl will-change-transform ${className}`}
    >
      {/* Dynamic border edge illumination */}
      <motion.div
        aria-hidden="true"
        style={{ background: borderBg }}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.22 }}
        className="pointer-events-none absolute -inset-[1px] rounded-[inherit] p-[1px] z-20 [mask:linear-gradient(#fff_0_0)_content-box,linear-gradient(#fff_0_0)] [mask-composite:exclude] [-webkit-mask-composite:xor]"
      />
      {/* Pointer-tracked light reflection sheen */}
      <motion.div
        aria-hidden="true"
        style={{ background: sheenBg }}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.22 }}
        className="pointer-events-none absolute inset-0 rounded-[inherit] z-10"
      />
      {children}
    </motion.div>
  );
}

export interface FlipShowcaseCardProps {
  index: string;
  title: string;
  subtitle: string;
  accent: string;
  icon: React.ReactNode;
  backSummary: string;
  capabilities: string[];
  interactionHint?: string;
}

export function FlipShowcaseCard({
  index,
  title,
  subtitle,
  accent,
  icon,
  backSummary,
  capabilities,
  interactionHint = 'Inspect details',
}: FlipShowcaseCardProps) {
  const [flipped, setFlipped] = useState(false);

  return (
    <TiltCard
      glowColor={`${accent}28`}
      borderGlow={`${accent}A8`}
      maxTilt={6}
      className="h-[278px] ov-perspective"
    >
      <motion.button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 190, damping: 22, mass: 0.9 }}
        className="group relative w-full h-full text-left cursor-pointer ov-preserve-3d rounded-2xl focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
      >
        {/* Front Face */}
        <div className="ov-backface-hidden absolute inset-0 rounded-2xl bg-[#0C1220]/90 border border-[rgba(148,179,235,0.14)] p-6 flex flex-col justify-between backdrop-blur-md shadow-[0_18px_46px_-26px_rgba(0,0,0,0.9)] overflow-hidden">
          {/* Corner luminous connection node */}
          <span
            aria-hidden="true"
            className="absolute top-3.5 right-3.5 w-1.5 h-1.5 rounded-full opacity-55 group-hover:opacity-100 transition-opacity"
            style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
          />
          <div className="flex items-start justify-between gap-4">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center border border-white/10 transition-transform duration-300 ease-[cubic-bezier(0.22,1.32,0.36,1)] group-hover:scale-110 group-hover:-rotate-3"
              style={{ backgroundColor: `${accent}18`, color: accent, boxShadow: `0 0 24px -8px ${accent}66` }}
            >
              {icon}
            </div>
            <span className="font-mono-tech text-xs text-[#64748B] pr-4 group-hover:text-[#94A3B8] transition-colors">
              {index}
            </span>
          </div>

          <div className="relative z-10 transition-transform duration-300 group-hover:translate-x-0.5">
            <h3 className="font-display text-lg font-semibold text-[#F1F5F9] tracking-tight">
              {title}
            </h3>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">{subtitle}</p>
          </div>

          <div className="flex items-center justify-between text-xs text-[#64748B] group-hover:text-[#CBD5E1] pt-3 border-t border-[rgba(148,179,235,0.10)] transition-colors">
            <span>{interactionHint}</span>
            <RotateCw
              className="w-3.5 h-3.5 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-180"
              style={{ color: accent }}
            />
          </div>
        </div>

        {/* Back Face */}
        <div
          className="ov-backface-hidden ov-rotate-y-180 absolute inset-0 rounded-2xl bg-[#0F172A]/95 border p-6 flex flex-col justify-between backdrop-blur-md shadow-[0_22px_52px_-24px_rgba(0,0,0,0.95)]"
          style={{ borderColor: `${accent}66`, boxShadow: `inset 0 0 36px -22px ${accent}55` }}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold tracking-wide" style={{ color: accent }}>
                {title}
              </span>
              <span className="font-mono-tech text-[11px] text-[#64748B]">{index}</span>
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{backSummary}</p>
            <ul className="mt-4 space-y-1.5">
              {capabilities.map((cap, ci) => (
                <li
                  key={cap}
                  className="text-xs text-[#94A3B8] flex items-center gap-2 transition-all duration-300"
                  style={{
                    transitionDelay: flipped ? `${80 + ci * 45}ms` : '0ms',
                    opacity: flipped ? 1 : 0,
                    transform: flipped ? 'translateX(0)' : 'translateX(-6px)',
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
                    aria-hidden="true"
                  />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-[11px] text-[#64748B] flex items-center justify-between pt-2 border-t border-white/10">
            <span>Flip back</span>
            <RotateCw className="w-3 h-3" style={{ color: accent }} />
          </div>
        </div>
      </motion.button>
    </TiltCard>
  );
}

export function ScrollReveal({
  children,
  className = '',
  delay = 0,
  y = 26,
  variant = 'rise',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  variant?: 'rise' | 'depth' | 'mask' | 'left' | 'right';
}) {
  const initial =
    variant === 'depth'
      ? { opacity: 0, y, scale: 0.94, filter: 'blur(4px)' }
      : variant === 'mask'
        ? { opacity: 0, clipPath: 'inset(0 0 18% 0)', y: 16 }
        : variant === 'left'
          ? { opacity: 0, x: -28 }
          : variant === 'right'
            ? { opacity: 0, x: 28 }
            : { opacity: 0, y };

  const target =
    variant === 'depth'
      ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
      : variant === 'mask'
        ? { opacity: 1, clipPath: 'inset(0 0 0% 0)', y: 0 }
        : variant === 'left' || variant === 'right'
          ? { opacity: 1, x: 0 }
          : { opacity: 1, y: 0 };

  return (
    <motion.div
      initial={initial}
      whileInView={target}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.62, delay, ease: OV_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
