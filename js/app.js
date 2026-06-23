/**
 * App — inicializador y orquestador principal.
 * Une Calendar, TaskManager y UI.
 */
(function init() {
  /* ================================================================
     INICIALIZACIÓN DEL CALENDARIO
     ================================================================ */

  Calendar.init({
    onDayClick(dateStr, events) {
      UI.showDayDetail(dateStr, events);
    },
    onEventClick(ev) {
      UI.openModal(ev);
    },
    onSlotClick(dateStr, timeStr) {
      UI.openModal(null, dateStr, timeStr);
    },
  });

  Calendar.render();

  /* ================================================================
     NAVEGACIÓN
     ================================================================ */

  document.getElementById('btnPrev').addEventListener('click', () => Calendar.prev());
  document.getElementById('btnNext').addEventListener('click', () => Calendar.next());
  document.getElementById('btnToday').addEventListener('click', () => {
    Calendar.goToday();
    UI.hideDayDetail();
  });

  /* ================================================================
     CAMBIO DE VISTA
     ================================================================ */

  document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn[data-view]').forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      Calendar.setView(btn.dataset.view);
    });
  });

  /* ================================================================
     MODAL: APERTURA
     ================================================================ */

  document.getElementById('btnAddEvent').addEventListener('click', () => {
    UI.openModal();
  });

  document.getElementById('btnAddFromDetail').addEventListener('click', () => {
    const dateStr = document.getElementById('btnAddFromDetail').dataset.date || null;
    UI.openModal(null, dateStr);
  });

  /* ================================================================
     MODAL: CIERRE
     ================================================================ */

  document.getElementById('modalClose').addEventListener('click', UI.closeModal);
  document.getElementById('btnCancelEvent').addEventListener('click', UI.closeModal);

  document.getElementById('modalOverlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) UI.closeModal();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') UI.closeModal();
  });

  /* ================================================================
     MODAL: GUARDAR
     ================================================================ */

  document.getElementById('eventForm').addEventListener('submit', e => {
    e.preventDefault();
    const data = UI.getFormData();
    const result = data.id
      ? TaskManager.update(data.id, data)
      : TaskManager.create(data);

    if (!result.ok) {
      UI.showValidationErrors(result.errors);
      return;
    }

    UI.closeModal();
    UI.toast(data.id ? '✨ Evento actualizado' : '✨ Evento creado');
    Calendar.render();

    // Refrescar panel si está abierto
    const panel = document.getElementById('dayDetail');
    if (!panel.hidden) {
      const dayEvents = TaskManager.getByDate(result.event.date);
      UI.showDayDetail(result.event.date, dayEvents);
    }
  });

  /* ================================================================
     MODAL: ELIMINAR
     ================================================================ */

  document.getElementById('btnDeleteEvent').addEventListener('click', () => {
    const id = document.getElementById('fieldId').value;
    if (!id) return;

    if (!confirm('¿Deseas eliminar este evento? Esta acción no se puede deshacer.')) return;

    TaskManager.remove(id);
    UI.closeModal();
    UI.toast('Evento eliminado', 'warning');
    Calendar.render();
    UI.hideDayDetail();
  });

  /* ================================================================
     PANEL DE DETALLE: CIERRE
     ================================================================ */

  document.getElementById('btnCloseDetail').addEventListener('click', UI.hideDayDetail);

  /* ================================================================
     BÚSQUEDA
     ================================================================ */

  let searchTimer;
  document.getElementById('searchInput').addEventListener('input', e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => UI.renderSearchResults(e.target.value), 280);
  });

  document.getElementById('searchInput').addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.target.value = '';
      Calendar.render();
    }
  });

  /* ================================================================
     RECORDATORIOS (polling frontend, cada 30s)
     ================================================================ */

  function checkReminders() {
    TaskManager.getDueReminders().forEach(ev => {
      UI.toast(`⏰ Recordatorio: ${ev.title}`, 'warning');
      TaskManager.markReminderSent(ev.id);
    });
  }

  checkReminders();
  setInterval(checkReminders, 30_000);
})();
