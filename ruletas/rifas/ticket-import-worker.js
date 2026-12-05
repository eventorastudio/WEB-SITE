/* global XLSX */
importScripts('./vendor/xlsx-0.20.3.min.js');

const MAX_ROWS = 5000;
const MAX_COLUMNS = 64;
let workbook;

function textFromCsv(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 255 && bytes[1] === 254) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 254 && bytes[1] === 255) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function sheetRows(sheet) {
  if (!sheet?.['!ref']) return { columns: 0, rows: [] };
  const range = XLSX.utils.decode_range(sheet['!ref']);
  const fullRange = XLSX.utils.decode_range(sheet['!fullref'] || sheet['!ref']);
  if (fullRange.e.r - fullRange.s.r >= MAX_ROWS) {
    throw new Error('La hoja excede 5,000 filas. Elige una hoja más pequeña o recorta el archivo.');
  }
  if (range.e.c - range.s.c >= MAX_COLUMNS) {
    throw new Error('La hoja excede 64 columnas. Conserva las columnas que necesitas e inténtalo de nuevo.');
  }
  const columns = range.e.c - range.s.c + 1;
  const rows = XLSX.utils.sheet_to_json(sheet, { range, header: 1, blankrows: true, defval: '', raw: false })
    .map((cells, index) => ({
      number: range.s.r + index + 1,
      cells: cells.map(cell => String(cell).trim()),
    }))
    .filter(row => row.cells.some(Boolean));
  return { columns, offset: range.s.c, rows };
}

self.onmessage = ({ data }) => {
  const { action, request } = data;
  try {
    if (action === 'open') {
      const text = /\.csv$/i.test(data.name);
      const input = text ? textFromCsv(data.buffer) : data.buffer;
      workbook = XLSX.read(input, {
        type: text ? 'string' : 'array',
        raw: text,
        sheetRows: MAX_ROWS + 1,
        cellHTML: false,
        cellFormula: false,
        cellStyles: false,
      });
      if (!workbook.SheetNames.length) throw new Error('El archivo no contiene hojas.');
      const first = workbook.SheetNames.find(name => workbook.Sheets[name]?.['!ref']) ?? workbook.SheetNames[0];
      self.postMessage({ request, sheets: workbook.SheetNames, sheet: first });
      return;
    }
    const payload = sheetRows(workbook?.Sheets[data.sheet]);
    self.postMessage({ request, ...payload });
  } catch (error) {
    self.postMessage({ request, error: error.message || 'No fue posible leer este archivo.' });
  }
};
