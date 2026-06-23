/**
 * @vitest-environment jsdom
 */

// Carga el módulo; en Node fija global.Storage y exporta el módulo
require('../js/storage.js');
const S = global.Storage;

beforeEach(() => localStorage.clear());

describe('Storage.getAll', () => {
  test('retorna [] cuando no hay datos guardados', () => {
    expect(S.getAll()).toEqual([]);
  });

  test('retorna [] si el valor almacenado no es JSON válido', () => {
    localStorage.setItem('calendar_events', '{invalid json}');
    expect(S.getAll()).toEqual([]);
  });

  test('retorna [] si el valor almacenado no es un array', () => {
    localStorage.setItem('calendar_events', JSON.stringify({ foo: 'bar' }));
    expect(S.getAll()).toEqual([]);
  });

  test('retorna [] para un string vacío', () => {
    localStorage.setItem('calendar_events', '');
    expect(S.getAll()).toEqual([]);
  });
});

describe('Storage.saveAll', () => {
  test('persiste y recupera un array correctamente', () => {
    const events = [{ id: '1', title: 'Test' }, { id: '2', title: 'Otro' }];
    S.saveAll(events);
    expect(S.getAll()).toEqual(events);
  });

  test('sobreescribe datos anteriores', () => {
    S.saveAll([{ id: '1' }]);
    S.saveAll([{ id: '2' }]);
    const result = S.getAll();
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('2');
  });

  test('persiste array vacío sin error', () => {
    S.saveAll([{ id: '1' }]);
    S.saveAll([]);
    expect(S.getAll()).toEqual([]);
  });

  test('lanza TypeError si se pasa algo que no es array', () => {
    expect(() => S.saveAll(null)).toThrow(TypeError);
    expect(() => S.saveAll('string')).toThrow(TypeError);
    expect(() => S.saveAll(42)).toThrow(TypeError);
  });
});
