import { useMemo, useRef, useState } from 'react';
import {
  FileText,
  Upload,
  X,
  Loader2,
  FileCheck2,
  Database,
  Copy,
  Download,
  AlertCircle,
  History,
} from 'lucide-react';
import type { AttachmentPayload, ReportRecord } from '../shared/types';
import { postJson } from '../lib/api';
import { readFileAsAttachment } from '../lib/fileUtils';
import { downloadMarkdown, downloadPrintableHtml } from '../lib/exportUtils';
import { createKnowledgeDoc, createReportRecord, formatRelativeTime, logActivity } from '../lib/firestoreStore';
import { MarkdownView } from '../components/MarkdownView';

type DocMode = 'summarize' | 'qa' | 'extract' | 'compare' | 'ocr';

export function DocumentIntelligenceView({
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
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [mode, setMode] = useState<DocMode>('summarize');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const historyReports = useMemo(
    () => reports.filter((r) => r.category === 'Document Intelligence'),
    [reports]
  );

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

  const runAnalysis = async () => {
    if (attachments.length === 0) {
      onNotify('No documents attached', 'Upload at least one PDF, text file, spreadsheet, or image.', 'error');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setOutput('');
    try {
      const res = await postJson<{ output: string; durationMs: number }>('/api/document/analyze', {
        mode,
        question: question.trim() || undefined,
        attachments,
      });
      setOutput(res.output);
      void logActivity(uid, {
        workspaceId,
        actor: 'Document Intelligence',
        departmentId: 'documents',
        action: `Document ${mode.toUpperCase()}`,
        summary: `Processed ${attachments.length} file(s) in ${(res.durationMs / 1000).toFixed(1)}s.`,
        status: 'success',
      });
      await onRefreshData();
      onNotify('Document processed', `${attachments.length} file(s) analyzed`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Processing failed.';
      setErrorMsg(msg);
      onNotify('Processing failed', msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const saveReport = async () => {
    if (!output) return;
    try {
      await createReportRecord(uid, {
        workspaceId,
        departmentId: 'documents',
        title: `Document ${mode}: ${attachments[0]?.name || 'Analysis'}`,
        category: 'Document Intelligence',
        summary: output.slice(0, 220).replace(/\n+/g, ' '),
        content: output,
        format: 'markdown',
      });
      await onRefreshData();
      onNotify('Saved to Reports', undefined, 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Error.', 'error');
    }
  };

  const indexIntoKnowledge = async () => {
    if (!output) return;
    try {
      await createKnowledgeDoc(uid, {
        workspaceId,
        collectionName: 'Processed Documents',
        title: attachments.map((a) => a.name).join(', ').slice(0, 140) || 'Document Extract',
        content: output,
        sourceType: 'upload',
        tags: ['document', mode],
      });
      await onRefreshData();
      onNotify('Added to Knowledge Base', 'Available for RAG queries.', 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Error.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
          Document Intelligence
        </h1>
        <p className="text-sm text-[var(--ov-text-muted)] mt-1">
          Multimodal PDF, TXT, Markdown, Excel, and image OCR extraction, comparison, summarization,
          and grounded question answering.
        </p>
      </div>

      <div className="ov-panel rounded-3xl p-6 space-y-5">
        <div
          onClick={() => fileRef.current?.click()}
          className="border border-dashed border-[var(--ov-border-strong)] rounded-2xl p-8 text-center hover:bg-[var(--ov-surface-elevated)]/40 transition-colors cursor-pointer"
        >
          <input
            ref={fileRef}
            type="file"
            multiple
            accept=".pdf,.txt,.md,.csv,.xlsx,.xls,.json,image/*"
            onChange={handleFiles}
            className="hidden"
          />
          <Upload className="w-7 h-7 text-[var(--ov-accent)] mx-auto mb-2.5" />
          <div className="text-sm font-medium text-[var(--ov-text)]">
            Click to upload documents or images
          </div>
          <div className="text-xs text-[var(--ov-text-muted)] mt-1">
            Supports PDF, TXT, MD, CSV, Excel, PNG, JPG · Up to 6 files (6 MB each)
          </div>
        </div>

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {attachments.map((f, i) => (
              <span
                key={`${f.name}_${i}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--ov-emerald)]" />
                <span className="truncate max-w-[200px]">{f.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((p) => p.filter((_, idx) => idx !== i))}
                  className="text-[var(--ov-text-muted)] hover:text-rose-400 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center p-1 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
            {(
              [
                { id: 'summarize', label: 'Summarize' },
                { id: 'qa', label: 'Grounded Q&A' },
                { id: 'extract', label: 'Extract Fields' },
                { id: 'compare', label: 'Compare' },
                { id: 'ocr', label: 'Image OCR' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  mode === opt.id ? 'bg-[var(--ov-surface)] text-[var(--ov-emerald)]' : 'text-[var(--ov-text-muted)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loading || attachments.length === 0}
            onClick={() => void runAnalysis()}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#7C3AED] text-[#05040A] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 ml-auto"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            {loading ? 'Processing...' : 'Process Documents'}
          </button>
        </div>

        {mode === 'qa' && (
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a specific question grounded strictly in the attached document(s)..."
            className="w-full px-4 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
          />
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {output && (
        <div className="ov-panel rounded-2xl p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ov-border)] pb-4">
            <span className="text-xs text-[var(--ov-text-muted)] capitalize">
              Document Output · {mode}
            </span>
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
                onClick={() => void indexIntoKnowledge()}
                className="h-8 px-3 rounded-lg border border-[var(--ov-border)] text-xs text-[var(--ov-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                Index in KB
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(output);
                  onNotify('Copied output', undefined, 'info');
                }}
                className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => downloadMarkdown(output, `document-${mode}`)}
                className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                .MD
              </button>
              <button
                type="button"
                onClick={() => downloadPrintableHtml(`Document ${mode}`, output, 'Document Intelligence')}
                className="h-8 px-2.5 rounded-lg border border-[var(--ov-border)] text-xs cursor-pointer"
              >
                HTML
              </button>
            </div>
          </div>
          <MarkdownView content={output} />
        </div>
      )}

      {historyReports.length > 0 && (
        <div className="ov-panel rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[var(--ov-text)] inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--ov-accent)]" />
            Processing History ({historyReports.length})
          </h2>
          <div className="divide-y divide-[var(--ov-border)]">
            {historyReports.slice(0, 12).map((rep) => (
              <div key={rep.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setOutput(rep.content);
                    onNotify('Loaded document output', rep.title, 'info');
                  }}
                  className="text-left min-w-0 flex-1 cursor-pointer group"
                >
                  <div className="text-sm font-medium text-[var(--ov-text)] group-hover:text-[var(--ov-accent)] truncate">
                    {rep.title}
                  </div>
                  <div className="text-xs text-[var(--ov-text-muted)] mt-0.5 font-mono-tech">
                    {rep.summary.slice(0, 90)} · {formatRelativeTime(rep.createdAt)}
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(rep.content);
                      onNotify('Copied output', undefined, 'info');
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
