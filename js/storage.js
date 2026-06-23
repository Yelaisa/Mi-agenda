/**
 * Storage — abstracción sobre localStorage.
 * Aísla la capa de persistencia para facilitar migrar a una API REST futura.
 */
const Storage = (() => {
  const KEY = 'calendar_events';

  function getAll() {
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveAll(events) {
    if (!Array.isArray(events)) throw new TypeError('saveAll espera un array');
    localStorage.setItem(KEY, JSON.stringify(events));
  }

  return { getAll, saveAll };
})();

// Compatibilidad Node.js para pruebas con Jest
if (typeof module !== 'undefined' && typeof global !== 'undefined') {
  global.Storage = Storage;
  module.exports = Storage;
}
