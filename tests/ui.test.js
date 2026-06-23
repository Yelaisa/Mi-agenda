/**
 * @vitest-environment jsdom
 *
 * Tests de ui.js — manipulación del DOM: modal, panel de detalle, búsqueda, toasts.
 * Usa @testing-library/dom para consultar el DOM como lo haría un usuario real.
 */
const { screen, within } = require('@testing-library/dom');

// ---- Mocks de dependencias globales antes de cargar ui.js ----
global.TaskManager = {
  search:    vi.fn().mockReturnValue([]),
  isOverdue: vi.fn().mockReturnValue(false),
};
global.Calendar = {
  render: vi.fn(),
};

// ---- HTML mínimo que ui.js necesita ----
const BASE_HTML = `
  <div id="modalOverlay" hidden>
    <div class="modal">
      <header class="modal__header">
        <h2 id="modalTitle"></h2>
        <button id="modalClose">×</button>
      </header>
      <form id="eventForm">
        <input type="hidden"  id="fieldId"       />
        <input type="text"    id="fieldTitle"     />
        <textarea             id="fieldDesc"      ></textarea>
        <input type="date"    id="fieldDate"      />
        <input type="time"    id="fieldStart"     />
        <input type="time"    id="fieldEnd"       />
        <select id="fieldType">
          <option value="tarea">Tarea</option>
          <option value="clase">Clase</option>
          <option value="cita">Cita</option>
          <option value="reunion">Reunión</option>
        </select>
        <select id="fieldStatus">
          <option value="pendiente">Pendiente</option>
          <option value="en-progreso">En Progreso</option>
          <option value="completado">Completado</option>
        </select>
        <select id="fieldReminder">
          <option value="0">Sin recordatorio</option>
          <option value="5">5 min</option>
          <option value="10">10 min</option>
          <option value="15">15 min</option>
          <option value="30">30 min</option>
          <option value="60">1 hora</option>
        </select>
        <div class="form-actions">
          <button type="button" id="btnDeleteEvent" hidden>Eliminar</button>
          <button type="button" id="btnCancelEvent">Cancelar</button>
          <button type="submit">Guardar</button>
        </div>
      </form>
    </div>
  </div>

  <aside id="dayDetail" hidden>
    <button id="btnCloseDetail">×</button>
    <h2 id="dayDetailTitle"></h2>
    <ul id="dayDetailList"></ul>
    <button id="btnAddFromDetail">+ Agregar</button>
  </aside>

  <section id="calView"></section>
  <div id="toastContainer"></div>
`;

// Carga ui.js una vez (módulo cacheado — los getElementById se evalúan en tiempo de llamada)
require('../js/ui.js');
const UI = global.UI;

beforeEach(() => {
  document.body.innerHTML = BASE_HTML;
  vi.clearAllMocks();
  global.TaskManager.search.mockReturnValue([]);
  global.TaskManager.isOverdue.mockReturnValue(false);
});

/* ================================================================
   MODAL — modo crear
   ================================================================ */
describe('openModal — modo crear', () => {
  test('muestra el título "Nuevo evento"', () => {
    UI.openModal();
    expect(document.getElementById('modalTitle').textContent).toBe('Nuevo evento');
  });

  test('el overlay pierde el atributo hidden', () => {
    UI.openModal();
    expect(document.getElementById('modalOverlay')).not.toHaveAttribute('hidden');
  });

  test('el botón Eliminar permanece oculto', () => {
    UI.openModal();
    expect(document.getElementById('btnDeleteEvent')).toHaveAttribute('hidden');
  });

  test('pre-rellena la fecha si se pasa defaultDate', () => {
    UI.openModal(null, '2026-09-15');
    expect(document.getElementById('fieldDate').value).toBe('2026-09-15');
  });

  test('pre-rellena la hora si se pasa defaultTime', () => {
    UI.openModal(null, '2026-09-15', '14:30');
    expect(document.getElementById('fieldStart').value).toBe('14:30');
  });

  test('el campo ID queda vacío en modo crear', () => {
    UI.openModal();
    expect(document.getElementById('fieldId').value).toBe('');
  });
});

/* ================================================================
   MODAL — modo editar
   ================================================================ */
const SAMPLE_EVENT = {
  id:          'ev_test_1',
  title:       'Clase de pilates',
  description: 'Sala B, planta 2',
  date:        '2026-07-10',
  startTime:   '08:00',
  endTime:     '09:00',
  type:        'clase',
  status:      'en-progreso',
  reminder:    15,
};

describe('openModal — modo editar', () => {
  beforeEach(() => UI.openModal(SAMPLE_EVENT));

  test('muestra el título "Editar evento"', () => {
    expect(document.getElementById('modalTitle').textContent).toBe('Editar evento');
  });

  test('inyecta el ID oculto correctamente', () => {
    expect(document.getElementById('fieldId').value).toBe('ev_test_1');
  });

  test('rellena el título', () => {
    expect(document.getElementById('fieldTitle').value).toBe('Clase de pilates');
  });

  test('rellena la descripción', () => {
    expect(document.getElementById('fieldDesc').value).toBe('Sala B, planta 2');
  });

  test('rellena la fecha', () => {
    expect(document.getElementById('fieldDate').value).toBe('2026-07-10');
  });

  test('rellena hora inicio y fin', () => {
    expect(document.getElementById('fieldStart').value).toBe('08:00');
    expect(document.getElementById('fieldEnd').value).toBe('09:00');
  });

  test('selecciona el tipo correcto', () => {
    expect(document.getElementById('fieldType').value).toBe('clase');
  });

  test('selecciona el estado correcto', () => {
    expect(document.getElementById('fieldStatus').value).toBe('en-progreso');
  });

  test('selecciona el recordatorio correcto', () => {
    expect(document.getElementById('fieldReminder').value).toBe('15');
  });

  test('el botón Eliminar es visible', () => {
    expect(document.getElementById('btnDeleteEvent')).not.toHaveAttribute('hidden');
  });
});

/* ================================================================
   MODAL — cierre
   ================================================================ */
describe('closeModal', () => {
  test('agrega el atributo hidden al overlay', () => {
    UI.openModal();
    UI.closeModal();
    expect(document.getElementById('modalOverlay')).toHaveAttribute('hidden');
  });

  test('limpia los mensajes de error al cerrar', () => {
    UI.openModal();
    UI.showValidationErrors(['Error de prueba']);
    UI.closeModal();
    expect(document.querySelectorAll('.form-error')).toHaveLength(0);
  });
});

/* ================================================================
   getFormData — lectura del formulario
   ================================================================ */
describe('getFormData', () => {
  test('lee todos los campos del formulario correctamente', () => {
    document.getElementById('fieldId').value       = 'ev_123';
    document.getElementById('fieldTitle').value    = 'Reunión';
    document.getElementById('fieldDesc').value     = 'Descripción';
    document.getElementById('fieldDate').value     = '2026-08-01';
    document.getElementById('fieldStart').value    = '11:00';
    document.getElementById('fieldEnd').value      = '12:00';
    document.getElementById('fieldType').value     = 'reunion';
    document.getElementById('fieldStatus').value   = 'completado';
    document.getElementById('fieldReminder').value = '30';

    const data = UI.getFormData();

    expect(data.id).toBe('ev_123');
    expect(data.title).toBe('Reunión');
    expect(data.description).toBe('Descripción');
    expect(data.date).toBe('2026-08-01');
    expect(data.startTime).toBe('11:00');
    expect(data.endTime).toBe('12:00');
    expect(data.type).toBe('reunion');
    expect(data.status).toBe('completado');
    expect(data.reminder).toBe('30');
  });
});

/* ================================================================
   Errores de validación
   ================================================================ */
describe('showValidationErrors / clearValidationErrors', () => {
  beforeEach(() => UI.openModal());

  test('crea un elemento .form-error por cada mensaje', () => {
    UI.showValidationErrors(['Título requerido.', 'Fecha inválida.']);
    expect(document.querySelectorAll('.form-error')).toHaveLength(2);
  });

  test('el texto del error aparece en el DOM', () => {
    UI.showValidationErrors(['El título es obligatorio.']);
    expect(document.querySelector('.form-error').textContent)
      .toContain('El título es obligatorio.');
  });

  test('clearValidationErrors elimina los mensajes previos', () => {
    UI.showValidationErrors(['Error A', 'Error B']);
    UI.clearValidationErrors();
    expect(document.querySelectorAll('.form-error')).toHaveLength(0);
  });

  test('showValidationErrors limpia errores previos antes de mostrar los nuevos', () => {
    UI.showValidationErrors(['Error viejo']);
    UI.showValidationErrors(['Error nuevo']);
    expect(document.querySelectorAll('.form-error')).toHaveLength(1);
    expect(document.querySelector('.form-error').textContent).toContain('Error nuevo');
  });
});

/* ================================================================
   Panel de detalle del día
   ================================================================ */
describe('showDayDetail', () => {
  test('quita hidden del panel', () => {
    UI.showDayDetail('2026-07-04', []);
    expect(document.getElementById('dayDetail')).not.toHaveAttribute('hidden');
  });

  test('muestra el día y mes en el título', () => {
    UI.showDayDetail('2026-07-04', []);
    expect(document.getElementById('dayDetailTitle').textContent).toBe('4 de julio');
  });

  test('estado vacío muestra el empty-state', () => {
    UI.showDayDetail('2026-07-04', []);
    expect(document.querySelector('.empty-state')).not.toBeNull();
  });

  test('con eventos renderiza una card por evento', () => {
    const events = [
      { ...SAMPLE_EVENT, id: '1', title: 'Evento A', startTime: '09:00' },
      { ...SAMPLE_EVENT, id: '2', title: 'Evento B', startTime: '14:00' },
    ];
    UI.showDayDetail('2026-07-10', events);
    const cards = document.querySelectorAll('.event-card');
    expect(cards).toHaveLength(2);
  });

  test('ordena los eventos por hora de inicio', () => {
    const events = [
      { ...SAMPLE_EVENT, id: '1', title: 'Tarde',  startTime: '15:00' },
      { ...SAMPLE_EVENT, id: '2', title: 'Mañana', startTime: '09:00' },
    ];
    UI.showDayDetail('2026-07-10', events);
    const titles = [...document.querySelectorAll('.event-card__title')]
      .map(el => el.textContent.trim());
    expect(titles[0]).toContain('Mañana');
    expect(titles[1]).toContain('Tarde');
  });

  test('guarda la fecha en el botón "Agregar evento"', () => {
    UI.showDayDetail('2026-07-04', []);
    expect(document.getElementById('btnAddFromDetail').dataset.date).toBe('2026-07-04');
  });
});

describe('hideDayDetail', () => {
  test('agrega hidden al panel', () => {
    UI.showDayDetail('2026-07-04', []);
    UI.hideDayDetail();
    expect(document.getElementById('dayDetail')).toHaveAttribute('hidden');
  });
});

/* ================================================================
   Toasts
   ================================================================ */
describe('toast', () => {
  test('crea un elemento .toast en el contenedor', () => {
    UI.toast('Guardado correctamente');
    expect(document.querySelector('.toast')).not.toBeNull();
  });

  test('aplica la clase correcta según el tipo', () => {
    UI.toast('Error crítico', 'error');
    expect(document.querySelector('.toast')).toHaveClass('toast--error');
  });

  test('tipo warning aplica toast--warning', () => {
    UI.toast('Atención', 'warning');
    expect(document.querySelector('.toast')).toHaveClass('toast--warning');
  });

  test('tipo success (default) aplica toast--success', () => {
    UI.toast('Éxito');
    expect(document.querySelector('.toast')).toHaveClass('toast--success');
  });

  test('el mensaje aparece en el texto del toast', () => {
    UI.toast('Evento creado ✨');
    expect(document.querySelector('.toast').textContent).toContain('Evento creado ✨');
  });

  test('múltiples toasts se apilan en el contenedor', () => {
    UI.toast('Toast 1');
    UI.toast('Toast 2');
    expect(document.querySelectorAll('.toast')).toHaveLength(2);
  });
});

/* ================================================================
   Búsqueda
   ================================================================ */
describe('renderSearchResults', () => {
  test('query vacía llama a Calendar.render()', () => {
    UI.renderSearchResults('');
    expect(global.Calendar.render).toHaveBeenCalledTimes(1);
  });

  test('query con resultados vacíos muestra empty-state', () => {
    global.TaskManager.search.mockReturnValue([]);
    UI.renderSearchResults('xyz');
    expect(document.querySelector('.empty-state')).not.toBeNull();
  });

  test('con resultados renderiza una card por resultado', () => {
    global.TaskManager.search.mockReturnValue([
      { ...SAMPLE_EVENT, id: '1', title: 'Yoga' },
      { ...SAMPLE_EVENT, id: '2', title: 'Pilates' },
    ]);
    UI.renderSearchResults('yoga');
    expect(document.querySelectorAll('.event-card')).toHaveLength(2);
  });

  test('muestra el número de resultados encontrados', () => {
    global.TaskManager.search.mockReturnValue([{ ...SAMPLE_EVENT, id: '1' }]);
    UI.renderSearchResults('clase');
    expect(document.getElementById('calView').textContent).toContain('1 resultado');
  });

  test('pluraliza correctamente para múltiples resultados', () => {
    global.TaskManager.search.mockReturnValue([
      { ...SAMPLE_EVENT, id: '1' },
      { ...SAMPLE_EVENT, id: '2' },
    ]);
    UI.renderSearchResults('evento');
    expect(document.getElementById('calView').textContent).toContain('2 resultados');
  });
});
