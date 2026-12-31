import { motion } from 'framer-motion';
import type { RobotLifecycleState } from './OrventraHumanoid3D';

export interface IntelligenceOrbProps {
  state?: RobotLifecycleState;
  variant?: 'stage' | 'compact';
  className?: string;
}

const ORB_PALETTE: Record<
  RobotLifecycleState,
  { core: string; ring: string; glow: string; label: string }
> = {
  idle: {
    core: '#A855F7',
    ring: 'rgba(196, 181, 253, 0.28)',
    glow: 'rgba(124, 58, 237, 0.26)',
    label: 'Ready',
  },
  listening: {
    core: '#C084FC',
    ring: 'rgba(233, 213, 255, 0.42)',
    glow: 'rgba(168, 85, 247, 0.36)',
    label: 'Listening',
  },
  thinking: {
    core: '#7C3AED',
    ring: 'rgba(168, 85, 247, 0.40)',
    glow: 'rgba(79, 27, 226, 0.38)',
    label: 'Reasoning',
  },
  responding: {
    core: '#C4B5FD',
    ring: 'rgba(255, 255, 255, 0.32)',
    glow: 'rgba(168, 85, 247, 0.34)',
    label: 'Streaming',
  },
  executing: {
    core: '#7DD99A',
    ring: 'rgba(125, 217, 154, 0.34)',
    glow: 'rgba(125, 217, 154, 0.22)',
    label: 'Executing',
  },
  success: {
    core: '#7DD99A',
    ring: 'rgba(125, 217, 154, 0.36)',
    glow: 'rgba(125, 217, 154, 0.24)',
    label: 'Complete',
  },
  error: {
    core: '#E67D84',
    ring: 'rgba(230, 125, 132, 0.38)',
    glow: 'rgba(230, 125, 132, 0.24)',
    label: 'Attention',
  },
};

/**
 * Restrained architectural glass intelligence orb & signal wave visualizer.
 * Used inside authenticated Live Agent views so robot visuals remain reserved
 * for only 2 signature spots on the site.
 */
export function IntelligenceOrb({
  state = 'idle',
  variant = 'stage',
  className = '',
}: IntelligenceOrbProps) {
  const palette = ORB_PALETTE[state];
  const isActive =
    state === 'listening' ||
    state === 'thinking' ||
    state === 'responding' ||
    state === 'executing';

  if (variant === 'compact') {
    return (
      <div
        className={`flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/[0.08] px-3 py-2 ${className}`}
        aria-label={`Agent state: ${palette.label}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
            <motion.span
              animate={isActive ? { scale: [1, 1.32, 1], opacity: [0.45, 0.14, 0.45] } : { scale: 1, opacity: 0.25 }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-full blur-[5px]"
              style={{ backgroundColor: palette.glow }}
              aria-hidden="true"
            />
            <span
              className="relative w-3.5 h-3.5 rounded-full border"
              style={{
                borderColor: palette.ring,
                background: `radial-gradient(circle at 35% 35%, #FFFFFF 0%, ${palette.core} 58%, #1A1038 100%)`,
                boxShadow: `0 0 12px -2px ${palette.glow}`,
              }}
              aria-hidden="true"
            />
          </div>
          <span className="text-[11px] font-medium text-[#E5DCF0] truncate">
            {palette.label}
          </span>
        </div>

        {/* Minimal restrained acoustic bar equalizer */}
        <div className="flex items-center gap-1 h-4 shrink-0" aria-hidden="true">
          {[0.45, 0.85, 0.6, 1, 0.5].map((h, i) => (
            <motion.span
              key={i}
              animate={
                isActive
                  ? { scaleY: [0.35, h, 0.4], opacity: [0.55, 1, 0.6] }
                  : { scaleY: 0.35, opacity: 0.35 }
              }
              transition={{
                duration: 0.9 + i * 0.12,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 0.08,
              }}
              className="w-[2px] h-full rounded-full origin-center"
              style={{ backgroundColor: palette.core }}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-[280px] sm:h-[320px] flex items-center justify-center overflow-hidden select-none ${className}`}
      aria-label={`ORVENTRA Intelligence Orb — ${palette.label}`}
    >
      {/* Soft ambient radial wash */}
      <motion.div
        aria-hidden="true"
        animate={isActive ? { scale: [0.96, 1.08, 0.96], opacity: [0.7, 1, 0.7] } : { scale: 1, opacity: 0.65 }}
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-64 h-64 rounded-full blur-[64px] pointer-events-none"
        style={{ background: `radial-gradient(circle, ${palette.glow} 0%, transparent 72%)` }}
      />

      {/* Hairline concentric architectural rings */}
      <div
        aria-hidden="true"
        className="absolute w-[236px] h-[236px] rounded-full border border-white/[0.06]"
      />
      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ duration: 38, repeat: Infinity, ease: 'linear' }}
        className="absolute w-[192px] h-[192px] rounded-full border border-dashed"
        style={{ borderColor: palette.ring }}
      />
      <motion.div
        aria-hidden="true"
        animate={{ rotate: -360 }}
        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        className="absolute w-[148px] h-[148px] rounded-full border border-white/[0.10]"
      >
        <span
          className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full"
          style={{ backgroundColor: palette.core, boxShadow: `0 0 10px ${palette.core}` }}
        />
      </motion.div>

      {/* Center Smoked Glass Sphere */}
      <motion.div
        animate={
          isActive
            ? { scale: [1, 1.06, 1] }
            : { y: [0, -5, 0] }
        }
        transition={{ duration: isActive ? 2.1 : 5.6, repeat: Infinity, ease: 'easeInOut' }}
        className="relative w-28 h-28 rounded-full border border-white/[0.18] backdrop-blur-xl flex flex-col items-center justify-center shadow-[0_24px_64px_-16px_rgba(79,27,226,0.55),inset_0_1px_0_rgba(255,255,255,0.28)]"
        style={{
          background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.24) 0%, ${palette.core}66 36%, rgba(16,10,38,0.92) 78%)`,
        }}
      >
        <div className="flex items-end gap-1 h-5 mb-1.5" aria-hidden="true">
          {[0.5, 0.9, 1, 0.72, 0.45].map((h, i) => (
            <motion.span
              key={i}
              animate={
                isActive
                  ? { scaleY: [0.3, h, 0.38] }
                  : { scaleY: [0.28, 0.46, 0.28] }
              }
              transition={{
                duration: isActive ? 0.95 + i * 0.1 : 2.6 + i * 0.2,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: i * 0.08,
              }}
              className="w-[2.5px] h-full rounded-full bg-white/90 origin-bottom"
            />
          ))}
        </div>
        <span className="font-mono-tech text-[9.5px] tracking-[0.18em] uppercase text-white/85">
          {palette.label}
        </span>
      </motion.div>
    </div>
  );
}
