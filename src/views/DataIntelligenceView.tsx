import { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Loader2,
  BarChart3,
  Download,
  FileCheck2,
  AlertCircle,
  Sparkles,
  Search,
  History,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { CleanDatasetResponse, DatasetAnalysisStats, ReportRecord } from '../shared/types';
import { postJson } from '../lib/api';
import { parseSpreadsheetFile } from '../lib/fileUtils';
import { downloadCsv, downloadExcel, downloadMarkdown } from '../lib/exportUtils';
import { createReportRecord, formatRelativeTime, logActivity } from '../lib/firestoreStore';
import { MarkdownView } from '../components/MarkdownView';

export function DataIntelligenceView({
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
  const [datasetName, setDatasetName] = useState('');
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [removeDuplicates, setRemoveDuplicates] = useState(true);
  const [dropEmptyRows, setDropEmptyRows] = useState(true);
  const [trimStrings, setTrimStrings] = useState(true);
  const [missingStrategy, setMissingStrategy] = useState<'keep' | 'drop' | 'fill_mean_mode'>('fill_mean_mode');
  const [cleanSummary, setCleanSummary] = useState<string | null>(null);
  const [rowSearch, setRowSearch] = useState('');
  const [stats, setStats] = useState<DatasetAnalysisStats | null>(null);
  const [aiInsights, setAiInsights] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const savedDataReports = useMemo(
    () => reports.filter((r) => r.category === 'Data Intelligence'),
    [reports]
  );

  const filteredPreviewRows = useMemo(() => {
    const q = rowSearch.trim().toLowerCase();
    if (!q) return rows.slice(0, 12);
    return rows
      .filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q)))
      .slice(0, 20);
  }, [rows, rowSearch]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      setDatasetName(parsed.name);
      setRows(parsed.rows);
      setStats(null);
      setAiInsights('');
      onNotify('Dataset loaded', `${parsed.rows.length.toLocaleString()} rows from ${parsed.name}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to parse spreadsheet.';
      setErrorMsg(msg);
      onNotify('Upload failed', msg, 'error');
    }
  };

  const runAnalysis = async () => {
    if (rows.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await postJson<{
        stats: DatasetAnalysisStats;
        aiInsights: string;
        aiError?: string;
      }>('/api/data/analyze', {
        datasetName: datasetName || 'uploaded-dataset',
        rows,
        question: question.trim() || undefined,
      });
      setStats(res.stats);
      setAiInsights(res.aiInsights || '');
      if (res.aiError) {
        onNotify('Stats computed', res.aiError, 'info');
      } else {
        onNotify('Analysis complete', `${res.stats.rowCount} rows profiled`, 'success');
      }
      void logActivity(uid, {
        workspaceId,
        actor: 'Data Intelligence',
        departmentId: 'data',
        action: 'Dataset Analyzed',
        summary: `Profiled "${datasetName}" (${res.stats.rowCount} rows × ${res.stats.columnCount} cols, ${res.stats.completenessPct}% complete).`,
        status: 'success',
      });
      await onRefreshData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Analysis failed.';
      setErrorMsg(msg);
      onNotify('Analysis failed', msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const runClean = async () => {
    if (rows.length === 0) return;
    setCleaning(true);
    setErrorMsg(null);
    setCleanSummary(null);
    try {
      const res = await postJson<CleanDatasetResponse>('/api/data/clean', {
        rows,
        removeDuplicates,
        dropEmptyRows,
        trimStrings,
        missingStrategy,
      });
      setRows(res.rows);
      setStats(res.stats);
      const summary = `Cleaned ${res.originalRowCount} → ${res.cleanedRowCount} rows (${res.removedDuplicates} duplicates removed, ${res.removedEmptyRows} empty dropped, ${res.filledMissingCells} missing filled).`;
      setCleanSummary(summary);
      onNotify('Dataset cleaned', summary, 'success');
      void logActivity(uid, {
        workspaceId,
        actor: 'Data Intelligence',
        departmentId: 'data',
        action: 'Dataset Cleaned',
        summary,
        status: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cleaning failed.';
      setErrorMsg(msg);
      onNotify('Clean failed', msg, 'error');
    } finally {
      setCleaning(false);
    }
  };

  const saveReport = async () => {
    if (!stats) return;
    const summaryText = `# Data Intelligence Report: ${datasetName}\n\n- Rows: ${stats.rowCount}\n- Columns: ${stats.columnCount}\n- Duplicates: ${stats.duplicateRows}\n- Completeness: ${stats.completenessPct}%\n\n${aiInsights}`;
    try {
      await createReportRecord(uid, {
        workspaceId,
        departmentId: 'data',
        title: `Dataset Analysis: ${datasetName}`,
        category: 'Data Intelligence',
        summary: `${stats.rowCount} rows × ${stats.columnCount} columns · ${stats.completenessPct}% complete.`,
        content: summaryText,
        format: 'markdown',
      });
      await onRefreshData();
      onNotify('Saved to Reports', undefined, 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Error.', 'error');
    }
  };

  const numericChartKeys =
    stats && stats.numericSampleChart.length > 0
      ? Object.keys(stats.numericSampleChart[0]).filter((k) => k !== 'label')
      : [];

  const lineColors = ['#38BDF8', '#438DFF', '#34D399'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
          Data Intelligence
        </h1>
        <p className="text-sm text-[var(--ov-text-muted)] mt-1">
          Upload CSV, Excel, or JSON datasets for server-side statistical profiling, correlation
          matrices, visualization, and AI-guided modeling recommendations.
        </p>
      </div>

      {/* Upload & Question Bar */}
      <div className="ov-panel rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls,.json"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-10 px-4 rounded-xl border border-[var(--ov-accent)]/45 text-[var(--ov-accent)] text-sm font-medium inline-flex items-center gap-2 hover:bg-[var(--ov-accent)]/10 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload CSV / Excel / JSON
            </button>
            {datasetName && (
              <span className="text-xs text-[var(--ov-text-muted)] font-mono-tech">
                {datasetName} · {rows.length.toLocaleString()} rows
              </span>
            )}
          </div>

          {rows.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadCsv(rows, datasetName.replace(/\.[^.]+$/, '') || 'dataset')}
                className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadExcel(
                    [
                      { name: 'Data', rows: rows.slice(0, 1000) },
                      ...(stats
                        ? [
                            {
                              name: 'ColumnStats',
                              rows: stats.columns.map((c) => ({
                                column: c.name,
                                type: c.type,
                                missing: c.missingCount,
                                unique: c.uniqueCount,
                                mean: c.mean ?? '',
                                median: c.median ?? '',
                                stdDev: c.stdDev ?? '',
                                min: c.min ?? '',
                                max: c.max ?? '',
                              })),
                            },
                          ]
                        : []),
                    ],
                    datasetName.replace(/\.[^.]+$/, '') || 'analysis'
                  )
                }
                className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Excel .XLSX
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Optional analytical question (e.g. Which factors correlate most with revenue or churn?)"
            className="flex-1 min-w-[240px] px-4 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
          />
          <button
            type="button"
            disabled={loading || rows.length === 0}
            onClick={() => void runAnalysis()}
            className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#6366F1] text-[#04060B] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart3 className="w-4 h-4" />}
            {loading ? 'Analyzing...' : 'Analyze Dataset'}
          </button>
        </div>

        {rows.length > 0 && (
          <div className="pt-4 border-t border-[var(--ov-border)] flex flex-wrap items-center gap-3 text-xs">
            <span className="font-mono-tech text-[10px] uppercase text-[var(--ov-accent)] tracking-wider">
              Server Cleaning:
            </span>
            <label className="inline-flex items-center gap-1.5 text-[var(--ov-text-muted)] cursor-pointer">
              <input type="checkbox" checked={trimStrings} onChange={(e) => setTrimStrings(e.target.checked)} className="accent-[#38BDF8]" />
              Trim text
            </label>
            <label className="inline-flex items-center gap-1.5 text-[var(--ov-text-muted)] cursor-pointer">
              <input type="checkbox" checked={dropEmptyRows} onChange={(e) => setDropEmptyRows(e.target.checked)} className="accent-[#38BDF8]" />
              Drop empty
            </label>
            <label className="inline-flex items-center gap-1.5 text-[var(--ov-text-muted)] cursor-pointer">
              <input type="checkbox" checked={removeDuplicates} onChange={(e) => setRemoveDuplicates(e.target.checked)} className="accent-[#38BDF8]" />
              Deduplicate
            </label>
            <select
              value={missingStrategy}
              onChange={(e) => setMissingStrategy(e.target.value as typeof missingStrategy)}
              className="px-2.5 py-1.5 rounded-lg bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
            >
              <option value="keep">Missing: Keep</option>
              <option value="drop">Missing: Drop Row</option>
              <option value="fill_mean_mode">Missing: Fill Mean/Mode</option>
            </select>
            <button
              type="button"
              disabled={cleaning}
              onClick={() => void runClean()}
              className="h-8 px-3.5 rounded-lg border border-[var(--ov-accent)]/45 text-[var(--ov-accent)] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ov-accent)]/10 cursor-pointer disabled:opacity-50 ml-auto"
            >
              {cleaning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {cleaning ? 'Cleaning...' : 'Clean Dataset'}
            </button>
          </div>
        )}

        {cleanSummary && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
            {cleanSummary}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!stats && rows.length === 0 && (
        <div className="ov-panel rounded-2xl p-12 text-center border-dashed">
          <BarChart3 className="w-8 h-8 text-[var(--ov-text-muted)] mx-auto mb-3" />
          <p className="text-sm font-medium text-[var(--ov-text)]">No dataset uploaded</p>
          <p className="text-xs text-[var(--ov-text-muted)] mt-1 max-w-md mx-auto">
            Upload any `.csv`, `.xlsx`, `.xls`, or `.json` file to compute real descriptive
            statistics, detect duplicates and missing values, visualize numeric trends, and generate
            AI insights.
          </p>
        </div>
      )}

      {rows.length > 0 && (
        <div className="ov-panel rounded-2xl p-6 space-y-3 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-sm font-semibold text-[var(--ov-text)]">
              Data Preview ({filteredPreviewRows.length} shown of {rows.length.toLocaleString()} rows)
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[var(--ov-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={rowSearch}
                onChange={(e) => setRowSearch(e.target.value)}
                placeholder="Filter rows..."
                className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
              />
            </div>
          </div>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--ov-border)] text-[var(--ov-text-muted)]">
                {Object.keys(rows[0]).slice(0, 10).map((col) => (
                  <th key={col} className="px-3 py-2 text-left font-medium whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ov-border)]">
              {filteredPreviewRows.map((r, i) => (
                <tr key={i} className="hover:bg-[var(--ov-surface-elevated)]/40">
                  {Object.keys(rows[0]).slice(0, 10).map((col) => (
                    <td key={col} className="px-3 py-2 text-[var(--ov-text)]/90 whitespace-nowrap font-mono-tech">
                      {String(r[col] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {stats && (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Rows', value: stats.rowCount.toLocaleString() },
              { label: 'Columns', value: stats.columnCount.toLocaleString() },
              { label: 'Completeness', value: `${stats.completenessPct}%` },
              { label: 'Missing Cells', value: stats.missingCellsTotal.toLocaleString() },
              { label: 'Duplicate Rows', value: stats.duplicateRows.toLocaleString() },
            ].map((k) => (
              <div key={k.label} className="ov-panel rounded-2xl p-4">
                <div className="text-xs text-[var(--ov-text-muted)]">{k.label}</div>
                <div className="font-display text-2xl font-semibold text-[var(--ov-text)] mt-1 tabular-nums">
                  {k.value}
                </div>
              </div>
            ))}
          </div>

          {/* Chart + Correlations */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 ov-panel rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mb-4">
                Numeric Sample Distribution
              </h2>
              {numericChartKeys.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.numericSampleChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(130,145,165,0.16)" />
                      <XAxis dataKey="label" tick={{ fill: '#8291A5', fontSize: 10 }} />
                      <YAxis tick={{ fill: '#8291A5', fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0D1622',
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      {numericChartKeys.map((key, idx) => (
                        <Line
                          key={key}
                          type="monotone"
                          dataKey={key}
                          stroke={lineColors[idx % lineColors.length]}
                          strokeWidth={2}
                          dot={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-[var(--ov-text-muted)] py-16 text-center">
                  No numeric columns detected for plotting.
                </p>
              )}
            </div>

            <div className="lg:col-span-4 ov-panel rounded-2xl p-6">
              <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mb-4">
                Top Correlations (Pearson r)
              </h2>
              {stats.correlations.length === 0 ? (
                <p className="text-xs text-[var(--ov-text-muted)]">
                  At least 2 numeric columns are needed to compute correlations.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {stats.correlations.slice(0, 8).map((c) => (
                    <div
                      key={`${c.a}_${c.b}`}
                      className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[var(--ov-border)] last:border-0"
                    >
                      <span className="truncate text-[var(--ov-text)]/90">
                        {c.a} ↔ {c.b}
                      </span>
                      <span
                        className={`font-mono-tech font-semibold shrink-0 ${
                          Math.abs(c.r) >= 0.6
                            ? 'text-[var(--ov-emerald)]'
                            : 'text-[var(--ov-text-muted)]'
                        }`}
                      >
                        {c.r > 0 ? `+${c.r}` : c.r}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Column Profile Table */}
          <div className="ov-panel rounded-2xl p-6 overflow-x-auto">
            <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mb-4">
              Column Statistical Profile
            </h2>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--ov-border)] text-[var(--ov-text-muted)]">
                  <th className="py-2 px-3 text-left font-medium">Column</th>
                  <th className="py-2 px-3 text-left font-medium">Type</th>
                  <th className="py-2 px-3 text-right font-medium">Missing</th>
                  <th className="py-2 px-3 text-right font-medium">Unique</th>
                  <th className="py-2 px-3 text-right font-medium">Mean / Top</th>
                  <th className="py-2 px-3 text-right font-medium">Median</th>
                  <th className="py-2 px-3 text-right font-medium">Min – Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ov-border)]">
                {stats.columns.map((col) => (
                  <tr key={col.name}>
                    <td className="py-2.5 px-3 font-medium text-[var(--ov-text)]">{col.name}</td>
                    <td className="py-2.5 px-3 text-[var(--ov-text-muted)] capitalize">{col.type}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tech">{col.missingCount}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tech">{col.uniqueCount}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tech">
                      {col.type === 'numeric'
                        ? col.mean
                        : col.topValues?.[0]?.value || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tech">
                      {col.type === 'numeric' ? col.median : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tech">
                      {col.type === 'numeric' ? `${col.min} – ${col.max}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {aiInsights && (
            <div className="ov-panel rounded-2xl p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--ov-border)] pb-4">
                <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
                  AI Statistical Interpretation & Modeling Plan
                </h2>
                <button
                  type="button"
                  onClick={() => void saveReport()}
                  className="h-8 px-3 rounded-lg border border-[var(--ov-accent)]/40 text-xs text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Save to Reports
                </button>
              </div>
              <MarkdownView content={aiInsights} />
            </div>
          )}
        </div>
      )}

      {savedDataReports.length > 0 && (
        <div className="ov-panel rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[var(--ov-text)] inline-flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--ov-accent)]" />
            Saved Data Intelligence Reports ({savedDataReports.length})
          </h2>
          <div className="divide-y divide-[var(--ov-border)]">
            {savedDataReports.slice(0, 10).map((rep) => (
              <div key={rep.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--ov-text)] truncate">{rep.title}</div>
                  <div className="text-xs text-[var(--ov-text-muted)] mt-0.5 font-mono-tech">
                    {rep.summary} · {formatRelativeTime(rep.createdAt)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadMarkdown(rep.content, rep.title)}
                  className="h-8 px-3 rounded-lg border border-[var(--ov-border)] text-xs text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  .MD
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
