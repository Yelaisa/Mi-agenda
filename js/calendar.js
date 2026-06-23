/**
 * Calendar — renderizado de vistas mensual, semanal y diaria.
 * Gestiona navegación de fechas y actualiza el mini-calendario y stats del sidebar.
 */
const Calendar = (() => {
  const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const MONTHS   = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
                    'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const MAX_CHIPS   = 3;
  const HOUR_PX     = 60; // alto en px por hora (ajusta zoom)
  const SCROLL_HOUR = 8;  // la vista se posiciona en las 8am

  let currentDate  = new Date();
  let selectedDate = null;  // ISO string YYYY-MM-DD
  let currentView  = 'month';

  // Callbacks inyectados desde app.js
  let onDayClick   = null;
  let onEventClick = null;
  let onSlotClick  = null;

  /* ================================================================
     API PÚBLICA
     ================================================================ */

  function init(callbacks) {
    onDayClick   = callbacks.onDayClick;
    onEventClick = callbacks.onEventClick;
    onSlotClick  = callbacks.onSlotClick;
  }

  function prev() {
    if (currentView === 'month') currentDate.setMonth(currentDate.getMonth() - 1);
    if (currentView === 'week')  currentDate.setDate(currentDate.getDate() - 7);
    if (currentView === 'day')   currentDate.setDate(currentDate.getDate() - 1);
    render();
  }

  function next() {
    if (currentView === 'month') currentDate.setMonth(currentDate.getMonth() + 1);
    if (currentView === 'week')  currentDate.setDate(currentDate.getDate() + 7);
    if (currentView === 'day')   currentDate.setDate(currentDate.getDate() + 1);
    render();
  }

  function goToday() {
    currentDate = new Date();
    selectedDate = null;
    render();
  }

  function setView(view) {
    currentView = view;
    render();
  }

  function goToDate(date) {
    currentDate  = new Date(date);
    selectedDate = toISO(currentDate);
    render();
  }

  /* ================================================================
     RENDERIZADO PRINCIPAL
     ================================================================ */

  function render() {
    const container = document.getElementById('calView');
    const titleEl   = document.getElementById('calTitle');
    if (!container || !titleEl) return;

    titleEl.textContent = buildTitle();
    container.innerHTML = '';

    if (currentView === 'month') renderMonth(container);
    if (currentView === 'week')  renderWeek(container);
    if (currentView === 'day')   renderDayView(container);

    updateMiniCalendar();
    updateStats();
  }

  /* ================================================================
     VISTA MENSUAL
     ================================================================ */

  function renderMonth(container) {
    const year   = currentDate.getFullYear();
    const month  = currentDate.getMonth();
    const events = TaskManager.getByMonth(year, month);

    const wrap = el('div', 'cal-month');

    // Cabecera días de semana
    const wdRow = el('div', 'cal-month__weekdays');
    WEEKDAYS.forEach(d => wdRow.appendChild(text('div', 'cal-month__weekday', d)));
    wrap.appendChild(wdRow);

    // Grid de días
    const grid       = el('div', 'cal-month__grid');
    const firstDay   = new Date(year, month, 1).getDay();
    const daysInMon  = new Date(year, month + 1, 0).getDate();
    const daysInPrev = new Date(year, month, 0).getDate();

    // Días del mes anterior (relleno)
    for (let i = firstDay - 1; i >= 0; i--) {
      grid.appendChild(buildDayCell(new Date(year, month - 1, daysInPrev - i), events, true));
    }
    // Días del mes actual
    for (let d = 1; d <= daysInMon; d++) {
      grid.appendChild(buildDayCell(new Date(year, month, d), events, false));
    }
    // Días del mes siguiente (relleno)
    const remaining = (7 - ((firstDay + daysInMon) % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      grid.appendChild(buildDayCell(new Date(year, month + 1, d), events, true));
    }

    wrap.appendChild(grid);
    container.appendChild(wrap);
  }

  function buildDayCell(date, allEvents, isOther) {
    const iso       = toISO(date);
    const dayEvents = allEvents.filter(e => e.date === iso);
    const cell      = el('div', 'cal-day');

    if (isOther)          cell.classList.add('cal-day--other-month');
    if (isToday(date))    cell.classList.add('cal-day--today');
    if (selectedDate === iso) cell.classList.add('cal-day--selected');
    cell.dataset.date = iso;

    // Número del día
    const numEl = el('div', 'cal-day__num');
    numEl.textContent = date.getDate();
    cell.appendChild(numEl);

    // Chips de eventos
    const evWrap = el('div', 'cal-day__events');
    const visible = dayEvents.slice(0, MAX_CHIPS);
    const hidden  = dayEvents.length - MAX_CHIPS;

    visible.forEach(ev => evWrap.appendChild(buildChip(ev)));

    if (hidden > 0) {
      const more = el('div', 'cal-day__more');
      more.textContent = `+${hidden} más`;
      more.addEventListener('click', e => {
        e.stopPropagation();
        selectedDate = iso;
        if (onDayClick) onDayClick(iso, dayEvents);
      });
      evWrap.appendChild(more);
    }

    cell.appendChild(evWrap);

    cell.addEventListener('click', e => {
      // Delegación: clic en un chip
      const chip = e.target.closest('.event-chip');
      if (chip) {
        const ev = allEvents.find(x => x.id === chip.dataset.id);
        if (ev && onEventClick) onEventClick(ev);
        return;
      }
      selectedDate = iso;
      if (onDayClick) onDayClick(iso, dayEvents);
      // Actualizar selección visual sin re-renderizar todo
      document.querySelectorAll('.cal-day--selected').forEach(c => c.classList.remove('cal-day--selected'));
      cell.classList.add('cal-day--selected');
    });

    return cell;
  }

  function buildChip(event) {
    const chip = el('div', `event-chip event-chip--${event.type}`);
    chip.dataset.id = event.id;
    chip.title      = event.title;
    chip.textContent = (event.startTime ? event.startTime + ' ' : '') + event.title;
    if (TaskManager.isOverdue(event)) chip.style.opacity = '.55';
    chip.addEventListener('click', e => {
      e.stopPropagation();
      if (onEventClick) onEventClick(event);
    });
    return chip;
  }

  /* ================================================================
     VISTA SEMANAL
     ================================================================ */

  function renderWeek(container) {
    const { start } = getWeekRange(currentDate);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });

    const wrap = el('div', 'cal-week');

    // ---- Header ----
    const header  = el('div', 'cal-week__header');
    const gutterH = el('div', 'cal-week__time-gutter');
    header.appendChild(gutterH);

    days.forEach(day => {
      const dh = el('div', `cal-week__day-header${isToday(day) ? ' cal-week__day-header--today' : ''}`);
      const abbr = text('span', '', WEEKDAYS[day.getDay()]);
      const num  = el('span', 'cal-week__day-num');
      num.textContent = day.getDate();
      dh.appendChild(abbr);
      dh.appendChild(num);
      dh.addEventListener('click', () => {
        currentDate = new Date(day);
        setView('day');
      });
      header.appendChild(dh);
    });
    wrap.appendChild(header);

    // ---- Body ----
    const body = el('div', 'cal-week__body');

    // Columna de horas
    const timesCol = el('div', 'cal-week__times');
    for (let h = 0; h < 24; h++) {
      const slot = el('div', 'cal-week__time-slot');
      slot.textContent = h === 0 ? '' : `${String(h).padStart(2, '0')}:00`;
      timesCol.appendChild(slot);
    }
    body.appendChild(timesCol);

    // Columnas de días
    days.forEach(day => {
      const iso       = toISO(day);
      const dayEvents = TaskManager.getByDate(iso);
      const col       = el('div', 'cal-week__column');

      for (let h = 0; h < 24; h++) {
        const line = el('div', 'cal-week__hour-line');
        line.addEventListener('click', () => {
          if (onSlotClick) onSlotClick(iso, `${String(h).padStart(2, '0')}:00`);
        });
        col.appendChild(line);
      }

      dayEvents.forEach(ev => placeWeekEvent(col, ev));

      body.appendChild(col);
    });

    // Línea de hora actual
    const todayIdx = days.findIndex(d => isToday(d));
    if (todayIdx !== -1) {
      const cols = body.querySelectorAll('.cal-week__column');
      if (cols[todayIdx]) addCurrentTimeLine(cols[todayIdx]);
    }

    wrap.appendChild(body);
    container.appendChild(wrap);
    requestAnimationFrame(() => { body.scrollTop = SCROLL_HOUR * HOUR_PX; });
  }

  function placeWeekEvent(col, ev) {
    if (!ev.startTime) return;
    const { topPx, heightPx } = timeToPosition(ev.startTime, ev.endTime);
    const chip = el('div', `cal-week__event event-chip--${ev.type}`);
    chip.style.cssText = `top:${topPx}px; height:${heightPx}px;`;
    chip.textContent   = ev.title;
    chip.title         = ev.title;
    chip.addEventListener('click', e => { e.stopPropagation(); if (onEventClick) onEventClick(ev); });
    col.appendChild(chip);
  }

  /* ================================================================
     VISTA DIARIA
     ================================================================ */

  function renderDayView(container) {
    const iso       = toISO(currentDate);
    const dayEvents = TaskManager.getByDate(iso);
    const wrap      = el('div', 'cal-day-view');

    // Columna de horas
    const timesEl = el('div', 'cal-day-view__times');
    for (let h = 0; h < 24; h++) {
      const slot = el('div', 'cal-week__time-slot');
      slot.textContent = h === 0 ? '' : `${String(h).padStart(2, '0')}:00`;
      timesEl.appendChild(slot);
    }
    wrap.appendChild(timesEl);

    // Columna de eventos
    const evCol = el('div', 'cal-day-view__events-col');
    for (let h = 0; h < 24; h++) {
      const slot = el('div', 'cal-day-view__slot');
      slot.addEventListener('click', () => {
        if (onSlotClick) onSlotClick(iso, `${String(h).padStart(2, '0')}:00`);
      });
      evCol.appendChild(slot);
    }

    dayEvents.forEach(ev => {
      if (!ev.startTime) return;
      const { topPx, heightPx } = timeToPosition(ev.startTime, ev.endTime);
      const evEl = el('div', `cal-day-view__event event-chip--${ev.type}`);
      evEl.style.cssText = `top:${topPx}px; height:${heightPx}px;`;
      evEl.innerHTML = `<strong>${escHTML(ev.title)}</strong>
        <div style="font-weight:400;opacity:.8">${ev.startTime}${ev.endTime ? ' – ' + ev.endTime : ''}</div>`;
      evEl.addEventListener('click', e => { e.stopPropagation(); if (onEventClick) onEventClick(ev); });
      evCol.appendChild(evEl);
    });

    if (isToday(currentDate)) addCurrentTimeLine(evCol);

    wrap.appendChild(evCol);
    container.appendChild(wrap);
    requestAnimationFrame(() => { evCol.scrollTop = SCROLL_HOUR * HOUR_PX; });
  }

  /* ================================================================
     MINI CALENDARIO  (sidebar)
     ================================================================ */

  function updateMiniCalendar() {
    const el = document.getElementById('miniCalendar');
    if (!el) return;

    const year   = currentDate.getFullYear();
    const month  = currentDate.getMonth();
    const events = TaskManager.getByMonth(year, month);
    const eventDates = new Set(events.map(e => e.date));

    const mc = document.createElement('div');
    mc.className = 'mini-cal';

    // Header
    const hdr  = document.createElement('div');
    hdr.className = 'mini-cal__header';
    const btnP = document.createElement('button');
    btnP.className = 'mini-cal__btn'; btnP.textContent = '‹';
    btnP.onclick = () => { currentDate.setMonth(currentDate.getMonth() - 1); render(); };
    const btnN = document.createElement('button');
    btnN.className = 'mini-cal__btn'; btnN.textContent = '›';
    btnN.onclick = () => { currentDate.setMonth(currentDate.getMonth() + 1); render(); };
    const mTitle = document.createElement('span');
    mTitle.className = 'mini-cal__month';
    mTitle.textContent = `${MONTHS[month].slice(0, 3)} ${year}`;
    hdr.append(btnP, mTitle, btnN);
    mc.appendChild(hdr);

    // Grid
    const grid = document.createElement('div');
    grid.className = 'mini-cal__grid';
    ['D','L','M','M','J','V','S'].forEach(d => {
      const wd = document.createElement('div');
      wd.className = 'mini-cal__weekday'; wd.textContent = d; grid.appendChild(wd);
    });

    const firstDay  = new Date(year, month, 1).getDay();
    const daysInMon = new Date(year, month + 1, 0).getDate();
    const prevDays  = new Date(year, month, 0).getDate();

    for (let i = firstDay - 1; i >= 0; i--) {
      const d = document.createElement('div');
      d.className = 'mini-cal__day mini-cal__day--other';
      d.textContent = prevDays - i;
      grid.appendChild(d);
    }

    for (let d = 1; d <= daysInMon; d++) {
      const dateObj = new Date(year, month, d);
      const iso     = toISO(dateObj);
      const dayEl   = document.createElement('div');
      dayEl.className = 'mini-cal__day';
      if (isToday(dateObj))       dayEl.classList.add('mini-cal__day--today');
      if (eventDates.has(iso))    dayEl.classList.add('mini-cal__day--has-events');
      dayEl.textContent = d;
      dayEl.onclick = () => {
        goToDate(dateObj);
        if (onDayClick) onDayClick(iso, TaskManager.getByDate(iso));
      };
      grid.appendChild(dayEl);
    }

    mc.appendChild(grid);
    el.innerHTML = '';
    el.appendChild(mc);
  }

  /* ================================================================
     STATS  (sidebar)
     ================================================================ */

  function updateStats() {
    const el = document.getElementById('statsPanel');
    if (!el) return;

    const all     = Storage.getAll();
    const counts  = {
      total:       all.length,
      pendiente:   all.filter(e => e.status === 'pendiente').length,
      enProgreso:  all.filter(e => e.status === 'en-progreso').length,
      completado:  all.filter(e => e.status === 'completado').length,
      atrasado:    all.filter(e => TaskManager.isOverdue(e)).length,
    };

    el.innerHTML = `
      <div>
        <div class="stats-panel__title">Resumen</div>
        ${statRow('Total', counts.total)}
        ${statRow('Pendientes', counts.pendiente)}
        ${statRow('En progreso', counts.enProgreso)}
        ${statRow('Completados', counts.completado)}
        ${statRow('Atrasados', counts.atrasado, true)}
      </div>`;
  }

  function statRow(label, count, danger = false) {
    const countClass = danger && count > 0 ? 'stat-item__count--danger' : '';
    return `<div class="stat-item">
      <span class="stat-item__label">${label}</span>
      <span class="stat-item__count ${countClass}">${count}</span>
    </div>`;
  }

  /* ================================================================
     UTILIDADES PRIVADAS
     ================================================================ */

  function toISO(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function isToday(d) {
    const t = new Date();
    return d.getDate() === t.getDate() &&
           d.getMonth() === t.getMonth() &&
           d.getFullYear() === t.getFullYear();
  }

  function getWeekRange(d) {
    const start = new Date(d);
    start.setDate(d.getDate() - d.getDay());
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start, end };
  }

  function timeToPosition(startTime, endTime) {
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime ? endTime.split(':').map(Number) : [sh + 1, sm];
    const topPx    = (sh * 60 + sm) * (HOUR_PX / 60);
    const heightPx = Math.max(((eh * 60 + em) - (sh * 60 + sm)) * (HOUR_PX / 60), 24);
    return { topPx, heightPx };
  }

  function addCurrentTimeLine(col) {
    const now  = new Date();
    const topPx = (now.getHours() * 60 + now.getMinutes()) * (HOUR_PX / 60);
    const line  = document.createElement('div');
    line.className  = 'current-time-line';
    line.style.top  = `${topPx}px`;
    col.appendChild(line);
  }

  function buildTitle() {
    if (currentView === 'month') {
      return `${MONTHS[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
    }
    if (currentView === 'week') {
      const { start, end } = getWeekRange(currentDate);
      if (start.getMonth() === end.getMonth()) {
        return `${start.getDate()} – ${end.getDate()} ${MONTHS[start.getMonth()]} ${start.getFullYear()}`;
      }
      return `${start.getDate()} ${MONTHS[start.getMonth()].slice(0,3)} – ${end.getDate()} ${MONTHS[end.getMonth()].slice(0,3)} ${end.getFullYear()}`;
    }
    return `${currentDate.getDate()} de ${MONTHS[currentDate.getMonth()]} de ${currentDate.getFullYear()}`;
  }

  /** Crea un elemento DOM con className. */
  function el(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  /** Crea un elemento DOM con texto. */
  function text(tag, className, content) {
    const node = el(tag, className);
    node.textContent = content;
    return node;
  }

  function escHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /* ================================================================ */

  return {
    init, render, prev, next, goToday, setView, goToDate,
    // Expuesto solo para pruebas unitarias — no forma parte de la API del navegador
    _testUtils: { timeToPosition, getWeekRange, toISO, isToday },
  };
})();

// Compatibilidad Node.js para pruebas con Jest
if (typeof module !== 'undefined' && typeof global !== 'undefined') {
  global.Calendar = Calendar;
  module.exports = Calendar;
}
