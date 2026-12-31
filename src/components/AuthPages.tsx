import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Globe,
  Layers,
  Loader2,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { OrventraLogo } from './OrventraLogo';
import { NeuralBackground } from './NeuralBackground';
import { AmbientCursor, MagneticButton, OV_EASE, SplitTextReveal } from './MotionSystem';
import type { ServerHealthResponse } from '../shared/types';
import type { PublicRoute } from '../views/LandingPage';

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Use Google Sign-In or enable it to continue.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthPages({
  mode,
  onNavigate,
  onGoogleSignIn,
  signingIn,
  googleError,
  health,
}: {
  mode: '/login' | '/signup' | '/forgot-password';
  onNavigate: (route: PublicRoute) => void;
  onGoogleSignIn: () => Promise<void>;
  signingIn: boolean;
  googleError: string | null;
  health: ServerHealthResponse | null;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const displayedError = error || googleError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === '/forgot-password') {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice('Password reset instructions have been sent to your email address.');
        return;
      }

      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }

      if (mode === '/signup') {
        if (!name.trim()) {
          setError('Please enter your name.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: name.trim().slice(0, 100) });
        await sendEmailVerification(cred.user);
        setNotice('Account created. A verification link has been sent to your email.');
        return;
      }

      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: PublicRoute) => {
    setError(null);
    setNotice(null);
    onNavigate(next);
  };

  return (
    <div className="min-h-screen bg-[#04060B] text-[#F1F5F9] grid lg:grid-cols-12 relative overflow-hidden">
      <AmbientCursor isDark />
      <NeuralBackground enabled isDark intensity="subtle" showGrid={false} showBeams />

      {/* Left Cinematic Visual Panel */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between p-12 xl:p-16 overflow-hidden z-10">
        {!imgFailed ? (
          <img
            src="/src/assets/images/orventra_command_chamber_1797930420154.jpg"
            alt="ORVENTRA AI command environment"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="ov-ken-burns absolute inset-0 w-full h-full object-cover opacity-35 saturate-[0.75]"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#080C16] via-[#04060B] to-[#0E1328]" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 55% at 24% 38%, rgba(56,189,248,0.18) 0%, rgba(139,92,246,0.09) 38%, transparent 68%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#04060B]/92 via-[#04060B]/62 to-[#04060B]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04060B] via-transparent to-[#04060B]/55" />

        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => switchMode('/')}
            className="cursor-pointer transition-transform duration-200 hover:scale-[1.03]"
          >
            <OrventraLogo size={34} />
          </button>
          <button
            type="button"
            onClick={() => switchMode('/')}
            className="group text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-x-1" />
            Back to site
          </button>
        </div>

        <div className="relative z-10 max-w-xl py-16">
          <motion.p
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: OV_EASE }}
            className="font-mono-tech text-xs tracking-[0.22em] text-[#38BDF8] mb-4 flex items-center gap-2"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#22D3EE] animate-pulse" aria-hidden="true" />
            Autonomous Multi-Agent Intelligence
          </motion.p>
          <h1 className="font-display text-4xl xl:text-[3.1rem] font-semibold leading-[1.08] tracking-tight text-[#F8FAFC]">
            <SplitTextReveal
              text="One Coordinator. Multiple Agents."
              gradientTail="Measurable Execution."
              delay={0.05}
              immediate
            />
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.34, ease: OV_EASE }}
            className="mt-5 text-base text-[#94A3B8] leading-relaxed max-w-lg"
          >
            Access your private workspace to launch research missions, analyze documents, inspect
            live execution traces, and approve sensitive plans before agents run.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.46, ease: OV_EASE }}
            className="mt-10 grid grid-cols-3 gap-6 border-t border-[rgba(148,179,235,0.12)] pt-8"
          >
            {[
              { icon: Layers, color: '#38BDF8', title: '15 Agents', desc: 'Dedicated roles and custom prompts.' },
              { icon: Cpu, color: '#A78BFA', title: 'Live SSE', desc: 'Real-time planning and tracing.' },
              { icon: Globe, color: '#34D399', title: 'Approvals', desc: 'Human sign-off gates built in.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="group">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#F1F5F9]">
                    <Icon
                      className="w-4 h-4 transition-transform duration-200 group-hover:scale-110"
                      style={{ color: item.color }}
                    />
                    {item.title}
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1">{item.desc}</p>
                </div>
              );
            })}
          </motion.div>
        </div>

        <div className="relative z-10 flex items-center gap-3 text-xs text-[#64748B]">
          <span>ORVENTRA AI</span>
          <span aria-hidden="true">·</span>
          <span>
            {health?.geminiConfigured
              ? 'AI Engine Connected'
              : 'Configure GEMINI_API_KEY in Secrets after sign-in'}
          </span>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="relative z-10 lg:col-span-5 flex flex-col justify-center p-6 sm:p-10 xl:p-14 bg-[#080C16]/90 backdrop-blur-xl border-l border-[rgba(148,179,235,0.12)]">
        <div className="lg:hidden flex items-center justify-between mb-8">
          <button type="button" onClick={() => switchMode('/')} className="cursor-pointer">
            <OrventraLogo size={28} />
          </button>
          <button
            type="button"
            onClick={() => switchMode('/')}
            className="text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
            transition={{ duration: 0.28, ease: OV_EASE }}
            className="w-full max-w-sm mx-auto"
          >
            <div className="mb-7">
              <h2 className="font-display text-2xl font-semibold text-[#F8FAFC]">
                {mode === '/login'
                  ? 'Sign in to ORVENTRA AI'
                  : mode === '/signup'
                    ? 'Create your workspace'
                    : 'Reset your password'}
              </h2>
              <p className="text-sm text-[#94A3B8] mt-1.5 leading-relaxed">
                {mode === '/login'
                  ? 'Continue to your private multi-agent command center.'
                  : mode === '/signup'
                    ? 'Initialize isolated storage for missions, documents, and reports.'
                    : 'Enter your email address and we will send a password reset link.'}
              </p>
            </div>

            <AnimatePresence>
              {displayedError && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="mb-4 p-3.5 rounded-xl bg-[#FB7185]/10 border border-[#FB7185]/30 text-xs text-[#FDA4AF] flex items-start gap-2.5"
                >
                  <AlertTriangle className="w-4 h-4 text-[#FB7185] shrink-0 mt-0.5" />
                  <span>{displayedError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {notice && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  className="mb-4 p-3.5 rounded-xl bg-[#34D399]/10 border border-[#34D399]/30 text-xs text-[#6EE7B7] flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
                  <span>{notice}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === '/signup' && (
                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Full name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    autoComplete="name"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0C1220] border border-[rgba(148,179,235,0.16)] text-sm text-[#F1F5F9] placeholder:text-[#475569] ov-input-glow"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  autoComplete="email"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0C1220] border border-[rgba(148,179,235,0.16)] text-sm text-[#F1F5F9] placeholder:text-[#475569] ov-input-glow"
                />
              </div>

              {mode !== '/forgot-password' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[#CBD5E1]">Password</label>
                    {mode === '/login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('/forgot-password')}
                        className="text-xs text-[#38BDF8] hover:text-[#7DD3FC] transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === '/login' ? 'current-password' : 'new-password'}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0C1220] border border-[rgba(148,179,235,0.16)] text-sm text-[#F1F5F9] placeholder:text-[#475569] ov-input-glow"
                  />
                </div>
              )}

              {mode === '/signup' && (
                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Confirm password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0C1220] border border-[rgba(148,179,235,0.16)] text-sm text-[#F1F5F9] placeholder:text-[#475569] ov-input-glow"
                  />
                </div>
              )}

              <MagneticButton strength={0.14} className="w-full">
                <button
                  type="submit"
                  disabled={busy || signingIn}
                  className="w-full h-11 px-5 rounded-xl ov-accent-btn ov-border-beam font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {mode === '/forgot-password' ? 'Sending link...' : 'Please wait...'}
                    </>
                  ) : (
                    <>
                      {mode === '/login'
                        ? 'Sign In'
                        : mode === '/signup'
                          ? 'Create Account'
                          : 'Send Reset Link'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </MagneticButton>
            </form>

            {mode !== '/forgot-password' && (
              <>
                <div className="my-5 flex items-center gap-3 text-[11px] text-[#64748B]">
                  <span className="flex-1 h-px bg-[rgba(148,179,235,0.12)]" />
                  <span>OR</span>
                  <span className="flex-1 h-px bg-[rgba(148,179,235,0.12)]" />
                </div>

                <button
                  type="button"
                  onClick={() => void onGoogleSignIn()}
                  disabled={signingIn || busy}
                  className="w-full h-11 px-5 rounded-xl ov-ghost-btn bg-[#0C1220] border border-[rgba(148,179,235,0.18)] text-[#E2E8F0] font-medium text-sm flex items-center justify-center gap-2.5 hover:text-white disabled:opacity-60 cursor-pointer"
                >
                  {signingIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Connecting Google...
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4 text-[#38BDF8]" />
                      Continue with Google
                    </>
                  )}
                </button>
              </>
            )}

            <div className="mt-6 text-center text-xs text-[#94A3B8]">
              {mode === '/login' && (
                <>
                  New to ORVENTRA AI?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('/signup')}
                    className="text-[#38BDF8] font-medium hover:text-[#7DD3FC] transition-colors cursor-pointer"
                  >
                    Create an account
                  </button>
                </>
              )}
              {mode === '/signup' && (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('/login')}
                    className="text-[#38BDF8] font-medium hover:text-[#7DD3FC] transition-colors cursor-pointer"
                  >
                    Sign in
                  </button>
                </>
              )}
              {mode === '/forgot-password' && (
                <button
                  type="button"
                  onClick={() => switchMode('/login')}
                  className="text-[#38BDF8] font-medium hover:text-[#7DD3FC] transition-colors cursor-pointer"
                >
                  Back to sign in
                </button>
              )}
            </div>

            <div className="mt-8 pt-6 border-t border-[rgba(148,179,235,0.10)] flex items-start gap-2.5 text-xs text-[#64748B]">
              <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
              <span>
                Your workspaces, missions, and reports are isolated to your verified account via
                Firestore security rules.
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
