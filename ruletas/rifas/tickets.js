const MAX_TICKETS = 1000;
const MAX_LABEL_LENGTH = 60;
const NUMBER = /^\d{1,9}$/;
const NUMBER_GROUP = /^\d+(?:-\d+)?(?:\s+\d+(?:-\d+)?)*$/;
const LETTER_RANGE = /^([A-Z])-([A-Z])$/i;

export function normalizeLabel(value) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ');
}

export function ticketKey(label) {
  return NUMBER.test(label) ? String(Number(label)) : label.toLocaleUpperCase('es-MX');
}

function rangeLength(start, end) {
  if (end < start) throw new Error('El rango debe ir de menor a mayor.');
  if (end - start >= MAX_TICKETS) throw new Error('El límite es de 1,000 boletos por lista.');
  return end - start + 1;
}

function numericRange(first, last, width) {
  if (!NUMBER.test(first) || !NUMBER.test(last)) throw new Error('Usa números enteros de hasta nueve dígitos para el rango.');
  const start = Number(first);
  const end = Number(last);
  const padded = width ?? (/^0\d/.test(first) || /^0\d/.test(last) ? Math.max(first.length, last.length) : 0);
  return Array.from({ length: rangeLength(start, end) }, (_, index) => String(start + index).padStart(padded, '0'));
}

function letterIndex(value) {
  const letters = value.toUpperCase();
  if (!/^[A-Z]{1,3}$/.test(letters)) throw new Error('Usa de una a tres letras de la A a la Z. Por ejemplo, A y AZ.');
  return [...letters].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0);
}

function alphabetLabel(index) {
  let label = '';
  for (let value = index; value > 0; value = Math.floor((value - 1) / 26)) {
    label = String.fromCharCode(65 + (value - 1) % 26) + label;
  }
  return label;
}

export function buildRange({ first, last, type, width }) {
  if (type === 'numeric') return numericRange(first, last, width).join('\n');
  const start = letterIndex(first);
  const end = letterIndex(last);
  return Array.from({ length: rangeLength(start, end) }, (_, index) => alphabetLabel(start + index)).join('\n');
}

export function parseTickets(text) {
  const unique = new Map();
  let duplicates = 0;

  function add(label) {
    const key = ticketKey(label);
    if (unique.has(key)) {
      duplicates += 1;
      return;
    }
    unique.set(key, label);
    if (unique.size > MAX_TICKETS) throw new Error('El límite es de 1,000 boletos por lista.');
  }

  for (const segment of text.split(/[,;\r\n]+/)) {
    const label = normalizeLabel(segment);
    if (!label) continue;
    const compact = label.replace(/\s*[-–—]\s*/g, '-');
    if (NUMBER_GROUP.test(compact)) {
      for (const token of compact.split(/\s+/)) {
        const [first, last] = token.split('-');
        if (!last) {
          if (!NUMBER.test(first)) throw new Error('Los números de boleto admiten hasta nueve dígitos.');
          add(first);
          continue;
        }
        for (const number of numericRange(first, last)) add(number);
      }
      continue;
    }
    const letters = LETTER_RANGE.exec(compact);
    if (letters) {
      const start = letterIndex(letters[1]);
      const end = letterIndex(letters[2]);
      const length = rangeLength(start, end);
      for (let offset = 0; offset < length; offset += 1) add(alphabetLabel(start + offset));
      continue;
    }
    if (label.length > MAX_LABEL_LENGTH || !/[\p{L}\p{N}]/u.test(label) || /^[\d\s-]+$/.test(compact)) {
      throw new Error(`Revisa «${label.slice(0, 24)}». Usa un rango válido o un boleto de hasta ${MAX_LABEL_LENGTH} caracteres.`);
    }
    add(label);
  }

  if (unique.size === 1) throw new Error('Agrega al menos dos boletos distintos para el sorteo.');
  return { labels: [...unique.values()], duplicates };
}
