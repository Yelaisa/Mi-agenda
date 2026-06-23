/**
 * Tests E2E con Playwright — flujos completos de usuario.
 * Requiere el servidor en http://localhost:3000 (ver playwright.config.js).
 */
const { test, expect } = require('@playwright/test');

const TODAY = new Date().toISOString().slice(0, 10);

// Limpia localStorage antes de cada test para partir de estado limpio
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.cal-month__grid');
});

/* ================================================================
   CREAR EVENTO
   ================================================================ */
test('crear evento lo muestra como chip en el calendario', async ({ page }) => {
  await page.click('#btnAddEvent');
  await page.waitForSelector('#modalOverlay:not([hidden])');

  await page.fill('#fieldTitle', 'Clase de pilates');
  await page.selectOption('#fieldType', 'clase');
  await page.fill('#fieldDate', TODAY);
  await page.fill('#fieldStart', '09:00');
  await page.fill('#fieldEnd', '10:00');
  await page.click('button[type="submit"]');

  await page.waitForSelector('.toast');

  const chip = page.locator('.event-chip--clase', { hasText: 'Clase de pilates' });
  await expect(chip).toBeVisible();
});

test('crear evento actualiza el contador "Total" del sidebar', async ({ page }) => {
  await page.click('#btnAddEvent');
  await page.waitForSelector('#modalOverlay:not([hidden])');
  await page.fill('#fieldTitle', 'Evento de prueba');
  await page.fill('#fieldDate', TODAY);
  await page.click('button[type="submit"]');
  await page.waitForSelector('.toast');

  // El primer .stat-item__count corresponde a "Total"
  await expect(page.locator('.stat-item__count').first()).toHaveText('1');
});

test('formulario vacío muestra error de validación y no cierra el modal', async ({ page }) => {
  await page.click('#btnAddEvent');
  await page.waitForSelector('#modalOverlay:not([hidden])');

  // Enviar sin título ni fecha
  await page.click('button[type="submit"]');

  await expect(page.locator('.form-error').first()).toBeVisible();
  await expect(page.locator('#modalOverlay')).not.toHaveAttribute('hidden');
});

/* ================================================================
   EDITAR EVENTO
   ================================================================ */
test('clic en chip abre el modal con los datos del evento', async ({ page }) => {
  // Crear primero
  await page.click('#btnAddEvent');
  await page.waitForSelector('#modalOverlay:not([hidden])');
  await page.fill('#fieldTitle', 'Reunión inicial');
  await page.selectOption('#fieldType', 'reunion');
  await page.fill('#fieldDate', TODAY);
  await page.click('button[type="submit"]');
  await page.waitForSelector('.event-chip--reunion');

  // Clic en el chip para editar
  await page.click('.event-chip--reunion');
  await page.waitForSelector('#modalOverlay:not([hidden])');

  await expect(page.locator('#fieldTitle')).toHaveValue('Reunión inicial');
  await expect(page.locator('#modalTitle')).toHaveText('Editar evento');
  await expect(page.locator('#btnDeleteEvent')).toBeVisible();
});

test('editar evento actualiza el chip en el calendario', async ({ page }) => {
  await page.click('#btnAddEvent');
  await page.waitForSelector('#modalOverlay:not([hidden])');
  await page.fill('#fieldTitle', 'Nombre original');
  await page.fill('#fieldDate', TODAY);
  await page.click('button[type="submit"]');
  await page.waitForSelector('.event-chip');

  await page.click('.event-chip');
  await page.waitForSelector('#modalOverlay:not([hidden])');
  await page.fill('#fieldTitle', 'Nombre actualizado');
  await page.click('button[type="submit"]');

  await expect(page.locator('.event-chip', { hasText: 'Nombre actualizado' })).toBeVisible();
  await expect(page.locator('.event-chip', { hasText: 'Nombre original' })).toHaveCount(0);
});

/* ================================================================
   ELIMINAR EVENTO
   ================================================================ */
test('eliminar evento lo quita del calendario y actualiza el contador', async ({ page }) => {
  await page.click('#btnAddEvent');
  await page.waitForSelector('#modalOverlay:not([hidden])');
  await page.fill('#fieldTitle', 'Evento a borrar');
  await page.selectOption('#fieldType', 'tarea');
  await page.fill('#fieldDate', TODAY);
  await page.click('button[type="submit"]');
  await page.waitForSelector('.event-chip--tarea');

  // Abrir el evento y eliminar
  await page.click('.event-chip--tarea');
  await page.waitForSelector('#modalOverlay:not([hidden])');

  page.once('dialog', dialog => dialog.accept());
  await page.click('#btnDeleteEvent');

  await page.waitForSelector('.toast');

  await expect(page.locator('.event-chip--tarea')).toHaveCount(0);
  await expect(page.locator('.stat-item__count').first()).toHaveText('0');
});

/* ================================================================
   BÚSQUEDA
   ================================================================ */
test('búsqueda filtra eventos por título', async ({ page }) => {
  // Crear dos eventos
  for (const [title, type] of [['Yoga matutino', 'clase'], ['Sprint review', 'reunion']]) {
    await page.click('#btnAddEvent');
    await page.waitForSelector('#modalOverlay:not([hidden])');
    await page.fill('#fieldTitle', title);
    await page.selectOption('#fieldType', type);
    await page.fill('#fieldDate', TODAY);
    await page.click('button[type="submit"]');
    await page.waitForSelector('.toast');
  }

  await page.fill('#searchInput', 'yoga');
  await page.waitForTimeout(400); // esperar debounce de 280ms

  await expect(page.locator('.event-card')).toHaveCount(1);
  await expect(page.locator('.event-card__title')).toContainText('Yoga matutino');
});

test('limpiar la búsqueda con Escape restaura el calendario', async ({ page }) => {
  await page.fill('#searchInput', 'algo');
  await page.waitForTimeout(400);
  await page.waitForSelector('.empty-state');

  await page.press('#searchInput', 'Escape');
  await page.waitForSelector('.cal-month__grid');
  await expect(page.locator('.cal-month__grid')).toBeVisible();
});

/* ================================================================
   NAVEGACIÓN DE VISTAS
   ================================================================ */
test('cambiar a vista semanal renderiza la cuadrícula semanal', async ({ page }) => {
  await page.click('.nav-btn[data-view="week"]');
  await expect(page.locator('.cal-week')).toBeVisible();
  await expect(page.locator('.cal-week__day-header')).toHaveCount(7);
});

test('cambiar a vista diaria renderiza el timeline de horas', async ({ page }) => {
  await page.click('.nav-btn[data-view="day"]');
  await expect(page.locator('.cal-day-view')).toBeVisible();
});

test('botón Siguiente avanza el mes en la vista mensual', async ({ page }) => {
  const titleBefore = await page.locator('#calTitle').textContent();
  await page.click('#btnNext');
  const titleAfter = await page.locator('#calTitle').textContent();
  expect(titleAfter).not.toBe(titleBefore);
});

test('botón Hoy regresa al mes actual desde un mes lejano', async ({ page }) => {
  await page.click('#btnNext');
  await page.click('#btnNext');
  await page.click('#btnToday');

  const now = new Date();
  const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  await expect(page.locator('#calTitle')).toContainText(MONTHS[now.getMonth()]);
});

/* ================================================================
   PANEL DE DETALLE DEL DÍA
   ================================================================ */
test('clic en día abre el panel lateral con el título correcto', async ({ page }) => {
  // Clic en el día 15 del mes actual si es visible
  const cell = page.locator('.cal-day:not(.cal-day--other-month)').nth(14);
  await cell.click();
  await expect(page.locator('#dayDetail')).toBeVisible();
  await expect(page.locator('#dayDetailTitle')).not.toBeEmpty();
});

test('cerrar panel lateral lo oculta', async ({ page }) => {
  const cell = page.locator('.cal-day:not(.cal-day--other-month)').first();
  await cell.click();
  await page.waitForSelector('#dayDetail:not([hidden])');
  await page.click('#btnCloseDetail');
  await expect(page.locator('#dayDetail')).toBeHidden();
});
