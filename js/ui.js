/**
 * UI — manipulación del DOM: modal CRUD, panel de detalle, búsqueda y toasts.
 */
const UI = (() => {
  const MONTHS_ES = ['enero','febrero','marzo','abril','mayo','junio',
                     'julio','agosto','septiembre','octubre','noviembre','diciembre'];

  /* ================================================================
     TOASTS
     ================================================================ */

  function toast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = `toast toast--${type}`;
    const icons = { success: '✓', error: '✕', warning: '⚠' };
    t.innerHTML = `<span>${icons[type] ?? '✓'}</span><span>${message}</span>`;
    container.appendChild(t);

    setTimeout(() => {
      t.style.opacity   = '0';
      t.style.transform = 'translateY(12px)';
    }, 2800);
    setTimeout(() => t.remove(), 3200);
  }

  /* ================================================================
     MODAL
     ================================================================ */

  function openModal(eventData = null, defaultDate = null, defaultTime = null) {
    const overlay = document.getElementById('modalOverlay');
    overlay.removeAttribute('hidden');

    const modalTitle = document.getElementById('modalTitle');
    const btnDelete  = document.getElementById('btnDeleteEvent');

    // Limpiar estado previo
    document.getElementById('eventForm').reset();
    clearValidationErrors();

    if (eventData) {
      modalTitle.textContent = 'Editar evento';
      btnDelete.removeAttribute('hidden');

      document.getElementById('fieldId').value       = eventData.id;
      document.getElementById('fieldTitle').value    = eventData.title;
      document.getElementById('fieldDesc').value     = eventData.description;
      document.getElementById('fieldDate').value     = eventData.date;
      document.getElementById('fieldStart').value    = eventData.startTime;
      document.getElementById('fieldEnd').value      = eventData.endTime;
      document.getElementById('fieldType').value     = eventData.type;
      document.getElementById('fieldStatus').value   = eventData.status;
      document.getElementById('fieldReminder').value = String(eventData.reminder);
    } else {
      modalTitle.textContent = 'Nuevo evento';
      btnDelete.setAttribute('hidden', '');
      document.getElementById('fieldId').value = '';

      if (defaultDate) document.getElementById('fieldDate').value  = defaultDate;
      if (defaultTime) document.getElementById('fieldStart').value = defaultTime;
    }

    // Focus para accesibilidad
    requestAnimationFrame(() => document.getElementById('fieldTitle').focus());
  }

  function closeModal() {
    document.getElementById('modalOverlay').setAttribute('hidden', '');
    clearValidationErrors();
  }

  function getFormData() {
    return {
      id:          document.getElementById('fieldId').value,
      title:       document.getElementById('fieldTitle').value,
      description: document.getElementById('fieldDesc').value,
      date:        document.getElementById('fieldDate').value,
      startTime:   document.getElementById('fieldStart').value,
      endTime:     document.getElementById('fieldEnd').value,
      type:        document.getElementById('fieldType').value,
      status:      document.getElementById('fieldStatus').value,
      reminder:    document.getElementById('fieldReminder').value,
    };
  }

  function clearValidationErrors() {
    document.getElementById('eventForm').querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
    document.getElementById('eventForm').querySelectorAll('.form-error').forEach(el => el.remove());
  }

  function showValidationErrors(errors) {
    clearValidationErrors();
    const actionsEl = document.getElementById('eventForm').querySelector('.form-actions');
    errors.forEach(msg => {
      const p = document.createElement('p');
      p.className = 'form-error';
      p.textContent = msg;
      actionsEl.before(p);
    });
    // Marcar primer campo inválido
    if (errors.some(e => /título/i.test(e)))  markInvalid('fieldTitle');
    if (errors.some(e => /fecha/i.test(e)))   markInvalid('fieldDate');
    if (errors.some(e => /fin/i.test(e)))     markInvalid('fieldEnd');
  }

  function markInvalid(fieldId) {
    const el = document.getElementById(fieldId);
    if (el) el.classList.add('invalid');
  }

  /* ================================================================
     PANEL DE DETALLE DEL DÍA
     ================================================================ */

  function showDayDetail(dateStr, events) {
    const panel   = document.getElementById('dayDetail');
    const titleEl = document.getElementById('dayDetailTitle');
    const listEl  = document.getElementById('dayDetailList');

    const [y, m, d] = dateStr.split('-').map(Number);
    titleEl.textContent = `${d} de ${MONTHS_ES[m - 1]}`;

    listEl.innerHTML = '';

    if (events.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.innerHTML = `
        <div class="empty-state__icon">🌸</div>
        <div class="empty-state__title">Sin eventos</div>
        <div class="empty-state__text">Haz clic en "+ Agregar evento" para crear uno.</div>`;
      listEl.appendChild(empty);
    } else {
      const sorted = [...events].sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
      sorted.forEach(ev => {
        const li = document.createElement('li');
        li.innerHTML = buildEventCardHTML(ev);
        li.querySelector('.event-card').addEventListener('click', () => openModal(ev));
        listEl.appendChild(li);
      });
    }

    // Guardar la fecha activa para el botón "Agregar evento"
    const btnAdd = document.getElementById('btnAddFromDetail');
    btnAdd.dataset.date = dateStr;

    panel.removeAttribute('hidden');
  }

  function hideDayDetail() {
    document.getElementById('dayDetail').setAttribute('hidden', '');
  }

  function buildEventCardHTML(ev) {
    const overdue     = TaskManager.isOverdue(ev);
    const statusKey   = overdue ? 'atrasado' : ev.status;
    const statusLabel = overdue ? 'Atrasado' :
      { pendiente: 'Pendiente', 'en-progreso': 'En Progreso', completado: 'Completado' }[ev.status] ?? ev.status;
    const typeLabel   = { tarea: '📋', clase: '📚', cita: '🏥', reunion: '👥' }[ev.type] ?? '';
    const timeStr     = ev.startTime
      ? `⏰ ${ev.startTime}${ev.endTime ? ' – ' + ev.endTime : ''}`
      : '';

    return `<div class="event-card event-card--${ev.type}" tabindex="0" role="button" aria-label="Editar: ${escHTML(ev.title)}">
      <div class="event-card__header">
        <div class="event-card__title">${typeLabel} ${escHTML(ev.title)}</div>
        <span class="badge badge--${statusKey}">${statusLabel}</span>
      </div>
      ${timeStr ? `<div class="event-card__time">${timeStr}</div>` : ''}
      ${ev.description ? `<div class="event-card__desc">${escHTML(ev.description)}</div>` : ''}
    </div>`;
  }

  /* ================================================================
     BÚSQUEDA
     ================================================================ */

  function renderSearchResults(query) {
    if (!query.trim()) {
      Calendar.render();
      return;
    }

    const results   = TaskManager.search(query);
    const container = document.getElementById('calView');

    if (results.length === 0) {
      container.innerHTML = `<div class="empty-state">
        <div class="empty-state__icon">🔍</div>
        <div class="empty-state__title">Sin resultados</div>
        <div class="empty-state__text">No se encontraron eventos para "${escHTML(query)}".</div>
      </div>`;
      return;
    }

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:var(--sp-3)';

    const meta = document.createElement('p');
    meta.style.cssText = 'font-size:var(--fs-sm);color:var(--color-text-muted)';
    meta.innerHTML = `${results.length} resultado${results.length !== 1 ? 's' : ''} para "<strong>${escHTML(query)}</strong>"`;
    wrap.appendChild(meta);

    results.forEach(ev => {
      const li = document.createElement('div');
      li.innerHTML = buildEventCardHTML(ev);
      li.querySelector('.event-card').addEventListener('click', () => openModal(ev));
      wrap.appendChild(li);
    });

    container.innerHTML = '';
    container.appendChild(wrap);
  }

  /* ================================================================
     UTILIDADES
     ================================================================ */

  function escHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ================================================================ */

  return {
    toast,
    openModal,
    closeModal,
    getFormData,
    showValidationErrors,
    clearValidationErrors,
    showDayDetail,
    hideDayDetail,
    renderSearchResults,
  };
})();

// Compatibilidad Node.js para pruebas con Jest
if (typeof module !== 'undefined' && typeof global !== 'undefined') {
  global.UI = UI;
  module.exports = UI;
}
