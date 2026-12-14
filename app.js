'use strict';
/* Mi BYD — cargas, consumo y revisiones. Todo se guarda en este dispositivo (localStorage). */

// ---------- Constantes ----------
const STORE_KEY = 'miByd.v1';
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DAY = 86400000;

const SPEEDS = {
  ac7: { label: 'AC lenta', sub: 'hasta 7 kW', dc: false },
  ac22: { label: 'AC', sub: '11-22 kW', dc: false },
  dc150: { label: 'DC rápida', sub: '50-150 kW', dc: true },
  dc300: { label: 'DC ultrarrápida', sub: 'más de 150 kW', dc: true }
};
const SPEED_ORDER = Object.keys(SPEEDS);

// Plan del manual del BYD ATTO 3 (págs. 157-159). La revisión oficial usa los intervalos de Ajustes.
const MAINT = [
  { id: 'rev', name: 'Revisión oficial', who: 'Taller' },
  { id: 'frenos', name: 'Cambio de líquido de frenos', who: 'Taller', first: [24, 40000], every: [24, 40000] },
  { id: 'aceite', name: 'Aceite de la reductora', who: 'Taller', first: [24, 40000], every: [24, 48000] },
  { id: 'refri', name: 'Cambio de refrigerante', who: 'Taller', first: [48, 100000], every: [48, 100000] },
  { id: 'rotar', name: 'Rotar neumáticos', who: 'Tú o taller', first: [null, 10000], every: [null, 10000] },
  { id: 'bateria', name: 'Carga completa (calibrar batería)', who: 'Tú', first: [6, 72000], every: [6, 72000] },
  { id: 'presion', name: 'Revisar presión de neumáticos', who: 'Tú', first: [1, null], every: [1, null] }
];

const P = {
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  gear: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
  plus: 'M12 5v14M5 12h14',
  x: 'M6 6l12 12M18 6 6 18',
  chev: 'M9 6l6 6-6 6',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  check: 'M5 12l5 5 9-10',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  trend: 'M3 17l6-6 4 4 8-8M14 7h7v7',
  gauge: 'M12 14l4-4M3.5 18a9.5 9.5 0 1 1 17 0',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  car: 'M3 16v-3l2-5a2 2 0 0 1 1.9-1.4h10.2A2 2 0 0 1 19 8l2 5v3a1 1 0 0 1-1 1h-1M3 16a1 1 0 0 0 1 1h1M9 17h6M3 13h18M7.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'
};

// ---------- Utilidades ----------
const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (path, size = 22, sw = 1.8) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function fmtN(n, dec = 0) {
  if (n == null || !isFinite(n)) return '—';
  const s = Math.abs(n).toFixed(dec).split('.');
  return (n < 0 ? '−' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec ? ',' + s[1] : '');
}
const eur = (n, dec = 2) => (n == null || !isFinite(n) ? '—' : fmtN(n, dec) + ' €');
const km = (n) => (n == null || !isFinite(n) ? '—' : fmtN(n) + ' km');
function num(str) {
  if (str == null) return NaN;
  let s = String(str).trim().replace(/[€\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return parseFloat(s);
}
const numIn = (n, dec = 2) => (n == null || !isFinite(n) ? '' : String(Math.round((n + 1e-9) * 10 ** dec) / 10 ** dec).replace('.', ','));

function todayISO() { const d = new Date(); return iso(d); }
function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function parseD(s) { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
function addMonths(s, n) {
  const d = parseD(s); const day = d.getDate();
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(day, last));
  return iso(r);
}
const daysBetween = (a, b) => Math.round((parseD(b) - parseD(a)) / DAY);
const addDays = (s, n) => iso(new Date(parseD(s).getTime() + n * DAY));
function fmtDate(s, year = true) { const d = parseD(s); return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()] + (year ? ' ' + d.getFullYear() : ''); }
function fmtLong(s) { const d = parseD(s); return d.getDate() + ' de ' + MONTHS[d.getMonth()].toLowerCase() + ' de ' + d.getFullYear(); }
function inDays(n) {
  if (n < 0) return 'hace ' + (-n === 1 ? '1 día' : -n + ' días');
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n < 60) return 'en ' + n + ' días';
  const m = Math.round(n / 30.4);
  return 'en ' + (m < 24 ? m + ' meses' : (Math.round(n / 36.5) / 10).toString().replace('.', ',') + ' años');
}

// ---------- Datos ----------
function defaults() {
  return {
    v: 1,
    cfg: {
      coche: 'BYD Atto 3 Evo',
      entrega: '2026-11-19',
      kmEntrega: 0,
      kmAno: 23000,
      revMeses: 12,
      revKm: 20000,
      gasL100: 6.5,
      gasPrecio: 1.5,
      lugares: [
        { id: 'casa', nombre: 'Casa', precio: null },
        { id: 'mad7', nombre: 'MAD7 (trabajo)', precio: 0.21 },
        { id: 'publico', nombre: 'Cargador público', precio: null },
        { id: 'otro', nombre: 'Otro', precio: null }
      ]
    },
    cargas: [],
    mant: {}
  };
}
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaults();
    const d = JSON.parse(raw);
    const def = defaults();
    d.cfg = Object.assign(def.cfg, d.cfg || {});
    d.cargas = Array.isArray(d.cargas) ? d.cargas : [];
    d.mant = d.mant && typeof d.mant === 'object' ? d.mant : {};
    return d;
  } catch (e) { return defaults(); }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(D)); }
  catch (e) { toast('No se pudo guardar'); }
}

let D = load();

// Foto del coche: aparte de los datos para que las copias .json sigan siendo pequeñas.
const FOTO_KEY = 'miByd.foto';
function loadFoto() { try { return localStorage.getItem(FOTO_KEY); } catch (e) { return null; } }
let FOTO = loadFoto();
// v4: la imagen del Atto 3 (atto3.png) pasa a ser la de Inicio. Una foto puesta antes en el móvil la tapaba,
// así que se quita una sola vez. Después se puede volver a poner otra con el botón Tu foto.
try {
  if (localStorage.getItem('miByd.fotoDefecto') !== '1') {
    localStorage.removeItem(FOTO_KEY); FOTO = null;
    localStorage.setItem('miByd.fotoDefecto', '1');
  }
} catch (e) { /* sin almacenamiento: no pasa nada */ }
function setFoto(file) {
  const rd = new FileReader();
  rd.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 1000;
      const sc = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const url = cv.toDataURL('image/jpeg', 0.82);
      try { localStorage.setItem(FOTO_KEY, url); FOTO = url; render.keep = true; render(); toast('Foto guardada'); }
      catch (e) { toast('La foto no cabe: prueba con otra'); }
    };
    img.onerror = () => toast('No se pudo leer la foto');
    img.src = rd.result;
  };
  rd.readAsDataURL(file);
}
const S = { tab: 'inicio', sheet: null, form: null, toast: null };

const lugarById = (id) => D.cfg.lugares.find((l) => l.id === id) || { id, nombre: id || 'Sin lugar', precio: null };
const sortedCargas = () => D.cargas.slice().sort((a, b) => (a.fecha === b.fecha ? (a.km || 0) - (b.km || 0) : a.fecha < b.fecha ? -1 : 1));

// ---------- Cálculos ----------
function currentKm() {
  let m = Number(D.cfg.kmEntrega) || 0;
  D.cargas.forEach((c) => { if (c.km > m) m = c.km; });
  Object.values(D.mant).forEach((arr) => arr.forEach((r) => { if (r.km > m) m = r.km; }));
  return m;
}
// Km al día: con tus datos reales si hay al menos 14 días; si no, la estimación anual.
function pace() {
  const pts = [{ f: D.cfg.entrega, k: Number(D.cfg.kmEntrega) || 0 }];
  D.cargas.forEach((c) => { if (c.km > 0) pts.push({ f: c.fecha, k: c.km }); });
  pts.sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : a.k - b.k));
  const a = pts[0], b = pts[pts.length - 1];
  const days = daysBetween(a.f, b.f);
  if (days >= 14 && b.k > a.k) return { v: (b.k - a.k) / days, real: true };
  return { v: (Number(D.cfg.kmAno) || 15000) / 365, real: false };
}
function maintDef(item) {
  if (item.id === 'rev') {
    const iv = [Number(D.cfg.revMeses) || 12, Number(D.cfg.revKm) || 20000];
    return { first: iv, every: iv };
  }
  return item;
}
function maintStatus(item) {
  const def = maintDef(item);
  const hist = (D.mant[item.id] || []).slice().sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const last = hist[hist.length - 1];
  const base = last ? { fecha: last.fecha, km: last.km } : { fecha: D.cfg.entrega, km: Number(D.cfg.kmEntrega) || 0 };
  const [mo, k] = last ? def.every : def.first;
  const today = todayISO();
  const cur = currentKm();
  const p = pace();
  const byTime = mo ? addMonths(base.fecha, mo) : null;
  const dueKm = k ? base.km + k : null;
  let byKm = null;
  if (dueKm != null) byKm = cur >= dueKm ? today : addDays(today, Math.ceil((dueKm - cur) / p.v));
  let due = byTime && byKm ? (byTime < byKm ? byTime : byKm) : byTime || byKm;
  const reason = byTime && byKm ? (byTime <= byKm ? 'tiempo' : 'km') : byTime ? 'tiempo' : 'km';
  const days = daysBetween(today, due);
  const kmLeft = dueKm != null ? dueKm - cur : null;
  let state = 'ok';
  if (days < 0 || (kmLeft != null && kmLeft <= 0)) state = 'late';
  else if (days <= 30 || (kmLeft != null && kmLeft <= 1000)) state = 'soon';
  // progreso: lo que más avanzado vaya, el tiempo o los km
  let prog = 0;
  if (mo) prog = Math.max(prog, daysBetween(base.fecha, today) / Math.max(1, daysBetween(base.fecha, byTime)));
  if (k) prog = Math.max(prog, (cur - base.km) / k);
  return { item, def, base, last, byTime, dueKm, byKm, due, days, kmLeft, state, reason, prog: Math.max(0, Math.min(1, prog)), count: hist.length };
}

function stats(list) {
  const cs = list.slice().sort((a, b) => (a.fecha === b.fecha ? (a.km || 0) - (b.km || 0) : a.fecha < b.fecha ? -1 : 1));
  const r = { n: cs.length, kwh: 0, eur: 0, dcKwh: 0, byLugar: {}, bySpeed: {}, min: null, max: null };
  cs.forEach((c) => {
    r.kwh += c.kwh || 0; r.eur += c.precio || 0;
    if (SPEEDS[c.vel] && SPEEDS[c.vel].dc) r.dcKwh += c.kwh || 0;
    const L = (r.byLugar[c.lugar] = r.byLugar[c.lugar] || { n: 0, kwh: 0, eur: 0 });
    L.n++; L.kwh += c.kwh || 0; L.eur += c.precio || 0;
    const V = (r.bySpeed[c.vel] = r.bySpeed[c.vel] || { n: 0, kwh: 0, eur: 0 });
    V.n++; V.kwh += c.kwh || 0; V.eur += c.precio || 0;
    if (c.kwh > 0 && c.precio != null) {
      const pk = c.precio / c.kwh;
      if (!r.min || pk < r.min.pk) r.min = { c, pk };
      if (!r.max || pk > r.max.pk) r.max = { c, pk };
    }
  });
  r.eurKwh = r.kwh > 0 ? r.eur / r.kwh : null;
  // Consumo: la energía de cada carga repone los km hechos desde la anterior, así que la primera no cuenta.
  const withKm = cs.filter((c) => c.km > 0);
  if (withKm.length >= 2) {
    const first = withKm[0], lastC = withKm[withKm.length - 1];
    r.kmSpan = lastC.km - first.km;
    const rest = withKm.slice(1);
    r.kwhUsed = rest.reduce((s, c) => s + (c.kwh || 0), 0);
    r.eurUsed = rest.reduce((s, c) => s + (c.precio || 0), 0);
    if (r.kmSpan > 0) {
      r.cons = (r.kwhUsed / r.kmSpan) * 100;
      r.c100 = (r.eurUsed / r.kmSpan) * 100;
      r.gas = (r.kmSpan * D.cfg.gasL100 / 100) * D.cfg.gasPrecio;
      r.litros = r.kmSpan * D.cfg.gasL100 / 100;
      r.ahorro = r.gas - r.eurUsed;
    }
  }
  return r;
}
function monthKey(s) { return s.slice(0, 7); }
function thisMonth() { return todayISO().slice(0, 7); }

// ---------- Render ----------
function toast(msg) {
  S.toast = msg; renderToast();
  clearTimeout(toast.t); toast.t = setTimeout(() => { S.toast = null; renderToast(); }, 2200);
}
function renderToast() {
  let el = $('#toast');
  if (!S.toast) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = S.toast;
}

function render() {
  const app = $('#app');
  const scroll = $('.screen') ? $('.screen').scrollTop : 0;
  let html = '';
  if (S.tab === 'inicio') html = screenInicio();
  else if (S.tab === 'cargas') html = screenCargas();
  else if (S.tab === 'ahorro') html = screenAhorro();
  else html = screenAjustes();
  html += tabbar();
  if (S.sheet) html += `<div class="backdrop" data-act="close"></div>` + renderSheet();
  app.innerHTML = html;
  if (render.keep) { const sc = $('.screen'); if (sc) sc.scrollTop = scroll; render.keep = false; }
}

function tabbar() {
  const t = (id, label, path) => `<button class="tab ${S.tab === id ? 'on' : ''}" data-act="tab" data-v="${id}">${icon(path, 24)}<span>${label}</span></button>`;
  return `<nav class="tabbar" aria-label="Principal">
    ${t('inicio', 'Inicio', P.home)}
    ${t('ahorro', 'Ahorro', P.trend)}
    <button class="fab" data-act="new" aria-label="Nueva carga">${icon(P.plus, 28, 2.4)}</button>
    ${t('cargas', 'Cargas', P.list)}
    ${t('ajustes', 'Ajustes', P.gear)}
  </nav>`;
}

function head(title, eyebrow) {
  return `<header class="head"><div><p class="eyebrow">${esc(eyebrow || '')}</p><h1 class="title">${esc(title)}</h1></div></header>`;
}

function cargaRow(c) {
  const L = lugarById(c.lugar);
  const sp = SPEEDS[c.vel];
  const pk = c.kwh > 0 && c.precio != null ? c.precio / c.kwh : null;
  return `<li><button class="mov ${sp && sp.dc ? 'k-dc' : 'k-ac'}" data-act="edit" data-id="${c.id}">
    <span class="ic">${icon(P.bolt, 20)}</span>
    <span class="txt"><span class="t">${esc(L.nombre)}</span><span class="s">${fmtDate(c.fecha, false)} · ${c.km ? km(c.km) : 'sin km'}${sp ? ' · ' + sp.label : ''}</span></span>
    <span class="a2"><span class="a">${eur(c.precio)}</span><span class="s">${fmtN(c.kwh, 1)} kWh${pk != null ? ' · ' + fmtN(pk, 3) + ' €/kWh' : ''}</span></span>
  </button></li>`;
}

function maintRow(st) {
  const cls = st.state === 'late' ? 'k-late' : st.state === 'soon' ? 'k-mant k-soon' : 'k-mant';
  const when = st.state === 'late' ? 'Pendiente' : fmtDate(st.due);
  const sub = [st.item.who];
  if (st.dueKm != null) sub.push('a los ' + km(st.dueKm));
  return `<li><button class="mov ${cls}" data-act="maint" data-id="${st.item.id}">
    <span class="ic">${icon(st.state === 'late' ? P.alert : P.wrench, 19)}</span>
    <span class="txt"><span class="t">${esc(st.item.name)}</span><span class="s">${esc(sub.join(' · '))}</span></span>
    <span class="a2"><span class="a">${when}</span><span class="s">${st.state === 'late' ? '' : inDays(st.days)}</span></span>
  </button></li>`;
}

function screenInicio() {
  const rev = maintStatus(MAINT[0]);
  const others = MAINT.slice(1).map(maintStatus).sort((a, b) => (a.due < b.due ? -1 : 1));
  const next = others[0];
  const rest = others.slice(1);
  const p = pace();
  const color = rev.state === 'late' ? 'var(--red)' : rev.state === 'soon' ? 'var(--orange)' : 'var(--green)';
  const reasonTxt = rev.reason === 'km'
    ? `Llegarás a los ${km(rev.dueKm)} antes de que se cumplan ${rev.def[rev.last ? 'every' : 'first'][0]} meses.`
    : `Se cumplen ${rev.def[rev.last ? 'every' : 'first'][0]} meses antes de llegar a los ${km(rev.dueKm)}.`;
  const nextCls = next.state === 'late' ? 'k-late' : next.state === 'soon' ? 'k-dc' : 'k-mant';
  const nextCol = next.state === 'late' ? 'var(--red)' : next.state === 'soon' ? 'var(--orange)' : 'var(--text)';
  const nextWho = next.item.who === 'Tú' ? 'Lo haces tú' : next.item.who;
  const nextEvery = next.def.every[0] && !next.def.every[1] ? (next.def.every[0] === 1 ? 'cada mes' : 'cada ' + next.def.every[0] + ' meses') : (next.dueKm != null ? 'a los ' + km(next.dueKm) : '');

  const foto = FOTO
    ? `<label class="car-photo has" aria-label="Cambiar la foto del coche"><img src="${FOTO}" alt="${esc(D.cfg.coche)}"><span class="car-photo-edit">${icon(P.camera, 16)} Cambiar</span><input type="file" accept="image/*" data-act="foto" class="hide"></label>
       <button class="link" data-act="foto-quitar" style="align-self:center;margin-top:-6px">Volver a la imagen del Atto 3</button>`
    : `<label class="car-photo png" aria-label="Poner tu propia foto del coche"><img src="atto3.png?v=5" alt="${esc(D.cfg.coche)} azul"><span class="car-photo-edit">${icon(P.camera, 16)} Tu foto</span><input type="file" accept="image/*" data-act="foto" class="hide"></label>`;

  return `<main class="screen">
    ${head('Mi BYD', 'Hola')}
    ${foto}
    <div class="car-name"><p>${esc(D.cfg.coche)}</p><p class="small muted">Entregado el ${fmtLong(D.cfg.entrega)}</p></div>

    <section class="card km-card">
      <span class="km-ic">${icon(P.gauge, 24)}</span>
      <div class="km-txt"><span class="small muted">Kilómetros hechos</span><span class="km-big">${km(currentKm())}</span><span class="xs muted">${fmtN(p.v, 0)} km al día · unos ${fmtN(p.v * 365)} al año${p.real ? '' : ' (estimado)'}</span></div>
    </section>

    <section class="card">
      <span class="muted small">Próximo mantenimiento</span>
      <button class="mov ${nextCls}" data-act="maint" data-id="${next.item.id}" style="min-height:44px">
        <span class="ic">${icon(next.state === 'late' ? P.alert : P.wrench, 19)}</span>
        <span class="txt"><span class="t" style="font-size:17px;white-space:normal">${esc(next.item.name)}</span><span class="s" style="font-size:13px">${esc(nextWho)}${nextEvery ? ' · ' + nextEvery : ''}</span></span>
        <span class="a2"><span class="a" style="color:${nextCol}">${next.state === 'late' ? 'Pendiente' : fmtDate(next.due, false)}</span><span class="s">${next.state === 'late' ? '' : inDays(next.days)}</span></span>
      </button>
      <div class="divider"></div>
      <div class="row-between"><span class="muted small">Revisión oficial en el taller${rev.count ? ' · nº ' + (rev.count + 1) : ''}</span><span class="small" style="color:${color};font-weight:600">${rev.state === 'late' ? 'Toca ya' : inDays(rev.days)}</span></div>
      <p class="big-date">${fmtLong(rev.due)}</p>
      <div class="bar"><span style="width:${Math.round(rev.prog * 100)}%;background:${color}"></span></div>
      <p class="hero-sub">${rev.kmLeft > 0 ? 'Faltan ' + km(rev.kmLeft) + '. ' : ''}${reasonTxt}</p>
      <button class="pill-btn" data-act="maint" data-id="rev" style="align-self:flex-start">${icon(P.check, 18, 2)} Marcar revisión como hecha</button>
    </section>

    <h2 class="h2">Todo el mantenimiento</h2>
    <ul class="list">${rest.map(maintRow).join('')}</ul>
    <p class="hint">Según el manual del ATTO 3. Pulsa uno para marcarlo como hecho.</p>
  </main>`;
}

function screenAhorro() {
  const r = stats(D.cargas);
  const c = D.cfg;
  const gas100 = c.gasL100 * c.gasPrecio;
  const otro = `<section class="card cmp">
      <div class="row-between"><h2 class="h2" style="font-size:17px">Tu otro coche</h2><button class="link" data-act="cfg-gas">Cambiar</button></div>
      <div class="row-between"><span class="muted">Consumo</span><span>${fmtN(c.gasL100, 1)} L/100 km</span></div>
      <div class="row-between"><span class="muted">Precio de la gasolina</span><span>${fmtN(c.gasPrecio, 2)} €/L</span></div>
      <p class="hint">El ahorro compara lo que gastas cargando con lo que habrías pagado en gasolina haciendo los mismos km.</p>
    </section>`;
  if (r.gas == null) {
    return `<main class="screen">${head('Ahorro', 'Frente a tu coche de gasolina')}
      <div class="empty">El ahorro sale a partir de la segunda carga con kilómetros. Apunta tus cargas con <b>+</b> y aquí verás cuánto te ahorras.</div>
      ${otro}</main>`;
  }
  const p = pace();
  const kmAno = p.v * 365;
  const gasAno = kmAno * gas100 / 100;
  const elAno = kmAno * r.c100 / 100;
  const pctEl = r.gas > 0 ? Math.max(0, Math.min(100, (r.eurUsed / r.gas) * 100)) : 0;
  const dif100 = gas100 - r.c100;
  return `<main class="screen">
    ${head('Ahorro', 'Frente a tu coche de gasolina')}
    <section class="card save-hero">
      <span class="small" style="color:#86EFAC">${r.ahorro >= 0 ? 'Llevas ahorrado' : 'Llevas gastado de más'}</span>
      <p class="hero-amount ${r.ahorro >= 0 ? 'green' : 'red'}">${eur(Math.abs(r.ahorro))}</p>
      <p class="hero-sub" style="color:#D4D4D8">En ${km(r.kmSpan)} desde que apuntas cargas. Son ${fmtN(r.litros)} litros de gasolina que no has comprado.</p>
    </section>

    <section class="card">
      <h2 class="h2" style="font-size:17px">Lo que has gastado</h2>
      <div class="cmp-bar"><div class="row-between"><span>Con gasolina habrías pagado</span><b>${eur(r.gas)}</b></div><div class="hbar thick"><span style="width:100%;background:var(--orange)"></span></div></div>
      <div class="cmp-bar"><div class="row-between"><span>Con el BYD has pagado</span><b>${eur(r.eurUsed)}</b></div><div class="hbar thick"><span style="width:${pctEl.toFixed(1)}%;background:var(--green)"></span></div></div>
    </section>

    <section class="card">
      <h2 class="h2" style="font-size:17px">Cada 100 km</h2>
      <div class="grid2">
        <div class="stat"><span class="k">Gasolina</span><span class="v orange">${eur(gas100)}</span></div>
        <div class="stat"><span class="k">BYD</span><span class="v green">${eur(r.c100)}</span></div>
      </div>
      <p class="hint">${dif100 >= 0 ? 'Ahorras ' + eur(dif100) + ' cada 100 km, un ' + Math.round((dif100 / gas100) * 100) + '% menos.' : 'Te cuesta ' + eur(-dif100) + ' más cada 100 km.'}</p>
    </section>

    <section class="card cmp">
      <h2 class="h2" style="font-size:17px">Si sigues a este ritmo</h2>
      <div class="row-between"><span class="muted">Km al año</span><span>${km(kmAno)}</span></div>
      <div class="row-between"><span class="muted">Gasolina al año</span><span>${eur(gasAno, 0)}</span></div>
      <div class="row-between"><span class="muted">BYD al año</span><span>${eur(elAno, 0)}</span></div>
      <div class="divider"></div>
      <div class="row-between"><span>Ahorro al año</span><span class="${gasAno - elAno >= 0 ? 'green' : 'red'}" style="font-size:20px">≈ ${eur(gasAno - elAno, 0)}</span></div>
    </section>

    ${otro}
  </main>`;
}

function barList(obj, labelFn, total) {
  const keys = Object.keys(obj).sort((a, b) => obj[b].kwh - obj[a].kwh);
  if (!keys.length) return '';
  return `<ul class="list">${keys.map((k) => {
    const o = obj[k];
    const pct = total > 0 ? o.kwh / total : 0;
    return `<li style="padding:12px 0;display:flex;flex-direction:column;gap:8px">
      <div class="row-between"><span style="font-weight:600;font-size:15px">${esc(labelFn(k))}</span><span class="small muted">${Math.round(pct * 100)}% de los kWh</span></div>
      <div class="hbar"><span style="width:${(pct * 100).toFixed(1)}%;background:var(--green)"></span></div>
      <div class="row-between small muted"><span>${o.n} ${o.n === 1 ? 'carga' : 'cargas'} · ${fmtN(o.kwh, 1)} kWh</span><span>${eur(o.eur)} · ${o.kwh > 0 ? fmtN(o.eur / o.kwh, 3) + ' €/kWh' : '—'}</span></div>
    </li>`;
  }).join('')}</ul>`;
}

function monthChart() {
  const cur = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(cur.getFullYear(), cur.getMonth() - i, 1);
    const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const g = D.cargas.filter((c) => monthKey(c.fecha) === k);
    months.push({ k, m: d.getMonth(), eur: g.reduce((s, c) => s + (c.precio || 0), 0), cur: i === 0 });
  }
  const max = Math.max(1, ...months.map((x) => x.eur));
  return `<div class="chart" style="grid-template-columns:repeat(6,minmax(0,1fr))">${months.map((x) => `
    <div class="col"><span class="val">${x.eur ? fmtN(x.eur) + '€' : ''}</span>
      <div class="bar-v solo ${x.cur ? 'cur' : ''}" style="height:110px"><span class="sp" style="height:${(x.eur / max) * 100}%"></span></div>
      <span class="lbl ${x.cur ? 'cur' : ''}">${MONTHS_SHORT[x.m]}</span></div>`).join('')}</div>`;
}

function cargasHist() {
  const cs = sortedCargas().reverse();
  const groups = {};
  cs.forEach((c) => { (groups[monthKey(c.fecha)] = groups[monthKey(c.fecha)] || []).push(c); });
  return Object.keys(groups).map((k) => {
    const [y, m] = k.split('-').map(Number);
    const g = groups[k];
    const tot = g.reduce((s, c) => s + (c.precio || 0), 0);
    const kwh = g.reduce((s, c) => s + (c.kwh || 0), 0);
    return `<p class="month-h"><span>${MONTHS[m - 1]} ${y}</span><span>${eur(tot)} · ${fmtN(kwh, 1)} kWh</span></p>
      <ul class="list">${g.map(cargaRow).join('')}</ul>`;
  }).join('');
}

function screenCargas() {
  const r = stats(D.cargas);
  if (!r.n) {
    return `<main class="screen">${head('Cargas', 'Resumen e historial')}
      <div class="empty">Aún no has apuntado ninguna carga.<br>Pulsa <b>+</b> cada vez que cargues el coche y aquí verás lo que gastas, tu consumo y dónde te sale más barato cargar.</div></main>`;
  }
  const lastC = sortedCargas().slice(-1)[0];
  const sinceLast = daysBetween(lastC.fecha, todayISO());
  return `<main class="screen">
    ${head('Cargas', 'Resumen de tus ' + r.n + (r.n === 1 ? ' carga' : ' cargas'))}
    <section class="card">
      <span class="muted small">Gasto total en carga</span>
      <p class="hero-amount">${eur(r.eur)}</p>
      <div class="grid2">
        <div class="stat"><span class="k">Energía cargada</span><span class="v">${fmtN(r.kwh, 1)} kWh</span></div>
        <div class="stat"><span class="k">Precio medio</span><span class="v">${r.eurKwh != null ? fmtN(r.eurKwh, 3) + ' €/kWh' : '—'}</span></div>
      </div>
    </section>

    <section class="card">
      <h2 class="h2" style="font-size:17px">Consumo y coste</h2>
      <div class="grid2">
        <div class="stat"><span class="k">Consumo medio</span><span class="v">${r.cons != null ? fmtN(r.cons, 1) + ' kWh/100' : '—'}</span></div>
        <div class="stat"><span class="k">Coste por 100 km</span><span class="v">${eur(r.c100)}</span></div>
        <div class="stat"><span class="k">Coste por km</span><span class="v">${r.c100 != null ? fmtN(r.c100 / 100, 3) + ' €' : '—'}</span></div>
        <div class="stat"><span class="k">Km registrados</span><span class="v">${km(r.kmSpan)}</span></div>
        <div class="stat"><span class="k">kWh por carga</span><span class="v">${fmtN(r.kwh / r.n, 1)}</span></div>
        <div class="stat"><span class="k">Carga rápida (DC)</span><span class="v">${r.kwh > 0 ? Math.round((r.dcKwh / r.kwh) * 100) + '%' : '—'}</span></div>
      </div>
      ${r.cons == null ? '<p class="hint">El consumo sale a partir de la segunda carga con kilómetros: los kWh de cada carga reponen lo que gastaste desde la anterior.</p>' : ''}
      ${r.kwh > 0 && r.dcKwh / r.kwh > 0.5 ? '<p class="warn">Más de la mitad de tu energía es carga rápida. Para cuidar la batería conviene que la mayoría sea en AC.</p>' : ''}
    </section>

    <section class="card">
      <div class="row-between"><h2 class="h2" style="font-size:17px">Gasto por mes</h2><span class="small muted">Este mes: ${eur(stats(D.cargas.filter((c) => monthKey(c.fecha) === thisMonth())).eur)}</span></div>
      ${monthChart()}
    </section>

    <h2 class="h2">Por lugar</h2>
    ${barList(r.byLugar, (k) => lugarById(k).nombre, r.kwh)}

    <h2 class="h2">Por velocidad</h2>
    ${barList(r.bySpeed, (k) => (SPEEDS[k] ? SPEEDS[k].label + ' (' + SPEEDS[k].sub + ')' : 'Sin indicar'), r.kwh)}

    <section class="card cmp">
      <div class="row-between"><span class="muted">Carga más barata</span><span>${r.min ? fmtN(r.min.pk, 3) + ' €/kWh' : '—'}</span></div>
      ${r.min ? `<p class="hint" style="margin-top:-6px">${esc(lugarById(r.min.c.lugar).nombre)} · ${fmtDate(r.min.c.fecha)}</p>` : ''}
      <div class="row-between"><span class="muted">Carga más cara</span><span>${r.max ? fmtN(r.max.pk, 3) + ' €/kWh' : '—'}</span></div>
      ${r.max ? `<p class="hint" style="margin-top:-6px">${esc(lugarById(r.max.c.lugar).nombre)} · ${fmtDate(r.max.c.fecha)}</p>` : ''}
      <div class="divider"></div>
      <div class="row-between"><span class="muted">Última carga</span><span>${sinceLast === 0 ? 'hoy' : 'hace ' + sinceLast + (sinceLast === 1 ? ' día' : ' días')}</span></div>
    </section>

    <h2 class="h2">Historial</h2>
    ${cargasHist()}
  </main>`;
}

function screenAjustes() {
  const c = D.cfg;
  const row = (act, label, val) => `<li><button class="setrow" data-act="${act}"><span>${label}</span><span class="chev">${val != null ? `<span class="muted">${esc(val)}</span>` : ''}${icon(P.chev, 16, 2)}</span></button></li>`;
  const hist = [];
  MAINT.forEach((m) => (D.mant[m.id] || []).forEach((r, i) => hist.push({ m, r, i })));
  hist.sort((a, b) => (a.r.fecha < b.r.fecha ? 1 : -1));
  return `<main class="screen">
    ${head('Ajustes', 'Mi BYD')}
    <ul class="list">
      ${row('cfg-coche', 'Coche y kilómetros', fmtDate(c.entrega))}
      ${row('cfg-rev', 'Intervalo de revisión', c.revMeses + ' m · ' + fmtN(c.revKm) + ' km')}
      ${row('cfg-lugares', 'Lugares de carga y precios', c.lugares.length + ' lugares')}
      ${row('cfg-gas', 'Tu otro coche (gasolina)', fmtN(c.gasL100, 1) + ' L · ' + fmtN(c.gasPrecio, 2) + ' €')}
    </ul>

    <h2 class="h2">Mantenimiento hecho</h2>
    ${hist.length ? `<ul class="list">${hist.map((h) => `<li><div class="mov k-mant">
      <span class="ic">${icon(P.check, 18, 2)}</span>
      <span class="txt"><span class="t">${esc(h.m.name)}</span><span class="s">${fmtDate(h.r.fecha)} · ${km(h.r.km)}</span></span>
      <button class="icon-btn" style="background:transparent" data-act="del-mant" data-id="${h.m.id}" data-i="${h.i}" aria-label="Borrar">${icon(P.trash, 18)}</button>
    </div></li>`).join('')}</ul>` : '<div class="empty">Cuando marques una revisión o un mantenimiento como hecho, aparecerá aquí.</div>'}

    <h2 class="h2">Datos</h2>
    <ul class="list">
      ${row('export', 'Exportar copia (.json)')}
      <li><label class="setrow" style="cursor:pointer"><span>Importar copia</span><span class="chev">${icon(P.chev, 16, 2)}</span><input type="file" accept=".json,application/json" data-act="import" class="hide"></label></li>
      ${row('csv', 'Exportar cargas (.csv)')}
      ${row('help', 'Instalar en el móvil')}
      <li><button class="setrow danger" data-act="reset"><span>Borrar todos los datos</span></button></li>
    </ul>
    <p class="hint">Los datos se guardan solo en este móvil. Exporta una copia de vez en cuando por si cambias de móvil o borras los datos del navegador.</p>
  </main>`;
}

// ---------- Hojas ----------
function openSheet(name, form) { S.sheet = name; S.form = form || {}; render(); }
function closeSheet() { S.sheet = null; S.form = null; render(); }

function renderSheet() {
  const f = S.form;
  switch (S.sheet) {
    case 'carga': return sheetCarga(f);
    case 'maint': return sheetMaint(f);
    case 'cfg-coche': return sheetCfg('Coche y kilómetros', [
      ['coche', 'Coche', 'text'], ['entrega', 'Fecha de entrega', 'date'], ['kmEntrega', 'Km en la entrega', 'num'], ['kmAno', 'Km al año (estimación)', 'num']
    ], 'Los km al año solo se usan hasta que tengas al menos dos semanas de cargas con kilómetros. Después la app usa tu media real.');
    case 'cfg-rev': return sheetCfg('Intervalo de revisión', [['revMeses', 'Cada (meses)', 'num'], ['revKm', 'Cada (km)', 'num']],
      'El manual del ATTO 3 dice 12 meses o 20.000 km. BYD España anunció 2 años o 30.000 km para sus eléctricos: pon el que te confirme el concesionario.');
    case 'cfg-gas': return sheetCfg('Tu otro coche (gasolina)', [['gasL100', 'Consumo (L/100 km)', 'dec'], ['gasPrecio', 'Precio (€/L)', 'dec']],
      'Para calcular el ahorro: lo que habrías gastado con un coche de gasolina haciendo los mismos km.');
    case 'cfg-lugares': return sheetLugares(f);
    case 'help': return sheetHelp();
    default: return '';
  }
}

function sheetCarga(f) {
  const L = lugarById(f.lugar);
  const kwh = num(f.kwh);
  const auto = !f.precioTocado && L.precio != null && kwh > 0;
  const precioVal = auto ? numIn(kwh * L.precio) : f.precio;
  const prev = sortedCargas().filter((c) => c.id !== f.id && c.fecha <= f.fecha && c.km > 0).slice(-1)[0];
  const kmv = num(f.km);
  const warnKm = prev && kmv > 0 && kmv < prev.km;
  const ok = kwh > 0 && kmv > 0 && f.fecha && f.lugar && f.vel;
  return `<div class="sheet" role="dialog" aria-label="${f.id ? 'Editar carga' : 'Nueva carga'}">
    <div class="grabber"></div>
    <div class="sheet-head"><button class="link" data-act="close" style="color:var(--text2)">Cancelar</button><h2>${f.id ? 'Editar carga' : 'Nueva carga'}</h2><span style="width:60px"></span></div>
    <div class="amount-wrap">
      <span class="lbl-sm">Energía cargada</span>
      <div class="amount-row"><input class="amount-in" inputmode="decimal" placeholder="0" value="${esc(f.kwh || '')}" data-f="kwh" style="width:170px"><span class="euro" style="font-size:28px">kWh</span></div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px"><span class="lbl-sm">Dónde</span>
      <div class="chips">${D.cfg.lugares.map((l) => `<button class="chip ${f.lugar === l.id ? 'on' : ''}" data-act="pick" data-k="lugar" data-v="${l.id}">${esc(l.nombre)}</button>`).join('')}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px"><span class="lbl-sm">Velocidad</span>
      <div class="chips grid2c">${SPEED_ORDER.map((k) => `<button class="chip ${f.vel === k ? 'on' : ''}" data-act="pick" data-k="vel" data-v="${k}"><b>${SPEEDS[k].label}</b><br><span style="font-size:11px;opacity:.8">${SPEEDS[k].sub}</span></button>`).join('')}</div>
    </div>
    <div class="form">
      <label class="field"><span>Fecha</span><input type="date" value="${esc(f.fecha)}" data-f="fecha"></label>
      <label class="field"><span>Km del coche</span><input inputmode="numeric" placeholder="${prev ? fmtN(prev.km) : '0'}" value="${esc(f.km || '')}" data-f="km"></label>
      <label class="field"><span>Precio total (€)</span><input inputmode="decimal" placeholder="0,00" value="${esc(precioVal || '')}" data-f="precio" id="precio-in"></label>
      <label class="field"><span>Nota</span><input placeholder="Opcional" value="${esc(f.nota || '')}" data-f="nota"></label>
    </div>
    <p class="hint" id="precio-hint">${L.precio != null ? `En ${esc(L.nombre)} el precio se calcula solo a ${fmtN(L.precio, 3)} €/kWh. Puedes cambiarlo.` : 'Pon lo que te ha costado. Si cargas gratis, pon 0.'}</p>
    <p class="warn" id="km-warn" ${warnKm ? '' : 'hidden'}>${prev ? `Los km son menos que en la carga anterior (${km(prev.km)}). Revísalos.` : ''}</p>
    <button class="primary" data-act="save-carga" ${ok ? '' : 'disabled'}>${ok ? 'Guardar carga' : 'Faltan kWh, km, lugar o velocidad'}</button>
    ${f.id ? '<button class="secondary danger" data-act="del-carga">Borrar carga</button>' : ''}
  </div>`;
}

function sheetMaint(f) {
  const item = MAINT.find((m) => m.id === f.item);
  const st = maintStatus(item);
  const [mo, k] = st.last ? st.def.every : st.def.first;
  const iv = [mo ? mo + (mo === 1 ? ' mes' : ' meses') : null, k ? fmtN(k) + ' km' : null].filter(Boolean).join(' o ');
  return `<div class="sheet" role="dialog" aria-label="${esc(item.name)}">
    <div class="grabber"></div>
    <div class="sheet-head"><button class="link" data-act="close" style="color:var(--text2)">Cancelar</button><h2>${esc(item.name)}</h2><span style="width:60px"></span></div>
    <div class="box"><span class="muted">Toca</span><span style="font-weight:600">${st.state === 'late' ? 'Ya (pendiente)' : fmtDate(st.due) + ' · ' + inDays(st.days)}</span></div>
    <p class="hint">Cada ${iv}, lo que llegue antes. ${st.last ? 'Última vez: ' + fmtDate(st.last.fecha) + ' con ' + km(st.last.km) + '.' : 'Aún no lo has marcado nunca: cuenta desde la entrega.'}</p>
    <span class="lbl-sm">Marcar como hecho</span>
    <div class="form">
      <label class="field"><span>Fecha</span><input type="date" value="${esc(f.fecha)}" data-f="fecha"></label>
      <label class="field"><span>Km del coche</span><input inputmode="numeric" value="${esc(f.km)}" data-f="km"></label>
    </div>
    <button class="primary" data-act="save-maint">Hecho</button>
  </div>`;
}

function sheetCfg(title, fields, hint) {
  const f = S.form;
  return `<div class="sheet" role="dialog" aria-label="${esc(title)}">
    <div class="grabber"></div>
    <div class="sheet-head"><button class="link" data-act="close" style="color:var(--text2)">Cancelar</button><h2>${esc(title)}</h2><span style="width:60px"></span></div>
    <div class="form">${fields.map(([k, label, type]) => `<label class="field"><span>${label}</span><input ${type === 'date' ? 'type="date"' : type === 'text' ? '' : `inputmode="${type === 'dec' ? 'decimal' : 'numeric'}"`} value="${esc(f[k] == null ? '' : f[k])}" data-f="${k}"></label>`).join('')}</div>
    ${hint ? `<p class="hint">${hint}</p>` : ''}
    <button class="primary" data-act="save-cfg" data-keys="${fields.map((x) => x[0] + ':' + x[2]).join(',')}">Guardar</button>
  </div>`;
}

function sheetLugares(f) {
  return `<div class="sheet" role="dialog" aria-label="Lugares de carga">
    <div class="grabber"></div>
    <div class="sheet-head"><button class="link" data-act="close" style="color:var(--text2)">Cancelar</button><h2>Lugares de carga</h2><span style="width:60px"></span></div>
    <p class="hint">Si pones el precio por kWh de un lugar, al apuntar una carga allí el precio total se calcula solo. Déjalo vacío si cambia cada vez.</p>
    <div style="display:flex;flex-direction:column">
      <div class="lugar-row small muted"><span style="flex-grow:1">Nombre</span><span style="width:92px;text-align:right">€/kWh</span><span style="width:44px"></span></div>
      ${f.lugares.map((l, i) => `<div class="lugar-row">
        <input class="n" value="${esc(l.nombre)}" data-l="${i}" data-lf="nombre" placeholder="Nombre">
        <input class="p" inputmode="decimal" value="${esc(l.precio)}" data-l="${i}" data-lf="precio" placeholder="—">
        <button class="icon-btn" style="background:transparent" data-act="del-lugar" data-i="${i}" aria-label="Quitar">${icon(P.x, 18)}</button>
      </div>`).join('')}
    </div>
    <button class="ghost" data-act="add-lugar">${icon(P.plus, 18, 2)} Añadir lugar</button>
    <button class="primary" data-act="save-lugares">Guardar</button>
  </div>`;
}

function sheetHelp() {
  return `<div class="sheet" role="dialog" aria-label="Instalar en el móvil">
    <div class="grabber"></div>
    <div class="sheet-head"><span style="width:60px"></span><h2>Instalar en el móvil</h2><button class="link" data-act="close">Listo</button></div>
    <ol class="steps">
      <li>Abre esta página en <b>Chrome</b> en tu Android.</li>
      <li>Pulsa el menú <b>⋮</b> (arriba a la derecha).</li>
      <li>Elige <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>.</li>
      <li>Abre Mi BYD desde el icono: va a pantalla completa y funciona sin conexión.</li>
    </ol>
    <p class="hint">Los datos se quedan en Chrome de este móvil. Si desinstalas la app o borras los datos de Chrome, se pierden: exporta una copia antes.</p>
  </div>`;
}

// ---------- Acciones ----------
function newCarga() {
  const last = sortedCargas().slice(-1)[0];
  openSheet('carga', { fecha: todayISO(), km: '', lugar: last ? last.lugar : D.cfg.lugares[0] && D.cfg.lugares[0].id, vel: last ? last.vel : 'ac7', kwh: '', precio: '', nota: '' });
}
function editCarga(id) {
  const c = D.cargas.find((x) => x.id === id);
  if (!c) return;
  openSheet('carga', { id: c.id, fecha: c.fecha, km: c.km ? String(c.km) : '', lugar: c.lugar, vel: c.vel, kwh: numIn(c.kwh), precio: numIn(c.precio), precioTocado: true, nota: c.nota || '' });
}
function saveCarga() {
  const f = S.form;
  const L = lugarById(f.lugar);
  const kwh = num(f.kwh);
  let precio = num(f.precio);
  if (!f.precioTocado && L.precio != null && kwh > 0) precio = Math.round((kwh * L.precio + 1e-9) * 100) / 100;
  if (!(kwh > 0)) return toast('Pon los kWh cargados');
  const kmv = Math.round(num(f.km));
  if (!(kmv > 0)) return toast('Pon los km del coche');
  const rec = { id: f.id || uid(), fecha: f.fecha || todayISO(), km: kmv, lugar: f.lugar, vel: f.vel, kwh, precio: isFinite(precio) ? precio : null, nota: (f.nota || '').trim() };
  const i = D.cargas.findIndex((x) => x.id === rec.id);
  if (i >= 0) D.cargas[i] = rec; else D.cargas.push(rec);
  save();
  closeSheet();
  toast(f.id ? 'Carga actualizada' : 'Carga guardada');
}

function updateCargaLive() {
  // Recalcula el precio automático y el botón sin redibujar los campos (para no perder el teclado).
  const f = S.form;
  const L = lugarById(f.lugar);
  const kwh = num(f.kwh);
  const pin = $('#precio-in');
  if (pin && !f.precioTocado && L.precio != null) pin.value = kwh > 0 ? numIn(kwh * L.precio) : '';
  const ok = kwh > 0 && num(f.km) > 0 && f.fecha && f.lugar && f.vel;
  const prev = sortedCargas().filter((c) => c.id !== f.id && c.fecha <= f.fecha && c.km > 0).slice(-1)[0];
  const w = $('#km-warn');
  if (w) { w.hidden = !(prev && num(f.km) > 0 && num(f.km) < prev.km); if (prev) w.textContent = 'Los km son menos que en la carga anterior (' + km(prev.km) + '). Revísalos.'; }
  const btn = $('[data-act="save-carga"]');
  if (btn) { btn.disabled = !ok; btn.textContent = ok ? 'Guardar carga' : 'Faltan kWh, km, lugar o velocidad'; }
}

function exportData() {
  const blob = new Blob([JSON.stringify(D, null, 2)], { type: 'application/json' });
  download(blob, 'mi-byd-' + todayISO() + '.json');
}
function exportCSV() {
  const rows = [['Fecha', 'Km', 'Lugar', 'Velocidad', 'kWh', 'Precio (€)', '€/kWh', 'Nota']];
  sortedCargas().forEach((c) => rows.push([
    c.fecha, c.km || '', lugarById(c.lugar).nombre, SPEEDS[c.vel] ? SPEEDS[c.vel].label + ' ' + SPEEDS[c.vel].sub : '',
    numIn(c.kwh, 2), numIn(c.precio, 2), c.kwh > 0 && c.precio != null ? numIn(c.precio / c.kwh, 4) : '', c.nota || ''
  ]));
  const csv = '﻿' + rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'mi-byd-cargas-' + todayISO() + '.csv');
}
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast('Copia descargada');
}
function importData(file) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d || !Array.isArray(d.cargas) || !d.cfg) throw new Error('formato');
      if (!confirm('Esto reemplaza los datos de este móvil por los de la copia (' + d.cargas.length + ' cargas). ¿Seguir?')) return;
      localStorage.setItem(STORE_KEY, JSON.stringify(d));
      D = load(); render(); toast('Copia importada');
    } catch (e) { toast('Ese archivo no es una copia de Mi BYD'); }
  };
  rd.readAsText(file);
}

// ---------- Eventos ----------
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'INPUT') return;
  const act = el.dataset.act;
  switch (act) {
    case 'tab': S.tab = el.dataset.v; render(); window.scrollTo(0, 0); break;
    case 'new': newCarga(); break;
    case 'foto-quitar': try { localStorage.removeItem(FOTO_KEY); } catch (e) {} FOTO = null; render.keep = true; render(); toast('Imagen del Atto 3 puesta'); break;
    case 'edit': editCarga(el.dataset.id); break;
    case 'close': closeSheet(); break;
    case 'pick': S.form[el.dataset.k] = el.dataset.v; if (el.dataset.k === 'lugar') S.form.precioTocado = false; render(); break;
    case 'save-carga': saveCarga(); break;
    case 'del-carga':
      if (confirm('¿Borrar esta carga?')) { D.cargas = D.cargas.filter((c) => c.id !== S.form.id); save(); closeSheet(); toast('Carga borrada'); }
      break;
    case 'maint': openSheet('maint', { item: el.dataset.id, fecha: todayISO(), km: String(currentKm()) }); break;
    case 'save-maint': {
      const kmv = Math.round(num(S.form.km));
      if (!(kmv >= 0) || !S.form.fecha) return toast('Pon la fecha y los km');
      (D.mant[S.form.item] = D.mant[S.form.item] || []).push({ fecha: S.form.fecha, km: kmv });
      save(); closeSheet(); toast('Marcado como hecho');
      break;
    }
    case 'del-mant':
      if (confirm('¿Borrar este registro de mantenimiento?')) { D.mant[el.dataset.id].splice(Number(el.dataset.i), 1); save(); render.keep = true; render(); }
      break;
    case 'cfg-coche': case 'cfg-rev': case 'cfg-gas': {
      const f = {};
      Object.keys(D.cfg).forEach((k) => { if (typeof D.cfg[k] !== 'object') f[k] = typeof D.cfg[k] === 'number' ? numIn(D.cfg[k], 3) : D.cfg[k]; });
      openSheet(act, f); break;
    }
    case 'save-cfg': {
      const keys = el.dataset.keys.split(',').map((x) => x.split(':'));
      for (const [k, type] of keys) {
        const v = S.form[k];
        if (type === 'text' || type === 'date') { if (!v) return toast('Rellena todos los campos'); D.cfg[k] = v; }
        else { const n = num(v); if (!(n >= 0)) return toast('Revisa los números'); D.cfg[k] = type === 'num' ? Math.round(n) : n; }
      }
      if (!(D.cfg.revMeses > 0) || !(D.cfg.revKm > 0)) { D.cfg.revMeses = D.cfg.revMeses || 12; D.cfg.revKm = D.cfg.revKm || 20000; }
      save(); closeSheet(); toast('Guardado');
      break;
    }
    case 'cfg-lugares': openSheet('cfg-lugares', { lugares: D.cfg.lugares.map((l) => ({ id: l.id, nombre: l.nombre, precio: l.precio == null ? '' : numIn(l.precio, 3) })) }); break;
    case 'add-lugar': S.form.lugares.push({ id: uid(), nombre: '', precio: '' }); render(); break;
    case 'del-lugar': {
      const l = S.form.lugares[Number(el.dataset.i)];
      if (D.cargas.some((c) => c.lugar === l.id)) return toast('Tiene cargas apuntadas: cámbiale el nombre');
      S.form.lugares.splice(Number(el.dataset.i), 1); render(); break;
    }
    case 'save-lugares': {
      const ls = S.form.lugares.filter((l) => l.nombre.trim());
      if (!ls.length) return toast('Deja al menos un lugar');
      D.cfg.lugares = ls.map((l) => { const p = num(l.precio); return { id: l.id, nombre: l.nombre.trim(), precio: p >= 0 ? p : null }; });
      save(); closeSheet(); toast('Guardado');
      break;
    }
    case 'export': exportData(); break;
    case 'csv': exportCSV(); break;
    case 'help': openSheet('help'); break;
    case 'reset':
      if (confirm('¿Borrar todas las cargas, el mantenimiento y los ajustes de este móvil? No se puede deshacer.')) { localStorage.removeItem(STORE_KEY); D = load(); S.tab = 'inicio'; render(); toast('Datos borrados'); }
      break;
  }
});

document.addEventListener('input', (e) => {
  const t = e.target;
  if (!S.form) return;
  if (t.dataset.f) {
    S.form[t.dataset.f] = t.value;
    if (S.sheet === 'carga') {
      if (t.dataset.f === 'precio') S.form.precioTocado = true;
      updateCargaLive();
    }
  } else if (t.dataset.l != null) {
    S.form.lugares[Number(t.dataset.l)][t.dataset.lf] = t.value;
  }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.act === 'import' && t.files && t.files[0]) { importData(t.files[0]); t.value = ''; }
  if (t.dataset.act === 'foto' && t.files && t.files[0]) { setFoto(t.files[0]); t.value = ''; }
});

// ---------- Inicio ----------
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
