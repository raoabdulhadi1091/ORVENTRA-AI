import type { DatasetAnalysisStats, DatasetColumnStat } from '../src/shared/types.ts';

function isMissing(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    return trimmed === '' || trimmed === 'null' || trimmed === 'nan' || trimmed === 'n/a' || trimmed === 'na';
  }
  if (typeof val === 'number' && Number.isNaN(val)) return true;
  return false;
}

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[$,%\s,]/g, '').trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const den = Math.sqrt(denX * denY);
  if (den === 0) return 0;
  return Number((num / den).toFixed(3));
}

export function analyzeDatasetRows(rows: Array<Record<string, unknown>>): DatasetAnalysisStats {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Dataset contains no rows to analyze.');
  }

  const colSet = new Set<string>();
  for (const row of rows.slice(0, 500)) {
    Object.keys(row).forEach((k) => colSet.add(k));
  }
  const columnNames = Array.from(colSet).slice(0, 40);

  // Duplicate detection
  const seen = new Set<string>();
  let duplicateRows = 0;
  for (const row of rows) {
    const signature = JSON.stringify(columnNames.map((c) => row[c] ?? null));
    if (seen.has(signature)) duplicateRows++;
    else seen.add(signature);
  }

  let missingCellsTotal = 0;
  const numericCols: Array<{ name: string; values: Array<number | null> }> = [];
  const columns: DatasetColumnStat[] = [];

  for (const name of columnNames) {
    let missingCount = 0;
    const uniqueValues = new Set<string>();
    const numericValues: number[] = [];
    const alignedNumeric: Array<number | null> = [];
    const freq = new Map<string, number>();

    let nonMissing = 0;
    for (const row of rows) {
      const val = row[name];
      if (isMissing(val)) {
        missingCount++;
        missingCellsTotal++;
        alignedNumeric.push(null);
        continue;
      }
      nonMissing++;
      const strVal = String(val).trim();
      uniqueValues.add(strVal);
      freq.set(strVal, (freq.get(strVal) ?? 0) + 1);

      const num = toFiniteNumber(val);
      if (num !== null) {
        numericValues.push(num);
        alignedNumeric.push(num);
      } else {
        alignedNumeric.push(null);
      }
    }

    const isNumeric = nonMissing > 0 && numericValues.length / nonMissing >= 0.8;

    if (isNumeric && numericValues.length > 0) {
      const sorted = [...numericValues].sort((a, b) => a - b);
      const count = sorted.length;
      const sum = sorted.reduce((acc, v) => acc + v, 0);
      const mean = sum / count;
      const mid = Math.floor(count / 2);
      const median = count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      const variance =
        sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / Math.max(1, count);
      const stdDev = Math.sqrt(variance);

      columns.push({
        name,
        type: 'numeric',
        missingCount,
        uniqueCount: uniqueValues.size,
        mean: Number(mean.toFixed(2)),
        median: Number(median.toFixed(2)),
        stdDev: Number(stdDev.toFixed(2)),
        min: Number(sorted[0].toFixed(2)),
        max: Number(sorted[count - 1].toFixed(2)),
      });
      numericCols.push({ name, values: alignedNumeric });
    } else {
      const topValues = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([value, count]) => ({ value: value.slice(0, 48), count }));
      columns.push({
        name,
        type: 'categorical',
        missingCount,
        uniqueCount: uniqueValues.size,
        topValues,
      });
    }
  }

  // Pairwise correlations for top numeric columns
  const correlations: Array<{ a: string; b: string; r: number }> = [];
  const cap = Math.min(numericCols.length, 8);
  for (let i = 0; i < cap; i++) {
    for (let j = i + 1; j < cap; j++) {
      const xs: number[] = [];
      const ys: number[] = [];
      for (let r = 0; r < rows.length; r++) {
        const vx = numericCols[i].values[r];
        const vy = numericCols[j].values[r];
        if (vx !== null && vy !== null) {
          xs.push(vx);
          ys.push(vy);
        }
      }
      if (xs.length >= 3) {
        correlations.push({
          a: numericCols[i].name,
          b: numericCols[j].name,
          r: pearsonCorrelation(xs, ys),
        });
      }
    }
  }
  correlations.sort((x, y) => Math.abs(y.r) - Math.abs(x.r));

  // Build chart sample (up to 24 evenly spaced rows)
  const labelCol =
    columns.find((c) => c.type === 'categorical')?.name || columnNames[0] || 'row';
  const chartNumericNames = numericCols.slice(0, 3).map((c) => c.name);
  const step = Math.max(1, Math.floor(rows.length / 24));
  const numericSampleChart: Array<Record<string, string | number>> = [];
  for (let i = 0; i < rows.length && numericSampleChart.length < 24; i += step) {
    const row = rows[i];
    const entry: Record<string, string | number> = {
      label: String(row[labelCol] ?? `Row ${i + 1}`).slice(0, 16),
    };
    for (const numName of chartNumericNames) {
      const num = toFiniteNumber(row[numName]);
      entry[numName] = num !== null ? Number(num.toFixed(2)) : 0;
    }
    numericSampleChart.push(entry);
  }

  const totalCells = rows.length * Math.max(1, columnNames.length);
  const completenessPct = Number((((totalCells - missingCellsTotal) / totalCells) * 100).toFixed(1));

  return {
    rowCount: rows.length,
    columnCount: columnNames.length,
    duplicateRows,
    missingCellsTotal,
    completenessPct,
    columns,
    correlations: correlations.slice(0, 12),
    numericSampleChart,
  };
}
