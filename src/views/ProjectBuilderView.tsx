import { useState } from 'react';
import { Code2, Loader2, FileCheck2, Copy, Download, AlertCircle } from 'lucide-react';
import { postJson } from '../lib/api';
import { downloadMarkdown, downloadPrintableHtml } from '../lib/exportUtils';
import { createReportRecord, logActivity } from '../lib/firestoreStore';
import { MarkdownView } from '../components/MarkdownView';

export function ProjectBuilderView({
  uid,
  workspaceId,
  onRefreshData,
  onNotify,
}: {
  uid: string;
  workspaceId: string;
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [idea, setIdea] = useState('');
  const [stack, setStack] = useState('React, TypeScript, Express, PostgreSQL');
  const [timeline, setTimeline] = useState('8 weeks');
  const [loading, setLoading] = useState(false);
  const [blueprint, setBlueprint] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildBlueprint = async () => {
    if (!idea.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setBlueprint('');
    try {
      const res = await postJson<{ blueprint: string; durationMs: number }>('/api/project/build', {
        idea: idea.trim(),
        stackPreference: stack.trim(),
        timeline: timeline.trim(),
      });
      setBlueprint(res.blueprint);
      void logActivity(uid, {
        workspaceId,
        actor: 'Software Engineering',
        departmentId: 'engineering',
        action: 'Project Blueprint Generated',
        summary: `Generated blueprint for "${idea.trim().slice(0, 80)}" in ${(res.durationMs / 1000).toFixed(1)}s.`,
        status: 'success',
      });
      await onRefreshData();
      onNotify('Blueprint ready', 'Architecture, roadmap, and starter code generated.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed.';
      setErrorMsg(msg);
      onNotify('Generation failed', msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const saveReport = async () => {
    if (!blueprint) return;
    try {
      await createReportRecord(uid, {
        workspaceId,
        departmentId: 'engineering',
        title: `Blueprint: ${idea.trim().slice(0, 72)}`,
        category: 'Project Builder',
        summary: `${stack} · Target ${timeline}`,
        content: blueprint,
        format: 'markdown',
      });
      await onRefreshData();
      onNotify('Saved to Reports', undefined, 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Error.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
          Project Builder
        </h1>
        <p className="text-sm text-[var(--ov-text-muted)] mt-1">
          Turn any product concept into requirements, architecture, stack recommendations, sprint
          roadmaps, starter code, and test plans.
        </p>
      </div>

      <div className="ov-panel rounded-3xl p-6 space-y-4">
        <textarea
          rows={4}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="Describe your software or product idea, target users, and key workflows..."
          className="w-full p-4 rounded-2xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] placeholder:text-[var(--ov-text-muted)] focus:outline-none focus:border-[var(--ov-accent)]"
        />

        <div className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">
              Preferred Stack
            </label>
            <input
              type="text"
              value={stack}
              onChange={(e) => setStack(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">
              Target Timeline
            </label>
            <input
              type="text"
              value={timeline}
              onChange={(e) => setTimeline(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={loading || !idea.trim()}
              onClick={() => void buildBlueprint()}
              className="w-full h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#6366F1] text-[#04060B] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Code2 className="w-4 h-4" />}
              {loading ? 'Architecting...' : 'Generate Blueprint'}
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {blueprint && (
        <div className="ov-panel rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ov-border)] pb-4">
            <span className="text-xs text-[var(--ov-text-muted)]">Project Blueprint</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void saveReport()}
                className="h-8 px-3 rounded-lg border border-[var(--ov-accent)]/40 text-xs text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                Save Report
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(blueprint);
                  onNotify('Copied blueprint', undefined, 'info');
                }}
                className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => downloadMarkdown(blueprint, 'project-blueprint')}
                className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                .MD
              </button>
              <button
                type="button"
                onClick={() => downloadPrintableHtml('Project Blueprint', blueprint, 'Project Builder')}
                className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs cursor-pointer"
              >
                HTML
              </button>
            </div>
          </div>
          <MarkdownView content={blueprint} />
        </div>
      )}
    </div>
  );
}
