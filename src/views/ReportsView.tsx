import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FileText, Search, Download, Trash2, Copy } from 'lucide-react';
import type { ReportRecord } from '../shared/types';
import {
  downloadCsv,
  downloadJson,
  downloadMarkdown,
  downloadPrintableHtml,
  downloadText,
} from '../lib/exportUtils';
import { deleteReportRecord, formatRelativeTime } from '../lib/firestoreStore';
import { MarkdownView } from '../components/MarkdownView';
import { OV_EASE, OV_SPRING } from '../components/MotionSystem';

export function ReportsView({
  reports,
  onRefreshData,
  onNotify,
}: {
  reports: ReportRecord[];
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [selectedId, setSelectedId] = useState<string | null>(reports[0]?.id || null);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(reports.map((r) => r.category)))],
    [reports]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      const catOk = categoryFilter === 'All' || r.category === categoryFilter;
      const qOk =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [reports, search, categoryFilter]);

  const active = filtered.find((r) => r.id === selectedId) || filtered[0] || null;

  const handleDelete = async (id: string) => {
    try {
      await deleteReportRecord(id);
      if (selectedId === id) setSelectedId(null);
      await onRefreshData();
      onNotify('Report deleted', undefined, 'info');
    } catch (err) {
      onNotify('Delete failed', err instanceof Error ? err.message : 'Error.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
          Reports & Exports
        </h1>
        <p className="text-sm text-[var(--ov-text-muted)] mt-1">
          Preview, search, manage, and export deliverables generated across missions and departments.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[var(--ov-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved reports..."
            className="ov-input-glow w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] placeholder:text-[var(--ov-text-subtle)] focus:outline-none focus:border-[var(--ov-accent)] transition-colors"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="ov-input-glow px-3.5 py-2.5 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)] transition-colors cursor-pointer"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="ov-panel rounded-2xl p-12 text-center border-dashed">
          <FileText className="w-8 h-8 text-[var(--ov-text-muted)] mx-auto mb-3" />
          <p className="text-sm font-medium text-[var(--ov-text)]">No saved reports yet</p>
          <p className="text-xs text-[var(--ov-text-muted)] mt-1">
            Click "Save to Reports" on any mission, research brief, dataset analysis, or department
            deliverable.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 ov-panel rounded-2xl divide-y divide-[var(--ov-border)] overflow-hidden">
            {filtered.map((r) => {
              const isSelected = active?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`relative w-full p-4 pl-5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--ov-surface-elevated)]'
                      : 'hover:bg-[var(--ov-surface-elevated)]/50'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="activeReportBar"
                      transition={OV_SPRING}
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--ov-accent)]"
                      style={{ boxShadow: '0 0 12px var(--ov-accent)' }}
                    />
                  )}
                  <div className="text-sm font-medium text-[var(--ov-text)] truncate">{r.title}</div>
                  <div className="text-xs text-[var(--ov-text-muted)] mt-1 font-mono-tech">
                    {r.category} · {formatRelativeTime(r.createdAt)}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              {active && (
                <motion.div
                  key={active.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: OV_EASE }}
                  className="ov-panel ov-hud-frame rounded-2xl p-6 sm:p-8 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--ov-border)] pb-4">
                    <div>
                      <div className="text-xs font-mono-tech tracking-[0.14em] uppercase text-[var(--ov-accent)]">
                        {active.category}
                      </div>
                      <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ov-text)] mt-1 tracking-tight">
                        {active.title}
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(active.content);
                          onNotify('Copied report', undefined, 'info');
                        }}
                        className="h-8 px-2.5 rounded-lg ov-glass border border-[var(--ov-border)] hover:border-[var(--ov-border-strong)] hover:text-[var(--ov-accent)] text-xs transition-colors cursor-pointer"
                        title="Copy"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadMarkdown(active.content, active.title)}
                        className="h-8 px-2.5 rounded-lg ov-glass border border-[var(--ov-border)] hover:border-[var(--ov-border-strong)] hover:text-[var(--ov-accent)] text-xs inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        .MD
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadText(active.content, active.title)}
                        className="h-8 px-2.5 rounded-lg ov-glass border border-[var(--ov-border)] hover:border-[var(--ov-border-strong)] hover:text-[var(--ov-accent)] text-xs transition-colors cursor-pointer"
                      >
                        .TXT
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadJson(active, active.title)}
                        className="h-8 px-2.5 rounded-lg ov-glass border border-[var(--ov-border)] hover:border-[var(--ov-border-strong)] hover:text-[var(--ov-accent)] text-xs transition-colors cursor-pointer"
                      >
                        .JSON
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsv(
                            [
                              {
                                Title: active.title,
                                Category: active.category,
                                Format: active.format,
                                Summary: active.summary,
                                Content: active.content,
                              },
                            ],
                            active.title
                          )
                        }
                        className="h-8 px-2.5 rounded-lg ov-glass border border-[var(--ov-border)] hover:border-[var(--ov-border-strong)] hover:text-[var(--ov-accent)] text-xs transition-colors cursor-pointer"
                      >
                        .CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadPrintableHtml(active.title, active.content, active.category)}
                        className="h-8 px-2.5 rounded-lg ov-glass border border-[var(--ov-border)] hover:border-[var(--ov-border-strong)] hover:text-[var(--ov-accent)] text-xs transition-colors cursor-pointer"
                      >
                        HTML / PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(active.id)}
                        className="h-8 px-2.5 rounded-lg border border-[var(--ov-danger)]/30 hover:border-[var(--ov-danger)] hover:bg-[var(--ov-danger)]/10 text-[var(--ov-danger)] text-xs transition-colors cursor-pointer"
                        title="Delete report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <MarkdownView content={active.content} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
}
