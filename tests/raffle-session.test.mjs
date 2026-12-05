import test from 'node:test';
import assert from 'node:assert/strict';
import { activeEntries, emptySession, nextPrize, participant, recordDraw, selectedIndex, updateEventPrizes } from '../ruletas/rifas/session.js';
import { validateImport } from '../ruletas/rifas/ticket-import.js';

const rows = [
  { number: 1, cells: ['Boleto', 'Nombre'] },
  { number: 2, cells: ['007', 'Ana Sofía'] },
  { number: 3, cells: ['008', 'Ana Sofía'] },
];
const mapping = { code: '0', name: '1', header: true };

test('el importador conserva ceros y un boleto por compra aunque se repita el nombre', () => {
  const entries = validateImport(rows, mapping);
  assert.deepEqual(entries.map(entry => entry.code), ['007', '008']);
  assert.equal(selectedIndex(entries, 'Ana Sofía'), -1);
  assert.equal(selectedIndex(entries, '7'), 0);
  assert.equal(selectedIndex(entries, '008'), 1);
  assert.throws(() => validateImport([...rows, { number: 7, cells: ['007', 'Otro nombre'] }], mapping), /fila 7/);
  assert.throws(() => validateImport([...rows, { number: 12, cells: ['', 'Otro nombre'] }], mapping), /fila 12/);
});

test('las rondas adjudican premios en orden y retiran el folio ganador', () => {
  const session = emptySession();
  session.source.entries = validateImport(rows, mapping);
  session.event = {
    name: 'Evento original',
    logo: null,
    prizes: [{ id: 'p2', name: 'Segundo premio', photo: null }, { id: 'p1', name: 'Premio mayor', photo: null }],
  };
  const first = recordDraw(session, session.source.entries[0], 'g1', 1);
  assert.equal(first.draw.prize.id, 'p2');
  assert.equal(nextPrize(first.snapshot).id, 'p1');
  assert.deepEqual(activeEntries(first.snapshot).map(entry => entry.code), ['008']);
  first.snapshot.event.prizes[0].name = 'Premio renombrado';
  assert.equal(first.draw.prize.name, 'Segundo premio');
  const second = recordDraw(first.snapshot, activeEntries(first.snapshot)[0], 'g2', 2);
  assert.equal(second.draw.round, 2);
  assert.equal(nextPrize(second.snapshot), null);
  assert.throws(() => recordDraw(second.snapshot, participant('010'), 'g3', 3), /todos los premios/);
});

test('el ganador sigue participando cuando se desactiva el retiro de boletos', () => {
  const session = emptySession();
  session.exclude = false;
  session.source.entries = [participant('A'), participant('B')];
  const { snapshot } = recordDraw(session, session.source.entries[0], 'g1', 1);
  assert.deepEqual(activeEntries(snapshot), session.source.entries);
});

test('se puede corregir o quitar un premio entregado conservando su resultado', () => {
  const initial = emptySession();
  initial.source.entries = [participant('A'), participant('B')];
  initial.event.prizes = [
    { id: 'p1', name: 'Audífonos', photo: null },
    { id: 'p2', name: 'Cena', photo: null },
  ];
  const { snapshot } = recordDraw(initial, initial.source.entries[0], 'g1', 321);
  const corrected = updateEventPrizes(snapshot, {
    ...snapshot.event,
    prizes: [{ ...snapshot.event.prizes[0], name: 'Audífonos inalámbricos' }, snapshot.event.prizes[1]],
  });
  assert.equal(corrected.winners[0].prize.name, 'Audífonos inalámbricos');
  assert.equal(snapshot.winners[0].prize.name, 'Audífonos');
  const removed = updateEventPrizes(corrected, { ...corrected.event, prizes: [corrected.event.prizes[1]] });
  assert.equal(removed.event.prizes.length, 1);
  assert.equal(removed.winners[0].prize.name, 'Audífonos inalámbricos');
  assert.equal(removed.winners[0].winner.id, 'A');
  assert.equal(removed.winners[0].timestamp, 321);
  assert.equal(nextPrize(removed).name, 'Cena');
  assert.deepEqual(activeEntries(removed).map(entry => entry.id), ['B']);
});
