import { displayImage, prepareImage } from './event-images.js?v=budget-1';
import { MAX_PRIZES } from './session.js?v=prize-show-1';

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
  let submitting = false;
  let generation = 0;
  const editing = new Set();
  let confirming = null;
  const closers = [...dialog.querySelectorAll('[data-close-dialog]')];

  function syncButtons() {
    save.disabled = busy > 0 || submitting;
    add.disabled = busy > 0 || submitting || draft.prizes.length >= MAX_PRIZES;
  }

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
      syncButtons();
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
          syncButtons();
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

  function renderPrizes(focusId = '', focusAction = 'edit') {
    clearImages(list);
    const nodes = draft.prizes.map((prize, index) => {
      const item = document.createElement('li');
      item.className = 'prize-row';
      item.dataset.prizeRow = prize.id;
      const delivered = awarded.has(prize.id);
      const heading = document.createElement('div');
      heading.className = 'prize-row-heading';
      const info = document.createElement('div');
      info.className = 'prize-row-info';
      const title = document.createElement('strong');
      title.textContent = prize.name.trim() || 'Premio sin nombre';
      const status = document.createElement('span');
      status.className = 'prize-state';
      status.textContent = delivered ? 'Entregado' : 'Pendiente';
      info.append(title, status);
      heading.append(info);
      item.append(heading);

      const actions = document.createElement('div');
      actions.className = 'prize-row-actions';
      if (!delivered) {
        for (const [offset, text, ariaLabel] of [[-1, '↑', 'Subir'], [1, '↓', 'Bajar']]) {
          let neighbor = index + offset;
          while (draft.prizes[neighbor] && awarded.has(draft.prizes[neighbor].id)) neighbor += offset;
          const move = button(text, `${ariaLabel} premio ${index + 1}`, 'button icon-button');
          move.disabled = !draft.prizes[neighbor];
          move.addEventListener('click', () => {
            [draft.prizes[index], draft.prizes[neighbor]] = [draft.prizes[neighbor], draft.prizes[index]];
            renderPrizes(prize.id, editing.has(prize.id) ? 'field' : 'edit');
          });
          actions.append(move);
        }
      }
      const expanded = editing.has(prize.id);
      const edit = button(expanded ? 'Listo' : 'Editar', `${expanded ? 'Listo, cerrar edición del' : 'Editar'} premio ${index + 1}`, 'button button-outline prize-edit');
      edit.dataset.action = 'edit';
      edit.setAttribute('aria-expanded', String(expanded));
      edit.addEventListener('click', () => {
        if (expanded) editing.delete(prize.id);
        else editing.add(prize.id);
        confirming = null;
        renderPrizes(prize.id, expanded ? 'edit' : 'field');
      });
      const remove = button('Eliminar', `Eliminar premio ${index + 1}`, 'text-button prize-delete');
      remove.dataset.action = 'remove';
      remove.addEventListener('click', () => {
        confirming = prize.id;
        renderPrizes(prize.id, 'confirm');
      });
      actions.append(edit, remove);
      heading.append(actions);

      if (expanded) {
        const label = document.createElement('label');
        label.className = 'tool-field';
        label.textContent = 'Nombre del premio';
        const input = document.createElement('input');
        input.maxLength = 80;
        input.setAttribute('aria-required', 'true');
        input.value = prize.name;
        input.dataset.action = 'field';
        input.dataset.prizeId = prize.id;
        input.addEventListener('input', () => {
          prize.name = input.value;
          title.textContent = prize.name.trim() || 'Premio sin nombre';
        });
        label.append(input);
        item.append(label, imageField(`Foto del premio ${index + 1}`, prize.photo, image => { prize.photo = image; }));
      }
      if (confirming === prize.id) {
        const confirmation = document.createElement('div');
        confirmation.className = 'prize-confirm';
        const explanation = document.createElement('p');
        explanation.textContent = delivered ? 'Se quitará de la lista de premios. Su resultado quedará en el historial.' : 'Se quitará este premio de la lista del evento.';
        const cancel = button('Conservar', null, 'text-button');
        cancel.addEventListener('click', () => {
          confirming = null;
          renderPrizes(prize.id, 'remove');
        });
        const confirm = button('Confirmar eliminación', null, 'button button-outline prize-delete');
        confirm.dataset.action = 'confirm';
        confirm.addEventListener('click', () => {
          draft.prizes.splice(index, 1);
          editing.delete(prize.id);
          confirming = null;
          renderPrizes(draft.prizes[Math.min(index, draft.prizes.length - 1)]?.id);
          if (!list.contains(document.activeElement)) add.focus();
        });
        confirmation.append(explanation, cancel, confirm);
        item.append(confirmation);
      }
      return item;
    });
    list.replaceChildren(...nodes);
    syncButtons();
    if (focusId) {
      const row = [...list.children].find(item => item.dataset.prizeRow === focusId);
      row?.querySelector(`[data-action="${focusAction}"]`)?.focus();
    }
  }

  add.addEventListener('click', () => {
    if (draft.prizes.length >= MAX_PRIZES) return;
    const id = crypto.randomUUID();
    draft.prizes.push({ id, name: '', photo: null });
    editing.add(id);
    renderPrizes(id, 'field');
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || submitting) return;
    const missing = draft.prizes.find(prize => !prize.name.trim());
    if (missing) {
      message.dataset.error = 'true';
      message.textContent = 'Escribe el nombre de cada premio.';
      editing.add(missing.id);
      renderPrizes(missing.id, 'field');
      return;
    }
    const updated = {
      ...draft,
      name: name.value.trim(),
      prizes: draft.prizes.map(prize => ({ ...prize, name: prize.name.trim() })),
    };
    submitting = true;
    dialog.querySelector('.tools-body').inert = true;
    closers.forEach(control => { control.disabled = true; });
    message.dataset.error = 'false';
    message.textContent = 'Guardando evento…';
    syncButtons();
    try {
      if (await onSave(updated)) dialog.close();
      else {
        message.dataset.error = 'true';
        message.textContent = 'No se pudo guardar el evento. Revisa el estado de guardado, o recarga si se abrió en otra pestaña.';
      }
    } finally {
      submitting = false;
      dialog.querySelector('.tools-body').inert = false;
      closers.forEach(control => { control.disabled = false; });
      syncButtons();
    }
  });
  dialog.addEventListener('cancel', event => { if (submitting) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    generation += 1;
    clearImages(dialog);
  });
  document.querySelector('#edit-event').addEventListener('click', () => {
    const state = getState();
    busy = 0;
    editing.clear();
    confirming = null;
    name.value = state.event.name;
    draft = structuredClone(state.event);
    awarded = new Set(state.winners.map(draw => draw.prize?.id));
    logo.replaceChildren(imageField('Logo del evento', draft.logo, image => { draft.logo = image; }, true));
    message.textContent = '';
    renderPrizes();
    dialog.showModal();
  });
}
