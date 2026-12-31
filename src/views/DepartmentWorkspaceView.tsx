import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FileCheck2,
  Link2,
  Loader2,
  Paperclip,
  Save,
  Settings2,
  X,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { DEPARTMENT_MAP } from '../shared/departments';
import type {
  AgentConfigRecord,
  AttachmentPayload,
  CitationSource,
  ReportRecord,
} from '../shared/types';
import { postJson } from '../lib/api';
import { readFileAsAttachment } from '../lib/fileUtils';
import { downloadMarkdown, downloadPrintableHtml } from '../lib/exportUtils';
import {
  createReportRecord,
  formatRelativeTime,
  logActivity,
  saveAgentConfig,
} from '../lib/firestoreStore';
import { DeptIcon } from '../components/DeptIcon';
import { MarkdownView } from '../components/MarkdownView';

export function DepartmentWorkspaceView({
  departmentId,
  uid,
  workspaceId,
  reports,
  agentConfig,
  onBack,
  onRefreshData,
  onNotify,
}: {
  departmentId: string;
  uid: string;
  workspaceId: string;
  reports: ReportRecord[];
  agentConfig?: AgentConfigRecord;
  onBack: () => void;
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const dept = DEPARTMENT_MAP[departmentId] ?? DEPARTMENT_MAP.command;

  const [tab, setTab] = useState<'execute' | 'config' | 'history'>('execute');
  const [prompt, setPrompt] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urls, setUrls] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [useSearch, setUseSearch] = useState(Boolean(dept.usesSearch));
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState('');
  const [sources, setSources] = useState<CitationSource[]>([]);
  const [searchFallbackNotice, setSearchFallbackNotice] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingReport, setSavingReport] = useState(false);

  // Config state
  const [enabled, setEnabled] = useState(agentConfig?.enabled !== false);
  const [customInstructions, setCustomInstructions] = useState(
    agentConfig?.customInstructions || ''
  );
  const [outputStyle, setOutputStyle] = useState<AgentConfigRecord['outputStyle']>(
    agentConfig?.outputStyle || 'executive'
  );
  const [savingCfg, setSavingCfg] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUseSearch(Boolean(dept.usesSearch));
    setOutput('');
    setSources([]);
    setSearchFallbackNotice(null);
    setErrorMsg(null);
    setPrompt('');
    setUrls([]);
    setAttachments([]);
    setEnabled(agentConfig?.enabled !== false);
    setCustomInstructions(agentConfig?.customInstructions || '');
    setOutputStyle(agentConfig?.outputStyle || 'executive');
    setTab('execute');
  }, [departmentId]);

  const deptHistory = reports.filter((r) => r.departmentId === dept.id);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    for (const file of files) {
      try {
        const payload = await readFileAsAttachment(file);
        setAttachments((prev) => [...prev, payload].slice(0, 6));
      } catch (err) {
        onNotify('File error', err instanceof Error ? err.message : 'Unable to read file.', 'error');
      }
    }
  };

  const handleRun = async () => {
    if (!prompt.trim()) {
      onNotify('Instruction required', 'Enter a task for this department to execute.', 'error');
      return;
    }
    setRunning(true);
    setErrorMsg(null);
    setSearchFallbackNotice(null);
    setOutput('');
    setSources([]);
    setDurationMs(null);
    try {
      const res = await postJson<{
        output: string;
        sources: CitationSource[];
        searchFallbackNotice?: string;
        durationMs: number;
      }>('/api/department/run', {
        departmentId: dept.id,
        prompt: prompt.trim(),
        urls,
        customInstructions: customInstructions.trim() || undefined,
        outputStyle,
        useSearch,
        attachments,
      });
      setOutput(res.output);
      setSources(res.sources || []);
      setSearchFallbackNotice(res.searchFallbackNotice || null);
      setDurationMs(res.durationMs);
      void logActivity(uid, {
        workspaceId,
        actor: dept.name,
        departmentId: dept.id,
        action: 'Department Execution',
        summary: `Completed "${prompt.trim().slice(0, 90)}" in ${(res.durationMs / 1000).toFixed(1)}s.`,
        status: 'success',
      });
      await onRefreshData();
      onNotify(`${dept.shortName} complete`, `Finished in ${(res.durationMs / 1000).toFixed(1)}s`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Execution failed.';
      setErrorMsg(msg);
      onNotify('Department failed', msg, 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleSaveReport = async () => {
    if (!output) return;
    setSavingReport(true);
    try {
      await createReportRecord(uid, {
        workspaceId,
        departmentId: dept.id,
        title: `${dept.shortName}: ${prompt.trim().slice(0, 70) || 'Analysis'}`,
        category: dept.name,
        summary: output.slice(0, 220).replace(/\n+/g, ' '),
        content: output,
        format: 'markdown',
        sources,
      });
      await onRefreshData();
      onNotify('Saved to Reports', undefined, 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Unable to save.', 'error');
    } finally {
      setSavingReport(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await saveAgentConfig(uid, {
        departmentId: dept.id,
        enabled,
        customInstructions,
        outputStyle,
      });
      await onRefreshData();
      onNotify('Configuration saved', `${dept.name} settings updated.`, 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Unable to save config.', 'error');
    } finally {
      setSavingCfg(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ov-panel rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        <div
          className="absolute -right-24 -top-24 w-72 h-72 rounded-full blur-3xl opacity-15 pointer-events-none"
          style={{ backgroundColor: dept.accentHex }}
        />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)]"
              style={{ color: dept.accentHex }}
            >
              <DeptIcon name={dept.iconName} className="w-6 h-6" />
            </div>
            <div>
              <button
                type="button"
                onClick={onBack}
                className="text-xs text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] inline-flex items-center gap-1 mb-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Agent Network
              </button>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
                {dept.number}. {dept.name}
              </h1>
              <p className="text-sm text-[var(--ov-text-muted)] mt-1 max-w-2xl">
                {dept.description}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ov-text-muted)]">
                {dept.capabilities.map((cap, idx) => (
                  <span key={cap} className="inline-flex items-center gap-3">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span>{cap}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center p-1 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
            {(['execute', 'config', 'history'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer transition-colors ${
                  tab === t
                    ? 'bg-[var(--ov-surface)] text-[var(--ov-accent)]'
                    : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                }`}
              >
                {t === 'config' ? 'Settings' : t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'execute' && (
        <div className="space-y-6">
          <div className="ov-panel rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {dept.samplePrompts.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setPrompt(sp)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--ov-border)] text-xs text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] hover:border-[var(--ov-accent)]/50 transition-colors cursor-pointer text-left"
                >
                  {sp.slice(0, 62)}...
                </button>
              ))}
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={5}
              placeholder={`Assign a task to ${dept.name}...`}
              className="w-full p-4 rounded-2xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] placeholder:text-[var(--ov-text-muted)] focus:outline-none focus:border-[var(--ov-accent)] resize-y"
            />

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Optional reference URL (https://...)"
                className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
              />
              <button
                type="button"
                onClick={() => {
                  const u = urlInput.trim();
                  if (/^https?:\/\//i.test(u) && !urls.includes(u)) {
                    setUrls((prev) => [...prev, u]);
                    setUrlInput('');
                  }
                }}
                className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                Add URL
              </button>

              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,.txt,.md,.csv,.xlsx,.xls,.json,image/*"
                onChange={handleFiles}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Paperclip className="w-3.5 h-3.5" />
                Attach File
              </button>

              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs text-[var(--ov-text-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useSearch}
                  onChange={(e) => setUseSearch(e.target.checked)}
                  className="accent-[#A855F7]"
                />
                Web Grounding
              </label>

              <button
                type="button"
                disabled={running || !prompt.trim()}
                onClick={() => void handleRun()}
                className="h-10 px-5 rounded-xl text-[#05040A] font-semibold text-sm inline-flex items-center gap-2 hover:brightness-105 disabled:opacity-55 cursor-pointer ml-auto"
                style={{ backgroundColor: dept.accentHex }}
              >
                {running ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    Run Department
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>

            {(attachments.length > 0 || urls.length > 0) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {attachments.map((f, i) => (
                  <span
                    key={`${f.name}_${i}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)]"
                  >
                    {f.name}
                    <button
                      type="button"
                      onClick={() => setAttachments((p) => p.filter((_, idx) => idx !== i))}
                      className="cursor-pointer hover:text-rose-400"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {urls.map((u) => (
                  <span
                    key={u}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-[var(--ov-cyan)]"
                  >
                    <span className="truncate max-w-[200px]">{u}</span>
                    <button
                      type="button"
                      onClick={() => setUrls((p) => p.filter((item) => item !== u))}
                      className="cursor-pointer hover:text-rose-400"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {output && (
            <div className="space-y-4">
              {searchFallbackNotice && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs sm:text-sm text-amber-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{searchFallbackNotice}</span>
                </div>
              )}

              <div className="ov-panel rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ov-border)] pb-4">
                  <div className="text-xs text-[var(--ov-text-muted)]">
                    Department Output
                    {durationMs ? ` · Completed in ${(durationMs / 1000).toFixed(1)}s` : ''}
                    {sources.length > 0 ? ` · ${sources.length} cited sources` : ''}
                  </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingReport}
                    onClick={() => void handleSaveReport()}
                    className="h-8 px-3 rounded-lg border border-[var(--ov-accent)]/40 text-xs font-medium text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    {savingReport ? 'Saving...' : 'Save Report'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(output);
                      onNotify('Copied output', undefined, 'info');
                    }}
                    className="h-8 px-3 rounded-lg border border-[var(--ov-border)] text-xs text-[var(--ov-text)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMarkdown(output, `${dept.shortName}-report`)}
                    className="h-8 px-3 rounded-lg border border-[var(--ov-border)] text-xs text-[var(--ov-text)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    .MD
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadPrintableHtml(dept.name, output, dept.name)}
                    className="h-8 px-3 rounded-lg border border-[var(--ov-border)] text-xs text-[var(--ov-text)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    HTML / PDF
                  </button>
                </div>
              </div>

              <MarkdownView content={output} />

              {sources.length > 0 && (
                <div className="pt-4 border-t border-[var(--ov-border)] space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--ov-text)]">Verified Sources</div>
                  {sources.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-xs text-[var(--ov-cyan)] hover:underline break-all"
                    >
                      {s.title || s.url}
                    </a>
                  ))}
                </div>
              )}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'config' && (
        <form onSubmit={handleSaveConfig} className="ov-panel rounded-2xl p-6 space-y-5 max-w-2xl">
          <div className="flex items-center gap-2 text-base font-display font-semibold text-[var(--ov-text)]">
            <Settings2 className="w-4 h-4 text-[var(--ov-accent)]" />
            Agent Configuration
          </div>

          <label className="flex items-center justify-between p-4 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] cursor-pointer">
            <div>
              <div className="text-sm font-medium text-[var(--ov-text)]">
                Enable in Master Orchestrator
              </div>
              <div className="text-xs text-[var(--ov-text-muted)]">
                Allow automatic mission delegation to {dept.name}.
              </div>
            </div>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#A855F7]"
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-[var(--ov-text-muted)] mb-1.5">
              Output Style
            </label>
            <select
              value={outputStyle}
              onChange={(e) => setOutputStyle(e.target.value as AgentConfigRecord['outputStyle'])}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
            >
              <option value="executive">Executive — Concise strategic summaries</option>
              <option value="detailed">Detailed — Thorough multi-section breakdown</option>
              <option value="technical">Technical — Deep engineering & structured specs</option>
              <option value="concise">Concise — Bullet-first action items</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ov-text-muted)] mb-1.5">
              Custom Instructions
            </label>
            <textarea
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              rows={5}
              maxLength={4000}
              placeholder={dept.defaultInstructions}
              className="w-full p-3.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
            />
          </div>

          <button
            type="submit"
            disabled={savingCfg}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#7C3AED] text-[#05040A] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingCfg ? 'Saving...' : 'Save Configuration'}
          </button>
        </form>
      )}

      {tab === 'history' && (
        <div className="ov-panel rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mb-4">
            Saved Deliverables ({deptHistory.length})
          </h2>
          {deptHistory.length === 0 ? (
            <p className="text-xs text-[var(--ov-text-muted)] py-8 text-center border border-dashed border-[var(--ov-border)] rounded-xl">
              Save any department output to keep a searchable history here.
            </p>
          ) : (
            <div className="space-y-3">
              {deptHistory.map((item) => (
                <details
                  key={item.id}
                  className="p-4 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]"
                >
                  <summary className="cursor-pointer flex items-center justify-between gap-4 text-sm font-medium text-[var(--ov-text)]">
                    <span className="truncate">{item.title}</span>
                    <span className="text-xs text-[var(--ov-text-muted)] shrink-0">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </summary>
                  <div className="mt-4 pt-3 border-t border-[var(--ov-border)]">
                    <MarkdownView content={item.content} />
                  </div>
                </details>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
