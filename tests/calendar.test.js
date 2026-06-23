/**
 * @vitest-environment jsdom
 *
 * Tests de calendar.js — funciones puras de utilidad y renderizado del DOM.
 * No requieren backend ni navegador real.
 */

// ---- Carga en el orden correcto (Storage → TaskManager → Calendar) ----
require('../js/storage.js');
require('../js/taskManager.js');
require('../js/calendar.js');

const CAL = global.Calendar;
const { timeToPosition, getWeekRange, toISO, isToday } = CAL._testUtils;

const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

// DOM mínimo que calendar.js necesita para render()
function setupDOM() {
  document.body.innerHTML = `
    <div id="calView"></div>
    <h1 id="calTitle"></h1>
    <div id="miniCalendar"></div>
    <div id="statsPanel"></div>
  `;
}

beforeEach(() => {
  localStorage.clear();
  setupDOM();
  CAL.init({ onDayClick: vi.fn(), onEventClick: vi.fn(), onSlotClick: vi.fn() });
  CAL.setView('month');
  CAL.goToDate(new Date(2026, 5, 1)); // Junio 2026 como estado conocido
});

/* ================================================================
   timeToPosition — posicionamiento en timeline horario (60px/hora)
   ================================================================ */
describe('timeToPosition', () => {
  test('10:00 – 11:00 → top 600px, height 60px', () => {
    const r = timeToPosition('10:00', '11:00');
    expect(r.topPx).toBe(600);
    expect(r.heightPx).toBe(60);
  });

  test('00:00 – 01:00 → top 0px', () => {
    expect(timeToPosition('00:00', '01:00').topPx).toBe(0);
  });

  test('08:30 – 09:00 → top 510px, height 30px', () => {
    const r = timeToPosition('08:30', '09:00');
    expect(r.topPx).toBe(510);
    expect(r.heightPx).toBe(30);
  });

  test('sin endTime asume +1 hora → height 60px', () => {
    expect(timeToPosition('10:00', '').heightPx).toBe(60);
  });

  test('23:00 – 24:00 (medianoche) → top 1380px', () => {
    expect(timeToPosition('23:00', '24:00').topPx).toBe(1380);
  });

  test('altura mínima es 24px aunque el evento dure 1 minuto', () => {
    expect(timeToPosition('10:00', '10:01').heightPx).toBe(24);
  });

  test('evento de 2 horas → height 120px', () => {
    expect(timeToPosition('14:00', '16:00').heightPx).toBe(120);
  });
});

/* ================================================================
   getWeekRange — límites de la semana (Dom → Sáb)
   ================================================================ */
describe('getWeekRange', () => {
  test('miércoles devuelve el domingo al sábado de esa semana', () => {
    const wed = new Date(2026, 5, 24); // mié 24 jun
    const { start, end } = getWeekRange(wed);
    expect(start.getDay()).toBe(0);       // domingo
    expect(end.getDay()).toBe(6);         // sábado
    expect(start.getDate()).toBe(21);     // dom 21 jun
    expect(end.getDate()).toBe(27);       // sáb 27 jun
  });

  test('domingo devuelve esa misma semana (no retrocede)', () => {
    const sun = new Date(2026, 5, 21);
    const { start } = getWeekRange(sun);
    expect(start.getDate()).toBe(21);
  });

  test('lunes retrocede al domingo anterior', () => {
    const mon = new Date(2026, 5, 22);
    const { start } = getWeekRange(mon);
    expect(start.getDay()).toBe(0);
    expect(start.getDate()).toBe(21);
  });

  test('sábado da inicio el domingo de esa semana', () => {
    const sat = new Date(2026, 5, 27);
    const { start, end } = getWeekRange(sat);
    expect(start.getDate()).toBe(21);
    expect(end.getDate()).toBe(27);
  });

  test('start y end siempre difieren exactamente 6 días', () => {
    const { start, end } = getWeekRange(new Date(2026, 0, 15));
    const diffDays = (end - start) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBe(6);
  });

  test('start siempre tiene hora 00:00:00', () => {
    const { start } = getWeekRange(new Date(2026, 5, 24));
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(start.getSeconds()).toBe(0);
  });
});

/* ================================================================
   toISO — formato YYYY-MM-DD con ceros
   ================================================================ */
describe('toISO', () => {
  test('día y mes de un solo dígito reciben cero a la izquierda', () => {
    expect(toISO(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  test('diciembre (mes 12) no lleva cero extra', () => {
    expect(toISO(new Date(2026, 11, 31))).toBe('2026-12-31');
  });

  test('junio 22 del año actual', () => {
    expect(toISO(new Date(2026, 5, 22))).toBe('2026-06-22');
  });
});

/* ================================================================
   isToday — comparación de fecha con hoy
   ================================================================ */
describe('isToday', () => {
  test('la fecha de hoy retorna true', () => {
    expect(isToday(new Date())).toBe(true);
  });

  test('ayer retorna false', () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    expect(isToday(yesterday)).toBe(false);
  });

  test('mañana retorna false', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    expect(isToday(tomorrow)).toBe(false);
  });

  test('misma fecha pero distinto año retorna false', () => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 1);
    expect(isToday(d)).toBe(false);
  });
});

/* ================================================================
   render() — vista mensual
   ================================================================ */
describe('render — vista mensual', () => {
  test('título muestra el nombre del mes y el año', () => {
    expect(document.getElementById('calTitle').textContent).toBe('Junio 2026');
  });

  test('grid genera exactamente 35 ó 42 celdas (5 ó 6 semanas)', () => {
    const cells = document.querySelectorAll('.cal-day');
    expect([35, 42]).toContain(cells.length);
  });

  test('el día de hoy tiene la clase cal-day--today', () => {
    // Renderizar el mes actual para que aparezca hoy
    CAL.goToDate(new Date());
    const today = document.querySelector('.cal-day--today');
    expect(today).not.toBeNull();
  });

  test('días fuera del mes tienen cal-day--other-month', () => {
    const others = document.querySelectorAll('.cal-day--other-month');
    expect(others.length).toBeGreaterThan(0);
  });

  test('los días del mes tienen data-date en formato ISO', () => {
    const days = document.querySelectorAll('.cal-day:not(.cal-day--other-month)');
    days.forEach(d => expect(d.dataset.date).toMatch(/^\d{4}-\d{2}-\d{2}$/));
  });

  test('se renderizan 30 días activos en junio', () => {
    const activeDays = document.querySelectorAll('.cal-day:not(.cal-day--other-month)');
    expect(activeDays).toHaveLength(30); // Junio tiene 30 días
  });
});

/* ================================================================
   render() — chips de eventos
   ================================================================ */
describe('render — chips de eventos en el grid', () => {
  const EVT = {
    title: 'Test chip', type: 'reunion', status: 'pendiente',
    date: '2026-06-10', startTime: '10:00', endTime: '11:00',
    description: '', reminder: 0,
  };

  test('evento del mes aparece como chip en su celda', () => {
    global.TaskManager.create(EVT);
    CAL.render();
    const chip = document.querySelector('.event-chip--reunion');
    expect(chip).not.toBeNull();
    expect(chip.textContent).toContain('Test chip');
  });

  test('chip incluye la hora de inicio si existe', () => {
    global.TaskManager.create(EVT);
    CAL.render();
    const chip = document.querySelector('.event-chip--reunion');
    expect(chip.textContent).toContain('10:00');
  });

  test('más de 3 eventos en el mismo día muestra "+N más"', () => {
    for (let i = 1; i <= 5; i++) {
      global.TaskManager.create({ ...EVT, title: `Evento ${i}` });
    }
    CAL.render();
    const more = document.querySelector('.cal-day__more');
    expect(more).not.toBeNull();
    expect(more.textContent).toContain('+2 más');
  });
});

/* ================================================================
   Navegación entre meses
   ================================================================ */
describe('navegación mensual', () => {
  test('next() avanza al mes siguiente', () => {
    CAL.next();
    expect(document.getElementById('calTitle').textContent).toBe('Julio 2026');
  });

  test('prev() retrocede al mes anterior', () => {
    CAL.prev();
    expect(document.getElementById('calTitle').textContent).toBe('Mayo 2026');
  });

  test('goToday() vuelve al mes actual', () => {
    CAL.goToDate(new Date(2020, 0, 1));
    CAL.goToday();
    const now = new Date();
    expect(document.getElementById('calTitle').textContent)
      .toContain(MONTHS[now.getMonth()]);
  });

  test('dos next() + dos prev() regresa al punto de partida', () => {
    CAL.next(); CAL.next();
    CAL.prev(); CAL.prev();
    expect(document.getElementById('calTitle').textContent).toBe('Junio 2026');
  });
});

/* ================================================================
   Vista semanal — título con rango de fechas
   ================================================================ */
describe('navegación semanal — título', () => {
  test('semana dentro del mismo mes: "21 – 27 Junio 2026"', () => {
    CAL.setView('week');
    CAL.goToDate(new Date(2026, 5, 22)); // semana del 21-27 jun
    expect(document.getElementById('calTitle').textContent).toBe('21 – 27 Junio 2026');
  });

  test('semana que cruza dos meses usa abreviaturas', () => {
    CAL.setView('week');
    CAL.goToDate(new Date(2026, 5, 29)); // semana 28 jun – 4 jul
    expect(document.getElementById('calTitle').textContent).toContain('Jun');
    expect(document.getElementById('calTitle').textContent).toContain('Jul');
  });
});

/* ================================================================
   Vista diaria — título
   ================================================================ */
describe('vista diaria — título', () => {
  test('muestra "día de Mes de Año"', () => {
    CAL.setView('day');
    CAL.goToDate(new Date(2026, 5, 15));
    expect(document.getElementById('calTitle').textContent).toBe('15 de Junio de 2026');
  });
});
