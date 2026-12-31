import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Layers, Cpu, Globe, Loader2, AlertTriangle } from 'lucide-react';
import { OrventraLogo } from './OrventraLogo';
import { OV_EASE } from './MotionSystem';
import commandObsidianImg from '../assets/images/orventra_command_obsidian_1798717940113.jpg';
import type { ServerHealthResponse } from '../shared/types';

export function LoginScreen({
  onSignIn,
  signingIn,
  error,
  health,
}: {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  error: string | null;
  health: ServerHealthResponse | null;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#010104] text-[#F4F1F8] grid lg:grid-cols-12 relative overflow-hidden">
      {/* Left Architectural Visual Panel */}
      <div className="relative lg:col-span-7 flex flex-col justify-between p-8 sm:p-12 lg:p-16 overflow-hidden">
        {!imgFailed ? (
          <>
            <motion.img
              src={commandObsidianImg}
              alt="ORVENTRA AI executive command chamber"
              onError={() => setImgFailed(true)}
              initial={{ scale: 1.08, opacity: 0.12 }}
              animate={{ scale: 1, opacity: 0.40 }}
              transition={{ duration: 1.35, ease: OV_EASE }}
              className="absolute inset-0 w-full h-full object-cover will-change-transform"
              style={{ filter: 'grayscale(0.80) contrast(1.1)' }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none mix-blend-color"
              style={{
                background: 'linear-gradient(145deg, #6D28D9 0%, #3B1388 52%, #020107 100%)',
              }}
            />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#04030A] via-[#020107] to-[#010104]" />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 72% 58% at 24% 38%, rgba(91,33,182,0.16) 0%, rgba(67,22,196,0.09) 44%, transparent 72%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#010104]/92 via-[#010104]/76 to-[#010104]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#010104] via-transparent to-[#010104]/65" />

        <div className="relative z-10">
          <OrventraLogo size={36} />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 max-w-xl py-16"
        >
          <p className="text-[11px] font-mono-tech uppercase tracking-[0.22em] text-[#A855F7] mb-4">
            Private Multi-Agent Operating System
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.3rem] font-semibold leading-[1.08] tracking-tight text-[#F0EBEB]">
            One Intelligence. Multiple Agents.{' '}
            <span className="ov-gradient-text">Limitless Execution.</span>
          </h1>
          <p className="mt-6 text-base text-[#9E90A8] leading-relaxed max-w-lg">
            Operate your own executive AI organization. Dispatch missions through a central Master
            Orchestrator across 15 specialized departments covering research, data science,
            engineering, documents, strategy, and verification.
          </p>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-[rgba(255,255,255,0.12)] pt-8">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[#F0EBEB]">
                <Layers className="w-4 h-4 text-[#A855F7]" />
                15 Departments
              </div>
              <p className="text-xs text-[#9E90A8] mt-1">
                Dedicated workspaces, prompts, and histories.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[#F0EBEB]">
                <Cpu className="w-4 h-4 text-[#F0EBEB]" />
                Live Orchestration
              </div>
              <p className="text-xs text-[#9E90A8] mt-1">
                Real-time streaming plans, routing, and review.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[#F0EBEB]">
                <Globe className="w-4 h-4 text-[#7DD99A]" />
                Grounded Output
              </div>
              <p className="text-xs text-[#9E90A8] mt-1">
                Search citations, stats, and document OCR.
              </p>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center gap-3 text-xs text-[#6F627A]">
          <span>ORVENTRA AI</span>
          <span aria-hidden="true">·</span>
          <span>
            {health?.geminiConfigured
              ? 'AI Engine Connected'
              : 'Configure GEMINI_API_KEY in Secrets after sign-in'}
          </span>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:col-span-5 flex items-center justify-center p-8 sm:p-12 bg-[rgba(2,1,6,0.96)] backdrop-blur-2xl border-l border-white/[0.09] relative z-10">
        <motion.div
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="w-full max-w-sm"
        >
          <div className="mb-8">
            <h2 className="font-display text-2xl font-semibold text-[#F0EBEB]">
              Enter Command Center
            </h2>
            <p className="text-sm text-[#9E90A8] mt-2 leading-relaxed">
              Sign in with Google to initialize your private workspace, persistent mission records,
              workflows, knowledge base, and saved deliverables.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#E67D84]/12 border border-[#E67D84]/30 text-xs text-[#F0C8CA] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#E67D84] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={signingIn}
            className="w-full h-12 px-5 rounded-xl ov-accent-btn font-semibold text-sm flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
          >
            {signingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Connecting Google Account...
              </>
            ) : (
              <>
                <span>Continue with Google</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="mt-8 pt-6 border-t border-[rgba(255,255,255,0.10)] space-y-3 text-xs text-[#9E90A8]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#A855F7] shrink-0 mt-0.5" />
              <span>
                Your workspaces, missions, datasets, and documents are isolated to your verified
                user account via Firestore security rules.
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
