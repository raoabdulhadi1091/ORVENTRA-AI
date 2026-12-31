import { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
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
  glowColor = 'rgba(168, 85, 247, 0.14)',
  borderGlow = 'rgba(192, 132, 252, 0.54)',
  maxTilt = 4.5,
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
    ([x, y]) => `radial-gradient(380px circle at ${x}% ${y}%, ${glowColor}, transparent 62%)`
  );
  const borderBg = useTransform(
    [mx, my],
    ([x, y]) => `radial-gradient(280px circle at ${x}% ${y}%, ${borderGlow}, transparent 66%)`
  );

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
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
      whileHover={{ y: -4 }}
      transition={{ duration: 0.34, ease: OV_EASE }}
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
        className="group relative w-full h-full text-left cursor-pointer ov-preserve-3d rounded-2xl focus-visible:outline-2 focus-visible:outline-[#A855F7]"
      >
        {/* Front Face */}
        <div className="ov-backface-hidden absolute inset-0 rounded-2xl bg-[rgba(3,2,8,0.88)] backdrop-blur-xl border border-white/[0.095] group-hover:border-[#A855F7]/38 p-6 flex flex-col justify-between shadow-[0_20px_52px_-24px_rgba(0,0,0,0.95),0_12px_32px_-24px_rgba(79,27,226,0.18)] overflow-hidden transition-colors">
          <div className="flex items-start justify-between gap-4">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center border border-white/[0.12] transition-transform duration-300 group-hover:scale-105"
              style={{ backgroundColor: `${accent}20`, color: accent }}
            >
              {icon}
            </div>
            <span className="font-mono-tech text-xs text-[#6F627A] group-hover:text-[#9E90A8] transition-colors">
              {index}
            </span>
          </div>

          <div className="relative z-10">
            <h3 className="font-display text-lg font-semibold text-[#F0EBEB] tracking-tight">
              {title}
            </h3>
            <p className="text-sm text-[#9E90A8] mt-2 leading-relaxed">{subtitle}</p>
          </div>

          <div className="flex items-center justify-between text-xs text-[#6F627A] group-hover:text-[#F0EBEB] pt-3 border-t border-white/[0.08] transition-colors">
            <span>{interactionHint}</span>
            <RotateCw
              className="w-3.5 h-3.5 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-180"
              style={{ color: accent }}
            />
          </div>
        </div>

        {/* Back Face */}
        <div
          className="ov-backface-hidden ov-rotate-y-180 absolute inset-0 rounded-2xl bg-[#030208]/97 backdrop-blur-xl border p-6 flex flex-col justify-between shadow-[0_24px_56px_-22px_rgba(0,0,0,0.96),0_12px_34px_-22px_rgba(79,27,226,0.24)]"
          style={{ borderColor: `${accent}50` }}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold tracking-wide" style={{ color: accent }}>
                {title}
              </span>
              <span className="font-mono-tech text-[11px] text-[#6F627A]">{index}</span>
            </div>
            <p className="text-xs text-[#F0EBEB] leading-relaxed">{backSummary}</p>
            <ul className="mt-4 space-y-1.5">
              {capabilities.map((cap, ci) => (
                <li
                  key={cap}
                  className="text-xs text-[#9E90A8] flex items-center gap-2 transition-all duration-300"
                  style={{
                    transitionDelay: flipped ? `${80 + ci * 45}ms` : '0ms',
                    opacity: flipped ? 1 : 0,
                    transform: flipped ? 'translateX(0)' : 'translateX(-6px)',
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: accent }}
                    aria-hidden="true"
                  />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-[11px] text-[#6F627A] flex items-center justify-between pt-2 border-t border-white/[0.08]">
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
  y = 42,
  variant = 'rise',
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  variant?: 'rise' | 'depth' | 'mask' | 'left' | 'right' | 'settle';
}) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  const initial =
    variant === 'depth'
      ? { opacity: 0, y: Math.max(y, 44), scale: 0.94, filter: 'blur(9px)' }
      : variant === 'settle'
        ? { opacity: 0, y: Math.max(y, 44), rotate: -1.4, scale: 0.96, filter: 'blur(7px)' }
        : variant === 'mask'
          ? { opacity: 0, clipPath: 'inset(0 0 22% 0)', y: 24, filter: 'blur(6px)' }
          : variant === 'left'
            ? { opacity: 0, x: -42, filter: 'blur(7px)' }
            : variant === 'right'
              ? { opacity: 0, x: 42, filter: 'blur(7px)' }
              : { opacity: 0, y: Math.max(y, 42), filter: 'blur(8px)' };

  const target =
    variant === 'depth'
      ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
      : variant === 'settle'
        ? { opacity: 1, y: 0, rotate: 0, scale: 1, filter: 'blur(0px)' }
        : variant === 'mask'
          ? { opacity: 1, clipPath: 'inset(0 0 0% 0)', y: 0, filter: 'blur(0px)' }
          : variant === 'left' || variant === 'right'
            ? { opacity: 1, x: 0, filter: 'blur(0px)' }
            : { opacity: 1, y: 0, filter: 'blur(0px)' };

  return (
    <motion.div
      initial={initial}
      whileInView={target}
      viewport={{ once: true, amount: 0.08, margin: '0px 0px -32px 0px' }}
      transition={{ duration: 0.78, delay, ease: OV_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
