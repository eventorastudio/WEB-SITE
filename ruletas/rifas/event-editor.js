import { displayImage, prepareImage } from './event-images.js?v=budget-1';
import { MAX_PRIZES } from './session.js?v=event-1';

function button(text, label, className = 'button button-outline') {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = className;
  element.textContent = text;
  if (label) element.setAttribute('aria-label', label);
  return element;
}

export function installEventEditor(getState, onSave) {
  const dialog = document.querySelector('#event-dialog');
  const form = document.querySelector('#event-form');
  const name = document.querySelector('#event-name');
  const list = document.querySelector('#prize-editor');
  const add = document.querySelector('#add-prize');
  const logo = document.querySelector('#event-logo-editor');
  const message = document.querySelector('#event-feedback');
  const save = document.querySelector('#save-event');
  let draft;
  let awarded;
  let busy = 0;
  let generation = 0;

  function clearImages(node) {
    for (const image of node.querySelectorAll('img')) displayImage(image, null);
  }

  function imageField(title, value, set, isLogo = false) {
    const field = document.createElement('div');
    field.className = 'photo-field';
    const image = document.createElement('img');
    image.alt = '';
    displayImage(image, value);
    const label = document.createElement('label');
    label.className = 'tool-field';
    label.textContent = title;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/avif';
    label.append(input);
    const remove = button('Quitar imagen', `Quitar ${title.toLowerCase()}`, 'text-button');
    remove.hidden = !value;
    field.append(image, label, remove);

    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      const session = generation;
      busy += 1;
      save.disabled = true;
      add.disabled = true;
      input.disabled = true;
      message.dataset.error = 'false';
      message.textContent = 'Preparando imagen…';
      try {
        const prepared = await prepareImage(file, isLogo);
        if (session !== generation) return;
        set(prepared);
        if (field.isConnected) {
          displayImage(image, prepared);
          remove.hidden = false;
        } else renderPrizes();
        const kb = bytes => `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('es-MX')} KB`;
        message.textContent = prepared.size < file.size
          ? `Imagen optimizada. De ${kb(file.size)} a ${kb(prepared.size)}.`
          : `Imagen lista para guardar. ${kb(prepared.size)}.`;
      } catch (error) {
        if (session !== generation) return;
        message.dataset.error = 'true';
        message.textContent = error.message;
      } finally {
        if (session === generation) {
          busy -= 1;
          save.disabled = busy > 0;
          add.disabled = busy > 0 || draft.prizes.length >= MAX_PRIZES;
          input.disabled = false;
          input.value = '';
        }
      }
    });
    remove.addEventListener('click', () => {
      set(null);
      displayImage(image, null);
      remove.hidden = true;
      input.focus();
    });
    return field;
  }

  function renderPrizes(focusId) {
    clearImages(list);
    const nodes = draft.prizes.map((prize, index) => {
      const item = document.createElement('li');
      item.className = 'prize-row';
      const delivered = awarded.has(prize.id);
      const heading = document.createElement('div');
      heading.className = 'prize-row-heading';
      const status = document.createElement('span');
      status.textContent = delivered ? `Premio ${index + 1} · Entregado` : `Premio ${index + 1}`;
      heading.append(status);
      item.append(heading);
      if (delivered) {
        const text = document.createElement('strong');
        text.textContent = prize.name;
        item.append(text);
        return item;
      }

      const label = document.createElement('label');
      label.className = 'tool-field';
      label.textContent = 'Nombre del premio';
      const input = document.createElement('input');
      input.maxLength = 80;
      input.required = true;
      input.value = prize.name;
      input.dataset.prizeId = prize.id;
      input.addEventListener('input', () => { prize.name = input.value; });
      label.append(input);
      item.append(label, imageField(`Foto del premio ${index + 1}`, prize.photo, image => { prize.photo = image; }));

      const actions = document.createElement('div');
      actions.className = 'prize-row-actions';
      for (const [offset, text, ariaLabel] of [[-1, '↑', 'Subir'], [1, '↓', 'Bajar']]) {
        const move = button(text, `${ariaLabel} premio ${index + 1}`, 'button icon-button');
        move.disabled = !draft.prizes[index + offset] || awarded.has(draft.prizes[index + offset].id);
        move.addEventListener('click', () => {
          [draft.prizes[index], draft.prizes[index + offset]] = [draft.prizes[index + offset], draft.prizes[index]];
          renderPrizes(prize.id);
        });
        actions.append(move);
      }
      const remove = button('Quitar', `Quitar premio ${index + 1}`, 'text-button');
      remove.addEventListener('click', () => {
        draft.prizes.splice(index, 1);
        renderPrizes(draft.prizes[index]?.id);
        if (!list.contains(document.activeElement)) add.focus();
      });
      actions.append(remove);
      heading.append(actions);
      return item;
    });
    list.replaceChildren(...nodes);
    add.disabled = busy > 0 || draft.prizes.length >= MAX_PRIZES;
    if (focusId) list.querySelector(`[data-prize-id="${focusId}"]`)?.focus();
  }

  add.addEventListener('click', () => {
    if (draft.prizes.length >= MAX_PRIZES) return;
    const id = crypto.randomUUID();
    draft.prizes.push({ id, name: '', photo: null });
    renderPrizes(id);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (busy) return;
    const missing = draft.prizes.find(prize => !prize.name.trim());
    if (missing) {
      message.dataset.error = 'true';
      message.textContent = 'Escribe el nombre de cada premio.';
      list.querySelector(`[data-prize-id="${missing.id}"]`)?.focus();
      return;
    }
    draft.name = name.value.trim();
    draft.prizes.forEach(prize => { prize.name = prize.name.trim(); });
    onSave(draft);
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    generation += 1;
    clearImages(dialog);
  });
  document.querySelector('#edit-event').addEventListener('click', () => {
    const state = getState();
    busy = 0;
    save.disabled = false;
    name.value = state.event.name;
    draft = structuredClone(state.event);
    awarded = new Set(state.winners.map(draw => draw.prize?.id));
    logo.replaceChildren(imageField('Logo del evento', draft.logo, image => { draft.logo = image; }, true));
    message.textContent = '';
    renderPrizes();
    dialog.showModal();
  });
}
