/**
 * @vitest-environment node
 *
 * Tests de integración del servidor Express.
 * Usa Supertest: levanta la app internamente sin ocupar puertos reales.
 */
const request = require('supertest');
const app     = require('../server/server');

/* ================================================================
   GET /api/health
   ================================================================ */
describe('GET /api/health', () => {
  test('retorna status 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });

  test('retorna Content-Type JSON', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });

  test('body contiene { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body.status).toBe('ok');
  });

  test('body contiene timestamp ISO 8601', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body.ts).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });
});

/* ================================================================
   SPA fallback — rutas desconocidas sirven index.html
   ================================================================ */
describe('SPA fallback', () => {
  test('ruta desconocida retorna 200', async () => {
    const res = await request(app).get('/ruta-inexistente');
    expect(res.status).toBe(200);
  });

  test('ruta desconocida sirve index.html', async () => {
    const res = await request(app).get('/ruta-inexistente');
    expect(res.text).toContain('<!DOCTYPE html>');
  });

  test('index.html contiene el título de la app', async () => {
    const res = await request(app).get('/ruta-inexistente');
    expect(res.text).toContain('Mi Agenda');
  });

  test('ruta /dashboard también devuelve index.html', async () => {
    const res = await request(app).get('/dashboard');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<!DOCTYPE html>');
  });
});

/* ================================================================
   Archivos estáticos
   ================================================================ */
describe('archivos estáticos', () => {
  test('sirve index.html en la raíz', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<!DOCTYPE html>');
  });

  test('sirve el CSS principal con Content-Type text/css', async () => {
    const res = await request(app).get('/css/main.css');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/css/);
  });

  test('sirve app.js con Content-Type javascript', async () => {
    const res = await request(app).get('/js/app.js');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/javascript/);
  });
});
