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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020408] text-[#F2F7FF] overflow-hidden">
      <NeuralBackground enabled isDark intensity="subtle" showGrid showBeams />
      <div className="ov-grain fixed inset-0 pointer-events-none z-0" aria-hidden="true" />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: OV_EASE }}
        className="relative z-10 max-w-md w-full mx-6 p-8 rounded-3xl ov-hud-frame ov-border-beam bg-[#060A13]/82 border border-[rgba(186,214,255,0.14)] shadow-[0_32px_90px_-28px_rgba(0,0,0,0.95)] backdrop-blur-2xl overflow-hidden"
      >
        {/* Subtle vertical scan line */}
        <div
          aria-hidden="true"
          className="ov-scanline pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#22E6FF]/10 to-transparent"
        />

        <div className="flex flex-col items-center text-center mb-8 relative z-10">
          <div className="relative mb-5 flex items-center justify-center">
            <motion.div
              aria-hidden="true"
              animate={{ rotate: 360 }}
              transition={{ duration: 8.5, repeat: Infinity, ease: 'linear' }}
              className="absolute -inset-3.5 rounded-full border border-dashed border-[#22E6FF]/40"
            >
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#22E6FF] shadow-[0_0_12px_#22E6FF]" />
            </motion.div>
            <motion.div
              aria-hidden="true"
              animate={{ rotate: -360 }}
              transition={{ duration: 13, repeat: Infinity, ease: 'linear' }}
              className="absolute -inset-6 rounded-full border border-[#7C6BFF]/26"
            >
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#7C6BFF] shadow-[0_0_10px_#7C6BFF]" />
            </motion.div>
            <motion.div
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <OrventraLogo size={54} showWordmark={false} />
            </motion.div>
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-[0.2em] text-[#F2F7FF]">
            ORVENTRA AI
          </h1>
          <p className="text-[11px] tracking-[0.22em] text-[#22E6FF] mt-2 font-mono-tech uppercase">
            Initializing intelligence OS
          </p>
        </div>

        {/* Animated Boot Progress Rail */}
        <div className="h-[2px] w-full bg-[rgba(186,214,255,0.10)] rounded-full overflow-hidden mb-6">
          <motion.div
            initial={{ width: '8%' }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.45, ease: OV_EASE }}
            className="h-full bg-gradient-to-r from-[#22E6FF] via-[#3B82F6] to-[#7C6BFF] shadow-[0_0_12px_rgba(34,230,255,0.85)]"
          />
        </div>

        <div className="space-y-3 relative z-10">
          {checks.map((item, i) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: 0.08 + i * 0.06, ease: OV_EASE }}
              className="flex items-center justify-between gap-4 text-xs"
            >
              <div className="flex items-center gap-2.5 text-[#F2F7FF]/90">
                {item.state === 'loading' && (
                  <Loader2 className="w-3.5 h-3.5 text-[#22E6FF] animate-spin shrink-0" />
                )}
                {item.state === 'ready' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2EE5A8] shrink-0" />
                )}
                {(item.state === 'warn' || item.state === 'error') && (
                  <AlertCircle className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
                )}
                <span>{item.label}</span>
              </div>
              <span className="text-[#93A4BD] font-mono-tech text-[11px] truncate max-w-[175px]">
                {item.detail}
              </span>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
