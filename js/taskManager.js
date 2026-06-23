/**
 * TaskManager — lógica de negocio: CRUD, validación y reglas de estado.
 * Depende de Storage (cargado antes en el navegador; inyectado vía global en tests).
 */
const TaskManager = (() => {
  const VALID_TYPES     = ['tarea', 'clase', 'cita', 'reunion'];
  const VALID_STATUSES  = ['pendiente', 'en-progreso', 'completado'];
  const VALID_REMINDERS = new Set([0, 5, 10, 15, 30, 60]);

  /* ------------------------------------------------------------------ */
  /* HELPERS INTERNOS                                                     */
  /* ------------------------------------------------------------------ */

  function generateId() {
    return `ev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Valida los datos de un evento.
   * @returns {string[]} Array de mensajes de error; vacío si todo es válido.
   */
  function validate(data) {
    const errors = [];

    if (!data.title || !String(data.title).trim()) {
      errors.push('El título es obligatorio.');
    } else if (String(data.title).trim().length > 100) {
      errors.push('El título no puede superar 100 caracteres.');
    }

    if (!data.date) {
      errors.push('La fecha es obligatoria.');
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
      errors.push('Formato de fecha inválido (esperado YYYY-MM-DD).');
    }

    if (!VALID_TYPES.includes(data.type)) {
      errors.push(`Tipo inválido: "${data.type}". Valores permitidos: ${VALID_TYPES.join(', ')}.`);
    }

    if (!VALID_STATUSES.includes(data.status)) {
      errors.push(`Estado inválido: "${data.status}". Valores permitidos: ${VALID_STATUSES.join(', ')}.`);
    }

    if (!VALID_REMINDERS.has(Number(data.reminder))) {
      errors.push('Tiempo de recordatorio inválido.');
    }

    if (data.startTime && data.endTime && data.startTime >= data.endTime) {
      errors.push('La hora de fin debe ser posterior a la hora de inicio.');
    }

    return errors;
  }

  /* ------------------------------------------------------------------ */
  /* CRUD                                                                 */
  /* ------------------------------------------------------------------ */

  /**
   * Crea un nuevo evento.
   * @returns {{ ok: boolean, event?: object, errors?: string[] }}
   */
  function create(data) {
    const errors = validate(data);
    if (errors.length) return { ok: false, errors };

    const events = Storage.getAll();
    const now    = new Date().toISOString();
    const event  = {
      id:           generateId(),
      title:        String(data.title).trim(),
      description:  data.description ? String(data.description).trim() : '',
      date:         data.date,
      startTime:    data.startTime  || '',
      endTime:      data.endTime    || '',
      type:         data.type,
      status:       data.status,
      reminder:     Number(data.reminder),
      reminderSent: false,
      createdAt:    now,
      updatedAt:    now,
    };

    events.push(event);
    Storage.saveAll(events);
    return { ok: true, event };
  }

  /**
   * Actualiza un evento existente por ID.
   * @returns {{ ok: boolean, event?: object, errors?: string[] }}
   */
  function update(id, data) {
    const errors = validate(data);
    if (errors.length) return { ok: false, errors };

    const events = Storage.getAll();
    const idx    = events.findIndex(e => e.id === id);
    if (idx === -1) return { ok: false, errors: ['Evento no encontrado.'] };

    events[idx] = {
      ...events[idx],
      title:       String(data.title).trim(),
      description: data.description ? String(data.description).trim() : '',
      date:        data.date,
      startTime:   data.startTime || '',
      endTime:     data.endTime   || '',
      type:        data.type,
      status:      data.status,
      reminder:    Number(data.reminder),
      updatedAt:   new Date().toISOString(),
    };

    Storage.saveAll(events);
    return { ok: true, event: events[idx] };
  }

  /**
   * Elimina un evento por ID.
   * @returns {{ ok: boolean }}
   */
  function remove(id) {
    Storage.saveAll(Storage.getAll().filter(e => e.id !== id));
    return { ok: true };
  }

  /* ------------------------------------------------------------------ */
  /* CONSULTAS                                                            */
  /* ------------------------------------------------------------------ */

  /** Retorna todos los eventos de una fecha ISO (YYYY-MM-DD). */
  function getByDate(dateStr) {
    return Storage.getAll().filter(e => e.date === dateStr);
  }

  /** Retorna todos los eventos de un mes (0-indexed). */
  function getByMonth(year, month) {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    return Storage.getAll().filter(e => e.date.startsWith(prefix));
  }

  /**
   * Búsqueda case-insensitive en título y descripción.
   * Retorna [] para query vacía.
   */
  function search(query) {
    if (!query || !query.trim()) return [];
    const q = query.trim().toLowerCase();
    return Storage.getAll().filter(e =>
      e.title.toLowerCase().includes(q) ||
      e.description.toLowerCase().includes(q)
    );
  }

  /* ------------------------------------------------------------------ */
  /* REGLAS DE ESTADO                                                     */
  /* ------------------------------------------------------------------ */

  /**
   * Devuelve true si el evento ya pasó y no fue completado.
   */
  function isOverdue(event) {
    if (event.status === 'completado') return false;
    const now        = Date.now();
    const dateStr    = event.endTime
      ? `${event.date}T${event.endTime}`
      : `${event.date}T23:59:59`;
    return new Date(dateStr).getTime() < now;
  }

  /* ------------------------------------------------------------------ */
  /* RECORDATORIOS                                                        */
  /* ------------------------------------------------------------------ */

  /**
   * Retorna los eventos cuyo recordatorio debe dispararse en este instante.
   * Rango de disparo: [alertTime, eventStart).
   */
  function getDueReminders() {
    const now = Date.now();
    return Storage.getAll().filter(event => {
      if (event.reminder === 0)     return false;
      if (event.reminderSent)       return false;
      if (event.status === 'completado') return false;
      if (!event.startTime)         return false;

      const eventMs = new Date(`${event.date}T${event.startTime}`).getTime();
      const alertMs = eventMs - event.reminder * 60 * 1000;
      return now >= alertMs && now < eventMs;
    });
  }

  /** Marca un recordatorio como enviado para no repetirlo. */
  function markReminderSent(id) {
    const events = Storage.getAll();
    const ev     = events.find(e => e.id === id);
    if (ev) {
      ev.reminderSent = true;
      Storage.saveAll(events);
    }
  }

  /* ------------------------------------------------------------------ */

  return {
    create,
    update,
    remove,
    getByDate,
    getByMonth,
    search,
    isOverdue,
    getDueReminders,
    markReminderSent,
    validate, // expuesto para tests
  };
})();

// Compatibilidad Node.js para pruebas con Jest
if (typeof module !== 'undefined' && typeof global !== 'undefined') {
  global.TaskManager = TaskManager;
  module.exports = TaskManager;
}
