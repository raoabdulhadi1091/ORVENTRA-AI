import { useMemo, useRef, useState } from 'react';
import { Database, Plus, Search, Trash2, Upload, Loader2, AlertCircle } from 'lucide-react';
import type { KnowledgeDocRecord } from '../shared/types';
import { postJson } from '../lib/api';
import { createKnowledgeDoc, deleteKnowledgeDoc, formatRelativeTime } from '../lib/firestoreStore';
import { MarkdownView } from '../components/MarkdownView';

export function KnowledgeBaseView({
  uid,
  workspaceId,
  docs,
  onRefreshData,
  onNotify,
}: {
  uid: string;
  workspaceId: string;
  docs: KnowledgeDocRecord[];
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [title, setTitle] = useState('');
  const [collectionName, setCollectionName] = useState('Executive Notes');
  const [content, setContent] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [adding, setAdding] = useState(false);

  const [queryText, setQueryText] = useState('');
  const [searching, setSearching] = useState(false);
  const [answer, setAnswer] = useState('');
  const [matches, setMatches] = useState<
    Array<{ id: string; title: string; collectionName: string; relevanceHits: number; excerpt: string }>
  >([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const collections = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of docs) {
      map.set(d.collectionName, (map.get(d.collectionName) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [docs]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setAdding(true);
    try {
      await createKnowledgeDoc(uid, {
        workspaceId,
        collectionName: collectionName.trim() || 'General',
        title: title.trim(),
        content: content.trim(),
        sourceType: 'note',
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8),
      });
      setTitle('');
      setContent('');
      setTagsText('');
      await onRefreshData();
      onNotify('Document indexed', 'Added to Knowledge Base memory.', 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Error.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleUploadText = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setTitle(file.name);
      setContent(text.slice(0, 80000));
      onNotify('Loaded file text', 'Review and click Index Document to save.', 'info');
    } catch {
      onNotify('Read error', 'Please upload a UTF-8 text, Markdown, CSV, or JSON file.', 'error');
    }
  };

  const runSearch = async () => {
    if (!queryText.trim()) return;
    setSearching(true);
    setErrorMsg(null);
    setAnswer('');
    setMatches([]);
    try {
      const res = await postJson<{
        answer: string;
        matches: typeof matches;
      }>('/api/knowledge/query', {
        query: queryText.trim(),
        documents: docs.map((d) => ({
          id: d.id,
          title: d.title,
          collectionName: d.collectionName,
          content: d.content,
        })),
      });
      setAnswer(res.answer);
      setMatches(res.matches || []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Query failed.';
      setErrorMsg(msg);
      onNotify('Search failed', msg, 'error');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
          Knowledge Base
        </h1>
        <p className="text-sm text-[var(--ov-text-muted)] mt-1">
          Curate workspace collections and run grounded RAG retrieval over your indexed documents.
        </p>
      </div>

      {/* RAG Search Panel */}
      <div className="ov-panel rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[240px] relative">
            <Search className="w-4 h-4 text-[var(--ov-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runSearch();
              }}
              placeholder="Ask a question grounded in your indexed workspace memory..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
            />
          </div>
          <button
            type="button"
            disabled={searching || !queryText.trim()}
            onClick={() => void runSearch()}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#6366F1] text-[#04060B] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-55"
          >
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            Query Memory
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            {errorMsg}
          </div>
        )}

        {answer && (
          <div className="pt-4 border-t border-[var(--ov-border)] space-y-4">
            <MarkdownView content={answer} />
            {matches.length > 0 && (
              <div className="pt-3 border-t border-[var(--ov-border)] grid sm:grid-cols-2 gap-3">
                {matches.map((m) => (
                  <div key={m.id} className="p-3 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs">
                    <div className="font-medium text-[var(--ov-text)] truncate">{m.title}</div>
                    <div className="text-[11px] text-[var(--ov-text-muted)] mt-0.5">
                      {m.collectionName} · {m.relevanceHits} term hits
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Doc + Library */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleAdd} className="lg:col-span-5 ov-panel rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
              Index Document
            </h2>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.csv,.json"
              onChange={handleUploadText}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="text-xs font-medium text-[var(--ov-cyan)] inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import File
            </button>
          </div>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document title"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
          />
          <input
            type="text"
            value={collectionName}
            onChange={(e) => setCollectionName(e.target.value)}
            placeholder="Collection name"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
          />
          <textarea
            required
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste notes, specifications, policies, or research text..."
            className="w-full p-3.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
          />
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="Optional tags (comma separated)"
            className="w-full px-3.5 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
          />
          <button
            type="submit"
            disabled={adding}
            className="w-full h-10 rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#6366F1] text-[#04060B] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {adding ? 'Indexing...' : 'Index Document'}
          </button>
        </form>

        <div className="lg:col-span-7 ov-panel rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
              Indexed Library ({docs.length})
            </h2>
            <div className="text-xs text-[var(--ov-text-muted)]">
              {collections.map(([c, n]) => `${c} (${n})`).join(' · ') || 'No collections yet'}
            </div>
          </div>

          {docs.length === 0 ? (
            <p className="text-xs text-[var(--ov-text-muted)] py-10 text-center border border-dashed border-[var(--ov-border)] rounded-xl">
              Your Knowledge Base is empty. Index notes, research briefs, or processed documents to
              power grounded Q&A.
            </p>
          ) : (
            <div className="space-y-3">
              {docs.map((doc) => (
                <details
                  key={doc.id}
                  className="p-4 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]"
                >
                  <summary className="flex items-center justify-between gap-4 cursor-pointer">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[var(--ov-text)] truncate">{doc.title}</div>
                      <div className="text-xs text-[var(--ov-text-muted)] mt-0.5">
                        {doc.collectionName} · {doc.charCount.toLocaleString()} chars ·{' '}
                        {formatRelativeTime(doc.createdAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        void deleteKnowledgeDoc(doc.id).then(() => {
                          void onRefreshData();
                          onNotify('Document deleted', undefined, 'info');
                        });
                      }}
                      className="p-1.5 text-[var(--ov-text-muted)] hover:text-rose-400 cursor-pointer"
                      aria-label="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </summary>
                  <pre className="mt-3 pt-3 border-t border-[var(--ov-border)] text-xs text-[var(--ov-text-muted)] whitespace-pre-wrap max-h-60 overflow-y-auto ov-scrollbar">
                    {doc.content}
                  </pre>
                </details>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
