/* Brote · diario de comidas, macros, agua y ejercicio. Todo se guarda en este dispositivo. */
(function () {
'use strict';
// ---------- utilidades ----------
var $ = function (s, r) { return (r || document).querySelector(s); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function iso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
function hoyISO() { return iso(new Date()); }
function sumaDias(f, n) { var d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); }
function dow(f) { return (new Date(f + 'T12:00:00').getDay() + 6) % 7; } // 0 = lunes
var DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
var DIAS_L = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fechaBonita(f) {
  var h = hoyISO(); if (f === h) return 'Hoy'; if (f === sumaDias(h, -1)) return 'Ayer'; if (f === sumaDias(h, 1)) return 'Mañana';
  var d = new Date(f + 'T12:00:00'); return DIAS_L[dow(f)] + ' ' + d.getDate() + ' ' + MESES[d.getMonth()];
}
function r0(n) { return Math.round(n || 0); }
function r1(n) { return Math.round((n || 0) * 10) / 10; }
function num(v) { if (typeof v === 'number') return v; var n = parseFloat(String(v || '').replace(',', '.')); return isFinite(n) ? n : 0; }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function toast(t) { var e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.appendChild(e); setTimeout(function () { e.remove(); }, 2200); }

// ---------- almacenamiento ----------
var KEY = 'brote:v1';
var SLOTS = [['desayuno', 'Desayuno', '☀️'], ['comida', 'Comida', '🍽️'], ['cena', 'Cena', '🌙'], ['snack', 'Snacks', '🍎']];
function base() {
  return { v: 1, perfil: null, obj: null, dias: {}, alimentos: {}, recetas: {}, comidas: {}, favs: {}, recientes: [], pesos: {},
    aj: { tema: 'auto', consejos: true, racha: true, pasos: true, iaKey: '', iaModelo: '', iaTope: 40 }, iaUso: { f: '', n: 0 } };
}
var S = base();
function cargar() {
  try { var t = localStorage.getItem(KEY); if (t) { var o = JSON.parse(t); S = Object.assign(base(), o); S.aj = Object.assign(base().aj, o.aj || {}); } } catch (e) { console.warn(e); }
}
var idb = null;
function abrirIDB(cb) {
  if (!window.indexedDB) return cb && cb();
  var q = indexedDB.open('brote', 1);
  q.onupgradeneeded = function () { q.result.createObjectStore('kv'); };
  q.onsuccess = function () { idb = q.result; cb && cb(); };
  q.onerror = function () { cb && cb(); };
}
function idbPut(v) { if (!idb) return; try { idb.transaction('kv', 'readwrite').objectStore('kv').put(v, KEY); } catch (e) {} }
function idbGet(cb) { if (!idb) return cb(null); try { var q = idb.transaction('kv').objectStore('kv').get(KEY); q.onsuccess = function () { cb(q.result || null); }; q.onerror = function () { cb(null); }; } catch (e) { cb(null); } }
function guardar() { var t = JSON.stringify(S); try { localStorage.setItem(KEY, t); } catch (e) { toast('No hay espacio para guardar'); } idbPut(t); }
function cambia(fn) { fn(S); guardar(); pinta(); }
window.addEventListener('storage', function (e) { if (e.key === KEY) { cargar(); pinta(); repintaHoja(); } }); // otras pestañas

// ---------- alimentos y cálculos ----------
var BASE = {}; var LISTA_BASE = [];
function prepBase() { LISTA_BASE = window.BROTE_BASE || []; LISTA_BASE.forEach(function (a) { BASE[a.id] = a; }); }
function alimento(id) { return S.alimentos[id] || BASE[id] || null; }
function receta(id) { return S.recetas[id] || null; }
function totalReceta(rc) {
  var t = { k: 0, p: 0, c: 0, g: 0, peso: 0 };
  (rc.ing || []).forEach(function (i) { var a = alimento(i.id) || i.snap; if (!a) return; var f = i.gr / 100; t.k += a.k * f; t.p += a.p * f; t.c += a.c * f; t.g += a.g * f; t.peso += i.gr; });
  return t;
}
function porRacion(rc) { var t = totalReceta(rc), n = Math.max(1, rc.rac || 1); return { k: t.k / n, p: t.p / n, c: t.c / n, g: t.g / n, peso: t.peso / n }; }
function macrosE(e) { return { k: e.n.k * e.cant, p: e.n.p * e.cant, c: e.n.c * e.cant, g: e.n.g * e.cant }; }
function suma(arr) { return arr.reduce(function (t, m) { t.k += m.k; t.p += m.p; t.c += m.c; t.g += m.g; return t; }, { k: 0, p: 0, c: 0, g: 0 }); }
function dia(f) { return S.dias[f] || { e: [], agua: 0, ex: [], pasos: 0 }; }
function diaW(s, f) { if (!s.dias[f]) s.dias[f] = { e: [], agua: 0, ex: [], pasos: 0 }; return s.dias[f]; }
function pesoActual() { var ks = Object.keys(S.pesos).sort(); return ks.length ? S.pesos[ks[ks.length - 1]] : (S.perfil ? S.perfil.peso : 70); }
function quemado(f) { var d = dia(f), k = 0; (d.ex || []).forEach(function (x) { k += x.k; }); if (S.aj.pasos && d.pasos) k += d.pasos * 0.0005 * pesoActual(); return k; }
function comido(f) { return suma(dia(f).e.map(macrosE)); }
function tipoDia(f) { return S.obj ? S.obj.semana[dow(f)] || 'normal' : 'normal'; }
function objetivo(f) { if (!S.obj) return { k: 2000, p: 120, c: 220, g: 65, agua: 2000 }; return S.obj.tipos[tipoDia(f)] || S.obj.tipos.normal; }
var TIPOS = { normal: 'Normal', entreno: 'Entreno', descanso: 'Descanso' };

// Calcula objetivos con Mifflin-St Jeor y el objetivo elegido
var ACTIV = [[1.2, 'Sedentaria', 'Trabajo sentado, sin ejercicio'], [1.375, 'Ligera', '1-3 días de ejercicio'], [1.55, 'Moderada', '3-5 días de ejercicio'], [1.725, 'Alta', '6-7 días o trabajo físico'], [1.9, 'Muy alta', 'Dos sesiones al día']];
var METAS = { perder: ['Perder peso', -0.2], mantener: ['Mantener', 0], ganar: ['Ganar masa', 0.1], salud: ['Comer mejor', 0] };
function edad(n) { var b = new Date(n), h = new Date(), a = h.getFullYear() - b.getFullYear(); if (h < new Date(h.getFullYear(), b.getMonth(), b.getDate())) a--; return a; }
function calcular(p) {
  var tmb = 10 * p.peso + 6.25 * p.altura - 5 * edad(p.nac) + (p.sexo === 'h' ? 5 : -161);
  var get = tmb * p.act, adj = METAS[p.meta][1], k = get * (1 + adj);
  if (p.meta === 'perder') k = Math.max(k, get - 600, tmb * 1.05);
  var pk = { perder: 2, ganar: 1.8, mantener: 1.6, salud: 1.3 }[p.meta];
  var prot = p.peso * pk, gras = Math.max(p.peso * 0.8, k * 0.25 / 9), carb = Math.max(0, (k - prot * 4 - gras * 9) / 4);
  var agua = Math.round(p.peso * 35 / 250) * 250;
  return { tmb: tmb, get: get, k: Math.round(k / 10) * 10, p: Math.round(prot), c: Math.round(carb), g: Math.round(gras), agua: agua };
}
function objetivosDesde(p) {
  var c = calcular(p);
  function var_(dk) { var k = c.k + dk; return { k: k, p: c.p, g: c.g, c: Math.max(0, Math.round((k - c.p * 4 - c.g * 9) / 4)), agua: c.agua }; }
  return { tipos: { normal: var_(0), entreno: var_(200), descanso: var_(-150) }, semana: ['normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal'], calc: c };
}

// ---------- rutas ----------
var R = { vista: 'hoy', fecha: hoyISO() };
function leeRuta() { var h = location.hash.replace('#', '') || 'hoy'; R.vista = ['hoy', 'recetas', 'progreso', 'plan'].indexOf(h) >= 0 ? h : 'hoy'; }
window.addEventListener('hashchange', function () { leeRuta(); pinta(); window.scrollTo(0, 0); });

// ---------- pintado principal ----------
function pinta() {
  document.documentElement.dataset.tema = S.aj.tema === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro') : S.aj.tema;
  var app = $('#app');
  if (!S.perfil) { app.innerHTML = vistaBienvenida(); return; }
  var v = { hoy: vistaHoy, recetas: vistaRecetas, progreso: vistaProgreso, plan: vistaPlan }[R.vista]();
  app.innerHTML = '<header class="top"><img class="logo" src="icono.svg" alt=""><h1>' + { hoy: 'Brote', recetas: 'Recetas y comidas', progreso: 'Progreso', plan: 'Tu plan' }[R.vista] + '</h1>' +
    (S.aj.racha && R.vista === 'hoy' ? '<span class="chip" title="Días seguidos registrando">🔥 ' + racha() + '</span>' : '') + '</header>' +
    '<main class="wrap">' + v + '</main>' + nav();
}
function nav() {
  var t = [['hoy', '🌱', 'Hoy'], ['recetas', '📖', 'Recetas'], ['progreso', '📈', 'Progreso'], ['plan', '🎯', 'Plan']];
  return '<nav class="tabs">' + t.map(function (x) { return '<a href="#' + x[0] + '" class="' + (R.vista === x[0] ? 'on' : '') + '"><span>' + x[1] + '</span>' + x[2] + '</a>'; }).join('') + '</nav>';
}
function racha() { var f = hoyISO(), n = 0; if (!dia(f).e.length) f = sumaDias(f, -1); while (dia(f).e.length) { n++; f = sumaDias(f, -1); } return n; }

// ---------- bienvenida / onboarding ----------
var ONB = { sexo: 'm', nac: '1995-01-01', altura: 170, peso: 70, act: 1.375, meta: 'mantener', nombre: '' };
function vistaBienvenida() {
  var o = ONB;
  return '<div class="onb"><img src="icono.svg" width="56" height="56" alt=""><h1>Hola, soy Brote</h1><p class="nota" style="font-size:14px">Cuéntame un poco de ti y calculo tus calorías y macros. Tardas un minuto. Todo se queda en este dispositivo.</p>' +
    '<label class="f"><span>Tu nombre (opcional)</span><input class="i" data-onb="nombre" value="' + esc(o.nombre) + '"></label>' +
    '<label class="f"><span>Sexo (para la fórmula)</span><div class="seg">' + [['m', 'Mujer'], ['h', 'Hombre']].map(function (x) { return '<button data-a="onb" data-k="sexo" data-v="' + x[0] + '" class="' + (o.sexo === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></label>' +
    '<div class="g3"><label class="f"><span>Nacimiento</span><input class="i" type="date" data-onb="nac" value="' + o.nac + '"></label>' +
    '<label class="f"><span>Altura (cm)</span><input class="i" inputmode="decimal" data-onb="altura" value="' + o.altura + '"></label>' +
    '<label class="f"><span>Peso (kg)</span><input class="i" inputmode="decimal" data-onb="peso" value="' + o.peso + '"></label></div>' +
    '<label class="f"><span>Actividad</span><select class="i" data-onb="act">' + ACTIV.map(function (a) { return '<option value="' + a[0] + '"' + (o.act == a[0] ? ' selected' : '') + '>' + a[1] + ' · ' + a[2] + '</option>'; }).join('') + '</select></label>' +
    '<label class="f"><span>Tu objetivo</span><div class="seg">' + Object.keys(METAS).map(function (k) { return '<button data-a="onb" data-k="meta" data-v="' + k + '" class="' + (o.meta === k ? 'on' : '') + '">' + METAS[k][0] + '</button>'; }).join('') + '</div></label>' +
    '<div class="card" id="onbRes">' + resumenOnb() + '</div>' +
    '<button class="btn p" style="width:100%;padding:14px" data-a="onbOk">Empezar</button>' +
    '<p class="nota" style="margin-top:14px">Brote es una herramienta de apoyo, no consejo médico. Si tienes una condición de salud, consulta con un profesional.</p>' +
    '<p class="nota">¿Ya tienes una copia? <button class="btn s" data-a="importar">Importar datos</button></p></div>';
}
function onbPerfil() { return { nombre: ONB.nombre, sexo: ONB.sexo, nac: ONB.nac, altura: num(ONB.altura), peso: num(ONB.peso), act: num(ONB.act), meta: ONB.meta }; }
function resumenOnb() {
  var p = onbPerfil(); if (!(p.altura > 100 && p.peso > 30 && edad(p.nac) >= 14)) return '<span class="nota">Revisa altura, peso y fecha de nacimiento.</span>';
  var c = calcular(p);
  return '<h2>Tu punto de partida</h2><div class="totales" style="margin:0"><div><b>' + c.k + '</b><small>kcal</small></div><div><b>' + c.p + ' g</b><small>proteína</small></div><div><b>' + c.c + ' g</b><small>carbos</small></div><div><b>' + c.g + ' g</b><small>grasa</small></div></div><p class="nota">Gasto estimado: ' + r0(c.get) + ' kcal/día. Lo puedes cambiar cuando quieras en Plan.</p>';
}

// ---------- HOY ----------
function anillo(val, max, col) {
  var R_ = 58, C = 2 * Math.PI * R_, pct = max > 0 ? Math.min(1, val / max) : 0;
  return '<svg width="132" height="132"><circle cx="66" cy="66" r="' + R_ + '" stroke="var(--line)" stroke-width="12" fill="none"/><circle cx="66" cy="66" r="' + R_ + '" stroke="' + col + '" stroke-width="12" fill="none" stroke-linecap="round" stroke-dasharray="' + (C * pct) + ' ' + C + '"/></svg>';
}
function barra(v, max, col, sinAviso) { var p = max > 0 ? Math.min(100, v / max * 100) : 0; return '<div class="barra' + (!sinAviso && v > max * 1.05 && max > 0 ? ' pasado' : '') + '"><i style="width:' + p + '%;background:' + col + '"></i></div>'; }
function vistaHoy() {
  var f = R.fecha, d = dia(f), ob = objetivo(f), co = comido(f), q = quemado(f), rest = ob.k + q - co.k;
  var h = '<div class="fecha"><button class="ib" data-a="dia" data-n="-1" aria-label="Día anterior">‹</button><div style="text-align:center"><b>' + fechaBonita(f) + '</b><br><small class="nota">' + (S.obj ? 'Día ' + TIPOS[tipoDia(f)].toLowerCase() : '') + '</small></div>' +
    '<label class="ib" aria-label="Elegir fecha" style="position:relative">📅<input type="date" data-a2="fecha" value="' + f + '" style="position:absolute;inset:0;opacity:0"></label><button class="ib" data-a="dia" data-n="1" aria-label="Día siguiente">›</button></div>';
  h += '<section class="card"><div class="hero"><div class="anillo">' + anillo(co.k, ob.k + q, rest < 0 ? 'var(--peligro)' : 'var(--verde)') + '<div class="c"><div class="n">' + r0(Math.abs(rest)) + '</div><div class="l">' + (rest < 0 ? 'kcal de más' : 'kcal restantes') + '</div></div></div>' +
    '<div class="cuentas"><div><span>Objetivo</span><b>' + r0(ob.k) + '</b></div><div><span>Comido</span><b>− ' + r0(co.k) + '</b></div><div><span>Ejercicio</span><b>+ ' + r0(q) + '</b></div><div style="border-top:1px solid var(--line);padding-top:6px"><span>Restante</span><b>' + r0(rest) + '</b></div></div></div>' +
    '<div class="macros">' + [['Proteína', co.p, ob.p, 'var(--prot)'], ['Carbos', co.c, ob.c, 'var(--carb)'], ['Grasa', co.g, ob.g, 'var(--gras)']].map(function (m) { return '<div class="mac"><small>' + m[0] + '</small><b>' + r0(m[1]) + '</b><small style="display:inline"> / ' + r0(m[2]) + ' g</small>' + barra(m[1], m[2], m[3], m[0].indexOf('Prote') === 0) + '</div>'; }).join('') + '</div></section>';
  h += tarjetaCierra(f, ob, co, q);
  h += consejo(f, ob, co);
  SLOTS.forEach(function (s) {
    var es = d.e.filter(function (e) { return e.slot === s[0]; }), t = suma(es.map(macrosE));
    h += '<section class="card comida"><div class="tit"><h2>' + s[2] + ' ' + s[1] + ' <span class="x">' + (es.length ? r0(t.k) + ' kcal · P' + r0(t.p) + ' C' + r0(t.c) + ' G' + r0(t.g) : '') + '</span></h2><button class="mas" data-a="anadir" data-slot="' + s[0] + '" aria-label="Añadir a ' + s[1] + '">+</button></div>';
    h += es.length ? es.map(function (e) { var m = macrosE(e); return '<button class="item" data-a="editE" data-id="' + e.id + '"><div class="t"><div>' + esc(e.nombre) + '</div><small>' + cantTxt(e) + ' · P' + r0(m.p) + ' C' + r0(m.c) + ' G' + r0(m.g) + '</small></div><span class="k">' + r0(m.k) + '</span></button>'; }).join('') : '<div class="vacio">Nada todavía.</div>';
    if (es.length) h += '<div class="fila" style="margin-top:8px"><button class="chip" data-a="guardarComida" data-slot="' + s[0] + '">💾 Guardar como comida</button></div>';
    h += '</section>';
  });
  var vasos = Math.max(8, Math.ceil(ob.agua / 250)), llenos = Math.round(d.agua / 250);
  h += '<section class="card"><h2>💧 Agua <span class="x">' + (d.agua / 1000).toLocaleString('es-ES') + ' / ' + (ob.agua / 1000).toLocaleString('es-ES') + ' L</span></h2><div class="agua">';
  for (var i = 0; i < vasos; i++) h += '<span class="vaso' + (i < llenos ? ' on' : '') + '"></span>';
  h += '</div><div class="fila"><button class="btn p" data-a="agua" data-ml="250">+ 250 ml</button><button class="btn" data-a="agua" data-ml="500">+ 500 ml</button><button class="btn s" data-a="agua" data-ml="-250">− 250</button></div></section>';
  h += '<section class="card"><h2>🏃 Ejercicio <span class="x">' + r0(q) + ' kcal</span></h2>';
  h += (d.ex || []).map(function (x) { return '<button class="item" data-a="borraEx" data-id="' + x.id + '"><div class="t"><div>' + esc(x.nombre) + '</div><small>' + (x.min ? x.min + ' min · ' : '') + 'toca para quitar</small></div><span class="k">' + r0(x.k) + '</span></button>'; }).join('');
  h += '<div class="fila" style="margin-top:8px"><button class="btn p" data-a="ejercicio">+ Actividad</button><label class="fila" style="gap:6px"><span class="nota">Pasos</span><input class="i" style="width:110px" inputmode="numeric" data-a2="pasos" value="' + (d.pasos || '') + '" placeholder="0"></label></div></section>';
  h += '<div class="fila" style="justify-content:center;margin:6px 0 20px"><button class="chip" data-a="copiarDia">📋 Copiar otro día aquí</button></div>';
  return h;
}
function cantTxt(e) { return e.unidad === 'rac' ? r1(e.cant) + ' ración' + (e.cant == 1 ? '' : 'es') : r0(e.cant) + ' g'; }
function consejo(f, ob, co) {
  if (!S.aj.consejos || f !== hoyISO()) return '';
  var h = new Date().getHours(), d = dia(f), t = '';
  if (!d.e.length) t = h < 12 ? 'Empieza por el desayuno: con un toque en + lo tienes.' : 'Aún no has registrado nada hoy.';
  else if (h >= 17 && co.p < ob.p * 0.6) t = 'Te quedan ' + r0(ob.p - co.p) + ' g de proteína. Mira «Cierra tu día».';
  else if (h >= 15 && d.agua < ob.agua * 0.4) t = 'Llevas ' + (d.agua / 1000).toLocaleString('es-ES') + ' L de agua. Un vaso ahora suma.';
  if (!t) return '';
  return '<div class="card tip"><div class="fila" style="flex-wrap:nowrap"><span style="flex:1;font-size:14px">' + t + '</span><button class="nota" data-a="sinConsejos" title="Ocultar consejos">✕</button></div></div>';
}

// ---------- CIERRA TU DÍA (sugerencias que cuadran lo que falta) ----------
function candidatos() {
  var vistos = {}, out = [];
  function add(ref) { var k = ref.t + ':' + ref.id; if (vistos[k]) return; vistos[k] = 1; var c = refInfo(ref); if (c) out.push(c); }
  Object.keys(S.favs).forEach(function (k) { var i = k.indexOf('|'); add({ t: k.slice(0, i), id: k.slice(i + 1) }); });
  Object.keys(S.comidas).forEach(function (id) { add({ t: 'm', id: id }); });
  S.recientes.slice(0, 25).forEach(function (r) { add(r); });
  return out.slice(0, 24);
}
// Devuelve nombre, macros por unidad y cantidades posibles de una referencia (alimento, receta o comida guardada)
function refInfo(ref) {
  if (ref.t === 'f') { var a = alimento(ref.id); if (!a) return null; var opts = []; for (var g = 50; g <= 300; g += 25) opts.push(g); (a.r || []).forEach(function (r) { if (opts.indexOf(r[1]) < 0 && r[1] <= 400) opts.push(r[1]); });
    return { ref: ref, nombre: a.nombre, unidad: 'g', n: { k: a.k / 100, p: a.p / 100, c: a.c / 100, g: a.g / 100 }, opts: opts }; }
  if (ref.t === 'r') { var rc = receta(ref.id); if (!rc) return null; var pr = porRacion(rc); return { ref: ref, nombre: rc.nombre, unidad: 'rac', n: pr, opts: [0.5, 1, 1.5, 2] }; }
  if (ref.t === 'm') { var cm = S.comidas[ref.id]; if (!cm) return null; var t = suma(cm.e.map(macrosE)); return { ref: ref, nombre: cm.nombre, unidad: 'x', n: t, opts: [1] }; }
  return null;
}
function sugerencias(rest) {
  var K = rest.k, P = Math.max(0, rest.p), C = Math.max(0, rest.c), G = Math.max(0, rest.g);
  if (K < 120) return [];
  var cs = candidatos(); if (!cs.length) return [];
  function err(t) { return Math.abs(t.k - K) / Math.max(K, 100) + (P > 5 ? 0.8 * Math.abs(t.p - P) / Math.max(P, 10) : 0) + 0.4 * Math.max(0, t.g - G) / Math.max(G, 10) + 0.3 * Math.max(0, t.c - C) / Math.max(C, 10); }
  function m(c, q) { return { k: c.n.k * q, p: c.n.p * q, c: c.n.c * q, g: c.n.g * q }; }
  var res = [];
  cs.forEach(function (a, i) {
    a.opts.forEach(function (qa) { var ma = m(a, qa); if (ma.k > K * 1.15) return; res.push({ it: [[a, qa]], t: ma, e: err(ma) + 0.05 }); });
    cs.slice(i + 1, 14).forEach(function (b) {
      a.opts.forEach(function (qa) { b.opts.forEach(function (qb) { var t = suma([m(a, qa), m(b, qb)]); if (t.k > K * 1.12) return; res.push({ it: [[a, qa], [b, qb]], t: t, e: err(t) }); }); });
    });
  });
  res.sort(function (x, y) { return x.e - y.e; });
  var out = [], usados = {};
  for (var j = 0; j < res.length && out.length < 3; j++) { var key = res[j].it.map(function (x) { return x[0].ref.t + x[0].ref.id; }).sort().join(); if (usados[key] || res[j].e > 0.75) continue; usados[key] = 1; out.push(res[j]); }
  return out;
}
var SUG = [], SUG_SLOT = 'comida';
function nomSlot(id) { return SLOTS.filter(function (s) { return s[0] === id; })[0][1]; }
function tarjetaCierra(f, ob, co, q) {
  var rest = { k: ob.k + q - co.k, p: ob.p - co.p, c: ob.c - co.c, g: ob.g - co.g };
  if (rest.k < 150) return '';
  // Reparte lo que falta entre las comidas que quedan (si es hoy); el último bloque cierra el día entero
  var quedan = 1; SUG_SLOT = slotIdPorHora();
  if (f === hoyISO()) { var hh = new Date().getHours(), idx = hh < 11 ? 0 : hh < 16 ? 1 : hh < 19 ? 3 : 2, orden = ['desayuno', 'comida', 'snack', 'cena'], d = dia(f);
    var libres = orden.slice(orden.indexOf(SLOTS[idx][0])).filter(function (sl) { return !d.e.some(function (e) { return e.slot === sl; }); });
    quedan = libres.length || 1; if (libres.length) SUG_SLOT = libres[0]; }
  var parte = quedan > 1 ? { k: rest.k / quedan, p: rest.p / quedan, c: rest.c / quedan, g: rest.g / quedan } : rest;
  SUG = sugerencias(parte);
  var h = '<section class="card"><h2>✨ Cierra tu día <span class="x">faltan ' + r0(rest.k) + ' kcal · ' + r0(Math.max(0, rest.p)) + ' g prot.</span></h2>' + (quedan > 1 ? '<p class="nota" style="margin:-4px 0 4px">Te quedan ' + quedan + ' comidas: para ' + nomSlot(SUG_SLOT).toLowerCase() + ' apunta a unas ' + r0(parte.k) + ' kcal.</p>' : '');
  if (!SUG.length) return h + '<p class="nota">Marca alimentos como favoritos ⭐ o guarda comidas y te propondré combinaciones que encajen con lo que te falta.</p></section>';
  SUG.forEach(function (s, i) {
    h += '<div class="sug"><div class="t"><b>' + s.it.map(function (x) { return esc(x[0].nombre) + ' <span class="nota">' + qTxt(x[0], x[1]) + '</span>'; }).join(' + ') + '</b><br><span class="nota">' + r0(s.t.k) + ' kcal · P' + r0(s.t.p) + ' C' + r0(s.t.c) + ' G' + r0(s.t.g) + '</span></div><button class="btn p" data-a="sugOk" data-i="' + i + '">Añadir</button></div>';
  });
  return h + '<p class="nota" style="margin:8px 0 0">Se añade a ' + nomSlot(SUG_SLOT).toLowerCase() + '. Luego puedes moverlo o ajustar cantidades.</p></section>';
}
function qTxt(c, q) { return c.unidad === 'g' ? q + ' g' : c.unidad === 'rac' ? q + ' rac.' : ''; }
function slotPorHora() { var h = new Date().getHours(); var s = h < 11 ? 0 : h < 16 ? 1 : h < 19 ? 3 : 2; return SLOTS[s][1]; }
function slotIdPorHora() { var h = new Date().getHours(); return SLOTS[h < 11 ? 0 : h < 16 ? 1 : h < 19 ? 3 : 2][0]; }

// ---------- registrar ----------
function nuevaEntrada(ref, cant, slot) {
  var info = refInfo(ref); if (!info) return [];
  if (ref.t === 'm') { return S.comidas[ref.id].e.map(function (e) { return Object.assign({}, e, { id: uid(), slot: slot }); }); }
  return [{ id: uid(), slot: slot, ref: ref, nombre: info.nombre, cant: cant, unidad: info.unidad, n: info.n }];
}
function registra(ref, cant, slot, f) {
  cambia(function (s) {
    var es = nuevaEntrada(ref, cant, slot); var d = diaW(s, f || R.fecha); d.e = d.e.concat(es);
    s.recientes = [ref].concat(s.recientes.filter(function (r) { return !(r.t === ref.t && r.id === ref.id); })).slice(0, 60);
  });
}

// ---------- hojas (ventanas inferiores) ----------
var H = null; // estado de la hoja abierta
function abreHoja(estado) { H = estado; repintaHoja(); }
function cierraHoja() { H = null; stopCam(); $('#hoja').innerHTML = ''; }
function repintaHoja() {
  if (!H) return;
  var fn = { anadir: hojaAnadir, item: hojaItem, editE: hojaEditE, nuevoAl: hojaNuevoAl, ejercicio: hojaEjercicio, copiar: hojaCopiar, receta: hojaReceta, codigo: hojaCodigo, iaTexto: hojaIA, iaRev: hojaIARev, iaReceta: hojaIAReceta, peso: hojaPeso, texto: hojaTexto }[H.tipo];
  var foco = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.h : null;
  $('#hoja').innerHTML = '<div class="velo" data-a="velo"><div class="hoja" role="dialog">' + fn() + '</div></div>';
  if (foco) { var el = $('[data-h="' + foco + '"]'); if (el) { el.focus(); try { var l = el.value.length; el.setSelectionRange(l, l); } catch (e) {} } }
}
function cab(t, atras) { return '<div class="cab">' + (atras ? '<button class="ib" data-a="' + atras + '" aria-label="Atrás">‹</button>' : '') + '<h3>' + t + '</h3><button class="ib" data-a="cerrar" aria-label="Cerrar">✕</button></div>'; }

// Buscador
var PESTANAS = [['buscar', 'Buscar'], ['recientes', 'Recientes'], ['favs', 'Favoritos'], ['mios', 'Mis alimentos'], ['comidas', 'Comidas'], ['recetas', 'Recetas']];
function hojaAnadir() {
  var slotN = H.modo === 'receta' ? 'ingrediente' : SLOTS.filter(function (s) { return s[0] === H.slot; })[0][1];
  var h = cab(H.modo === 'receta' ? 'Añadir ingrediente' : 'Añadir a ' + slotN) +
    '<div class="busca"><input class="i" data-h="q" data-a2="q" placeholder="Busca: pollo, avena, yogur…" value="' + esc(H.q || '') + '" autocomplete="off"><button class="ib" data-a="codigo" title="Código de barras">▥</button></div>';
  if (H.modo !== 'receta') h += '<div class="fila" style="margin:8px 0"><button class="chip" data-a="iaTexto" data-m="texto">✍️ Escribir lo que comí</button><button class="chip" data-a="iaTexto" data-m="foto">📷 Foto del plato</button><button class="chip" data-a="nuevoAl">＋ Crear alimento</button></div>';
  else h += '<div class="fila" style="margin:8px 0"><button class="chip" data-a="nuevoAl">＋ Crear alimento</button></div>';
  var tabs = H.modo === 'receta' ? PESTANAS.slice(0, 4) : PESTANAS;
  h += '<div class="chips">' + tabs.map(function (t) { return '<button class="chip' + (H.tab === t[0] ? ' on' : '') + '" data-a="tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
  h += '<div id="lista">' + listaAnadir() + '</div>';
  return h;
}
function filaRef(ref, extra) {
  var c = refInfo(ref); if (!c) return '';
  var sub = c.unidad === 'g' ? r0(c.n.k * 100) + ' kcal / 100 g' : c.unidad === 'rac' ? r0(c.n.k) + ' kcal / ración' : r0(c.n.k) + ' kcal en total';
  var a = ref.t === 'f' ? alimento(ref.id) : null;
  if (a && a.marca) sub = esc(a.marca) + ' · ' + sub;
  return '<button class="item" data-a="abrirRef" data-t="' + ref.t + '" data-id="' + esc(ref.id) + '"><div class="t"><div>' + esc(c.nombre) + '</div><small>' + sub + (extra || '') + '</small></div><span class="estrella">' + (S.favs[ref.t + '|' + ref.id] ? '★' : '') + '</span></button>';
}
function listaAnadir() {
  var q = norm(H.q || '').trim(), refs = [];
  if (H.tab === 'buscar') {
    if (!q) { refs = S.recientes.slice(0, 15); if (!refs.length) return '<p class="nota">Escribe para buscar entre ' + LISTA_BASE.length + ' alimentos básicos y miles de productos de supermercado.</p>'; }
    else {
      var pal = q.split(/\s+/);
      var mios = Object.keys(S.alimentos).map(function (k) { return S.alimentos[k]; });
      var todos = mios.concat(LISTA_BASE).filter(function (a) { var n = norm(a.nombre + ' ' + (a.marca || '')); return pal.every(function (p) { return n.indexOf(p) >= 0; }); });
      todos.sort(function (a, b) { return (norm(a.nombre).indexOf(q) === 0 ? 0 : 1) - (norm(b.nombre).indexOf(q) === 0 ? 0 : 1) || a.nombre.length - b.nombre.length; });
      refs = todos.slice(0, 30).map(function (a) { return { t: 'f', id: a.id }; });
      Object.keys(S.recetas).forEach(function (id) { if (H.modo !== 'receta' && norm(S.recetas[id].nombre).indexOf(q) >= 0) refs.unshift({ t: 'r', id: id }); });
    }
    var h = refs.length ? '<div class="res">' + refs.map(function (r) { return filaRef(r); }).join('') + '</div>' : '';
    if (q.length >= 3) {
      h += '<h4 style="margin:14px 0 4px">Supermercado <span class="nota">(Open Food Facts)</span></h4>';
      if (H.off && H.offQ === q) h += H.off.length ? '<div class="res">' + H.off.map(function (a) { return '<button class="item" data-a="abrirOff" data-code="' + esc(a.codigo) + '"><div class="t"><div>' + esc(a.nombre) + '</div><small>' + esc(a.marca || '') + ' · ' + r0(a.k) + ' kcal / 100 g</small></div></button>'; }).join('') + '</div>' : '<p class="nota">Sin resultados en supermercado.</p>';
      else h += '<button class="btn s" data-a="buscaOff">Buscar «' + esc(H.q) + '» en supermercado</button>' + (H.offCargando ? ' <span class="nota">Buscando…</span>' : '') + (H.offError ? '<p class="nota">' + esc(H.offError) + '</p>' : '');
    }
    return h || '<p class="nota">Sin resultados. Prueba otra palabra o crea el alimento.</p>';
  }
  if (H.tab === 'recientes') refs = S.recientes;
  if (H.tab === 'favs') refs = Object.keys(S.favs).map(function (k) { var i = k.indexOf('|'); return { t: k.slice(0, i), id: k.slice(i + 1) }; });
  if (H.tab === 'mios') refs = Object.keys(S.alimentos).filter(function (k) { return S.alimentos[k].origen === 'propio'; }).map(function (k) { return { t: 'f', id: k }; });
  if (H.tab === 'comidas') refs = Object.keys(S.comidas).map(function (k) { return { t: 'm', id: k }; });
  if (H.tab === 'recetas') refs = Object.keys(S.recetas).map(function (k) { return { t: 'r', id: k }; });
  if (H.modo === 'receta') refs = refs.filter(function (r) { return r.t === 'f'; });
  if (q) refs = refs.filter(function (r) { var c = refInfo(r); return c && norm(c.nombre).indexOf(q) >= 0; });
  var vacio = { recientes: 'Aquí verás lo último que registres.', favs: 'Toca ☆ en cualquier alimento para tenerlo a mano.', mios: 'Crea alimentos propios con «＋ Crear alimento».', comidas: 'Guarda una comida desde Hoy con «💾 Guardar como comida».', recetas: 'Crea recetas en la pestaña Recetas.' }[H.tab];
  return refs.length ? '<div class="res">' + refs.map(function (r) { return filaRef(r); }).join('') + '</div>' : '<p class="nota">' + vacio + '</p>';
}

// Open Food Facts (desde el navegador)
var OFF_CAMPOS = 'code,product_name,product_name_es,brands,nutriments,serving_quantity';
function offAlimento(p) {
  var n = p.nutriments || {}; var k = n['energy-kcal_100g']; if (k == null && n.energy_100g != null) k = n.energy_100g / 4.184;
  if (k == null) return null;
  var a = { id: 'o:' + p.code, origen: 'off', codigo: p.code, nombre: (p.product_name_es || p.product_name || 'Producto ' + p.code).trim(), marca: (p.brands || '').split(',')[0].trim(),
    k: r1(k), p: r1(n.proteins_100g), c: r1(n.carbohydrates_100g), g: r1(n.fat_100g), fib: r1(n.fiber_100g), r: [] };
  if (p.serving_quantity > 0) a.r.push(['ración', r0(p.serving_quantity)]);
  return a;
}
function buscaOff() {
  var q = norm(H.q).trim(); H.offCargando = true; H.offError = ''; actualizaLista();
  fetch('https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&json=1&page_size=25&lc=es&fields=' + OFF_CAMPOS + '&search_terms=' + encodeURIComponent(H.q))
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (j) { if (!H) return; H.off = (j.products || []).map(offAlimento).filter(Boolean).map(function (a) { a.codigo = a.codigo; return a; }); H.offQ = q; H.offCache = {}; H.off.forEach(function (a) { H.offCache[a.codigo] = a; }); H.offCargando = false; actualizaLista(); })
    .catch(function () { if (!H) return; H.offCargando = false; H.offError = 'No he podido conectar con la base de supermercado. Revisa tu conexión.'; actualizaLista(); });
}
function productoPorCodigo(code, cb) {
  var ex = S.alimentos['o:' + code]; if (ex) return cb(ex);
  fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=' + OFF_CAMPOS)
    .then(function (r) { return r.json(); }).then(function (j) { cb(j && j.status === 1 ? offAlimento(j.product) : null); }).catch(function () { cb(null, true); });
}
function guardaOff(a) { S.alimentos[a.id] = a; guardar(); }
function actualizaLista() { var l = $('#lista'); if (l && H && H.tipo === 'anadir') l.innerHTML = listaAnadir(); }

// Ficha de alimento con cantidad
function hojaItem() {
  var c = refInfo(H.ref); if (!c) return cab('No encontrado', 'volver');
  var a = H.ref.t === 'f' ? alimento(H.ref.id) : null;
  var unidades = c.unidad === 'g' ? [['g', 'gramos', 1]].concat((a.r || []).map(function (r) { return ['r:' + r[1], r[0] + ' (' + r[1] + ' g)', r[1]]; })) : [];
  var mult = H.uni && H.uni !== 'g' ? num(H.uni.split(':')[1]) : 1;
  var cant = num(H.cant) * (c.unidad === 'g' ? mult : 1);
  var m = { k: c.n.k * cant, p: c.n.p * cant, c: c.n.c * cant, g: c.n.g * cant };
  var fav = S.favs[H.ref.t + '|' + H.ref.id];
  var h = cab(esc(c.nombre), H.desde ? 'volver' : null);
  if (a && a.marca) h += '<p class="nota" style="margin-top:-6px">' + esc(a.marca) + (a.origen === 'off' ? ' · datos de Open Food Facts' : a.origen === 'ia' ? ' · estimado con IA' : a.origen === 'propio' ? ' · creado por ti' : '') + '</p>';
  if (c.unidad !== 'x') {
    h += '<div class="g2"><label class="f"><span>Cantidad</span><input class="i" data-h="cant" data-a2="cant" inputmode="decimal" value="' + esc(H.cant) + '"></label>';
    h += c.unidad === 'g' ? '<label class="f"><span>Unidad</span><select class="i" data-a2="uni">' + unidades.map(function (u) { return '<option value="' + u[0] + '"' + (H.uni === u[0] ? ' selected' : '') + '>' + esc(u[1]) + '</option>'; }).join('') + '</select></label></div>' : '<label class="f"><span>Unidad</span><input class="i" value="raciones" disabled></label></div>';
  } else h += '<p class="nota">Comida guardada: se añaden todos sus elementos.</p>' + S.comidas[H.ref.id].e.map(function (e) { return '<div class="item"><div class="t"><div>' + esc(e.nombre) + '</div><small>' + cantTxt(e) + '</small></div><span class="k">' + r0(macrosE(e).k) + '</span></div>'; }).join('');
  h += '<div class="totales" id="tot">' + totHTML(m) + '</div>';
  if (H.modo === 'receta') return h + '<button class="btn p" style="width:100%" data-a="itemOk">Añadir ingrediente</button>';
  h += '<label class="f"><span>Comida</span><div class="seg">' + SLOTS.map(function (s) { return '<button data-a="slot" data-v="' + s[0] + '" class="' + (H.slot === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div></label>';
  h += '<div class="fila"><button class="btn s" data-a="fav" style="font-size:18px" aria-label="Favorito">' + (fav ? '★' : '☆') + '</button><button class="btn p" style="flex:1;padding:13px" data-a="itemOk">Añadir</button></div>';
  if (H.ref.t === 'f' && a && (a.origen === 'propio' || a.origen === 'ia')) h += '<p style="margin-top:12px"><button class="btn s" data-a="editAl">Editar este alimento</button></p>';
  return h;
}
function totHTML(m) { return '<div><b>' + r0(m.k) + '</b><small>kcal</small></div><div><b>' + r1(m.p) + '</b><small>prot. g</small></div><div><b>' + r1(m.c) + '</b><small>carbos g</small></div><div><b>' + r1(m.g) + '</b><small>grasa g</small></div>'; }
function itemCant() { var c = refInfo(H.ref); var mult = H.uni && H.uni !== 'g' ? num(H.uni.split(':')[1]) : 1; return c.unidad === 'g' ? num(H.cant) * mult : c.unidad === 'x' ? 1 : num(H.cant); }

// Editar entrada registrada
function buscaE(id) { var d = dia(R.fecha); for (var i = 0; i < d.e.length; i++) if (d.e[i].id === id) return d.e[i]; return null; }
function hojaEditE() {
  var e = buscaE(H.id); if (!e) return cab('Ya no existe');
  var m = { k: e.n.k * num(H.cant), p: e.n.p * num(H.cant), c: e.n.c * num(H.cant), g: e.n.g * num(H.cant) };
  if (H.manual) m = { k: num(H.mk), p: num(H.mp), c: num(H.mc), g: num(H.mg) };
  var h = cab(esc(e.nombre));
  h += '<div class="g2"><label class="f"><span>Cantidad (' + (e.unidad === 'rac' ? 'raciones' : 'g') + ')</span><input class="i" data-h="cant" data-a2="cant" inputmode="decimal" value="' + esc(H.cant) + '"></label>' +
    '<label class="f"><span>Comida</span><select class="i" data-a2="slotSel">' + SLOTS.map(function (s) { return '<option value="' + s[0] + '"' + (H.slot === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label></div>';
  if (!H.manual) h += '<div class="totales" id="tot">' + totHTML(m) + '</div><button class="chip" data-a="manual">Corregir macros a mano</button>';
  else h += '<div class="g4">' + [['mk', 'kcal'], ['mp', 'Prot.'], ['mc', 'Carbos'], ['mg', 'Grasa']].map(function (x) { return '<label class="f"><span>' + x[1] + '</span><input class="i" data-h="' + x[0] + '" data-a2="' + x[0] + '" inputmode="decimal" value="' + esc(H[x[0]]) + '"></label>'; }).join('') + '</div>';
  h += '<div class="fila" style="margin-top:14px"><button class="btn peligro" data-a="borraE">Borrar</button><button class="btn s" data-a="duplicaE">Duplicar</button><button class="btn p" style="flex:1" data-a="guardaE">Guardar</button></div>';
  return h;
}

// Crear / editar alimento propio
function hojaNuevoAl() {
  var a = H.al;
  var h = cab(a.id ? 'Editar alimento' : 'Crear alimento', 'volver');
  h += '<label class="f"><span>Nombre</span><input class="i" data-h="an" data-al="nombre" value="' + esc(a.nombre) + '"></label><label class="f"><span>Marca (opcional)</span><input class="i" data-h="am" data-al="marca" value="' + esc(a.marca) + '"></label>';
  h += '<p class="nota">Valores por 100 g (los tienes en la etiqueta).</p><div class="g4">' + [['k', 'kcal'], ['p', 'Prot.'], ['c', 'Carbos'], ['g', 'Grasa']].map(function (x) { return '<label class="f"><span>' + x[1] + '</span><input class="i" data-h="a' + x[0] + '" data-al="' + x[0] + '" inputmode="decimal" value="' + esc(a[x[0]]) + '"></label>'; }).join('') + '</div>';
  h += '<div class="g2"><label class="f"><span>Ración (nombre)</span><input class="i" data-h="arn" data-al="rn" value="' + esc(a.rn) + '" placeholder="unidad"></label><label class="f"><span>Ración (g)</span><input class="i" data-h="arg" data-al="rg" inputmode="decimal" value="' + esc(a.rg) + '"></label></div>';
  h += '<label class="f"><span>Código de barras (opcional)</span><input class="i" data-h="acb" data-al="codigo" inputmode="numeric" value="' + esc(a.codigo) + '"></label>';
  h += '<button class="btn p" style="width:100%;padding:13px" data-a="guardaAl">Guardar alimento</button>';
  if (a.id) h += '<p><button class="btn peligro" data-a="borraAl">Borrar alimento</button></p>';
  return h;
}

// Código de barras
var CAM = null;
function stopCam() { if (CAM) { CAM.getTracks().forEach(function (t) { t.stop(); }); CAM = null; } }
function hojaCodigo() {
  var h = cab('Código de barras', 'volver');
  h += '<video class="cam' + (H.cam ? '' : ' oculto') + '" id="cam" playsinline muted></video>';
  if (!H.cam) h += '<button class="btn p" style="width:100%;padding:13px" data-a="camOn">📷 Escanear con la cámara</button>';
  h += '<label class="f"><span>O escríbelo</span><div class="busca"><input class="i" data-h="cb" data-a2="cb" inputmode="numeric" value="' + esc(H.cb || '') + '" placeholder="8410000000000"><button class="btn p" data-a="cbOk">Buscar</button></div></label>';
  if (H.msg) h += '<p class="nota">' + esc(H.msg) + '</p>';
  return h;
}
function cargaDetector() {
  if ('BarcodeDetector' in window) return Promise.resolve(window.BarcodeDetector);
  return import('https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/es/polyfill.min.js').then(function () { return window.BarcodeDetector; });
}
function camOn() {
  H.cam = true; H.msg = 'Apunta al código…'; repintaHoja();
  Promise.all([navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }), cargaDetector()]).then(function (r) {
    CAM = r[0]; var v = $('#cam'); if (!v) return stopCam(); v.srcObject = CAM; v.play();
    var det = new r[1]({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    (function bucle() { if (!CAM || !H || H.tipo !== 'codigo') return; det.detect(v).then(function (cs) { if (cs.length) { stopCam(); H.cb = cs[0].rawValue; cbBusca(); } else setTimeout(bucle, 250); }).catch(function () { setTimeout(bucle, 400); }); })();
  }).catch(function () { H.cam = false; H.msg = 'No puedo usar la cámara aquí. Escribe el número del código.'; repintaHoja(); });
}
function cbBusca() {
  var code = String(H.cb || '').replace(/\D/g, ''); if (code.length < 6) { H.msg = 'El código parece incompleto.'; return repintaHoja(); }
  var mio = Object.keys(S.alimentos).map(function (k) { return S.alimentos[k]; }).filter(function (a) { return a.codigo === code; })[0];
  if (mio) return abrirRef({ t: 'f', id: mio.id });
  H.msg = 'Buscando ' + code + '…'; repintaHoja();
  productoPorCodigo(code, function (a, fallo) {
    if (!H) return;
    if (a) { guardaOff(a); abrirRef({ t: 'f', id: a.id }); }
    else { H.msg = fallo ? 'Sin conexión con la base de supermercado.' : 'No conozco este producto. Puedes crearlo con los datos de la etiqueta.'; repintaHoja(); if (!fallo) { var vuelta = H; abreHoja({ tipo: 'nuevoAl', vuelve: vuelta.vuelve, al: { nombre: '', marca: '', k: '', p: '', c: '', g: '', rn: '', rg: '', codigo: code } }); } }
  });
}
function abrirRef(ref) {
  var c = refInfo(ref); if (!c) return;
  var prev = H && H.tipo === 'anadir' ? H : H && H.vuelve;
  var slot = (prev && prev.slot) || slotIdPorHora();
  var a = ref.t === 'f' ? alimento(ref.id) : null;
  var cantIni = c.unidad === 'g' ? (a.r && a.r.length ? '1' : '100') : '1';
  abreHoja({ tipo: 'item', ref: ref, cant: cantIni, uni: c.unidad === 'g' && a.r && a.r.length ? 'r:' + a.r[0][1] : 'g', slot: slot, desde: !!prev, vuelve: prev, modo: prev && prev.modo });
}

// Ejercicio
function hojaEjercicio() {
  var acts = window.BROTE_ACT || [];
  var met = H.act >= 0 ? acts[H.act][1] : 0, kc = H.act >= 0 ? met * pesoActual() * num(H.min) / 60 : num(H.kc);
  var h = cab('Añadir actividad');
  h += '<label class="f"><span>Actividad</span><select class="i" data-a2="act"><option value="-1">Otra (escribo las kcal)</option>' + acts.map(function (a, i) { return '<option value="' + i + '"' + (H.act == i ? ' selected' : '') + '>' + a[0] + '</option>'; }).join('') + '</select></label>';
  if (H.act >= 0) h += '<label class="f"><span>Minutos</span><input class="i" data-h="min" data-a2="min" inputmode="numeric" value="' + esc(H.min) + '"></label><div class="totales" id="tot"><div style="grid-column:span 4"><b>' + r0(kc) + ' kcal</b><small>estimadas con tu peso (' + r1(pesoActual()) + ' kg)</small></div></div>';
  else h += '<div class="g2"><label class="f"><span>Nombre</span><input class="i" data-h="exn" data-a2="exn" value="' + esc(H.exn || '') + '"></label><label class="f"><span>kcal quemadas</span><input class="i" data-h="kc" data-a2="kc" inputmode="numeric" value="' + esc(H.kc || '') + '"></label></div>';
  return h + '<button class="btn p" style="width:100%;padding:13px" data-a="exOk">Añadir</button>';
}

// Copiar día
function hojaCopiar() {
  var h = cab('Copiar otro día a ' + fechaBonita(R.fecha).toLowerCase());
  h += '<label class="f"><span>Día de origen</span><input class="i" type="date" data-a2="copiaF" value="' + H.f + '"></label>';
  var d = dia(H.f), t = suma(d.e.map(macrosE));
  h += d.e.length ? '<p>' + d.e.length + ' elementos · ' + r0(t.k) + ' kcal</p>' + d.e.slice(0, 8).map(function (e) { return '<div class="nota">· ' + esc(e.nombre) + ' (' + cantTxt(e) + ')</div>'; }).join('') + (d.e.length > 8 ? '<div class="nota">…</div>' : '') : '<p class="nota">Ese día está vacío.</p>';
  return h + '<button class="btn p" style="width:100%;padding:13px;margin-top:12px" data-a="copiaOk"' + (d.e.length ? '' : ' disabled') + '>Copiar</button>';
}

// ---------- RECETAS Y COMIDAS ----------
function vistaRecetas() {
  var ids = Object.keys(S.recetas), cms = Object.keys(S.comidas);
  var h = '<section class="card"><h2>📖 Mis recetas <span class="x"><button class="btn p" data-a="nuevaReceta">+ Nueva</button></span></h2>';
  if (S.aj.iaKey) h += '<button class="chip" data-a="iaReceta">✨ Receta con lo que tengo (IA)</button>';
  h += ids.length ? ids.map(function (id) { var rc = S.recetas[id], pr = porRacion(rc); return '<button class="item" data-a="abreReceta" data-id="' + id + '"><div class="t"><div>' + esc(rc.nombre) + '</div><small>' + rc.rac + ' raciones · por ración P' + r0(pr.p) + ' C' + r0(pr.c) + ' G' + r0(pr.g) + '</small></div><span class="k">' + r0(pr.k) + '</span></button>'; }).join('') : '<p class="vacio">Crea tu primera receta: ingredientes y raciones, y Brote calcula los macros por ración.</p>';
  h += '</section><section class="card"><h2>💾 Comidas guardadas</h2>';
  h += cms.length ? cms.map(function (id) { var c = S.comidas[id], t = suma(c.e.map(macrosE)); return '<div class="item"><div class="t"><div>' + esc(c.nombre) + '</div><small>' + c.e.length + ' elementos · P' + r0(t.p) + ' C' + r0(t.c) + ' G' + r0(t.g) + '</small></div><span class="k">' + r0(t.k) + '</span><button class="chip" data-a="usaComida" data-id="' + id + '">Añadir hoy</button><button class="nota" data-a="borraComida" data-id="' + id + '" aria-label="Borrar">✕</button></div>'; }).join('') : '<p class="vacio">Desde Hoy, usa «💾 Guardar como comida» en cualquier bloque para reutilizarlo con un toque.</p>';
  h += '</section><section class="card"><h2>🥫 Mis alimentos</h2>';
  var mios = Object.keys(S.alimentos).filter(function (k) { return S.alimentos[k].origen === 'propio'; });
  h += mios.length ? mios.map(function (k) { var a = S.alimentos[k]; return '<button class="item" data-a="editAlId" data-id="' + esc(k) + '"><div class="t"><div>' + esc(a.nombre) + '</div><small>' + esc(a.marca || '') + ' por 100 g · P' + a.p + ' C' + a.c + ' G' + a.g + '</small></div><span class="k">' + r0(a.k) + '</span></button>'; }).join('') : '<p class="vacio">Los alimentos que crees aparecerán aquí.</p>';
  h += '<button class="btn s" style="margin-top:8px" data-a="nuevoAlSolo">＋ Crear alimento</button></section>';
  return h;
}
function hojaReceta() {
  var rc = H.rc, t = totalReceta(rc), n = Math.max(1, num(rc.rac));
  var h = cab(rc.id ? 'Editar receta' : 'Nueva receta');
  h += '<label class="f"><span>Nombre</span><input class="i" data-h="rn" data-rc="nombre" value="' + esc(rc.nombre) + '"></label><label class="f"><span>Raciones</span><input class="i" data-h="rr" data-rc="rac" inputmode="decimal" value="' + esc(rc.rac) + '"></label>';
  h += '<h4 style="margin:10px 0 0">Ingredientes</h4><div class="res">' + (rc.ing.length ? rc.ing.map(function (i, ix) { var a = alimento(i.id) || i.snap || { nombre: '?', k: 0 }; return '<div class="item"><div class="t"><div>' + esc(a.nombre) + '</div><small>' + r0(a.k * i.gr / 100) + ' kcal</small></div><input class="i" style="width:84px" inputmode="decimal" data-ing="' + ix + '" value="' + i.gr + '"><span class="nota">g</span><button class="nota" data-a="quitaIng" data-i="' + ix + '" aria-label="Quitar">✕</button></div>'; }).join('') : '<p class="nota">Añade ingredientes.</p>') + '</div>';
  h += '<button class="btn s" style="margin-top:8px" data-a="anadeIng">+ Ingrediente</button>';
  h += '<p class="nota" style="margin:12px 0 0">Por ración (' + r0(t.peso / n) + ' g):</p><div class="totales" id="tot">' + totHTML({ k: t.k / n, p: t.p / n, c: t.c / n, g: t.g / n }) + '</div>';
  h += '<label class="f"><span>Pasos / notas</span><textarea class="i" rows="3" data-h="rp" data-rc="notas">' + esc(rc.notas || '') + '</textarea></label>';
  h += '<div class="fila">' + (rc.id ? '<button class="btn peligro" data-a="borraReceta">Borrar</button>' : '') + '<button class="btn p" style="flex:1;padding:13px" data-a="guardaReceta">Guardar receta</button></div>';
  if (rc.id) h += '<p><button class="btn" style="width:100%" data-a="recetaHoy">Añadir 1 ración a ' + slotPorHora().toLowerCase() + '</button></p>';
  return h;
}

// ---------- PROGRESO ----------
var RANGO = 7;
function vistaProgreso() {
  var h = '<div class="chips">' + [[7, '7 días'], [30, '30 días'], [90, '90 días'], [365, '1 año']].map(function (x) { return '<button class="chip' + (RANGO === x[0] ? ' on' : '') + '" data-a="rango" data-n="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  var hoy = hoyISO(), ds = []; for (var i = RANGO - 1; i >= 0; i--) ds.push(sumaDias(hoy, -i));
  var filas = ds.map(function (f) { var c = comido(f), o = objetivo(f), q = quemado(f); return { f: f, c: c, o: o, q: q, reg: dia(f).e.length > 0, agua: dia(f).agua }; });
  var reg = filas.filter(function (x) { return x.reg; });
  var media = reg.length ? suma(reg.map(function (x) { return x.c; })) : { k: 0, p: 0, c: 0, g: 0 }; var n = Math.max(1, reg.length);
  var enObj = reg.filter(function (x) { var lim = x.o.k + x.q; return x.c.k >= lim * 0.9 && x.c.k <= lim * 1.1; }).length;
  h += '<section class="card"><h2>Resumen</h2><div class="kpis"><div><b>' + r0(media.k / n) + '</b><small>kcal de media</small></div><div><b>' + enObj + '/' + reg.length + '</b><small>días en objetivo (±10 %)</small></div><div><b>' + reg.length + '</b><small>días registrados</small></div></div>' +
    '<div class="macros">' + [['Proteína', media.p / n, objetivo(hoy).p, 'var(--prot)'], ['Carbos', media.c / n, objetivo(hoy).c, 'var(--carb)'], ['Grasa', media.g / n, objetivo(hoy).g, 'var(--gras)']].map(function (m) { return '<div class="mac"><small>' + m[0] + ' media</small><b>' + r0(m[1]) + '</b><small style="display:inline"> / ' + r0(m[2]) + ' g</small>' + barra(m[1], m[2], m[3], m[0].indexOf('Prote') === 0) + '</div>'; }).join('') + '</div></section>';
  h += '<section class="card"><h2>Calorías por día</h2>' + grafBarras(agrupa(filas)) + '<p class="nota">Barra: comido. Línea: objetivo + ejercicio.</p></section>';
  h += tarjetaPeso();
  h += tarjetaRecal();
  var aguaMed = filas.reduce(function (t, x) { return t + x.agua; }, 0) / filas.length, exT = filas.reduce(function (t, x) { return t + x.q; }, 0);
  h += '<section class="card"><h2>Agua y ejercicio</h2><div class="kpis"><div><b>' + r1(aguaMed / 1000) + ' L</b><small>agua de media</small></div><div><b>' + r0(exT) + '</b><small>kcal de ejercicio</small></div><div><b>' + (S.aj.racha ? racha() : '—') + '</b><small>racha actual</small></div></div></section>';
  if (S.aj.iaKey) h += '<section class="card"><h2>✨ Resumen de la semana</h2>' + (S.resumenIA ? '<p style="white-space:pre-line">' + esc(S.resumenIA.t) + '</p><p class="nota">' + esc(S.resumenIA.f) + '</p>' : '<p class="nota">Tres frases sobre tus últimos 7 días: qué fue bien y qué ajustar.</p>') + '<button class="btn" data-a="iaResumen">' + (S.resumenIA ? 'Actualizar' : 'Generar') + '</button></section>';
  return h;
}
function agrupa(filas) {
  if (filas.length <= 31) return filas.map(function (x) { var d = new Date(x.f + 'T12:00:00'); return { l: filas.length <= 7 ? DIAS[dow(x.f)] : String(d.getDate()), v: x.c.k, o: x.o.k + x.q, reg: x.reg }; });
  var sz = filas.length > 120 ? 30 : 7, out = [];
  for (var i = 0; i < filas.length; i += sz) { var g = filas.slice(i, i + sz), r = g.filter(function (x) { return x.reg; }); var d = new Date(g[0].f + 'T12:00:00');
    out.push({ l: sz === 30 ? MESES[d.getMonth()] : d.getDate() + '/' + (d.getMonth() + 1), v: r.length ? r.reduce(function (t, x) { return t + x.c.k; }, 0) / r.length : 0, o: g.reduce(function (t, x) { return t + x.o.k + x.q; }, 0) / g.length, reg: r.length > 0 }); }
  return out;
}
function grafBarras(d) {
  var W = 320, Hh = 150, pad = 18, max = Math.max.apply(null, d.map(function (x) { return Math.max(x.v, x.o); }).concat([100])) * 1.1;
  var bw = (W - pad) / d.length, s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + (Hh + 16) + '">';
  d.forEach(function (x, i) { var hh = x.v / max * Hh, X = pad + i * bw; var col = !x.reg ? 'var(--line)' : x.v > x.o * 1.1 ? 'var(--gras)' : x.v < x.o * 0.9 ? 'var(--carb)' : 'var(--verde)';
    s += '<rect x="' + (X + bw * 0.15) + '" y="' + (Hh - hh) + '" width="' + (bw * 0.7) + '" height="' + Math.max(hh, x.reg ? 1 : 0) + '" rx="3" fill="' + col + '"/>';
    s += '<line x1="' + X + '" x2="' + (X + bw) + '" y1="' + (Hh - x.o / max * Hh) + '" y2="' + (Hh - x.o / max * Hh) + '" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="3 2" opacity=".5"/>';
    if (d.length <= 14 || i % Math.ceil(d.length / 10) === 0) s += '<text x="' + (X + bw / 2) + '" y="' + (Hh + 12) + '" text-anchor="middle">' + x.l + '</text>'; });
  s += '<text x="0" y="10">' + r0(max) + '</text></svg>';
  return s;
}
function tarjetaPeso() {
  var ks = Object.keys(S.pesos).sort(), desde = sumaDias(hoyISO(), -Math.max(RANGO, 14)); var vis = ks.filter(function (k) { return k >= desde; });
  var h = '<section class="card"><h2>⚖️ Peso <span class="x"><button class="btn p" data-a="peso">+ Pesarme</button></span></h2>';
  if (!ks.length) return h + '<p class="vacio">Anota tu peso (mejor en ayunas, 1-2 veces por semana) y verás la tendencia.</p></section>';
  var ult = S.pesos[ks[ks.length - 1]], pri = S.pesos[vis[0] || ks[0]];
  h += '<div class="kpis"><div><b>' + r1(ult) + '</b><small>kg actual</small></div><div><b>' + (ult - pri > 0 ? '+' : '') + r1(ult - pri) + '</b><small>kg en el periodo</small></div><div><b>' + r1(media7()) + '</b><small>media 7 días</small></div></div>';
  if (vis.length >= 2) h += grafLinea(vis.map(function (k) { return { f: k, v: S.pesos[k] }; }));
  return h + '</section>';
}
function media7() { var ks = Object.keys(S.pesos).sort(); if (!ks.length) return 0; var lim = sumaDias(ks[ks.length - 1], -6), v = ks.filter(function (k) { return k >= lim; }).map(function (k) { return S.pesos[k]; }); return v.reduce(function (a, b) { return a + b; }, 0) / v.length; }
function grafLinea(p) {
  var W = 320, Hh = 120, mn = Math.min.apply(null, p.map(function (x) { return x.v; })) - 0.5, mx = Math.max.apply(null, p.map(function (x) { return x.v; })) + 0.5;
  var t0 = new Date(p[0].f).getTime(), t1 = new Date(p[p.length - 1].f).getTime() || t0 + 1;
  function X(f) { return 24 + (new Date(f).getTime() - t0) / Math.max(1, t1 - t0) * (W - 30); } function Y(v) { return 6 + (mx - v) / (mx - mn) * (Hh - 12); }
  var s = '<svg class="graf" viewBox="0 0 ' + W + ' ' + (Hh + 14) + '"><polyline fill="none" stroke="var(--verde)" stroke-width="2.5" stroke-linejoin="round" points="' + p.map(function (x) { return X(x.f) + ',' + Y(x.v); }).join(' ') + '"/>';
  p.forEach(function (x) { s += '<circle cx="' + X(x.f) + '" cy="' + Y(x.v) + '" r="3" fill="var(--verde)"/>'; });
  return s + '<text x="0" y="12">' + r1(mx) + '</text><text x="0" y="' + Hh + '">' + r1(mn) + '</text></svg>';
}
// Recalibración: gasto real estimado a partir de lo comido y la tendencia del peso
function recalibra() {
  var hoy = hoyISO(), desde = sumaDias(hoy, -21), dias_ = [];
  for (var i = 1; i <= 21; i++) { var f = sumaDias(hoy, -i); if (dia(f).e.length) { var k = comido(f).k - quemado(f); if (k > 500) dias_.push(k); } }
  var ps = Object.keys(S.pesos).filter(function (k) { return k >= desde; }).sort();
  if (dias_.length < 10 || ps.length < 3) return null;
  var xs = ps.map(function (k) { return (new Date(k) - new Date(ps[0])) / 864e5; }), ys = ps.map(function (k) { return S.pesos[k]; });
  var mx = xs.reduce(function (a, b) { return a + b; }) / xs.length, my = ys.reduce(function (a, b) { return a + b; }) / ys.length, num_ = 0, den = 0;
  xs.forEach(function (x, i) { num_ += (x - mx) * (ys[i] - my); den += (x - mx) * (x - mx); });
  if (den === 0 || xs[xs.length - 1] < 10) return null;
  var pend = num_ / den, ingesta = dias_.reduce(function (a, b) { return a + b; }) / dias_.length, gasto = ingesta - pend * 7700;
  var meta = S.perfil.meta, sug = Math.round(gasto * (1 + METAS[meta][1]) / 10) * 10;
  return { gasto: gasto, pendSem: pend * 7, ingesta: ingesta, sug: sug, actual: S.obj.tipos.normal.k };
}
function tarjetaRecal() {
  var r = recalibra();
  if (!r) return '<section class="card"><h2>🎯 Ajuste con tu peso real</h2><p class="nota">Con 10 días registrados y 3 pesajes en las últimas 3 semanas, Brote calcula tu gasto real y te propone ajustar el objetivo.</p></section>';
  var dif = Math.abs(r.sug - r.actual) / r.actual;
  return '<section class="card"><h2>🎯 Ajuste con tu peso real</h2><p style="font-size:14px">Comes de media <b>' + r0(r.ingesta) + ' kcal</b> netas y tu peso cambia <b>' + (r.pendSem > 0 ? '+' : '') + r1(r.pendSem) + ' kg/semana</b>. Tu gasto real estimado es <b>' + r0(r.gasto) + ' kcal</b>.</p>' +
    (dif > 0.05 ? '<p>Para «' + METAS[S.perfil.meta][0].toLowerCase() + '» te propongo <b>' + r.sug + ' kcal</b> en días normales (ahora ' + r.actual + ').</p><button class="btn p" data-a="aplicaRecal" data-k="' + r.sug + '">Aplicar</button>' : '<p class="nota">Tu objetivo actual encaja. Sigue así.</p>') + '</section>';
}
function hojaPeso() { return cab('Anotar peso') + '<div class="g2"><label class="f"><span>Fecha</span><input class="i" type="date" data-a2="pf" value="' + H.f + '"></label><label class="f"><span>Peso (kg)</span><input class="i" data-h="pk" data-a2="pk" inputmode="decimal" value="' + esc(H.kg) + '"></label></div><button class="btn p" style="width:100%;padding:13px" data-a="pesoOk">Guardar</button>' + (S.pesos[H.f] ? '<p><button class="btn peligro" data-a="pesoBorra">Borrar el de ese día</button></p>' : ''); }

// ---------- PLAN ----------
function vistaPlan() {
  var p = S.perfil, o = S.obj, c = calcular(p);
  var h = '<section class="card"><h2>👤 ' + esc(p.nombre || 'Tu perfil') + '</h2><p class="nota" style="margin-top:-4px">' + (p.sexo === 'h' ? 'Hombre' : 'Mujer') + ' · ' + edad(p.nac) + ' años · ' + p.altura + ' cm · ' + r1(pesoActual()) + ' kg · ' + ACTIV.filter(function (a) { return a[0] == p.act; })[0][1].toLowerCase() + '</p>' +
    '<label class="f"><span>Objetivo</span><div class="seg">' + Object.keys(METAS).map(function (k) { return '<button data-a="meta" data-v="' + k + '" class="' + (p.meta === k ? 'on' : '') + '">' + METAS[k][0] + '</button>'; }).join('') + '</div></label>' +
    '<p class="nota">Metabolismo basal ' + r0(c.tmb) + ' kcal · gasto estimado ' + r0(c.get) + ' kcal.</p><div class="fila"><button class="btn" data-a="recalcula">Recalcular objetivos</button><button class="btn s" data-a="editaPerfil">Editar datos</button></div></section>';
  h += '<section class="card"><h2>🎯 Objetivos por tipo de día</h2>';
  Object.keys(TIPOS).forEach(function (t) { var x = o.tipos[t];
    h += '<h4 style="margin:12px 0 2px">' + TIPOS[t] + ' <span class="nota">· ' + r0(x.p * 4 + x.c * 4 + x.g * 9) + ' kcal por macros</span></h4><div class="g4" style="grid-template-columns:repeat(5,1fr)">' + [['k', 'kcal'], ['p', 'Prot. g'], ['c', 'Carbos g'], ['g', 'Grasa g'], ['agua', 'Agua ml']].map(function (m) { return '<label class="f" style="margin:4px 0"><span>' + m[1] + '</span><input class="i" style="padding:9px 6px" inputmode="numeric" data-obj="' + t + '.' + m[0] + '" value="' + x[m[0]] + '"></label>'; }).join('') + '</div>'; });
  h += '<button class="chip" data-a="ajustaCarbos" style="margin-top:6px">Cuadrar carbos con las kcal</button>';
  h += '<h4 style="margin:14px 0 6px">Tu semana</h4><div class="semana">' + DIAS.map(function (d, i) { return '<div><b>' + d + '</b><select data-sem="' + i + '">' + Object.keys(TIPOS).map(function (t) { return '<option value="' + t + '"' + (o.semana[i] === t ? ' selected' : '') + '>' + TIPOS[t] + '</option>'; }).join('') + '</select></div>'; }).join('') + '</div>';
  h += '<h4 style="margin:14px 0 6px">Plantillas</h4><div class="fila">' + [['perder', 'Perder peso'], ['mantener', 'Mantener'], ['ganar', 'Ganar masa'], ['proteina', 'Alta en proteína']].map(function (x) { return '<button class="chip" data-a="plantilla" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></section>';
  h += '<section class="card"><h2>⚙️ Ajustes</h2>' +
    '<label class="f"><span>Tema</span><div class="seg">' + [['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(function (x) { return '<button data-a="tema" data-v="' + x[0] + '" class="' + (S.aj.tema === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></label>' +
    [['consejos', 'Consejos en Hoy'], ['racha', 'Mostrar racha de días'], ['pasos', 'Sumar los pasos al balance']].map(function (x) { return '<label class="fila" style="justify-content:space-between;padding:8px 0;border-top:1px solid var(--line)"><span>' + x[1] + '</span><input type="checkbox" data-aj="' + x[0] + '"' + (S.aj[x[0]] ? ' checked' : '') + ' style="width:22px;height:22px;accent-color:var(--verde)"></label>'; }).join('') + '</section>';
  h += '<section class="card"><h2>✨ IA (Gemini)</h2><p class="nota" style="margin-top:-4px">Registrar escribiendo, foto del plato, receta con lo que tienes y resumen semanal. Usa tu clave gratuita de Google AI Studio; se guarda solo en este dispositivo.</p>' +
    '<label class="f"><span>Clave de Gemini</span><input class="i" type="password" autocomplete="off" data-aj2="iaKey" value="' + esc(S.aj.iaKey) + '" placeholder="Pega aquí tu clave"></label>' +
    '<div class="g2"><label class="f"><span>Tope de usos al día</span><input class="i" inputmode="numeric" data-aj2="iaTope" value="' + S.aj.iaTope + '"></label><label class="f"><span>Modelo</span><input class="i" data-aj2="iaModelo" value="' + esc(S.aj.iaModelo) + '" placeholder="automático"></label></div>' +
    '<div class="fila"><button class="btn" data-a="iaProbar">Probar conexión</button><a class="btn s" href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">Conseguir clave gratis</a></div><p class="nota">Hoy: ' + (S.iaUso.f === hoyISO() ? S.iaUso.n : 0) + ' de ' + S.aj.iaTope + ' usos. En el plan gratuito, Google puede usar lo que envías para mejorar sus productos: se envía solo el texto, la foto o tus cifras.</p></section>';
  h += '<section class="card"><h2>📦 Tus datos</h2><p class="nota" style="margin-top:-4px">Todo está guardado en este dispositivo. Haz una copia de vez en cuando o para pasar tus datos a otro móvil.</p><div class="fila"><button class="btn p" data-a="exportaJSON">Copia completa (.json)</button><button class="btn" data-a="exportaCSV">Hoja de cálculo (.csv)</button><button class="btn s" data-a="importar">Importar copia</button></div>' +
    '<p style="margin-top:14px"><button class="btn peligro" data-a="borraTodo">Borrar todos mis datos</button></p></section>';
  h += '<p class="nota" style="text-align:center;margin:10px 0 24px">Brote · herramienta de apoyo, no consejo médico.</p>';
  return h;
}
function plantilla(v) {
  var p = S.perfil, kg = pesoActual(), c = calcular(Object.assign({}, p, { peso: kg, meta: v === 'proteina' ? 'mantener' : v }));
  var prot = v === 'proteina' ? Math.round(kg * 2.2) : c.p;
  ['normal', 'entreno', 'descanso'].forEach(function (t, i) { var k = c.k + [0, 200, -150][i]; S.obj.tipos[t] = { k: k, p: prot, g: c.g, c: Math.max(0, Math.round((k - prot * 4 - c.g * 9) / 4)), agua: c.agua }; });
  if (v !== 'proteina') S.perfil.meta = v;
}

// ---------- IA (Gemini, desde el navegador) ----------
var GEM = 'https://generativelanguage.googleapis.com/v1beta/';
function iaPuede() {
  if (!S.aj.iaKey) { toast('Añade tu clave de Gemini en Plan'); location.hash = 'plan'; return false; }
  if (S.iaUso.f !== hoyISO()) S.iaUso = { f: hoyISO(), n: 0 };
  if (S.iaUso.n >= num(S.aj.iaTope)) { toast('Has llegado al tope de IA de hoy'); return false; }
  return true;
}
function iaModelo() {
  if (S.aj.iaModelo) return Promise.resolve(S.aj.iaModelo);
  return fetch(GEM + 'models?pageSize=200', { headers: { 'x-goog-api-key': S.aj.iaKey } }).then(function (r) { if (!r.ok) throw new Error(r.status === 400 || r.status === 403 ? 'clave' : 'red'); return r.json(); }).then(function (j) {
    var ms = (j.models || []).filter(function (m) { return /flash/.test(m.name) && !/(lite|image|tts|live|audio|thinking|exp|8b)/.test(m.name) && (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0; });
    function ver(n) { var x = n.match(/(\d+(?:\.\d+)?)/); return x ? parseFloat(x[1]) : 0; }
    ms.sort(function (a, b) { var pa = /preview/.test(a.name) ? 1 : 0, pb = /preview/.test(b.name) ? 1 : 0; return pa - pb || ver(b.name) - ver(a.name); });
    var m = ms.length ? ms[0].name.replace('models/', '') : 'gemini-flash-latest';
    S.aj.iaModelo = m; guardar(); return m;
  });
}
function ia(partes, esquema) {
  if (!iaPuede()) return Promise.reject(new Error('tope'));
  return iaModelo().then(function (m) {
    var cuerpo = { contents: [{ parts: partes }], generationConfig: { temperature: 0.3 } };
    if (esquema) { cuerpo.generationConfig.responseMimeType = 'application/json'; cuerpo.generationConfig.responseSchema = esquema; }
    return fetch(GEM + 'models/' + m + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': S.aj.iaKey }, body: JSON.stringify(cuerpo) });
  }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(r.status === 429 ? 'Has agotado el cupo gratuito de Gemini por ahora.' : r.status === 400 || r.status === 403 ? 'La clave de Gemini no es válida.' : 'Gemini no ha respondido (' + r.status + ').'); return j; }); })
    .then(function (j) {
      S.iaUso.n++; guardar();
      var t = (((j.candidates || [])[0] || {}).content || {}).parts; t = t ? t.map(function (p) { return p.text || ''; }).join('') : '';
      if (!t) throw new Error('Gemini no ha devuelto respuesta.');
      return esquema ? JSON.parse(t) : t;
    });
}
var ESQ_ALIM = { type: 'OBJECT', properties: { alimentos: { type: 'ARRAY', items: { type: 'OBJECT', properties: { nombre: { type: 'STRING' }, gramos: { type: 'NUMBER' }, kcal100: { type: 'NUMBER' }, prot100: { type: 'NUMBER' }, carb100: { type: 'NUMBER' }, grasa100: { type: 'NUMBER' } }, required: ['nombre', 'gramos', 'kcal100', 'prot100', 'carb100', 'grasa100'] } } }, required: ['alimentos'] };
var PROMPT_ALIM = 'Eres un nutricionista. Identifica cada alimento y su cantidad en gramos (estima raciones habituales en España si no se indica). Da valores nutricionales medios por 100 g de tablas de composición. Nombres en español, cortos. Si es un plato compuesto, sepáralo en ingredientes principales.';
function hojaIA() {
  var foto = H.m === 'foto';
  var h = cab(foto ? 'Foto del plato' : 'Escribe lo que comiste', 'volver');
  if (foto) h += '<label class="btn p" style="display:block;text-align:center;padding:14px">📷 Hacer o elegir foto<input type="file" accept="image/*" capture="environment" data-a2="foto" class="oculto"></label>' + (H.img ? '<img src="' + H.img + '" alt="" style="width:100%;border-radius:14px;margin-top:10px">' : '') + '<label class="f"><span>Detalles (opcional)</span><input class="i" data-h="it" data-a2="it" value="' + esc(H.t || '') + '" placeholder="p. ej. el arroz era integral"></label>';
  else h += '<label class="f"><span>Escríbelo como lo dirías</span><textarea class="i" rows="3" data-h="it" data-a2="it" placeholder="200 g de pollo con arroz y una manzana">' + esc(H.t || '') + '</textarea></label>';
  h += '<button class="btn p" style="width:100%;padding:13px" data-a="iaEnviar"' + (H.cargando ? ' disabled' : '') + '>' + (H.cargando ? 'Pensando…' : 'Analizar') + '</button>';
  if (H.err) h += '<p class="nota" style="color:var(--peligro)">' + esc(H.err) + '</p>';
  return h + '<p class="nota">Es una estimación: revisa las cantidades antes de añadir.</p>';
}
function hojaIARev() {
  var h = cab('Revisa y añade', 'volver'), tot = { k: 0, p: 0, c: 0, g: 0 };
  h += '<div class="res">' + H.items.map(function (a, i) { var f = num(a.gramos) / 100; tot.k += a.kcal100 * f; tot.p += a.prot100 * f; tot.c += a.carb100 * f; tot.g += a.grasa100 * f;
    return '<div class="item"><input type="checkbox" data-iasel="' + i + '"' + (a.off ? '' : ' checked') + ' style="width:20px;height:20px;accent-color:var(--verde)"><div class="t"><div>' + esc(a.nombre) + '</div><small>' + r0(a.kcal100 * f) + ' kcal · P' + r0(a.prot100 * f) + ' C' + r0(a.carb100 * f) + ' G' + r0(a.grasa100 * f) + '</small></div><input class="i" style="width:80px" inputmode="decimal" data-iag="' + i + '" value="' + a.gramos + '"><span class="nota">g</span></div>'; }).join('') + '</div>';
  h += '<div class="totales" id="tot">' + totHTML(tot) + '</div>';
  h += '<label class="f"><span>Comida</span><div class="seg">' + SLOTS.map(function (s) { return '<button data-a="slot" data-v="' + s[0] + '" class="' + (H.slot === s[0] ? 'on' : '') + '">' + s[1] + '</button>'; }).join('') + '</div></label>';
  return h + '<button class="btn p" style="width:100%;padding:13px" data-a="iaAnadir">Añadir</button>';
}
function hojaIAReceta() {
  var h = cab('Receta con lo que tengo');
  var f = hoyISO(), ob = objetivo(f), co = comido(f);
  h += '<label class="f"><span>Ingredientes que tienes</span><textarea class="i" rows="3" data-h="it" data-a2="it" placeholder="pollo, calabacín, arroz, tomate">' + esc(H.t || '') + '</textarea></label>';
  h += '<label class="fila"><input type="checkbox" data-a2="ajusta"' + (H.ajusta ? ' checked' : '') + ' style="accent-color:var(--verde)"> <span>Ajustarla a lo que me falta hoy (' + r0(Math.max(0, ob.k - co.k)) + ' kcal, ' + r0(Math.max(0, ob.p - co.p)) + ' g prot.)</span></label>';
  h += '<button class="btn p" style="width:100%;padding:13px;margin-top:10px" data-a="iaRecetaEnviar"' + (H.cargando ? ' disabled' : '') + '>' + (H.cargando ? 'Pensando…' : 'Crear receta') + '</button>';
  if (H.err) h += '<p class="nota" style="color:var(--peligro)">' + esc(H.err) + '</p>';
  return h;
}
function hojaTexto() { return cab(H.titulo) + H.html; }

// ---------- exportar / importar ----------
function descarga(nombre, texto, tipo) { var b = new Blob([texto], { type: tipo }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function csv() {
  var q = function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  var L = [['fecha', 'tipo', 'comida', 'nombre', 'cantidad', 'unidad', 'kcal', 'proteina_g', 'carbos_g', 'grasa_g'].join(';')];
  Object.keys(S.dias).sort().forEach(function (f) { var d = S.dias[f];
    d.e.forEach(function (e) { var m = macrosE(e); L.push([f, 'alimento', e.slot, e.nombre, r1(e.cant), e.unidad === 'rac' ? 'raciones' : 'g', r0(m.k), r1(m.p), r1(m.c), r1(m.g)].map(q).join(';')); });
    if (d.agua) L.push([f, 'agua', '', 'Agua', d.agua, 'ml', '', '', '', ''].join(';'));
    (d.ex || []).forEach(function (x) { L.push([f, 'ejercicio', '', x.nombre, x.min || '', 'min', -r0(x.k), '', '', ''].map(q).join(';')); });
    if (d.pasos) L.push([f, 'pasos', '', 'Pasos', d.pasos, 'pasos', '', '', '', ''].join(';')); });
  Object.keys(S.pesos).sort().forEach(function (f) { L.push([f, 'peso', '', 'Peso', String(S.pesos[f]).replace('.', ','), 'kg', '', '', '', ''].join(';')); });
  return '﻿' + L.join('\n').replace(/(\d)\.(\d)/g, '$1,$2');
}
function importar() {
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = function () { var f = inp.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () {
    try { var o = JSON.parse(rd.result); if (!o || o.v !== 1 || !o.dias) throw 0;
      if (S.perfil && !confirm('Esto sustituye los datos de este dispositivo por los de la copia. ¿Seguir?')) return;
      S = Object.assign(base(), o); S.aj = Object.assign(base().aj, o.aj || {}); guardar(); pinta(); toast('Copia importada'); } catch (e) { toast('Ese archivo no es una copia de Brote'); } }; rd.readAsText(f); };
  inp.click();
}

// ---------- acciones (clics) ----------
var A = {
  onb: function (b) { ONB[b.dataset.k] = b.dataset.v; pinta(); },
  onbOk: function () { var p = onbPerfil(); if (!(p.altura > 100 && p.peso > 30 && edad(p.nac) >= 14)) return toast('Revisa tus datos'); cambia(function (s) { s.perfil = p; s.obj = objetivosDesde(p); s.pesos[hoyISO()] = p.peso; }); location.hash = 'hoy'; toast('¡Listo! Este es tu día'); },
  dia: function (b) { R.fecha = sumaDias(R.fecha, +b.dataset.n); pinta(); },
  anadir: function (b) { abreHoja({ tipo: 'anadir', slot: b.dataset.slot, tab: 'buscar', q: '' }); setTimeout(function () { var i = $('[data-h="q"]'); if (i) i.focus(); }, 50); },
  cerrar: cierraHoja,
  velo: function (b, ev) { if (ev.target === b) cierraHoja(); },
  volver: function () { stopCam(); if (H && H.vuelve) { var v = H.vuelve; H = v; repintaHoja(); } else cierraHoja(); },
  tab: function (b) { H.tab = b.dataset.t; repintaHoja(); },
  buscaOff: buscaOff,
  abrirRef: function (b) { abrirRef({ t: b.dataset.t, id: b.dataset.id }); },
  abrirOff: function (b) { var a = H.offCache[b.dataset.code]; if (a) { guardaOff(a); abrirRef({ t: 'f', id: a.id }); } },
  slot: function (b) { H.slot = b.dataset.v; repintaHoja(); },
  fav: function () { var k = H.ref.t + '|' + H.ref.id; if (S.favs[k]) delete S.favs[k]; else S.favs[k] = 1; guardar(); repintaHoja(); },
  itemOk: function () {
    var cant = itemCant(); if (!(cant > 0)) return toast('Pon una cantidad');
    if (H.modo === 'receta') { var rv = H.vuelve.vuelve; var a = alimento(H.ref.id); rv.rc.ing.push({ id: H.ref.id, gr: r1(cant), snap: { nombre: a.nombre, k: a.k, p: a.p, c: a.c, g: a.g } }); H = rv; repintaHoja(); return; }
    var nombre = refInfo(H.ref).nombre; registra(H.ref, cant, H.slot); cierraHoja(); toast('Añadido: ' + nombre);
  },
  editE: function (b) { var e = buscaE(b.dataset.id), m = macrosE(e); abreHoja({ tipo: 'editE', id: e.id, cant: String(r1(e.cant)), slot: e.slot, mk: r0(m.k), mp: r1(m.p), mc: r1(m.c), mg: r1(m.g) }); },
  manual: function () { var e = buscaE(H.id), q = num(H.cant); H.mk = r0(e.n.k * q); H.mp = r1(e.n.p * q); H.mc = r1(e.n.c * q); H.mg = r1(e.n.g * q); H.manual = true; repintaHoja(); },
  guardaE: function () { var q = num(H.cant); if (!(q > 0)) return toast('Pon una cantidad');
    cambia(function (s) { var e = diaW(s, R.fecha).e.filter(function (x) { return x.id === H.id; })[0]; if (!e) return; e.cant = q; e.slot = H.slot;
      if (H.manual) { e.n = { k: num(H.mk) / q, p: num(H.mp) / q, c: num(H.mc) / q, g: num(H.mg) / q }; e.manual = true; } }); cierraHoja(); },
  borraE: function () { cambia(function (s) { var d = diaW(s, R.fecha); d.e = d.e.filter(function (x) { return x.id !== H.id; }); }); cierraHoja(); toast('Borrado'); },
  duplicaE: function () { cambia(function (s) { var d = diaW(s, R.fecha), e = d.e.filter(function (x) { return x.id === H.id; })[0]; if (e) d.e.push(Object.assign({}, e, { id: uid() })); }); cierraHoja(); toast('Duplicado'); },
  agua: function (b) { cambia(function (s) { var d = diaW(s, R.fecha); d.agua = Math.max(0, d.agua + +b.dataset.ml); }); },
  ejercicio: function () { abreHoja({ tipo: 'ejercicio', act: 9, min: '45' }); },
  exOk: function () { var acts = window.BROTE_ACT, x;
    if (H.act >= 0) { var mi = num(H.min); if (!(mi > 0)) return toast('Pon los minutos'); x = { id: uid(), nombre: acts[H.act][0], min: mi, k: acts[H.act][1] * pesoActual() * mi / 60 }; }
    else { var k = num(H.kc); if (!(k > 0)) return toast('Pon las kcal'); x = { id: uid(), nombre: H.exn || 'Actividad', min: 0, k: k }; }
    cambia(function (s) { var d = diaW(s, R.fecha); d.ex = (d.ex || []).concat([x]); }); cierraHoja(); },
  borraEx: function (b) { if (!confirm('¿Quitar esta actividad?')) return; cambia(function (s) { var d = diaW(s, R.fecha); d.ex = d.ex.filter(function (x) { return x.id !== b.dataset.id; }); }); },
  sugOk: function (b) { var s = SUG[+b.dataset.i]; if (!s) return; var slot = SUG_SLOT;
    cambia(function (st) { var d = diaW(st, R.fecha); s.it.forEach(function (x) { d.e = d.e.concat(nuevaEntrada(x[0].ref, x[1], slot)); }); }); toast('Añadido a ' + nomSlot(slot).toLowerCase()); },
  sinConsejos: function () { cambia(function (s) { s.aj.consejos = false; }); toast('Consejos ocultos. Puedes activarlos en Plan.'); },
  guardarComida: function (b) { var slot = b.dataset.slot, es = dia(R.fecha).e.filter(function (e) { return e.slot === slot; });
    var nom = prompt('Nombre de la comida', SLOTS.filter(function (s) { return s[0] === slot; })[0][1] + ' habitual'); if (!nom) return;
    cambia(function (s) { var id = uid(); s.comidas[id] = { id: id, nombre: nom, e: es.map(function (e) { return Object.assign({}, e); }) }; }); toast('Comida guardada'); },
  copiarDia: function () { abreHoja({ tipo: 'copiar', f: sumaDias(R.fecha, -1) }); },
  copiaOk: function () { var src = dia(H.f).e; cambia(function (s) { var d = diaW(s, R.fecha); d.e = d.e.concat(src.map(function (e) { return Object.assign({}, e, { id: uid() }); })); }); cierraHoja(); toast('Día copiado'); },
  nuevoAl: function () { abreHoja({ tipo: 'nuevoAl', vuelve: H, al: { nombre: H && H.q || '', marca: '', k: '', p: '', c: '', g: '', rn: '', rg: '', codigo: '' } }); },
  nuevoAlSolo: function () { abreHoja({ tipo: 'nuevoAl', al: { nombre: '', marca: '', k: '', p: '', c: '', g: '', rn: '', rg: '', codigo: '' } }); },
  editAl: function () { editarAl(H.ref.id, H); },
  editAlId: function (b) { editarAl(b.dataset.id, null); },
  guardaAl: function () { var a = H.al; if (!a.nombre.trim()) return toast('Ponle nombre'); if (!(num(a.k) >= 0) || a.k === '') return toast('Pon las kcal por 100 g');
    var id = a.id || 'u:' + uid(), prev = S.alimentos[id] || {};
    var al = { id: id, origen: prev.origen === 'ia' ? 'ia' : 'propio', nombre: a.nombre.trim(), marca: (a.marca || '').trim(), codigo: String(a.codigo || '').replace(/\D/g, ''), k: num(a.k), p: num(a.p), c: num(a.c), g: num(a.g), r: num(a.rg) > 0 ? [[a.rn || 'ración', num(a.rg)]] : [] };
    S.alimentos[id] = al; guardar();
    if (H.vuelve && H.vuelve.tipo === 'anadir') { H = H.vuelve; abrirRef({ t: 'f', id: id }); } else { cierraHoja(); pinta(); toast('Alimento guardado'); } },
  borraAl: function () { if (!confirm('¿Borrar este alimento? Lo ya registrado se mantiene.')) return; cambia(function (s) { delete s.alimentos[H.al.id]; delete s.favs['f|' + H.al.id]; s.recientes = s.recientes.filter(function (r) { return r.id !== H.al.id; }); }); cierraHoja(); },
  codigo: function () { abreHoja({ tipo: 'codigo', vuelve: H, cb: '' }); },
  camOn: camOn,
  cbOk: cbBusca,
  iaTexto: function (b) { if (!S.aj.iaKey) { cierraHoja(); location.hash = 'plan'; return toast('Primero pega tu clave de Gemini (gratis) en Plan'); } abreHoja({ tipo: 'iaTexto', m: b.dataset.m, vuelve: H, slot: H.slot }); },
  iaEnviar: function () {
    var partes = [{ text: PROMPT_ALIM + (H.m === 'foto' ? ' Analiza la foto del plato.' : '') + (H.t ? '\nDescripción del usuario: ' + H.t : '') }];
    if (H.m === 'foto') { if (!H.img) return toast('Añade una foto'); partes.push({ inline_data: { mime_type: 'image/jpeg', data: H.img.split(',')[1] } }); } else if (!(H.t || '').trim()) return toast('Escribe qué comiste');
    H.cargando = true; H.err = ''; repintaHoja(); var yo = H;
    ia(partes, ESQ_ALIM).then(function (r) { if (H !== yo) return; var it = (r.alimentos || []).filter(function (a) { return a.gramos > 0; }); if (!it.length) throw new Error('No he reconocido alimentos. Prueba a describirlo con más detalle.');
      abreHoja({ tipo: 'iaRev', items: it, slot: yo.slot || slotIdPorHora(), vuelve: yo }); yo.cargando = false; })
      .catch(function (e) { if (H !== yo) return; H.cargando = false; H.err = e.message === 'tope' ? '' : e.message === 'clave' ? 'La clave de Gemini no es válida.' : e.message === 'red' ? 'Sin conexión con Gemini.' : e.message; repintaHoja(); });
  },
  iaAnadir: function () {
    var sel = H.items.filter(function (a, i) { var c = $('[data-iasel="' + i + '"]'); return c && c.checked; }); if (!sel.length) return toast('Marca algún alimento');
    var slot = H.slot;
    cambia(function (s) { var d = diaW(s, R.fecha); sel.forEach(function (a) { var id = 'i:' + uid(); s.alimentos[id] = { id: id, origen: 'ia', nombre: a.nombre, marca: '', k: r1(a.kcal100), p: r1(a.prot100), c: r1(a.carb100), g: r1(a.grasa100), r: [] };
      d.e.push({ id: uid(), slot: slot, ref: { t: 'f', id: id }, nombre: a.nombre, cant: num(a.gramos), unidad: 'g', n: { k: a.kcal100 / 100, p: a.prot100 / 100, c: a.carb100 / 100, g: a.grasa100 / 100 } }); }); });
    cierraHoja(); toast('Añadido'); },
  // recetas
  nuevaReceta: function () { abreHoja({ tipo: 'receta', rc: { nombre: '', rac: 2, ing: [], notas: '' } }); },
  abreReceta: function (b) { abreHoja({ tipo: 'receta', rc: JSON.parse(JSON.stringify(S.recetas[b.dataset.id])) }); },
  anadeIng: function () { abreHoja({ tipo: 'anadir', modo: 'receta', tab: 'buscar', q: '', vuelve: H }); },
  quitaIng: function (b) { H.rc.ing.splice(+b.dataset.i, 1); repintaHoja(); },
  guardaReceta: function () { var rc = H.rc; if (!rc.nombre.trim()) return toast('Ponle nombre'); if (!rc.ing.length) return toast('Añade algún ingrediente');
    rc.id = rc.id || uid(); rc.rac = Math.max(1, num(rc.rac)); cambia(function (s) { s.recetas[rc.id] = rc; }); cierraHoja(); toast('Receta guardada'); },
  borraReceta: function () { if (!confirm('¿Borrar la receta?')) return; cambia(function (s) { delete s.recetas[H.rc.id]; delete s.favs['r|' + H.rc.id]; }); cierraHoja(); },
  recetaHoy: function () { var id = H.rc.id; R.fecha = hoyISO(); registra({ t: 'r', id: id }, 1, slotIdPorHora(), hoyISO()); cierraHoja(); location.hash = 'hoy'; toast('Añadida 1 ración'); },
  usaComida: function (b) { R.fecha = hoyISO(); registra({ t: 'm', id: b.dataset.id }, 1, slotIdPorHora(), hoyISO()); location.hash = 'hoy'; toast('Añadida a ' + slotPorHora().toLowerCase()); },
  borraComida: function (b) { if (!confirm('¿Borrar esta comida guardada?')) return; cambia(function (s) { delete s.comidas[b.dataset.id]; delete s.favs['m|' + b.dataset.id]; }); },
  iaReceta: function () { abreHoja({ tipo: 'iaReceta', t: '', ajusta: true }); },
  iaRecetaEnviar: function () {
    if (!(H.t || '').trim()) return toast('Escribe tus ingredientes');
    var f = hoyISO(), ob = objetivo(f), co = comido(f), yo = H;
    var p = 'Crea una receta sencilla en español usando principalmente estos ingredientes: ' + H.t + '. Puedes añadir básicos de despensa (aceite, sal, especias).' + (H.ajusta ? ' Que una ración aporte cerca de ' + r0(Math.max(250, ob.k - co.k)) + ' kcal y ' + r0(Math.max(15, ob.p - co.p)) + ' g de proteína.' : '') + ' Da los gramos totales de cada ingrediente y sus valores por 100 g de tablas de composición.';
    var esq = { type: 'OBJECT', properties: { nombre: { type: 'STRING' }, raciones: { type: 'NUMBER' }, ingredientes: ESQ_ALIM.properties.alimentos, pasos: { type: 'ARRAY', items: { type: 'STRING' } } }, required: ['nombre', 'raciones', 'ingredientes', 'pasos'] };
    H.cargando = true; H.err = ''; repintaHoja();
    ia([{ text: p }], esq).then(function (r) { if (H !== yo) return;
      var ing = (r.ingredientes || []).map(function (a) { var id = 'i:' + uid(); S.alimentos[id] = { id: id, origen: 'ia', nombre: a.nombre, marca: '', k: r1(a.kcal100), p: r1(a.prot100), c: r1(a.carb100), g: r1(a.grasa100), r: [] }; return { id: id, gr: r0(a.gramos), snap: S.alimentos[id] }; });
      guardar(); abreHoja({ tipo: 'receta', rc: { nombre: r.nombre, rac: Math.max(1, r0(r.raciones)), ing: ing, notas: (r.pasos || []).map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') } }); })
      .catch(function (e) { if (H !== yo) return; H.cargando = false; H.err = e.message === 'tope' ? '' : e.message; repintaHoja(); });
  },
  // progreso
  rango: function (b) { RANGO = +b.dataset.n; pinta(); },
  peso: function () { abreHoja({ tipo: 'peso', f: hoyISO(), kg: String(r1(pesoActual())) }); },
  pesoOk: function () { var k = num(H.kg); if (!(k > 25 && k < 400)) return toast('Revisa el peso'); cambia(function (s) { s.pesos[H.f] = r1(k); }); cierraHoja(); toast('Peso guardado'); },
  pesoBorra: function () { cambia(function (s) { delete s.pesos[H.f]; }); cierraHoja(); },
  aplicaRecal: function (b) { var k = +b.dataset.k; cambia(function (s) { var dk = k - s.obj.tipos.normal.k; Object.keys(s.obj.tipos).forEach(function (t) { var x = s.obj.tipos[t]; x.k += dk; x.c = Math.max(0, Math.round((x.k - x.p * 4 - x.g * 9) / 4)); }); }); toast('Objetivos ajustados'); },
  iaResumen: function () {
    var hoy = hoyISO(), L = []; for (var i = 7; i >= 1; i--) { var f = sumaDias(hoy, -i), c = comido(f), o = objetivo(f); L.push(f + ': ' + (dia(f).e.length ? r0(c.k) + ' kcal (obj ' + r0(o.k + quemado(f)) + '), P' + r0(c.p) + '/' + o.p + ' C' + r0(c.c) + '/' + o.c + ' G' + r0(c.g) + '/' + o.g + ', agua ' + dia(f).agua + '/' + o.agua + ' ml' : 'sin registrar')); }
    var p = 'Objetivo del usuario: ' + METAS[S.perfil.meta][0] + '. Datos de los últimos 7 días:\n' + L.join('\n') + '\nEscribe en español de España exactamente 3 frases cortas y concretas: qué fue bien, qué falló y un ajuste práctico para la semana. Sin saludos, sin culpa, con cifras.';
    toast('Generando…'); ia([{ text: p }]).then(function (t) { cambia(function (s) { s.resumenIA = { t: t.trim(), f: 'Generado el ' + fechaBonita(hoy).toLowerCase() }; }); }).catch(function (e) { if (e.message !== 'tope') toast(e.message === 'clave' ? 'La clave de Gemini no es válida' : e.message); });
  },
  // plan
  meta: function (b) { cambia(function (s) { s.perfil.meta = b.dataset.v; }); },
  recalcula: function () { if (!confirm('Se recalculan las kcal y macros de los 3 tipos de día con tus datos actuales. ¿Seguir?')) return; cambia(function (s) { var sem = s.obj.semana; s.obj = objetivosDesde(Object.assign({}, s.perfil, { peso: pesoActual() })); s.obj.semana = sem; }); toast('Objetivos recalculados'); },
  editaPerfil: function () { var p = S.perfil; Object.assign(ONB, p, { peso: pesoActual() }); var sem = S.obj.semana, tipos = S.obj.tipos; S.perfil = null; pinta(); A._vuelta = { sem: sem, tipos: tipos }; },
  ajustaCarbos: function () { cambia(function (s) { Object.keys(s.obj.tipos).forEach(function (t) { var x = s.obj.tipos[t]; x.c = Math.max(0, Math.round((x.k - x.p * 4 - x.g * 9) / 4)); }); }); toast('Carbos ajustados'); },
  plantilla: function (b) { if (!confirm('Se sustituyen tus objetivos por la plantilla. ¿Seguir?')) return; cambia(function () { plantilla(b.dataset.v); }); toast('Plantilla aplicada'); },
  tema: function (b) { cambia(function (s) { s.aj.tema = b.dataset.v; }); },
  iaProbar: function () { S.aj.iaModelo = S.aj.iaModelo || ''; toast('Probando…'); ia([{ text: 'Responde solo: OK' }]).then(function () { toast('✅ Conectado (' + S.aj.iaModelo + ')'); pinta(); }).catch(function (e) { if (e.message !== 'tope') toast(e.message === 'clave' ? 'La clave no es válida' : e.message === 'red' ? 'Sin conexión' : e.message); }); },
  exportaJSON: function () { descarga('brote-copia-' + hoyISO() + '.json', JSON.stringify(Object.assign({}, S, { aj: Object.assign({}, S.aj, { iaKey: '' }) })), 'application/json'); },
  exportaCSV: function () { descarga('brote-' + hoyISO() + '.csv', csv(), 'text/csv;charset=utf-8'); },
  importar: importar,
  borraTodo: function () { if (!confirm('Se borran TODOS tus datos de este dispositivo. No se puede deshacer. ¿Seguir?')) return; if (!confirm('¿Seguro? Haz antes una copia si la quieres.')) return; S = base(); guardar(); location.hash = 'hoy'; pinta(); }
};
function editarAl(id, vuelve) { var a = S.alimentos[id]; if (!a) return; abreHoja({ tipo: 'nuevoAl', vuelve: vuelve && vuelve.vuelve, al: { id: id, nombre: a.nombre, marca: a.marca || '', k: a.k, p: a.p, c: a.c, g: a.g, rn: (a.r[0] || [])[0] || '', rg: (a.r[0] || [])[1] || '', codigo: a.codigo || '' } }); }

document.addEventListener('click', function (ev) {
  var b = ev.target.closest('[data-a]'); if (!b) return;
  var fn = A[b.dataset.a]; if (!fn) return;
  if (b.dataset.a === 'velo' && ev.target !== b) return;
  if (b.tagName === 'BUTTON' || b.dataset.a === 'velo') ev.preventDefault();
  fn(b, ev);
});

// ---------- entradas (escribir) ----------
function enHoja(el, k) { return H && el.closest('#hoja') && k; }
document.addEventListener('input', function (ev) {
  var el = ev.target, d = el.dataset, v = el.value;
  if (d.onb) { ONB[d.onb] = v; var r = $('#onbRes'); if (r) r.innerHTML = resumenOnb(); return; }
  if (d.obj) { var pp = d.obj.split('.'); S.obj.tipos[pp[0]][pp[1]] = num(v); guardar(); return; }
  if (d.aj2) { S.aj[d.aj2] = d.aj2 === 'iaTope' ? num(v) : v.trim(); if (d.aj2 === 'iaKey') S.aj.iaModelo = ''; guardar(); return; }
  if (d.al && H) { H.al[d.al] = v; return; }
  if (d.rc && H) { H.rc[d.rc] = v; if (d.rc === 'rac') { var t = totalReceta(H.rc), n = Math.max(1, num(v)); $('#tot').innerHTML = totHTML({ k: t.k / n, p: t.p / n, c: t.c / n, g: t.g / n }); } return; }
  if (d.ing && H) { H.rc.ing[+d.ing].gr = num(v); var t2 = totalReceta(H.rc), n2 = Math.max(1, num(H.rc.rac)); $('#tot').innerHTML = totHTML({ k: t2.k / n2, p: t2.p / n2, c: t2.c / n2, g: t2.g / n2 }); return; }
  if (d.iag && H) { H.items[+d.iag].gramos = num(v); var tt = { k: 0, p: 0, c: 0, g: 0 }; H.items.forEach(function (a) { var f = num(a.gramos) / 100; tt.k += a.kcal100 * f; tt.p += a.prot100 * f; tt.c += a.carb100 * f; tt.g += a.grasa100 * f; }); $('#tot').innerHTML = totHTML(tt); return; }
  var k = d.a2; if (!k) return;
  if (k === 'pasos') { var pv = Math.max(0, Math.round(num(v))); var dd = diaW(S, R.fecha); dd.pasos = pv; guardar(); clearTimeout(A._pt); A._pt = setTimeout(pinta, 700); return; }
  if (!H) return;
  if (k === 'q') { H.q = v; H.off = null; H.offError = ''; if (H.tab !== 'buscar' && v) H.tab = 'buscar'; clearTimeout(A._qt); A._qt = setTimeout(function () { var l = $('#lista'); if (l) l.innerHTML = listaAnadir(); var cs = document.querySelectorAll('.hoja .chips .chip'); cs.forEach(function (c) { c.classList.toggle('on', c.dataset.t === H.tab); }); }, 120); return; }
  if (k === 'cant') { H.cant = v; if (H.tipo === 'item') { var c = refInfo(H.ref), q = itemCant(); $('#tot').innerHTML = totHTML({ k: c.n.k * q, p: c.n.p * q, c: c.n.c * q, g: c.n.g * q }); } else if (H.tipo === 'editE' && !H.manual) { var e = buscaE(H.id), q2 = num(v); $('#tot').innerHTML = totHTML({ k: e.n.k * q2, p: e.n.p * q2, c: e.n.c * q2, g: e.n.g * q2 }); } return; }
  if (k === 'min') { H.min = v; var act = window.BROTE_ACT[H.act]; $('#tot').innerHTML = '<div style="grid-column:span 4"><b>' + r0(act[1] * pesoActual() * num(v) / 60) + ' kcal</b><small>estimadas con tu peso (' + r1(pesoActual()) + ' kg)</small></div>'; return; }
  if (['mk', 'mp', 'mc', 'mg', 'kc', 'exn', 'cb', 'it', 'pk'].indexOf(k) >= 0) { H[k === 'pk' ? 'kg' : k === 'it' ? 't' : k] = v; return; }
});
document.addEventListener('change', function (ev) {
  var el = ev.target, d = el.dataset, v = el.value;
  if (d.aj) { cambia(function (s) { s.aj[d.aj] = el.checked; }); return; }
  if (d.sem) { cambia(function (s) { s.obj.semana[+d.sem] = v; }); return; }
  if (d.obj) { pinta(); return; }
  var k = d.a2; if (!k) return;
  if (k === 'fecha') { if (v) { R.fecha = v; pinta(); } return; }
  if (!H) return;
  if (k === 'uni') { H.uni = v; H.cant = v === 'g' ? '100' : '1'; repintaHoja(); }
  if (k === 'slotSel') H.slot = v;
  if (k === 'act') { H.act = +v; repintaHoja(); }
  if (k === 'copiaF') { H.f = v; repintaHoja(); }
  if (k === 'pf') { H.f = v; if (S.pesos[v]) H.kg = String(S.pesos[v]); repintaHoja(); }
  if (k === 'ajusta') H.ajusta = el.checked;
  if (k === 'foto' && el.files[0]) reduceFoto(el.files[0], function (u) { H.img = u; repintaHoja(); });
});
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape' && H) cierraHoja();
  if (ev.key === 'Enter' && H && ev.target.dataset.a2 === 'q' && (H.q || '').length >= 3) buscaOff();
  if (ev.key === 'Enter' && H && ev.target.dataset.a2 === 'cb') cbBusca();
});
function reduceFoto(file, cb) {
  var img = new Image(), url = URL.createObjectURL(file);
  img.onload = function () { var m = 1024, s = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); cb(c.toDataURL('image/jpeg', 0.82)); };
  img.src = url;
}

// ---------- arranque ----------
function arranca() {
  prepBase(); cargar(); leeRuta();
  abrirIDB(function () {
    if (!S.perfil) idbGet(function (t) { if (t) { try { var o = JSON.parse(t); if (o && o.perfil) { S = Object.assign(base(), o); S.aj = Object.assign(base().aj, o.aj || {}); localStorage.setItem(KEY, t); pinta(); } } catch (e) {} } });
  });
  // al volver a editar el perfil, conserva la semana
  var origOk = A.onbOk; A.onbOk = function () { var v = A._vuelta; origOk(); if (v && S.obj) { S.obj.semana = v.sem; guardar(); A._vuelta = null; pinta(); } };
  pinta();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  setInterval(function () { if (R.fecha !== hoyISO() && R._hoy && R._hoy !== hoyISO()) { R.fecha = hoyISO(); pinta(); } R._hoy = hoyISO(); }, 60000);
}
window.__brote = { S: function () { return S; }, sugerencias: sugerencias, calcular: calcular, recalibra: recalibra };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arranca); else arranca();
})();
