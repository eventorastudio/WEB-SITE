import { normalizeLabel } from './tickets.js?v=participants-1';
import { MAX_PARTICIPANTS, participant } from './session.js?v=prize-show-1';

const CODE_HEADERS = /^(boleto|folio|ticket|numero|num|codigo|id|(?:numero|codigo|folio)(?: de)? boleto)(?:s)?$/;
const NAME_HEADERS = /^(nombre|nombre completo|participante|nombre(?: de| del)? participante|comprador|cliente|name)(?:s)?$/;
const headerKey = name => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function columnLetter(index) {
  let letter = '';
  for (let column = index + 1; column > 0; column = Math.floor((column - 1) / 26)) {
    letter = String.fromCharCode(65 + (column - 1) % 26) + letter;
  }
  return letter;
}

export function validateImport(rows, { code, name, header }) {
  if (code === '' || code === name) throw new Error('Selecciona columnas distintas para boleto y nombre.');
  const entries = [];
  const used = new Set();
  for (const row of rows.slice(header ? 1 : 0)) {
    const folio = normalizeLabel(row.cells[code] ?? '');
    const person = normalizeLabel(row.cells[name] ?? '');
    if (!folio && !person) continue;
    if (!folio) throw new Error(`Falta el folio en la fila ${row.number}.`);
    if (folio.length > 60 || person.length > 60) throw new Error(`Acorta el boleto o nombre de la fila ${row.number} a 60 caracteres.`);
    const entry = participant(folio, person);
    if (used.has(entry.id)) throw new Error(`El boleto «${folio}» está repetido en la fila ${row.number}.`);
    used.add(entry.id);
    entries.push(entry);
    if (entries.length > MAX_PARTICIPANTS) throw new Error('El máximo es de 1,000 boletos por lista.');
  }
  if (entries.length < 2) throw new Error('Se necesitan al menos dos boletos válidos.');
  return entries;
}

export function installTicketImport(onImport) {
  const dialog = document.querySelector('#import-dialog');
  const form = document.querySelector('#import-form');
  const fileInput = document.querySelector('#import-file');
  const mapping = document.querySelector('#import-mapping');
  const sheetField = document.querySelector('#import-sheet-field');
  const sheetSelect = document.querySelector('#import-sheet');
  const header = document.querySelector('#import-header');
  const code = document.querySelector('#import-code');
  const name = document.querySelector('#import-name');
  const preview = document.querySelector('#import-preview');
  const previewRows = document.querySelector('#import-preview-rows');
  const caption = document.querySelector('#import-caption');
  const message = document.querySelector('#import-feedback');
  const apply = document.querySelector('#apply-import');
  let worker;
  let request = 0;
  let timeout;
  let fileName = '';
  let rows = [];
  let columns = 0;
  let offset = 0;
  let entries = [];

  function resetWorker() {
    request += 1;
    clearTimeout(timeout);
    worker?.terminate();
    worker = null;
  }

  function showError(text) {
    message.dataset.error = 'true';
    message.textContent = text;
    preview.hidden = true;
    apply.disabled = true;
  }

  function send(data, transfers = []) {
    clearTimeout(timeout);
    worker.postMessage({ ...data, request: ++request }, transfers);
    timeout = setTimeout(() => {
      resetWorker();
      mapping.hidden = true;
      showError('El archivo tardó demasiado en abrir. Intenta con una hoja más pequeña.');
    }, 15000);
  }

  function validate() {
    try {
      entries = validateImport(rows, { code: code.value, name: name.value, header: header.checked });
      previewRows.replaceChildren(...entries.slice(0, 6).map(entry => {
        const row = document.createElement('tr');
        for (const value of [entry.code, entry.name || '—']) {
          const cell = row.insertCell();
          cell.textContent = value;
        }
        return row;
      }));
      caption.textContent = `${entries.length} boletos válidos · Mostrando ${Math.min(entries.length, 6)}`;
      preview.hidden = false;
      apply.disabled = false;
      message.dataset.error = 'false';
      message.textContent = 'Al cargar, se reemplazará la lista activa.';
    } catch (error) {
      entries = [];
      showError(error.message);
    }
  }

  function setColumns() {
    const titles = header.checked ? (rows[0]?.cells ?? []) : [];
    const options = Array.from({ length: columns }, (_, index) => {
      const label = titles[index] ? ` · ${titles[index].slice(0, 42)}` : '';
      return new Option(`Columna ${columnLetter(index + offset)}${label}`, String(index));
    });
    code.replaceChildren(...options);
    name.replaceChildren(new Option('Sin columna de nombre', ''), ...options.map(option => option.cloneNode(true)));
    const suggestedCode = titles.findIndex(title => CODE_HEADERS.test(headerKey(title)));
    const suggestedName = titles.findIndex(title => NAME_HEADERS.test(headerKey(title)));
    code.value = String(suggestedCode >= 0 ? suggestedCode : 0);
    name.value = suggestedName >= 0 && suggestedName !== Number(code.value)
      ? String(suggestedName)
      : !header.checked && columns > 1 ? '1' : '';
    validate();
  }

  function loadSheet() {
    preview.hidden = true;
    apply.disabled = true;
    message.dataset.error = 'false';
    message.textContent = 'Leyendo hoja…';
    send({ action: 'sheet', sheet: sheetSelect.value });
  }

  fileInput.addEventListener('change', async () => {
    resetWorker();
    mapping.hidden = true;
    apply.disabled = true;
    const file = fileInput.files[0];
    if (!file) return;
    if (!/\.(xlsx|xls|csv)$/i.test(file.name) || file.size > 5 * 1024 ** 2 || !file.size) {
      showError('Selecciona un archivo .xlsx, .xls o .csv de hasta 5 MB.');
      return;
    }
    const pending = request;
    fileName = file.name;
    message.dataset.error = 'false';
    message.textContent = 'Abriendo archivo…';
    try {
      const buffer = await file.arrayBuffer();
      if (pending !== request) return;
      worker = new Worker(new URL('./ticket-import-worker.js?v=event-1', import.meta.url));
      worker.onerror = () => {
        resetWorker();
        showError('No se pudo leer el archivo. Prueba con otro Excel o CSV.');
      };
      worker.onmessage = ({ data }) => {
        if (data.request !== request) return;
        clearTimeout(timeout);
        if (data.error) {
          showError(data.error);
          return;
        }
        if (data.sheets) {
          sheetField.hidden = data.sheets.length < 2;
          sheetSelect.replaceChildren(...data.sheets.map(sheet => new Option(sheet, sheet)));
          sheetSelect.value = data.sheet;
          mapping.hidden = false;
          loadSheet();
          return;
        }
        ({ columns, rows, offset = 0 } = data);
        const titles = rows[0]?.cells ?? [];
        header.checked = titles.some(title => CODE_HEADERS.test(headerKey(title)) || NAME_HEADERS.test(headerKey(title)));
        setColumns();
      };
      send({ action: 'open', name: file.name, buffer }, [buffer]);
    } catch {
      showError('No fue posible abrir el archivo.');
    }
  });
  sheetSelect.addEventListener('change', loadSheet);
  header.addEventListener('change', setColumns);
  code.addEventListener('change', validate);
  name.addEventListener('change', validate);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (apply.disabled || !entries.length) return;
    onImport(entries, fileName, sheetSelect.value);
    dialog.close();
  });
  dialog.addEventListener('close', resetWorker);
  document.querySelector('#import-tickets').addEventListener('click', () => {
    resetWorker();
    form.reset();
    entries = [];
    mapping.hidden = true;
    apply.disabled = true;
    message.textContent = '';
    dialog.showModal();
  });
}
