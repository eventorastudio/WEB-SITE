import { normalizeLabel, ticketKey } from './tickets.js?v=participants-1';

export const MAX_PARTICIPANTS = 1000;
export const MAX_PRIZES = 30;

export function emptySession() {
  return {
    version: 1,
    opened: false,
    theme: 'classic',
    chosen: null,
    exclude: true,
    sound: true,
    event: { name: '', logo: null, prizes: [] },
    source: { kind: 'manual', file: '', entries: [] },
    draft: '',
    pendingEdits: false,
    winners: [],
  };
}

export function participant(code, name = '') {
  return { id: normalizeLabel(code).toLocaleUpperCase('es-MX'), code, name, label: name || code };
}

export function activeEntries(session) {
  const retired = new Set(session.winners.filter(draw => draw.exclude).map(draw => draw.winner.id));
  return session.source.entries.filter(entry => !retired.has(entry.id));
}

export function nextPrize(session) {
  const awarded = new Set(session.winners.map(draw => draw.prize?.id));
  return session.event.prizes.find(prize => !awarded.has(prize.id)) ?? null;
}

export function updateEventPrizes(session, event) {
  const prizesById = new Map(event.prizes.map(prize => [prize.id, prize]));
  const winners = session.winners.map(draw => {
    const updated = prizesById.get(draw.prize?.id);
    if (!updated || (updated.name === draw.prize.name && updated.photo === draw.prize.photo)) return draw;
    return { ...draw, prize: { ...updated } };
  });
  return { ...session, event, winners };
}

export function selectedIndex(entries, planned) {
  if (planned === null) return -1;
  const exact = participant(planned).id;
  const index = entries.findIndex(entry => entry.id === exact);
  if (index >= 0) return index;
  const key = ticketKey(planned);
  const matches = entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => ticketKey(entry.code) === key || (entry.name && ticketKey(entry.name) === key));
  return matches.length === 1 ? matches[0].index : -1;
}

export function recordDraw(session, winner, id, timestamp) {
  const prize = nextPrize(session);
  if (session.event.prizes.length && !prize) throw new Error('Ya entregaste todos los premios.');
  const draw = {
    id,
    round: session.winners.length + 1,
    theme: session.theme,
    timestamp,
    winner,
    exclude: session.exclude,
    event: { name: session.event.name, logo: session.event.logo },
    prize: prize ? { ...prize } : null,
  };
  return { draw, snapshot: { ...session, winners: [...session.winners, draw] } };
}

export function openRaffleStore() {
  const database = new Promise((resolve, reject) => {
    const request = indexedDB.open('eventora-raffle', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('sessions');
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Cierra las otras pestañas de la ruleta para recuperar la sesión.'));
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
  let revision = 0;

  async function load() {
    const db = await database;
    return new Promise((resolve, reject) => {
      const request = db.transaction('sessions').objectStore('sessions').get('active');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const stored = request.result;
        revision = stored?.revision ?? 0;
        if (stored && stored.snapshot?.version !== 1) {
          reject(new Error('Esta sesión requiere una versión más reciente de la ruleta.'));
          return;
        }
        resolve(stored?.snapshot ?? emptySession());
      };
    });
  }

  async function save(snapshot) {
    const db = await database;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sessions', 'readwrite');
      const store = transaction.objectStore('sessions');
      const current = store.get('active');
      let conflict = false;
      current.onsuccess = () => {
        conflict = (current.result?.revision ?? 0) !== revision;
        if (conflict) transaction.abort();
        else store.put({ revision: revision + 1, snapshot }, 'active');
      };
      transaction.oncomplete = () => {
        revision += 1;
        resolve();
      };
      transaction.onabort = () => {
        reject(conflict
          ? Object.assign(new Error('La sesión cambió en otra pestaña. Recarga para continuar.'), { conflict: true })
          : transaction.error ?? new Error('El navegador no pudo guardar esta sesión.'));
      };
    });
  }

  return { load, save };
}
