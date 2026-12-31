import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { AttachmentPayload } from '../shared/types';

export async function readFileAsAttachment(file: File): Promise<AttachmentPayload> {
  const maxBytes = 6 * 1024 * 1024; // 6 MB safe limit
  if (file.size > maxBytes) {
    throw new Error(`"${file.name}" exceeds the 6 MB upload limit.`);
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (file.type.startsWith('image/') || file.type === 'application/pdf') {
    const base64Data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
      reader.readAsDataURL(file);
    });
    return {
      name: file.name,
      mimeType: file.type || (ext === 'pdf' ? 'application/pdf' : 'image/png'),
      base64Data,
    };
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheet = workbook.SheetNames[0];
    const csv = XLSX.utils.sheet_to_csv(workbook.Sheets[firstSheet]);
    return {
      name: file.name,
      mimeType: 'text/csv',
      textContent: csv.slice(0, 100000),
    };
  }

  const text = await file.text();
  return {
    name: file.name,
    mimeType: file.type || 'text/plain',
    textContent: text.slice(0, 100000),
  };
}

export async function parseSpreadsheetFile(
  file: File
): Promise<{ name: string; rows: Array<Record<string, unknown>> }> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (ext === 'xlsx' || ext === 'xls') {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheet = workbook.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], {
      defval: null,
    });
    if (rows.length === 0) throw new Error('The uploaded spreadsheet has no data rows.');
    return { name: file.name, rows: rows.slice(0, 5000) };
  }

  if (ext === 'json') {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    if (arr.length === 0 || typeof arr[0] !== 'object' || arr[0] === null) {
      throw new Error('JSON file must contain an array of row objects.');
    }
    return { name: file.name, rows: arr.slice(0, 5000) as Array<Record<string, unknown>> };
  }

  const text = await file.text();
  const result = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });
  if (result.errors.length > 0 && result.data.length === 0) {
    throw new Error(`Could not parse CSV: ${result.errors[0].message}`);
  }
  if (result.data.length === 0) {
    throw new Error('The uploaded CSV contains no rows.');
  }
  return { name: file.name, rows: result.data.slice(0, 5000) };
}
