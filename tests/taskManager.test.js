/**
 * @vitest-environment jsdom
 *
 * Pruebas unitarias de TaskManager.
 * Se cargan los módulos en el entorno jsdom (localStorage disponible).
 */

// Orden de carga importa: Storage primero, luego TaskManager
require('../js/storage.js');
require('../js/taskManager.js');
const TM = global.TaskManager;

/* ---- Fixture base ---- */
const BASE = Object.freeze({
  title:       'Reunión de equipo',
  description: 'Revisión del sprint',
  date:        '2030-07-01',  // fecha futura para evitar "atrasado"
  startTime:   '10:00',
  endTime:     '11:00',
  type:        'reunion',
  status:      'pendiente',
  reminder:    0,
});

beforeEach(() => localStorage.clear());

/* ================================================================
   VALIDACIÓN
   ================================================================ */
describe('validate — reglas de negocio', () => {
  test('acepta datos completos válidos', () => {
    expect(TM.validate(BASE)).toHaveLength(0);
  });

  test('rechaza título vacío', () => {
    const errs = TM.validate({ ...BASE, title: '' });
    expect(errs.length).toBeGreaterThan(0);
    expect(errs[0]).toMatch(/título/i);
  });

  test('rechaza título de solo espacios', () => {
    const errs = TM.validate({ ...BASE, title: '   ' });
    expect(errs.some(e => /título/i.test(e))).toBe(true);
  });

  test('rechaza título mayor a 100 caracteres', () => {
    const errs = TM.validate({ ...BASE, title: 'a'.repeat(101) });
    expect(errs.some(e => /100/i.test(e))).toBe(true);
  });

  test('rechaza sin fecha', () => {
    const errs = TM.validate({ ...BASE, date: '' });
    expect(errs.some(e => /fecha/i.test(e))).toBe(true);
  });

  test('rechaza formato de fecha incorrecto', () => {
    const errs = TM.validate({ ...BASE, date: '01-07-2030' });
    expect(errs.some(e => /fecha/i.test(e))).toBe(true);
  });

  test('rechaza tipo inválido', () => {
    const errs = TM.validate({ ...BASE, type: 'seminario' });
    expect(errs.some(e => /tipo/i.test(e))).toBe(true);
  });

  test('rechaza estado inválido', () => {
    const errs = TM.validate({ ...BASE, status: 'cancelado' });
    expect(errs.some(e => /estado/i.test(e))).toBe(true);
  });

  test('rechaza recordatorio no permitido', () => {
    const errs = TM.validate({ ...BASE, reminder: 7 });
    expect(errs.some(e => /recordatorio/i.test(e))).toBe(true);
  });

  test('rechaza hora de fin igual a hora de inicio', () => {
    const errs = TM.validate({ ...BASE, startTime: '10:00', endTime: '10:00' });
    expect(errs.some(e => /fin/i.test(e))).toBe(true);
  });

  test('rechaza hora de fin anterior a hora de inicio', () => {
    const errs = TM.validate({ ...BASE, startTime: '10:00', endTime: '09:00' });
    expect(errs.some(e => /fin/i.test(e))).toBe(true);
  });

  test('acepta evento sin horas (todo el día)', () => {
    const errs = TM.validate({ ...BASE, startTime: '', endTime: '' });
    expect(errs).toHaveLength(0);
  });
});

/* ================================================================
   CREATE
   ================================================================ */
describe('create', () => {
  test('crea evento válido y lo persiste', () => {
    const r = TM.create(BASE);
    expect(r.ok).toBe(true);
    expect(r.event.id).toMatch(/^ev_/);
    expect(r.event.title).toBe('Reunión de equipo');
    expect(r.event.reminderSent).toBe(false);
    expect(r.event.createdAt).toBeTruthy();
  });

  test('sanitiza espacios del título', () => {
    const r = TM.create({ ...BASE, title: '  Tarea con espacios  ' });
    expect(r.event.title).toBe('Tarea con espacios');
  });

  test('retorna ok:false con errores para datos inválidos', () => {
    const r = TM.create({ ...BASE, title: '' });
    expect(r.ok).toBe(false);
    expect(Array.isArray(r.errors)).toBe(true);
    expect(r.errors.length).toBeGreaterThan(0);
  });

  test('genera IDs únicos para eventos consecutivos', () => {
    const r1 = TM.create(BASE);
    const r2 = TM.create({ ...BASE, title: 'Otro evento' });
    expect(r1.event.id).not.toBe(r2.event.id);
  });
});

/* ================================================================
   UPDATE
   ================================================================ */
describe('update', () => {
  test('actualiza campos correctamente', () => {
    const { event } = TM.create(BASE);
    const r = TM.update(event.id, { ...BASE, title: 'Título actualizado', status: 'completado' });
    expect(r.ok).toBe(true);
    expect(r.event.title).toBe('Título actualizado');
    expect(r.event.status).toBe('completado');
  });

  test('no cambia el ID ni createdAt al actualizar', () => {
    const { event } = TM.create(BASE);
    const r = TM.update(event.id, { ...BASE, title: 'Nuevo título' });
    expect(r.event.id).toBe(event.id);
    expect(r.event.createdAt).toBe(event.createdAt);
  });

  test('retorna error para ID inexistente', () => {
    const r = TM.update('id_que_no_existe', BASE);
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/no encontrado/i);
  });

  test('retorna error para datos inválidos', () => {
    const { event } = TM.create(BASE);
    const r = TM.update(event.id, { ...BASE, title: '' });
    expect(r.ok).toBe(false);
  });
});

/* ================================================================
   REMOVE
   ================================================================ */
describe('remove', () => {
  test('elimina el evento y ya no aparece en getByDate', () => {
    const { event } = TM.create(BASE);
    TM.remove(event.id);
    expect(TM.getByDate(BASE.date)).toHaveLength(0);
  });

  test('eliminar ID inexistente no lanza error', () => {
    expect(() => TM.remove('id_fantasma')).not.toThrow();
  });

  test('elimina solo el evento correcto cuando hay varios', () => {
    const r1 = TM.create(BASE);
    const r2 = TM.create({ ...BASE, title: 'Segundo evento' });
    TM.remove(r1.event.id);
    const remaining = TM.getByDate(BASE.date);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(r2.event.id);
  });
});

/* ================================================================
   CONSULTAS
   ================================================================ */
describe('getByDate', () => {
  test('retorna solo eventos de la fecha especificada', () => {
    TM.create({ ...BASE, date: '2030-07-01' });
    TM.create({ ...BASE, date: '2030-07-01' });
    TM.create({ ...BASE, date: '2030-07-02' });
    expect(TM.getByDate('2030-07-01')).toHaveLength(2);
    expect(TM.getByDate('2030-07-02')).toHaveLength(1);
    expect(TM.getByDate('2030-07-03')).toHaveLength(0);
  });
});

describe('getByMonth', () => {
  test('retorna todos los eventos del mes', () => {
    TM.create({ ...BASE, date: '2030-07-05' });
    TM.create({ ...BASE, date: '2030-07-20' });
    TM.create({ ...BASE, date: '2030-08-01' });
    expect(TM.getByMonth(2030, 6)).toHaveLength(2); // month 0-indexed
    expect(TM.getByMonth(2030, 7)).toHaveLength(1);
  });
});

describe('search', () => {
  test('encuentra por título (case-insensitive)', () => {
    TM.create({ ...BASE, title: 'Demo del producto' });
    TM.create({ ...BASE, title: 'Sprint Review' });
    const r = TM.search('demo');
    expect(r).toHaveLength(1);
    expect(r[0].title).toBe('Demo del producto');
  });

  test('encuentra por descripción', () => {
    TM.create({ ...BASE, description: 'Revisión del roadmap Q3' });
    const r = TM.search('roadmap');
    expect(r).toHaveLength(1);
  });

  test('retorna [] para query vacía', () => {
    TM.create(BASE);
    expect(TM.search('')).toEqual([]);
  });

  test('retorna [] para query sin coincidencias', () => {
    TM.create(BASE);
    expect(TM.search('zzzzzzzzz')).toEqual([]);
  });

  test('query con solo espacios no retorna resultados', () => {
    TM.create(BASE);
    expect(TM.search('   ')).toEqual([]);
  });
});

/* ================================================================
   REGLAS DE ESTADO
   ================================================================ */
describe('isOverdue', () => {
  const pastEvent = (overrides = {}) => ({
    id: 'x', reminderSent: false, createdAt: '', updatedAt: '',
    ...BASE,
    date: '2020-01-01',
    endTime: '10:00',
    ...overrides,
  });

  test('evento completado nunca está atrasado, aunque la fecha sea pasada', () => {
    expect(TM.isOverdue(pastEvent({ status: 'completado' }))).toBe(false);
  });

  test('evento pendiente con fecha pasada está atrasado', () => {
    expect(TM.isOverdue(pastEvent({ status: 'pendiente' }))).toBe(true);
  });

  test('evento en-progreso con fecha pasada está atrasado', () => {
    expect(TM.isOverdue(pastEvent({ status: 'en-progreso' }))).toBe(true);
  });

  test('evento futuro no está atrasado', () => {
    const futureEv = pastEvent({ date: '2099-12-31', endTime: '23:59', status: 'pendiente' });
    expect(TM.isOverdue(futureEv)).toBe(false);
  });
});

/* ================================================================
   RECORDATORIOS
   ================================================================ */
describe('getDueReminders', () => {
  test('retorna [] si reminder es 0', () => {
    TM.create({ ...BASE, reminder: 0 });
    expect(TM.getDueReminders()).toHaveLength(0);
  });

  test('retorna [] si el recordatorio ya fue enviado', () => {
    const { event } = TM.create({ ...BASE, startTime: '12:00', endTime: '13:00', reminder: 5 });
    TM.markReminderSent(event.id);
    expect(TM.getDueReminders()).toHaveLength(0);
  });

  test('retorna [] si el evento no tiene startTime', () => {
    TM.create({ ...BASE, startTime: '', reminder: 15 });
    expect(TM.getDueReminders()).toHaveLength(0);
  });

  test('retorna [] para eventos completados aunque sea la hora del recordatorio', () => {
    TM.create({ ...BASE, startTime: '12:00', reminder: 5, status: 'completado' });
    expect(TM.getDueReminders()).toHaveLength(0);
  });
});

describe('markReminderSent', () => {
  test('marca el campo reminderSent como true', () => {
    const { event } = TM.create({ ...BASE, startTime: '12:00', endTime: '13:00', reminder: 5 });
    TM.markReminderSent(event.id);
    const all = require('../js/storage.js').getAll();
    const updated = all.find(e => e.id === event.id);
    expect(updated.reminderSent).toBe(true);
  });

  test('no lanza error para ID inexistente', () => {
    expect(() => TM.markReminderSent('id_que_no_existe')).not.toThrow();
  });
});
