import { motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { OrventraLogo } from './OrventraLogo';
import { NeuralBackground } from './NeuralBackground';
import { OV_EASE } from './MotionSystem';
import type { ServerHealthResponse } from '../shared/types';

export function BootScreen({
  health,
  dbState,
  error,
}: {
  health: ServerHealthResponse | null;
  dbState: 'checking' | 'connected' | 'offline' | 'restricted';
  error: string | null;
}) {
  const checks = [
    {
      label: 'Express Intelligence API',
      state: health ? 'ready' : error ? 'error' : 'loading',
      detail: health ? `Online · ${health.runtime}` : error ? 'Unreachable' : 'Checking health...',
    },
    {
      label: 'AI Orchestrator Engine',
      state: health ? (health.geminiConfigured ? 'ready' : 'warn') : error ? 'error' : 'loading',
      detail: health
        ? health.geminiConfigured
          ? `Configured · ${health.defaultModel}`
          : 'API key missing in Secrets'
        : 'Waiting for server...',
    },
    {
      label: 'Department Registry',
      state: health ? 'ready' : 'loading',
      detail: health ? `${health.departmentCount} specialized agents loaded` : 'Loading catalog...',
    },
    {
      label: 'Workspace Persistence',
      state: dbState === 'checking' ? 'loading' : dbState === 'offline' ? 'error' : 'ready',
      detail:
        dbState === 'checking'
          ? 'Validating connection...'
          : dbState === 'offline'
            ? 'Client offline'
            : 'Firestore ready',
    },
  ];

  const readyCount = checks.filter((c) => c.state === 'ready').length;
  const pct = Math.max(14, Math.round((readyCount / checks.length) * 100));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#010104] text-[#F4F1F8] overflow-hidden">
      <NeuralBackground enabled isDark intensity="subtle" showGrid={false} showBeams={false} />
      <div className="ov-grain fixed inset-0 pointer-events-none z-0" aria-hidden="true" />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: OV_EASE }}
        className="relative z-10 max-w-md w-full mx-6 p-8 rounded-2xl bg-[#030208]/97 border border-white/[0.10] shadow-[0_32px_90px_-28px_rgba(0,0,0,0.98)] backdrop-blur-xl overflow-hidden"
      >
        <div className="flex flex-col items-center text-center mb-8 relative z-10">
          <div className="relative mb-5 flex items-center justify-center">
            <motion.div
              aria-hidden="true"
              animate={{ rotate: 360 }}
              transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
              className="absolute -inset-3 rounded-full border border-[#A855F7]/30"
            />
            <motion.div
              aria-hidden="true"
              animate={{ rotate: -360 }}
              transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
              className="absolute -inset-5 rounded-full border border-[rgba(255,255,255,0.12)]"
            />
            <OrventraLogo size={54} showWordmark={false} />
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-[0.2em] text-[#F0EBEB]">
            ORVENTRA AI
          </h1>
          <p className="text-[11px] tracking-[0.22em] text-[#A855F7] mt-2 font-mono-tech uppercase">
            Initializing intelligence OS
          </p>
        </div>

        {/* Clean Progress Rail */}
        <div className="h-[2px] w-full bg-[rgba(255,255,255,0.10)] rounded-full overflow-hidden mb-6">
          <motion.div
            initial={{ width: '8%' }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.45, ease: OV_EASE }}
            className="h-full bg-gradient-to-r from-[#44384E] via-[#A855F7] to-[#F0EBEB]"
          />
        </div>

        <div className="space-y-3 relative z-10">
          {checks.map((item, i) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.32, delay: 0.06 + i * 0.05, ease: OV_EASE }}
              className="flex items-center justify-between gap-4 text-xs"
            >
              <div className="flex items-center gap-2.5 text-[#F0EBEB]/90">
                {item.state === 'loading' && (
                  <Loader2 className="w-3.5 h-3.5 text-[#A855F7] animate-spin shrink-0" />
                )}
                {item.state === 'ready' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#7DD99A] shrink-0" />
                )}
                {(item.state === 'warn' || item.state === 'error') && (
                  <AlertCircle className="w-3.5 h-3.5 text-[#E8B464] shrink-0" />
                )}
                <span>{item.label}</span>
              </div>
              <span className="text-[#9E90A8] font-mono-tech text-[11px] truncate max-w-[175px]">
                {item.detail}
              </span>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
