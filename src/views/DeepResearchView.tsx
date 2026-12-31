import { useMemo, useState } from 'react';
import {
  Globe,
  Loader2,
  Plus,
  X,
  ExternalLink,
  FileCheck2,
  Download,
  Copy,
  Database,
  AlertCircle,
  AlertTriangle,
  History,
} from 'lucide-react';
import type { CitationSource, ReportRecord } from '../shared/types';
import { postJson } from '../lib/api';
import { downloadMarkdown, downloadPrintableHtml } from '../lib/exportUtils';
import { createKnowledgeDoc, createReportRecord, formatRelativeTime, logActivity } from '../lib/firestoreStore';
import { MarkdownView } from '../components/MarkdownView';

export function DeepResearchView({
  uid,
  workspaceId,
  reports = [],
  onRefreshData,
  onNotify,
}: {
  uid: string;
  workspaceId: string;
  reports?: ReportRecord[];
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [query, setQuery] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urls, setUrls] = useState<string[]>([]);
  const [depth, setDepth] = useState<'focused' | 'standard' | 'exhaustive'>('standard');
  const [useSearch, setUseSearch] = useState(true);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState('');
  const [sources, setSources] = useState<CitationSource[]>([]);
  const [searchFallbackNotice, setSearchFallbackNotice] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const historyReports = useMemo(
    () => reports.filter((r) => r.category === 'Deep Research'),
    [reports]
  );

  const loadHistoryReport = (rep: ReportRecord) => {
    setQuery(rep.title.replace(/^Research:\s*/i, ''));
    setReport(rep.content);
    setSources(rep.sources || []);
    setSearchFallbackNotice(null);
    setDurationMs(null);
    onNotify('Brief loaded', rep.title, 'info');
  };

  const addUrl = () => {
    const u = urlInput.trim();
    if (!u) return;
    if (!/^https?:\/\//i.test(u)) {
      onNotify('Invalid URL', 'Enter a full URL starting with http:// or https://', 'error');
      return;
    }
    if (!urls.includes(u)) setUrls((p) => [...p, u]);
    setUrlInput('');
  };

  const runResearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setSearchFallbackNotice(null);
    setReport('');
    setSources([]);
    try {
      const res = await postJson<{
        report: string;
        sources: CitationSource[];
        searchFallbackNotice?: string;
        durationMs: number;
      }>('/api/research/run', { query: query.trim(), urls, depth, useSearch });
      setReport(res.report);
      setSources(res.sources || []);
      setSearchFallbackNotice(res.searchFallbackNotice || null);
      setDurationMs(res.durationMs);
      void logActivity(uid, {
        workspaceId,
        actor: 'Research & Intelligence',
        departmentId: 'research',
        action: 'Deep Research',
        summary: `Researched "${query.trim().slice(0, 90)}" (${res.sources.length} cited sources${res.searchFallbackNotice ? ', model-knowledge fallback' : ''}).`,
        status: 'success',
      });
      await onRefreshData();
      onNotify(
        'Research complete',
        res.searchFallbackNotice
          ? 'Generated without live web search quota.'
          : useSearch
            ? `${res.sources.length} grounded sources retrieved.`
            : 'Generated from model knowledge and supplied URLs.',
        res.searchFallbackNotice ? 'info' : 'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Research request failed.';
      setErrorMsg(msg);
      onNotify('Research failed', msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const saveReport = async () => {
    if (!report) return;
    try {
      await createReportRecord(uid, {
        workspaceId,
        departmentId: 'research',
        title: `Research: ${query.trim().slice(0, 80)}`,
        category: 'Deep Research',
        summary: report.slice(0, 240).replace(/\n+/g, ' '),
        content: report,
        format: 'markdown',
        sources,
      });
      await onRefreshData();
      onNotify('Saved to Reports', undefined, 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Error saving report.', 'error');
    }
  };

  const saveToKnowledge = async () => {
    if (!report) return;
    try {
      await createKnowledgeDoc(uid, {
        workspaceId,
        collectionName: 'Research Briefs',
        title: query.trim().slice(0, 120),
        content: report,
        sourceType: 'url',
        tags: ['research', depth],
      });
      await onRefreshData();
      onNotify('Indexed in Knowledge Base', 'Available for grounded RAG search.', 'success');
    } catch (err) {
      onNotify('Indexing failed', err instanceof Error ? err.message : 'Error.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
          Deep Research
        </h1>
        <p className="text-sm text-[var(--ov-text-muted)] mt-1">
          Multi-source web-grounded research with URL extraction, conflict checks, and real citations.
        </p>
      </div>

      <div className="ov-panel rounded-3xl p-6 space-y-4">
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          rows={3}
          placeholder="What topic, market, technology, or question should ORVENTRA research?"
          className="w-full p-4 rounded-2xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] placeholder:text-[var(--ov-text-muted)] focus:outline-none focus:border-[var(--ov-accent)]"
        />

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addUrl();
              }
            }}
            placeholder="Priority URL to inspect (https://...)"
            className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
          />
          <button
            type="button"
            onClick={addUrl}
            className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add URL
          </button>

          <div className="flex items-center p-0.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
            {(['focused', 'standard', 'exhaustive'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDepth(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                  depth === d ? 'bg-[var(--ov-surface)] text-[var(--ov-cyan)]' : 'text-[var(--ov-text-muted)]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-2 text-xs text-[var(--ov-text-muted)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useSearch}
              onChange={(e) => setUseSearch(e.target.checked)}
              className="accent-[#A855F7]"
            />
            Live Web Search
          </label>

          <button
            type="button"
            disabled={loading || !query.trim()}
            onClick={() => void runResearch()}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#7C3AED] text-[#05040A] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-55 ml-auto"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
            {loading ? 'Researching...' : 'Run Research'}
          </button>
        </div>

        {urls.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {urls.map((u) => (
              <span
                key={u}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-[var(--ov-cyan)]"
              >
                <span className="truncate max-w-[240px]">{u}</span>
                <button
                  type="button"
                  onClick={() => setUrls((p) => p.filter((x) => x !== u))}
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
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {report && (
        <div className="space-y-4">
          {searchFallbackNotice && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs sm:text-sm text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{searchFallbackNotice}</span>
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 ov-panel rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ov-border)] pb-4">
                <div className="text-xs text-[var(--ov-text-muted)]">
                  {searchFallbackNotice
                    ? 'Research Report (Knowledge Fallback)'
                    : useSearch
                      ? 'Grounded Report'
                      : 'Model-Knowledge Report'}{' '}
                  {durationMs ? `· ${(durationMs / 1000).toFixed(1)}s` : ''} · {sources.length} sources
                </div>
              <div className="flex flex-wrap items-center gap-2">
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
                  onClick={() => void saveToKnowledge()}
                  className="h-8 px-3 rounded-lg border border-[var(--ov-border)] text-xs text-[var(--ov-text)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  Add to KB
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(report);
                    onNotify('Copied report', undefined, 'info');
                  }}
                  className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => downloadMarkdown(report, query.slice(0, 48))}
                  className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  .MD
                </button>
                <button
                  type="button"
                  onClick={() => downloadPrintableHtml(query.slice(0, 80), report, 'Deep Research')}
                  className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs cursor-pointer"
                >
                  HTML
                </button>
              </div>
            </div>
            <MarkdownView content={report} />
          </div>

          <aside className="lg:col-span-4 ov-panel rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
              Cited Sources ({sources.length})
            </h2>
            {sources.length === 0 ? (
              <p className="text-xs text-[var(--ov-text-muted)] leading-relaxed">
                {searchFallbackNotice
                  ? 'Live Google Search grounding is unavailable on this API key quota, so no external web citations were returned. Verify time-sensitive facts against primary sources.'
                  : !useSearch
                    ? 'Live Web Search was disabled for this run. Enable it or add priority URLs when you want web-grounded citations.'
                    : 'No external citation annotations were returned for this query. Always verify time-sensitive facts against primary sources.'}
              </p>
            ) : (
              <div className="space-y-3">
                {sources.map((src, i) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] hover:border-[var(--ov-cyan)]/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--ov-text)] line-clamp-2">
                        {i + 1}. {src.title || src.url}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--ov-cyan)] shrink-0 mt-0.5" />
                    </div>
                    <div className="text-[11px] text-[var(--ov-text-muted)] truncate mt-1 font-mono-tech">
                      {src.url}
                    </div>
                  </a>
                ))}
              </div>
            )}
          </aside>
          </div>
        </div>
      )}

      {historyReports.length > 0 && (
        <div className="ov-panel rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[var(--ov-text)] inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--ov-accent)]" />
            Research History ({historyReports.length})
          </h2>
          <div className="divide-y divide-[var(--ov-border)]">
            {historyReports.slice(0, 12).map((rep) => (
              <div key={rep.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => loadHistoryReport(rep)}
                  className="text-left min-w-0 flex-1 cursor-pointer group"
                >
                  <div className="text-sm font-medium text-[var(--ov-text)] group-hover:text-[var(--ov-accent)] truncate">
                    {rep.title}
                  </div>
                  <div className="text-xs text-[var(--ov-text-muted)] mt-0.5 font-mono-tech">
                    {(rep.sources?.length || 0)} sources · {formatRelativeTime(rep.createdAt)}
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(rep.content);
                      onNotify('Copied brief', undefined, 'info');
                    }}
                    className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs cursor-pointer"
                    title="Copy"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadMarkdown(rep.content, rep.title)}
                    className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    .MD
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
