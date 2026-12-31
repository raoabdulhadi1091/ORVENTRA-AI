import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldCheck, Layers, Cpu, Globe, Loader2, AlertTriangle } from 'lucide-react';
import { OrventraLogo } from './OrventraLogo';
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
    <div className="min-h-screen bg-[#04060B] text-[#F4F1EA] grid lg:grid-cols-12 relative overflow-hidden">
      {/* Left Cinematic Visual Panel */}
      <div className="relative lg:col-span-7 flex flex-col justify-between p-8 sm:p-12 lg:p-16 overflow-hidden">
        {!imgFailed ? (
          <img
            src="/src/assets/images/orventra_command_chamber_1797930420154.jpg"
            alt="ORVENTRA AI executive command chamber"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35 saturate-[0.35] sepia-[0.25]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#14120E] via-[#04060B] to-[#0C1220]" />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 55% at 24% 38%, rgba(56, 189, 248,0.12) 0%, transparent 62%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#04060B]/92 via-[#04060B]/68 to-[#04060B]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04060B] via-transparent to-[#04060B]/55" />

        <div className="relative z-10">
          <OrventraLogo size={36} />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 max-w-xl py-16"
        >
          <p className="text-xs font-medium tracking-[0.14em] text-[#38BDF8] mb-4">
            Private Multi-Agent Operating System
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.3rem] font-semibold leading-[1.08] tracking-tight text-[#F4F1EA]">
            One Intelligence. Multiple Agents.{' '}
            <span className="ov-gradient-text">Limitless Execution.</span>
          </h1>
          <p className="mt-6 text-base text-[#94A3B8] leading-relaxed max-w-lg">
            Operate your own executive AI organization. Dispatch missions through a central Master
            Orchestrator across 15 specialized departments covering research, data science,
            engineering, documents, strategy, and verification.
          </p>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-[rgba(148, 179, 235,0.10)] pt-8">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[#F4F1EA]">
                <Layers className="w-4 h-4 text-[#38BDF8]" />
                15 Departments
              </div>
              <p className="text-xs text-[#94A3B8] mt-1">
                Dedicated workspaces, prompts, and histories.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[#F4F1EA]">
                <Cpu className="w-4 h-4 text-[#7EA8F8]" />
                Live Orchestration
              </div>
              <p className="text-xs text-[#94A3B8] mt-1">
                Real-time streaming plans, routing, and review.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-[#F4F1EA]">
                <Globe className="w-4 h-4 text-[#34D399]" />
                Grounded Output
              </div>
              <p className="text-xs text-[#94A3B8] mt-1">
                Search citations, stats, and document OCR.
              </p>
            </div>
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center gap-3 text-xs text-[#94A3B8]">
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
      <div className="lg:col-span-5 flex items-center justify-center p-8 sm:p-12 bg-[#080C16] border-l border-[rgba(148, 179, 235,0.10)]">
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="w-full max-w-sm"
        >
          <div className="mb-8">
            <h2 className="font-display text-2xl font-semibold text-[#F4F1EA]">
              Enter Command Center
            </h2>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
              Sign in with Google to initialize your private workspace, persistent mission records,
              workflows, knowledge base, and saved deliverables.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#F26D7D]/10 border border-[#F26D7D]/25 text-xs text-[#F26D7D] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#F26D7D] shrink-0 mt-0.5" />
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

          <div className="mt-8 pt-6 border-t border-[rgba(148, 179, 235,0.10)] space-y-3 text-xs text-[#94A3B8]">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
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
