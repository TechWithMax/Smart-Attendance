import { parse } from 'csv-parse/sync';

/** Parse CSV text into row objects keyed by lower-cased, trimmed header names. */
export function parseCsv(text) {
  return parse(text, {
    columns: (header) => header.map((h) => String(h).trim().toLowerCase()),
    skip_empty_lines: true,
    trim: true,
    bom: true,
  });
}

/** Quote a value for CSV output; neutralises spreadsheet formula injection. */
export function csvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers, rows) {
  return [headers.join(','), ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(','))].join('\n');
}
