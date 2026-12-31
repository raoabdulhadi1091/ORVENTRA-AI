import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Loader2 } from 'lucide-react';
import { OrventraLogo } from './OrventraLogo';

export function OnboardingModal({
  defaultName,
  onComplete,
}: {
  defaultName: string;
  onComplete: (workspaceName: string, workspaceDesc: string, accent: 'teal' | 'cyan' | 'emerald') => Promise<void>;
}) {
  const [workspaceName, setWorkspaceName] = useState(`${defaultName.split(' ')[0]}'s HQ`);
  const [description, setDescription] = useState(
    'Executive command workspace for autonomous research, analysis, engineering, and strategy.'
  );
  const [accent, setAccent] = useState<'teal' | 'cyan' | 'emerald'>('teal');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await onComplete(workspaceName.trim(), description.trim(), accent);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 26 }}
        className="w-full max-w-lg rounded-2xl ov-border-beam ov-panel p-8 shadow-2xl"
      >
        <div className="mb-6">
          <OrventraLogo size={32} />
          <h2 className="font-display text-2xl font-semibold text-[var(--ov-text)] mt-5">
            Initialize Your Organization
          </h2>
          <p className="text-sm text-[var(--ov-text-muted)] mt-1.5">
            Create your first workspace to house missions, department configurations, saved
            workflows, and reports.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--ov-text-muted)] mb-1.5">
              Workspace Name
            </label>
            <input
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              maxLength={100}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] ov-input-glow"
              placeholder="e.g. Executive Command HQ"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ov-text-muted)] mb-1.5">
              Mission Focus
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={400}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] ov-input-glow resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ov-text-muted)] mb-2">
              Primary Accent Signature
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'teal', label: 'Antique Bronze', color: '#A855F7' },
                  { id: 'cyan', label: 'Champagne Gold', color: '#F0EBEB' },
                  { id: 'emerald', label: 'Royal Plum', color: '#8D6383' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAccent(opt.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    accent === opt.id
                      ? 'border-[var(--ov-accent)] bg-[var(--ov-surface-elevated)] text-[var(--ov-text)]'
                      : 'border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: opt.color }}
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={saving || !workspaceName.trim()}
            className="w-full mt-2 h-11 rounded-xl ov-accent-btn ov-border-beam font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Provisioning Workspace...
              </>
            ) : (
              <>
                Launch Workspace
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
