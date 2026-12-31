import * as XLSX from 'xlsx';

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'orventra-report'
  );
}

export function downloadMarkdown(content: string, title: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  downloadBlob(blob, `${slugifyFilename(title)}.md`);
}

export function downloadText(content: string, title: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, `${slugifyFilename(title)}.txt`);
}

export function downloadJson(data: unknown, title: string) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `${slugifyFilename(title)}.json`);
}

export function downloadCsv(rows: Array<Record<string, unknown>>, title: string) {
  if (!rows || rows.length === 0) return;
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [cols.map(esc).join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, `${slugifyFilename(title)}.csv`);
}

export function downloadExcel(
  sheets: Array<{ name: string; rows: Array<Record<string, unknown>> }>,
  title: string
) {
  const workbook = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.json_to_sheet(sheet.rows);
    XLSX.utils.book_append_sheet(workbook, ws, sheet.name.slice(0, 31) || 'Report');
  }
  const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, `${slugifyFilename(title)}.xlsx`);
}

export function downloadPrintableHtml(title: string, markdownContent: string, category?: string) {
  const escaped = markdownContent
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title.replace(/</g, '&lt;')} — ORVENTRA AI</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0B0814; background: #fff; max-width: 820px; margin: 48px auto; padding: 0 24px; line-height: 1.65; }
  header { border-bottom: 2px solid #A855F7; padding-bottom: 16px; margin-bottom: 32px; }
  .brand { font-size: 12px; font-weight: 700; letter-spacing: 0.14em; color: #A855F7; text-transform: uppercase; }
  h1 { margin: 8px 0 4px; font-size: 28px; }
  .meta { color: #6F627A; font-size: 13px; }
  pre { white-space: pre-wrap; font-family: ui-sans-serif, system-ui, sans-serif; font-size: 14px; line-height: 1.7; }
</style>
</head>
<body>
  <header>
    <div class="brand">ORVENTRA AI · Executive Deliverable</div>
    <h1>${title.replace(/</g, '&lt;')}</h1>
    <div class="meta">${category ? `${category} · ` : ''}Exported ${new Date().toLocaleString()}</div>
  </header>
  <pre>${escaped}</pre>
</body>
</html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  downloadBlob(blob, `${slugifyFilename(title)}.html`);
}
