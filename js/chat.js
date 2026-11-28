// Economua — chat sin IA.
// Regla de oro: NADA se guarda sin que lo confirmes. Cada cosa sale en una tarjeta con todos sus datos;
// cada dato se puede cambiar tocándolo o escribiéndolo ("no, eran 120"), y después se puede cambiar o deshacer.
import * as D from './datos.js';
import * as L from './lexico.js';

// ───────── Texto ─────────
export function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[¿?¡!"“”'`´;:()\[\]{}]/g, ' ').replace(/(\d),(\d{3})/g, '$1$2').replace(/,/g, ' , ').replace(/\s+/g, ' ').trim();
}
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const titulo = (s) => String(s || '').split(' ').filter(Boolean).map((w) => cap(w)).join(' ');
const singular = (w) => (w.length > 4 && w.endsWith('es') ? [w, w.slice(0, -2), w.slice(0, -1)] : w.length > 3 && w.endsWith('s') ? [w, w.slice(0, -1)] : [w]);
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ───────── Números con palabras ─────────
const UNI = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, quinientos: 500, quinientas: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };
function numeroPalabras(tokens) {
  let mejor = null;
  for (let i = 0; i < tokens.length; i++) {
    if (!(tokens[i] in UNI) && tokens[i] !== 'mil') continue;
    let total = 0, actual = 0, j = i, usado = false, fuerte = false;
    while (j < tokens.length) {
      const w = tokens[j];
      if (w in UNI) { actual += UNI[w]; usado = true; if (UNI[w] >= 10) fuerte = true; }
      else if (w === 'mil') { total += (actual || 1) * 1000; actual = 0; usado = true; fuerte = true; }
      else if (w === 'y' && usado && tokens[j + 1] in UNI) { /* treinta y cinco */ }
      else break;
      j++;
    }
    if (['pesos', 'varos', 'baros', 'morlacos', 'pesitos'].includes(tokens[j])) fuerte = true;
    const valor = total + actual;
    if (usado && fuerte && (!mejor || valor > mejor.valor)) mejor = { valor, ini: i, fin: j };
  }
  return mejor;
}
export function extraerMonto(texto) {
  const t = ` ${texto} `; const cand = []; let m;
  const re = /(\$\s*)?(\d+)(?:\.(\d{1,2}))?\s*(k\b|mil\b|pesos\b|peso\b|varos\b|baros\b|mxn\b|lucas\b|luca\b|pesitos\b|morlacos\b)?/g;
  while ((m = re.exec(t))) {
    let v = Number(m[2]) + (m[3] ? Number('0.' + m[3]) : 0);
    const suf = m[4] || '';
    if (/^(k|mil|lucas|luca)$/.test(suf)) v *= 1000;
    const antes = t.slice(Math.max(0, m.index - 6), m.index);
    cand.push({ v, ini: m.index, fin: m.index + m[0].length, marca: !!m[1] || !!suf, trasPor: /\b(por|de|en)\s*$/.test(antes) });
  }
  if (cand.length) {
    const c = cand.find((x) => x.marca) || cand[0];
    return { monto: c.v, resto: (t.slice(0, c.ini) + ' ' + t.slice(c.fin)).replace(/\s+/g, ' ').trim() };
  }
  const tokens = texto.split(' '); const np = numeroPalabras(tokens);
  if (np) return { monto: np.valor, resto: [...tokens.slice(0, np.ini), ...tokens.slice(np.fin)].join(' ') };
  if (/\bmil\b/.test(texto)) return { monto: 1000, resto: texto.replace(/\bmil\b/, ' ').trim() };
  return { monto: null, resto: texto };
}

// ───────── Fechas ─────────
const MESES_N = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
const DIAS_N = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
export function extraerFecha(texto, hoy, futuro = false) {
  let t = ` ${texto} `; let fecha = null; let m;
  const quitar = (x) => { t = t.replace(x, ' '); };
  const anio = Number(hoy.slice(0, 4));
  if ((m = t.match(/\b(antier|anteayer|antes de ayer)\b/))) { fecha = D.sumarDias(hoy, -2); quitar(m[0]); }
  else if ((m = t.match(/\bpasado manana\b/))) { fecha = D.sumarDias(hoy, 2); quitar(m[0]); }
  else if ((m = t.match(/\bayer\b/))) { fecha = D.sumarDias(hoy, -1); quitar(m[0]); }
  else if ((m = t.match(/\bmanana\b/)) && !/\b(en|por|de|esta) la manana\b/.test(t)) { fecha = D.sumarDias(hoy, 1); quitar(m[0]); }
  else if ((m = t.match(/\b(hoy|ahorita|ahora|hace rato|en la manana|esta manana|en la tarde|esta tarde|en la noche|esta noche|hoy en la \w+)\b/))) { fecha = hoy; quitar(m[0]); }
  else if ((m = t.match(/\bhace (\d{1,2}|un|una|dos|tres|cuatro|cinco|seis) (dia|dias|semana|semanas)\b/))) {
    const n = isNaN(Number(m[1])) ? UNI[m[1]] : Number(m[1]); fecha = D.sumarDias(hoy, -(m[2].startsWith('semana') ? 7 * n : n)); quitar(m[0]);
  } else if ((m = t.match(/\b(?:el\s+)?(?:dia\s+)?(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:de|del)\s+(\d{4}))?\b/))) {
    const mes = MESES_N[m[2]]; const a = m[3] ? Number(m[3]) : anio;
    fecha = D.fechaConDia(a, mes, Number(m[1]));
    if (!m[3] && !futuro && fecha > hoy) fecha = D.fechaConDia(a - 1, mes, Number(m[1]));
    if (!m[3] && futuro && fecha < D.sumarDias(hoy, -200)) fecha = D.fechaConDia(a + 1, mes, Number(m[1]));
    quitar(m[0]);
  } else if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) {
    const a = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : anio;
    fecha = D.fechaConDia(a, Number(m[2]), Number(m[1]));
    if (!m[3] && !futuro && fecha > hoy) fecha = D.fechaConDia(a - 1, Number(m[2]), Number(m[1]));
    quitar(m[0]);
  } else if ((m = t.match(/\b(?:el|este)\s+(?:dia\s+)?(\d{1,2})\b(?!\s*(?:pesos|varos|mil|k\b|de cada|del mes))/)) && Number(m[1]) >= 1 && Number(m[1]) <= 31) {
    fecha = futuro ? D.proximoDia(Number(m[1]), hoy) : D.anteriorDia(Number(m[1]), hoy);
    quitar(m[0]);
  } else if ((m = t.match(/\b(?:el\s+|este\s+)?(domingo|lunes|martes|miercoles|jueves|viernes|sabado)(\s+pasado)?\b/))) {
    const obj = DIAS_N[m[1]]; const act = D.aFecha(hoy).getDay();
    let dif = (act - obj + 7) % 7; if (m[2] && dif === 0) dif = 7;
    fecha = futuro && !m[2] ? D.sumarDias(hoy, (obj - act + 7) % 7) : D.sumarDias(hoy, -dif);
    quitar(m[0]);
  }
  return { fecha, resto: t.replace(/\s+/g, ' ').trim() };
}
// "cada 20 del mes", "el 20 de cada mes", "los días 20", "se cobra el 20", "se renueva el 20"
function extraerDiaCobro(texto) {
  const res = [/\bcada\s+(?:dia\s+)?(\d{1,2})\s+(?:de\s+cada\s+mes|del\s+mes|de\s+mes)\b/, /\b(?:el|los)\s+(?:dia\s+|dias\s+)?(\d{1,2})\s+de\s+cada\s+mes\b/, /\bcada\s+dia\s+(\d{1,2})\b/,
    /\blos\s+dias?\s+(\d{1,2})\b/, /\b(?:se\s+(?:cobra|renueva|paga|carga)|me\s+(?:cobran|cargan)|cobran|se\s+vence|vence|corta)\s+(?:cada\s+|el\s+|los\s+)?(?:dia\s+)?(\d{1,2})\b/,
    /\bcada\s+(\d{1,2})\b(?!\s*(?:dias|meses|semanas|anos))/, /\b(\d{1,2})\s+de\s+cada\s+mes\b/];
  for (const re of res) { const m = texto.match(re); if (m && Number(m[1]) >= 1 && Number(m[1]) <= 31) return { dia: Number(m[1]), resto: texto.replace(m[0], ' ').replace(/\s+/g, ' ').trim() }; }
  return { dia: null, resto: texto };
}
function extraerFrecuencia(t) {
  if (/\b(cada (3|tres) meses|trimestral|trimestre)\b/.test(t)) return 'trimestral';
  if (/\b(al ano|anual|anualidad|cada ano|por ano|anuales|al anio|cada anio|anualmente)\b/.test(t)) return 'anual';
  if (/\b(semanal|cada semana|a la semana|por semana|semanalmente)\b/.test(t)) return 'semanal';
  if (/\b(quincenal|cada (15|quince) dias|a la quincena|cada quincena)\b/.test(t)) return 'quincenal';
  if (/\b(al mes|mensual|mensuales|cada mes|por mes|mensualidad|mensualmente|de cada mes|del mes)\b/.test(t)) return 'mensual';
  return null;
}
const RE_FRECUENCIA = /\b(cada (3|tres) meses|trimestral|trimestre|al ano|anual|anualidad|cada ano|por ano|anuales|anualmente|semanal|cada semana|a la semana|por semana|semanalmente|quincenal|cada (15|quince) dias|a la quincena|cada quincena|al mes|mensual|mensuales|cada mes|por mes|mensualidad|mensualmente)\b/g;
function extraerMSI(t) {
  const m = t.match(/\b(?:a\s+)?(\d{1,2}|tres|seis|nueve|doce|dieciocho|veinticuatro)\s*(?:meses\s+sin\s+intereses|msi|meses)\b/);
  if (!m) return null;
  return { meses: isNaN(Number(m[1])) ? UNI[m[1]] : Number(m[1]), resto: t.replace(m[0], ' ') };
}


// "corta el 13", "fecha de corte 13", "se paga el 3", "límite de 3 mil", "línea de crédito de 5000"
export function datosTarjetaDe(texto) {
  let t = ` ${texto} `; const r = {};
  const quitar = (m) => { t = t.replace(m[0], ' '); };
  let m;
  if ((m = t.match(/\b(?:corta|corte|cortan|fecha de corte|dia de corte)\b[^\d$]{0,28}?(\d{1,2})\b(?!\s*(?:pesos|mil|k\b))/)) || (m = t.match(/\b(\d{1,2})\s+(?:es\s+)?(?:el\s+)?(?:dia\s+de\s+)?corte\b/))) { r.diaCorte = Number(m[1]); quitar(m); }
  if ((m = t.match(/\b(?:fecha limite de pago|fecha limite|limite de pago|dia de pago|dia limite|fecha de pago|se paga|se tiene que pagar|hay que pagar|pagar antes del|pago es|pago|paga|pagar)\b[^\d$]{0,22}?(\d{1,2})\b(?!\s*(?:pesos|mil|k\b|\d))/))) { r.diaPago = Number(m[1]); quitar(m); }
  if ((m = t.match(/\b(?:limite|linea de credito|linea)\b(?!\s+de\s+pago)[^\d$]{0,40}?(\$?\s*\d+(?:\.\d+)?\s*(?:mil|k)?)/))) { r.limite = extraerMonto(m[1].trim()).monto; quitar(m); }
  else if ((m = t.match(/\b(?:me prestan|me dan|tengo de credito|credito de|credito por)\s+(\$?\s*\d+(?:\.\d+)?\s*(?:mil|k)?)/)) && !/\b(debo|deuda|pague|usado|gaste)\b/.test(t)) { r.limite = extraerMonto(m[1].trim()).monto; quitar(m); }
  for (const k of ['diaCorte', 'diaPago']) if (r[k] != null && !(r[k] >= 1 && r[k] <= 31)) delete r[k];
  return { ...r, hay: Object.keys(r).length > 0, resto: t.replace(/\s+/g, ' ').trim() };
}

// ───────── Motor ─────────
export function crearChat(ctx) {
  const db = () => ctx.db();
  const hoy = () => (ctx.hoy ? ctx.hoy() : D.hoyISO());
  const cambio = () => ctx.cambio && ctx.cambio();
  let manejadores = {}; let contador = 0; let espera = null;
  const tarjetas = new Map(); // id → borrador
  let activa = null;          // id de la última tarjeta sin confirmar (para correcciones escritas)
  let mapaOriginal = {};
  const pila = [];            // para "deshacer" escrito

  const chip = (label, fn, estilo) => { const id = `c${++contador}`; manejadores[id] = fn; return { id, label, estilo }; };
  const bot = (lineas, extra = {}) => ({ de: 'bot', lineas: Array.isArray(lineas) ? lineas : [lineas], ...extra });
  const fechaCorta = (iso) => { if (!iso) return ''; const f = D.aFecha(iso); return `${f.getDate()} de ${D.MESES[f.getMonth()]}`; };
  const textoOriginal = (palabras) => palabras.map((w) => mapaOriginal[w] || w).join(' ');

  // ── Cuentas y tarjetas ──
  // Palabras que indican ahorro
  const RE_AHORRO = /\b(ahorr\w*|guardad\w*|guardadito|cajita\w*|colchon|fondo de emergencia|inversion\w*|invertid\w*|plazo fijo|pagare|cetes|rendimiento\w*|alcancia|cochinito|reserva|apartado|apartados)\b/;
  function pagosPosibles() {
    const out = D.lista(db(), 'cuentas').map((c) => ({ tipo: 'cuenta', id: c.id, nombre: c.nombre, clave: norm(c.nombre), banco: norm(D.bancoDe(c)), bancoNombre: D.bancoDe(c), efectivo: c.tipo === 'efectivo', ahorro: c.tipo === 'ahorro' }));
    for (const t of D.lista(db(), 'tarjetas')) out.push({ tipo: 'tarjeta', id: t.id, nombre: t.nombre, clave: norm(t.nombre), banco: norm(D.bancoDe(t)), bancoNombre: D.bancoDe(t) });
    return out.sort((a, b) => b.clave.length - a.clave.length);
  }
  const contiene = (t, clave) => clave && new RegExp(`\\b${escRe(clave)}\\b`).test(t);
  // Nombre del banco que se menciona (de los tuyos o de los conocidos)
  function bancoMencionado(t) {
    const propios = pagosPosibles().filter((p) => !p.efectivo).sort((a, b) => b.banco.length - a.banco.length);
    for (const p of propios) if (contiene(t, p.banco)) return p.bancoNombre;
    for (const b of Object.keys(L.BANCOS).sort((a, c) => c.length - a.length)) if (contiene(t, b) && !['twitch', 'kick', 'tiktok', 'patreon'].includes(b)) return L.BANCOS[b];
    return null;
  }
  function buscarExistente(t, soloTipo, quiereAhorro = RE_AHORRO.test(t)) {
    const lista = pagosPosibles().filter((p) => !soloTipo || p.tipo === soloTipo);
    // 1) por nombre exacto de la cuenta o tarjeta
    for (const p of lista) if (contiene(t, p.clave) && (soloTipo !== 'cuenta' || !quiereAhorro || p.ahorro || p.efectivo)) return p;
    // 2) por nombre del banco
    const porBanco = lista.filter((p) => !p.efectivo && contiene(t, p.banco));
    if (porBanco.length) {
      if (soloTipo === 'tarjeta' || (!soloTipo && /\b(tarjeta|credito|tdc)\b/.test(t))) { const tj = porBanco.find((p) => p.tipo === 'tarjeta'); if (tj) return tj; if (soloTipo === 'tarjeta') return null; }
      const cs = porBanco.filter((p) => p.tipo === 'cuenta');
      const elegida = quiereAhorro ? cs.find((p) => p.ahorro) : (cs.find((p) => !p.ahorro));
      if (elegida) return elegida;
      if (!soloTipo && !quiereAhorro) { const tj = porBanco.find((p) => p.tipo === 'tarjeta'); if (tj) return tj; }
      return null;
    }
    if ((!soloTipo || soloTipo === 'cuenta') && L.PALABRAS_EFECTIVO.test(t) && !quiereAhorro) { const e = pagosPosibles().find((p) => p.efectivo); if (e) return e; }
    // 3) "mis ahorros" sin banco: si solo hay una cuenta de ahorro, es esa
    if ((!soloTipo || soloTipo === 'cuenta') && quiereAhorro) { const as = pagosPosibles().filter((p) => p.ahorro); if (as.length === 1) return as[0]; }
    return null;
  }
  // Busca una cuenta o tarjeta mencionada, aunque todavía no exista ("tengo 1500 en mercado pago").
  function cuentaMencionada(t, soloTipo = 'cuenta', quiereAhorro = RE_AHORRO.test(t)) {
    const ya = buscarExistente(t, soloTipo, quiereAhorro); if (ya) return ya;
    let banco = bancoMencionado(t);
    if (!banco) {
      const m = t.match(/\b(?:en|de|desde|a|con)\s+(?:la\s+|el\s+|mi\s+|mis\s+)?(?:cuenta|tarjeta|banco|cartera|credito)\s+(?:de\s+)?(?:ahorro\s+)?(?:de\s+|en\s+)?([a-z0-9ñ]+(?:\s+[a-z0-9ñ]+)?)/);
      if (m) { const w = m[1].split(' ').filter((x) => !L.STOP.has(x) && !/^\d+$/.test(x) && !RE_AHORRO.test(x)); if (w.length) banco = titulo(textoOriginal(w)); }
    }
    if (!banco && soloTipo === 'cuenta' && quiereAhorro) return { tipo: 'cuenta', nuevo: true, nombre: 'Mis ahorros', tipoCuenta: 'ahorro', banco: 'Mis ahorros' };
    if (!banco) return null;
    if (soloTipo === 'tarjeta') return { tipo: 'tarjeta', nuevo: true, nombre: `${banco} Crédito`, banco };
    if (quiereAhorro) return { tipo: 'cuenta', nuevo: true, nombre: `${banco} Ahorro`, tipoCuenta: 'ahorro', banco };
    return { tipo: 'cuenta', nuevo: true, nombre: banco, tipoCuenta: /mercado pago|paypal|spin|didi|uala|rappi|klar|stori|^nu$/i.test(banco) ? 'digital' : 'banco', banco };
  }
  // Cuenta de un banco (la de ahorro o la de disponible), existente o nueva
  function cuentaDeBanco(banco, ahorro) {
    const p = pagosPosibles().find((x) => x.tipo === 'cuenta' && x.banco === norm(banco) && !!x.ahorro === !!ahorro && !x.efectivo);
    if (p) return p;
    return ahorro ? { tipo: 'cuenta', nuevo: true, nombre: banco === 'Mis ahorros' ? banco : `${banco} Ahorro`, tipoCuenta: 'ahorro', banco } : { tipo: 'cuenta', nuevo: true, nombre: banco, tipoCuenta: 'banco', banco };
  }
  // "400 con bbva y 200 con mercado pago" → [_, 400, bbva, 200, mercado pago]
  function partirEnDos(t0) {
    return ` ${t0}`.match(/^.*[^\d,.](\d[\d,.]*)\s*(?:pesos\s+)?(?:con|de|en|desde)\s+(?:la\s+|el\s+|mi\s+)?(.+?)\s+y\s+(?:los\s+|el\s+|otros\s+)*(\d[\d,.]*)\s*(?:pesos\s+)?(?:con|de|en|desde)\s+(?:la\s+|el\s+|mi\s+)?(.+)$/);
  }
  const cuentaDeSegmento = (seg) => buscarExistente(` ${seg} `, 'cuenta', RE_AHORRO.test(seg)) || (bancoMencionado(` ${seg} `) ? cuentaMencionada(` en ${seg} `, 'cuenta', RE_AHORRO.test(seg)) : null);
  // Con qué se pagó un gasto: "de mi cuenta de X" = la cuenta; "con la tarjeta / crédito" = la tarjeta
  function pagoDeGasto(t0) {
    const quiereTarjeta = /\b(tarjeta|credito|tdc)\b/.test(t0);
    if (quiereTarjeta) { const tj = cuentaMencionada(t0, 'tarjeta', false); if (tj) return tj; const ts = D.lista(db(), 'tarjetas'); if (ts.length === 1) return { tipo: 'tarjeta', id: ts[0].id }; }
    const c = buscarExistente(t0, 'cuenta', false); if (c) return c;
    const banco = bancoMencionado(t0);
    if (banco) {
      if (!/\b(cuenta|debito|saldo)\b/.test(t0)) { const tj = buscarExistente(t0, 'tarjeta'); if (tj) return tj; }
      return cuentaMencionada(t0, 'cuenta', false);
    }
    return null;
  }
  const valorPago = (p) => (!p ? '' : p.nuevo ? `nueva-${p.tipo}:${p.nombre}|${p.tipoCuenta || ''}|${p.banco || p.nombre}` : `${p.tipo}:${p.id}`);
  function leerPago(v) { const [tipo, ...r] = String(v || '').split(':'); return { tipo, id: r.join(':') }; }
  function nombrePagoValor(v) {
    if (!v) return '—';
    const p = leerPago(v);
    if (p.tipo === 'nueva-cuenta') { const [n, tc] = p.id.split('|'); return `${tc === 'ahorro' ? '🐷' : '🏦'} ${n} (nueva)`; }
    if (p.tipo === 'nueva-tarjeta') return `💳 ${p.id.split('|')[0]} (nueva)`;
    if (p.tipo === 'tarjeta') return `💳 ${D.obtener(db(), 'tarjetas', p.id)?.nombre || '¿?'}`;
    if (p.tipo === 'nada') return 'Solo anotar (no movió mis cuentas)';
    const c = D.obtener(db(), 'cuentas', p.id);
    return `${c?.tipo === 'ahorro' ? '🐷' : c?.tipo === 'efectivo' ? '💵' : '🏦'} ${c?.nombre || '¿?'}`;
  }
  // Crea la cuenta o tarjeta nueva si hace falta y devuelve {tipo, id}
  function asegurarPago(v, extra = {}) {
    const p = leerPago(v);
    if (p.tipo === 'nueva-cuenta') { const [nombre, tc, banco] = p.id.split('|'); const c = D.guardar(db(), 'cuentas', { nombre, banco: banco || nombre, tipo: tc || (/mercado pago|paypal|spin|didi|uala|rappi/i.test(nombre) ? 'digital' : 'banco'), saldoInicial: 0 }); return { tipo: 'cuenta', id: c.id, creado: ['cuentas', c.id] }; }
    if (p.tipo === 'nueva-tarjeta') { const [nombre, , banco] = p.id.split('|'); const t = D.guardar(db(), 'tarjetas', { nombre, banco: banco || nombre, diaCorte: extra.diaCorte || 1, diaPago: extra.diaPago || 20, deudaInicial: 0, ...(extra.diaCorte && extra.diaPago ? {} : { diasSinConfirmar: true }) }); return { tipo: 'tarjeta', id: t.id, creado: ['tarjetas', t.id] }; }
    return p;
  }
  function pagoPredeterminado() {
    const c = D.obtener(db(), 'cuentas', db().ajustes.cuentaPredeterminada) || D.lista(db(), 'cuentas')[0];
    return c ? `cuenta:${c.id}` : '';
  }

  // ── Descripción, categoría, fuente ──
  function palabrasDe(resto) {
    for (const p of pagosPosibles()) if (p.clave) resto = resto.replace(new RegExp(`\\b(?:con|en|de|desde|a|por)?\\s*(?:la|mi|el)?\\s*(?:tarjeta|cuenta)?\\s*${escRe(p.clave)}\\b`, 'g'), ' ');
    resto = resto.replace(RE_FRECUENCIA, ' ');
    return resto.split(' ').map((w) => w.replace(/[^a-z0-9ñ+-]/g, '')).filter((w) => w && !L.STOP.has(w) && !L.FORMAS.has(w) && !/^\d+([.]\d+)?$/.test(w) && w.length > 1 && !L.PALABRAS_DINERO.has(w));
  }
  function categoriaDe(palabras) {
    const d = db();
    for (const w of palabras) for (const f of singular(w)) if (d.aprendido[f] && D.obtener(d, 'categorias', d.aprendido[f].cat)) return d.aprendido[f].cat;
    const cats = D.lista(d, 'categorias');
    for (const w of palabras) for (const f of singular(w)) for (const c of cats) if ((c.palabras || []).includes(f) || norm(c.nombre) === f) return c.id;
    for (const w of palabras) if (L.SERVICIOS[w]) return 'suscripciones';
    return null;
  }
  function fuenteDe(t) {
    for (const f of D.lista(db(), 'fuentes')) {
      if (new RegExp(`\\b${escRe(norm(f.nombre).split(' ')[0])}\\b`).test(t)) return f.id;
      for (const w of f.palabras || []) if (new RegExp(`\\b${escRe(w)}\\b`).test(t)) return f.id;
    }
    return null;
  }
  function servicioEn(t) {
    const orden = Object.keys(L.SERVICIOS).sort((a, b) => b.length - a.length);
    const s = orden.find((x) => new RegExp(`\\b${escRe(x)}\\b`).test(t));
    return s ? L.SERVICIOS[s] : null;
  }
  function buscarSuscripcion(t) {
    return D.lista(db(), 'suscripciones').sort((a, b) => b.nombre.length - a.nombre.length).find((s) => new RegExp(`\\b${escRe(norm(s.nombre))}\\b`).test(t)) || null;
  }

  // ───────── Tipos de tarjeta y sus datos ─────────
  const TIPOS = {
    gasto: { nombre: 'Gasto', emoji: '💸', campos: ['monto', 'descripcion', 'categoria', 'pago', 'pago2', 'monto2', 'fecha', 'micro'] },
    ingreso: { nombre: 'Ingreso', emoji: '💰', campos: ['monto', 'descripcion', 'fuente', 'cuenta', 'fecha'] },
    saldo: { nombre: 'Lo que tengo en una cuenta o ahorro', emoji: '🏦', campos: ['cuenta', 'operacion', 'monto'] },
    deuda: { nombre: 'Lo que debo de crédito', emoji: '💳', campos: ['tarjeta', 'operacion', 'monto', 'limite', 'diaCorte', 'diaPago'] },
    datosTarjeta: { nombre: 'Datos de una tarjeta de crédito', emoji: '💳', campos: ['tarjeta', 'limite', 'diaCorte', 'diaPago'] },
    suscripcion: { nombre: 'Suscripción', emoji: '🔁', campos: ['nombre', 'monto', 'frecuencia', 'inicio', 'proxima', 'renueva', 'pago', 'registrarPago'] },
    transferencia: { nombre: 'Pasar dinero entre mis cuentas', emoji: '🔄', campos: ['monto', 'origen', 'destino', 'fecha'] },
    pagoTarjeta: { nombre: 'Pago de un crédito o tarjeta', emoji: '💳', campos: ['monto', 'tarjeta', 'origen', 'origen2', 'monto2', 'fecha'] },
    prestamo: { nombre: 'Préstamo', emoji: '🤝', campos: ['persona', 'direccion', 'monto', 'cuentaPrestamo', 'fecha'] },
    abono: { nombre: 'Abono de un préstamo', emoji: '🤝', campos: ['prestamo', 'monto', 'fecha'] },
    meta: { nombre: 'Meta (apartar o sacar)', emoji: '🎯', campos: ['meta', 'operacionMeta', 'monto'] },
    fijo: { nombre: 'Gasto fijo (cada mes)', emoji: '🏠', campos: ['nombre', 'monto', 'dia', 'categoria', 'pago', 'registrarPago'] },
    msi: { nombre: 'Compra a meses sin intereses', emoji: '🗓️', campos: ['descripcion', 'monto', 'meses', 'tarjeta', 'fecha', 'categoria'] },
    cancelarSus: { nombre: 'Cancelar suscripción', emoji: '❌', campos: ['suscripcion', 'modo'], sinTipo: true },
    reactivarSus: { nombre: 'Reactivar suscripción', emoji: '🔁', campos: ['suscripcion', 'inicio', 'monto', 'registrarPago'], sinTipo: true },
    borrar: { nombre: 'Borrar', emoji: '🗑️', campos: ['movimiento'], sinTipo: true },
  };
  const TIPOS_CAMBIABLES = ['gasto', 'ingreso', 'saldo', 'transferencia', 'pagoTarjeta', 'suscripcion', 'fijo', 'deuda', 'datosTarjeta', 'prestamo', 'abono', 'meta', 'msi'];
  const etiquetaMonto = (b) => (b.tipo === 'meta' ? (b.operacionMeta === 'sacar' ? 'Cuánto saco' : 'Cuánto aparto') : b.tipo === 'fijo' ? 'Cuánto se paga' : null) || ({ saldo: b.operacion === 'sumar' ? 'Cuánto le sumo' : b.operacion === 'restar' ? 'Cuánto le resto' : 'Cuánto tengo en total', deuda: b.operacion === 'sumar' ? 'Cuánto le sumo a la deuda' : b.operacion === 'restar' ? 'Cuánto le resto a la deuda' : 'Cuánto debo en total',
    gasto: 'Cuánto gasté', ingreso: 'Cuánto recibí', suscripcion: 'Precio', meta: 'Cuánto aparto', msi: 'Precio total', reactivarSus: 'Precio', transferencia: 'Cuánto pasé', pagoTarjeta: 'Cuánto pagué a la tarjeta', prestamo: 'Cuánto fue el préstamo', abono: 'Cuánto abonó' }[b.tipo] || 'Cantidad');
  const opcPago = (incluirTarjetas = true, b) => {
    const op = pagosPosibles().filter((p) => incluirTarjetas || p.tipo === 'cuenta').map((p) => ({ v: `${p.tipo}:${p.id}`, label: `${p.tipo === 'tarjeta' ? '💳' : '🏦'} ${p.nombre}` }));
    for (const k of ['pago', 'cuenta', 'origen', 'destino']) if (b?.[k] && leerPago(b[k]).tipo.startsWith('nueva') && !op.some((o) => o.v === b[k])) op.unshift({ v: b[k], label: nombrePagoValor(b[k]) });
    return op;
  };
  function nuevoValorDeuda(b) {
    const p = leerPago(b.tarjeta || ''); const antes = p.tipo === 'tarjeta' ? D.deudaTarjeta(db(), p.id) : 0;
    return b.operacion === 'sumar' ? antes + (b.monto || 0) : b.operacion === 'restar' ? antes - (b.monto || 0) : (b.monto ?? antes);
  }
  const tarjetaNueva = (b) => leerPago(b.tarjeta || '').tipo === 'nueva-tarjeta';
  const tarjetaSinDias = (b) => { const p = leerPago(b.tarjeta || ''); if (p.tipo !== 'tarjeta') return tarjetaNueva(b); const t = D.obtener(db(), 'tarjetas', p.id); return !!t?.diasSinConfirmar; };
  const CAMPOS = {
    operacion: { label: () => '¿Qué hago?', tipo: 'opciones', ver: (b) => ({ total: b.tipo === 'deuda' ? 'Poner lo que debo en total' : 'Poner lo que tengo en total', sumar: b.tipo === 'deuda' ? 'Sumarle a la deuda' : 'Sumarle', restar: b.tipo === 'deuda' ? 'Restarle (ya pagué)' : 'Restarle' }[b.operacion || 'total']),
      opciones: (b) => [{ v: 'total', label: b.tipo === 'deuda' ? 'Poner lo que debo en total' : 'Poner lo que tengo en total' }, { v: 'sumar', label: 'Sumarle' }, { v: 'restar', label: b.tipo === 'deuda' ? 'Restarle (ya pagué)' : 'Restarle' }] },
    limite: { label: () => 'Límite (lo máximo que te prestan)', tipo: 'dinero', ver: (b) => (b.limite > 0 ? `${D.dinero(b.limite)}${b.tipo === 'deuda' && b.monto != null ? ` · podrías usar ${D.dinero(b.limite - nuevoValorDeuda(b))}` : ''}` : null) },
    diaCorte: { label: () => 'Día de corte (1 a 31)', tipo: 'numero', ver: (b) => (b.diaCorte ? `Día ${b.diaCorte} de cada mes` : null) },
    diaPago: { label: () => 'Día límite de pago (1 a 31)', tipo: 'numero', ver: (b) => (b.diaPago ? `Día ${b.diaPago} de cada mes` : null) },
    pago2: { label: () => 'Pagué una parte con otra cuenta', tipo: 'opciones', ver: (b) => (b.pago2 ? nombrePagoValor(b.pago2) : 'No, todo con una'), opciones: (b) => [{ v: '', label: 'No, todo con una' }, ...opcPago(true, b).filter((o) => o.v !== b.pago)] },
    origen2: { label: () => 'Pagué una parte desde otra cuenta', tipo: 'opciones', ver: (b) => (b.origen2 ? nombrePagoValor(b.origen2) : 'No, todo desde una'), opciones: (b) => [{ v: '', label: 'No, todo desde una' }, ...opcPago(false, b).filter((o) => o.v !== b.origen)] },
    monto2: { label: () => 'Cuánto con la otra cuenta', tipo: 'dinero', ver: (b) => (b.monto2 > 0 ? `${D.dinero(b.monto2)} (y ${D.dinero((b.monto || 0) - b.monto2)} con la primera)` : null) },
    operacionMeta: { label: () => '¿Qué hago?', tipo: 'opciones', ver: (b) => (b.operacionMeta === 'sacar' ? 'Sacar dinero de la meta' : 'Apartar dinero para la meta'), opciones: () => [{ v: 'apartar', label: 'Apartar dinero para la meta' }, { v: 'sacar', label: 'Sacar dinero de la meta' }] },
    dia: { label: () => 'Día del mes que se paga (1 a 31)', tipo: 'numero', ver: (b) => (b.dia ? `Día ${b.dia} de cada mes` : null) },
    monto: { label: etiquetaMonto, tipo: 'dinero', ver: (b) => (b.monto != null ? D.dinero(b.monto) : null) },
    descripcion: { label: () => 'Descripción', tipo: 'texto', ver: (b) => b.descripcion || null },
    nombre: { label: () => 'Nombre', tipo: 'texto', ver: (b) => b.nombre || null },
    categoria: { label: () => 'Categoría', tipo: 'opciones', ver: (b) => { const c = D.categoria(db(), b.categoria); return `${c.emoji || ''} ${c.nombre}`; },
      opciones: () => D.lista(db(), 'categorias').sort((a, b) => a.nombre.localeCompare(b.nombre)).map((c) => ({ v: c.id, label: `${c.emoji || ''} ${c.nombre}` })) },
    pago: { label: (b) => (b.tipo === 'suscripcion' ? 'Se paga con (banco o tarjeta)' : 'Pagado con (banco, efectivo o tarjeta)'), tipo: 'opciones', ver: (b) => (b.pago ? nombrePagoValor(b.pago) : null), opciones: (b) => opcPago(true, b) },
    cuenta: { label: (b) => (b.tipo === 'saldo' ? 'Banco / cuenta' : '¿A qué banco o cuenta entró?'), tipo: 'opciones', ver: (b) => (b.cuenta ? nombrePagoValor(b.cuenta) : null), opciones: (b) => opcPago(false, b), extraTexto: 'Escribe el nombre de una cuenta nueva' },
    origen: { label: (b) => (b.tipo === 'pagoTarjeta' ? 'Pagué desde (banco o efectivo)' : 'Sale de'), tipo: 'opciones', ver: (b) => (b.origen ? nombrePagoValor(b.origen) : null), opciones: (b) => opcPago(false, b).filter((o) => b.tipo !== 'transferencia' || o.v !== b.destino) },
    destino: { label: () => 'Llega a', tipo: 'opciones', ver: (b) => (b.destino ? nombrePagoValor(b.destino) : null), opciones: (b) => opcPago(false, b).filter((o) => o.v !== b.origen) },
    tarjeta: { label: () => 'Tarjeta / crédito', tipo: 'opciones', ver: (b) => (b.tarjeta ? nombrePagoValor(b.tarjeta) : null), extraTexto: 'Escribe el nombre de una tarjeta nueva',
      opciones: (b) => { const op = D.lista(db(), 'tarjetas').map((t) => ({ v: `tarjeta:${t.id}`, label: `💳 ${t.nombre}` })); if (b.tarjeta && leerPago(b.tarjeta).tipo === 'nueva-tarjeta' && !op.some((o) => o.v === b.tarjeta)) op.unshift({ v: b.tarjeta, label: nombrePagoValor(b.tarjeta) }); return op; } },
    fecha: { label: () => 'Fecha', tipo: 'fecha', ver: (b) => cap(D.fechaBonita(b.fecha, hoy())) },
    micro: { label: () => '¿Microgasto?', tipo: 'opciones', ver: (b) => (b.micro === 'si' ? 'Sí, contarlo' : b.micro === 'no' ? 'No contarlo' : `Automático (${D.esMicro(db(), { tipo: 'gasto', monto: b.monto || 0, categoria: b.categoria }, hoy()) ? 'sí es' : 'no es'})`),
      opciones: () => [{ v: 'auto', label: 'Automático (según el monto)' }, { v: 'si', label: 'Sí, contarlo' }, { v: 'no', label: 'No contarlo' }] },
    fuente: { label: () => '¿De dónde vino? (quién te pagó)', tipo: 'opciones', extraTexto: 'Escribe otra (ej. Fiverr)', ver: (b) => (String(b.fuente || '').startsWith('nueva:') ? `${b.fuente.slice(6)} (fuente nueva)` : D.fuente(db(), b.fuente).nombre),
      opciones: (b) => { const op = D.lista(db(), 'fuentes').map((f) => ({ v: f.id, label: f.nombre })); if (String(b.fuente || '').startsWith('nueva:')) op.unshift({ v: b.fuente, label: `${b.fuente.slice(6)} (fuente nueva)` }); return op; } },
    frecuencia: { label: () => '¿Cada cuándo?', tipo: 'opciones', ver: (b) => D.FRECUENCIAS[b.frecuencia] || '—', opciones: () => Object.entries(D.FRECUENCIAS).map(([v, label]) => ({ v, label })) },
    inicio: { label: (b) => (b.tipo === 'reactivarSus' ? 'Desde qué día' : 'Empezó / último cobro'), tipo: 'fecha', ver: (b) => cap(D.fechaBonita(b.inicio, hoy())) },
    proxima: { label: (b) => (b.renueva === false ? 'Termina el' : 'Se renueva el'), tipo: 'fecha', ver: (b) => cap(D.fechaBonita(b.proxima, hoy())) },
    renueva: { label: () => '¿Se renueva sola?', tipo: 'opciones', ver: (b) => (b.renueva === false ? 'No, se cancela al terminar' : 'Sí, se renueva sola'), opciones: () => [{ v: true, label: 'Sí, se renueva sola' }, { v: false, label: 'No, se cancela al terminar' }] },
    registrarPago: { label: (b) => (b.tipo === 'fijo' ? '¿Ya lo pagaste este mes?' : '¿Anotar el pago?'), tipo: 'opciones', ver: (b) => (b.tipo === 'fijo' ? (b.registrarPago ? 'Sí, anotarlo como gasto' : 'No, todavía no') : b.registrarPago ? `Sí (${fechaCorta(b.inicio)})` : 'No (ya lo anoté o es prueba gratis)'), opciones: () => [{ v: true, label: 'Sí, registrarlo' }, { v: false, label: 'No' }] },
    persona: { label: () => 'Persona', tipo: 'texto', ver: (b) => b.persona || null },
    direccion: { label: () => '¿Quién debe?', tipo: 'opciones', ver: (b) => (b.direccion === 'debo' ? 'Yo le debo' : 'Me debe a mí'), opciones: () => [{ v: 'meDeben', label: 'Me debe a mí' }, { v: 'debo', label: 'Yo le debo' }] },
    cuentaPrestamo: { label: () => 'Dinero salió/entró de', tipo: 'opciones', ver: (b) => (b.cuentaPrestamo ? nombrePagoValor(b.cuentaPrestamo) : null), opciones: (b) => [...opcPago(false, b), { v: 'nada:', label: 'Solo anotar (no movió mis cuentas)' }] },
    prestamo: { label: () => 'Préstamo', tipo: 'opciones', ver: (b) => { const p = D.obtener(db(), 'prestamos', b.prestamo); return p ? `${p.persona} (${p.direccion === 'meDeben' ? 'te debe' : 'le debes'} ${D.dinero(D.prestamoSaldo(p))})` : null; },
      opciones: () => D.lista(db(), 'prestamos').filter((p) => D.prestamoSaldo(p) > 0).map((p) => ({ v: p.id, label: `${p.persona}: ${D.dinero(D.prestamoSaldo(p))}` })) },
    meta: { label: () => 'Meta', tipo: 'opciones', extraTexto: 'Escribe el nombre de una meta nueva', ver: (b) => (b.meta ? (b.meta.startsWith('nueva:') ? `${b.meta.slice(6)} (meta nueva)` : D.obtener(db(), 'metas', b.meta)?.nombre) : null),
      opciones: (b) => { const op = D.lista(db(), 'metas').map((x) => ({ v: x.id, label: `🎯 ${x.nombre}` })); if (b.meta?.startsWith('nueva:')) op.unshift({ v: b.meta, label: `${b.meta.slice(6)} (meta nueva)` }); return op; } },
    meses: { label: () => 'Meses', tipo: 'opciones', ver: (b) => (b.meses ? `${b.meses} meses (${D.dinero((b.monto || 0) / b.meses)} al mes)` : null), opciones: () => [3, 6, 9, 12, 18, 24].map((n) => ({ v: n, label: `${n} meses` })) },
    suscripcion: { label: () => 'Suscripción', tipo: 'opciones', ver: (b) => D.obtener(db(), 'suscripciones', b.suscripcion)?.nombre || null, opciones: () => D.lista(db(), 'suscripciones').map((s) => ({ v: s.id, label: s.nombre })) },
    modo: { label: () => '¿Cómo?', tipo: 'opciones', ver: (b) => (b.modo === 'hoy' ? 'Ya terminó hoy' : b.suscripcion ? `Ya no se renueva (la usas hasta el ${fechaCorta(D.obtener(db(), 'suscripciones', b.suscripcion)?.proxima)})` : 'Ya no se renueva'),
      opciones: () => [{ v: 'noRenovar', label: 'Ya no se renueva (la uso hasta que termine)' }, { v: 'hoy', label: 'Ya terminó hoy' }] },
    movimiento: { label: () => 'Movimiento', tipo: 'fijo', ver: (b) => { const m = D.obtener(db(), 'movimientos', b.movimiento); return m ? `${m.descripcion || m.tipo} · ${D.dinero(m.monto)} · ${fechaCorta(m.fecha)}` : '(ya no existe)'; } },
  };

  // Completa lo que falte con lo más lógico
  function completar(b) {
    const h = hoy();
    if (['gasto', 'ingreso', 'transferencia', 'pagoTarjeta', 'prestamo', 'abono', 'msi'].includes(b.tipo) && !b.fecha) b.fecha = h;
    if (b.tipo === 'gasto') { b.pago = b.pago || pagoPredeterminado(); b.categoria = b.categoria || categoriaDe(b.palabras || []) || 'otros'; b.micro = b.micro || 'auto'; b.descripcion = b.descripcion || (b.palabras?.length ? cap(textoOriginal(b.palabras)) : D.categoria(db(), b.categoria).nombre); }
    if (b.tipo === 'ingreso') { if (b.cuenta && leerPago(b.cuenta).tipo.includes('tarjeta')) b.cuenta = undefined; b.fuente = b.fuente || 'otros-ing'; b.descripcion = b.descripcion || (b.palabras?.length ? cap(textoOriginal(b.palabras)) : D.fuente(db(), b.fuente).nombre); }
    if (b.tipo === 'saldo') { if (!b.cuenta || leerPago(b.cuenta).tipo.includes('tarjeta')) b.cuenta = pagoPredeterminado(); b.operacion = b.operacion || 'total'; }
    if (b.tipo === 'deuda') b.operacion = b.operacion || 'total';
    if ((b.tipo === 'deuda' || b.tipo === 'datosTarjeta') && b.tarjeta && leerPago(b.tarjeta).tipo === 'tarjeta') {
      const t = D.obtener(db(), 'tarjetas', leerPago(b.tarjeta).id);
      if (t && b.prellenado !== t.id) { b.prellenado = t.id; if (b.limite === undefined && t.limite) b.limite = Number(t.limite); if (b.diaCorte === undefined && !t.diasSinConfirmar) b.diaCorte = Number(t.diaCorte); if (b.diaPago === undefined && !t.diasSinConfirmar) b.diaPago = Number(t.diaPago); }
    }
    if (b.tipo === 'deuda' || b.tipo === 'pagoTarjeta' || b.tipo === 'msi' || b.tipo === 'datosTarjeta') { if (!b.tarjeta || !leerPago(b.tarjeta).tipo.includes('tarjeta')) { const ts = D.lista(db(), 'tarjetas'); b.tarjeta = ts.length ? `tarjeta:${ts[0].id}` : ''; } }
    if (b.tipo === 'transferencia' && !b.desdeMenu) b.origen = b.origen || pagoPredeterminado();
    if (b.tipo === 'transferencia' && !b.destino) { const otra = pagosPosibles().find((p) => p.tipo === 'cuenta' && `cuenta:${p.id}` !== b.origen); b.destino = otra ? `cuenta:${otra.id}` : ''; }
    if (b.tipo === 'msi') { b.meses = b.meses || 3; b.categoria = b.categoria || categoriaDe(b.palabras || []) || 'otros'; b.descripcion = b.descripcion || (b.palabras?.length ? cap(textoOriginal(b.palabras)) : 'Compra a meses'); }
    if (b.tipo === 'prestamo') { b.direccion = b.direccion || 'meDeben'; b.cuentaPrestamo = b.cuentaPrestamo || pagoPredeterminado(); }
    if (b.tipo === 'suscripcion') {
      b.frecuencia = b.frecuencia || 'mensual';
      if (b.diaCobro && !b.inicio) b.inicio = D.anteriorDia(b.diaCobro, h);
      b.inicio = b.inicio || h;
      if (!b.proximaManual) b.proxima = D.siguientePeriodo(b.inicio, b.frecuencia, b.diaCobro || Number(b.inicio.slice(8, 10)));
      if (b.renueva === undefined) b.renueva = true;
      b.pago = b.pago || pagoPredeterminado();
      if (b.registrarPago === undefined) b.registrarPago = !b.editando && b.inicio <= h;
      b.nombre = b.nombre || (b.palabras?.length ? titulo(textoOriginal(b.palabras.slice(0, 3))) : '');
    }
    if (b.tipo === 'fijo') { b.categoria = b.categoria || categoriaDe(b.palabras || []) || 'hogar'; b.pago = b.pago || pagoPredeterminado(); b.nombre = b.nombre || (b.palabras?.length ? titulo(textoOriginal(b.palabras.slice(0, 3))) : ''); if (b.registrarPago === undefined) b.registrarPago = !!b.dia && b.dia <= Number(hoy().slice(8, 10)); }
    if (b.tipo === 'meta') b.operacionMeta = b.operacionMeta || 'apartar';
    if (b.tipo === 'reactivarSus') { b.inicio = b.inicio || h; if (b.registrarPago === undefined) b.registrarPago = b.inicio <= h; }
    if (b.tipo === 'cancelarSus') b.modo = b.modo || 'noRenovar';
    return b;
  }
  function faltantes(b) {
    const f = [];
    const req = { fijo: ['nombre', 'monto', 'dia'],
      gasto: ['monto'], ingreso: ['monto', 'cuenta'], saldo: ['cuenta', 'monto'], deuda: ['tarjeta', 'monto'], datosTarjeta: ['tarjeta'], suscripcion: ['nombre', 'monto'], transferencia: ['monto', 'origen', 'destino'],
      pagoTarjeta: ['monto', 'tarjeta', 'origen'], prestamo: ['persona', 'monto'], abono: ['prestamo', 'monto'], meta: ['meta', 'monto'], msi: ['monto', 'tarjeta'], cancelarSus: ['suscripcion'], reactivarSus: ['suscripcion'], borrar: ['movimiento'] }[b.tipo] || [];
    for (const k of req) if (b[k] == null || b[k] === '' || (k === 'monto' && !(b.monto > 0) && b.tipo !== 'saldo' && b.tipo !== 'deuda')) f.push(k);
    if (b.tipo === 'transferencia' && b.origen && b.origen === b.destino) f.push('destino');
    if ((b.pago2 || b.origen2) && !(b.monto2 > 0 && b.monto2 < (b.monto || 0))) f.push('monto2');
    if (b.tipo === 'fijo' && b.dia != null && !(b.dia >= 1 && b.dia <= 31)) f.push('dia');
    if ((b.tipo === 'deuda' || b.tipo === 'datosTarjeta') && b.tarjeta && tarjetaSinDias(b)) { if (!b.diaCorte) f.push('diaCorte'); if (!b.diaPago) f.push('diaPago'); }
    for (const k of ['diaCorte', 'diaPago']) if (b[k] != null && !(b[k] >= 1 && b[k] <= 31) && !f.includes(k)) f.push(k);
    return f;
  }

  // ── Dibujar tarjeta ──
  function vistaTarjeta(b) {
    const t = TIPOS[b.tipo];
    const filas = [];
    if (!t.sinTipo && b.estado === 'pendiente') filas.push({ k: 'tipo', label: 'Tipo', valor: `${t.emoji} ${t.nombre}` });
    for (const k of t.campos) {
      if (k === 'monto2' && !b.pago2 && !b.origen2) continue;
      const c = CAMPOS[k];
      const v = c.ver(b);
      filas.push({ k, label: c.label(b), valor: v == null || v === '' ? '— toca para ponerlo' : v, falta: v == null || v === '', fijo: c.tipo === 'fijo' });
    }
    const falt = faltantes(b);
    const notas = [];
    const nuevoValor = (antes) => (b.operacion === 'sumar' ? antes + (b.monto || 0) : b.operacion === 'restar' ? antes - (b.monto || 0) : (b.monto || 0));
    if (b.tipo === 'saldo' && b.cuenta) { const nueva = leerPago(b.cuenta).tipo.startsWith('nueva'); const antes = nueva ? 0 : D.saldoCuenta(db(), leerPago(b.cuenta).id); notas.push(nueva ? `Se crea esa cuenta con ${D.dinero(nuevoValor(0))}.` : `Antes: ${D.dinero(antes)} → Después: ${D.dinero(nuevoValor(antes))}.`); }
    if (b.tipo === 'deuda' && b.tarjeta) { const nueva = leerPago(b.tarjeta).tipo.startsWith('nueva'); const antes = nueva ? 0 : D.deudaTarjeta(db(), leerPago(b.tarjeta).id); notas.push(nueva ? `Se crea ese crédito debiendo ${D.dinero(nuevoValor(0))}. Después pon su día de corte y de pago en Bancos → Más opciones.` : `Antes debías ${D.dinero(antes)} → Después: ${D.dinero(nuevoValor(antes))}.`); }
    if (b.tipo === 'gasto' && b.monto > 0) { const micro = b.micro === 'si' || (b.micro !== 'no' && D.esMicro(db(), { tipo: 'gasto', monto: b.monto, categoria: b.categoria }, hoy())); if (micro) notas.push(`Es microgasto. Llevas ${D.dinero(D.sumar(D.microDelMes(db(), D.mesDe(hoy()), hoy())))} de ${D.dinero(D.topeMicro(db(), hoy()))} este mes.`); }
    if (b.enDolares && b.estado === 'pendiente') notas.push(`Dijiste ${b.enDolares} dólares. Pon en "${etiquetaMonto(b)}" cuántos pesos fueron.`);
    if (b.reemplaza && b.estado === 'pendiente') notas.push('Al confirmar, este cambio reemplaza al movimiento anterior.');
    if (b.estado === 'pendiente' && falt.length) notas.push(`Falta: ${falt.map((k) => CAMPOS[k]?.label(b).toLowerCase() || k).join(', ')}.`);
    if (b.estado === 'pendiente') notas.push('Toca un dato para cambiarlo, o escríbelo (ej. "no, eran 120").');
    const titulos = { pendiente: `${t.emoji} ¿Lo guardo así?`, guardado: `✅ Guardado: ${t.nombre}`, cancelado: '✖️ Cancelado: no guardé nada', deshecho: '↩️ Deshecho: lo quité' };
    return { de: 'bot', id: b.id, lineas: [], tarjeta: { id: b.id, estado: b.estado, titulo: titulos[b.estado], filas: b.estado === 'cancelado' || b.estado === 'deshecho' ? [] : filas, notas: b.estado === 'pendiente' || b.estado === 'guardado' ? notas.filter((n) => b.estado === 'pendiente' || !n.startsWith('Toca')) : [], puedeConfirmar: !falt.length } };
  }
  function nuevaTarjeta(datos) {
    const b = completar({ ...datos, id: `t${++contador}`, estado: 'pendiente' });
    tarjetas.set(b.id, b); activa = b.id; espera = null;
    return vistaTarjeta(b);
  }

  // ── Cambiar un dato ──
  function campo(id, k) {
    const b = tarjetas.get(id); if (!b || b.estado !== 'pendiente') return null;
    if (k === 'tipo') return { tipo: 'opciones', opciones: TIPOS_CAMBIABLES.map((x) => ({ v: x, label: `${TIPOS[x].emoji} ${TIPOS[x].nombre}` })) };
    const c = CAMPOS[k]; if (!c || c.tipo === 'fijo') return null;
    if (c.tipo === 'opciones') return { tipo: 'opciones', opciones: c.opciones(b), extraTexto: c.extraTexto || null };
    return { tipo: c.tipo, valor: c.tipo === 'fecha' ? b[k] : b[k] ?? '' };
  }
  function poner(id, k, v) {
    const b = tarjetas.get(id); if (!b || b.estado !== 'pendiente') return null;
    if (k === 'tipo') cambiarTipo(b, v);
    else if (k === '_texto') return null;
    else {
      if (CAMPOS[k]?.tipo === 'dinero') { const r = extraerMonto(norm(String(v))); v = r.monto ?? (Number(String(v).replace(/[^\d.]/g, '')) || null); }
      if (k === 'renueva' || k === 'registrarPago') v = v === true || v === 'true';
      if (k === 'meses') v = Number(v);
      if (k === 'dia') { v = Math.round(Number(String(v).replace(/[^\d]/g, ''))) || null; }
      if (k === 'pago2' || k === 'origen2') { if (!v) b.monto2 = null; }
      if (k === 'diaCorte' || k === 'diaPago') { v = Math.round(Number(String(v).replace(/[^\d]/g, ''))) || null; }
      if (k === 'categoria' && b.tipo === 'gasto' && b.palabras?.length && !categoriaDe(b.palabras)) D.aprender(db(), b.palabras[0], v);
      b[k] = v;
      if (k === 'proxima') b.proximaManual = true;
      if (k === 'inicio' || k === 'frecuencia') { b.proximaManual = false; b.diaCobro = k === 'inicio' ? Number(String(v).slice(8, 10)) : b.diaCobro; if (b.tipo === 'suscripcion' && !b.editando) b.registrarPago = b.inicio <= hoy(); }
    }
    completar(b);
    return vistaTarjeta(b);
  }
  // Texto escrito para un dato de opciones (ej. nombre de cuenta nueva)
  function ponerTexto(id, k, texto) {
    const b = tarjetas.get(id); if (!b) return null;
    const n = norm(texto); if (!n) return vistaTarjeta(b);
    if (k === 'cuenta' || k === 'origen' || k === 'destino' || k === 'pago') { const p = cuentaMencionada(` en ${n}`, 'cuenta') || { tipo: 'cuenta', nuevo: true, nombre: titulo(texto.trim()) }; b[k] = valorPago(p); }
    else if (k === 'tarjeta') { const p = buscarExistente(n, 'tarjeta') || { tipo: 'tarjeta', nuevo: true, nombre: titulo(texto.trim()) }; b[k] = valorPago(p); }
    else if (k === 'fuente') { const ya = D.lista(db(), 'fuentes').find((f) => norm(f.nombre) === n); b.fuente = ya ? ya.id : `nueva:${titulo(texto.trim())}`; }
    else if (k === 'meta') { const mt = D.lista(db(), 'metas').find((x) => norm(x.nombre) === n); b.meta = mt ? mt.id : `nueva:${cap(texto.trim())}`; }
    completar(b);
    return vistaTarjeta(b);
  }
  function cambiarTipo(b, nuevo) {
    const viejo = b.tipo; b.tipo = nuevo;
    if (nuevo === 'suscripcion' && !b.nombre) b.nombre = b.descripcion || '';
    if (viejo === 'suscripcion' && !b.descripcion) b.descripcion = b.nombre;
    if (nuevo === 'saldo' || nuevo === 'ingreso') { b.cuenta = b.cuenta || (b.pago && !b.pago.includes('tarjeta') ? b.pago : null); }
    if (nuevo === 'gasto' || nuevo === 'suscripcion') b.pago = b.pago || b.cuenta || null;
    if (nuevo === 'deuda' || nuevo === 'pagoTarjeta' || nuevo === 'msi' || nuevo === 'datosTarjeta') { if (b.pago?.includes('tarjeta')) b.tarjeta = b.pago; }
    if (nuevo === 'meta' && !b.meta && b.descripcion) { const mt = D.lista(db(), 'metas').find((x) => norm(x.nombre) === norm(b.descripcion)); b.meta = mt ? mt.id : `nueva:${b.descripcion}`; }
    if (nuevo === 'prestamo' && !b.persona && b.descripcion) b.persona = b.descripcion;
  }

  // ── Confirmar / cancelar / cambiar / deshacer ──
  function confirmar(id) {
    const b = tarjetas.get(id); if (!b || b.estado !== 'pendiente') return [];
    if (faltantes(b).length) return [vistaTarjeta(b)];
    if (b.previo) { try { b.previo(); } catch (e) { /* ya no existía */ } b.previo = null; }
    const r = aplicar(b);
    b.estado = 'guardado'; b.deshacer = r.deshacer; if (activa === id) activa = null;
    pila.push(id); if (pila.length > 40) pila.shift();
    cambio();
    const extra = r.lineas?.length ? [bot(r.lineas)] : [];
    return [vistaTarjeta(b), ...extra];
  }
  function cancelar(id) {
    const b = tarjetas.get(id); if (!b) return [];
    if (b.previo) { b.estado = 'guardado'; b.deshacer = b.previo; b.previo = null; } // se canceló un cambio: lo guardado se queda
    else b.estado = 'cancelado';
    if (activa === id) activa = null;
    return [vistaTarjeta(b)];
  }
  function reabrir(id) {
    const b = tarjetas.get(id); if (!b || b.estado !== 'guardado') return [];
    b.previo = b.deshacer; b.deshacer = null; b.estado = 'pendiente'; activa = id;
    if (b.tipo === 'suscripcion') b.registrarPago = b.registrarPago && !b.editando;
    return [vistaTarjeta(b)];
  }
  function deshacer(id) {
    const b = tarjetas.get(id); if (!b || b.estado !== 'guardado' || !b.deshacer) return [];
    b.deshacer(); b.deshacer = null; b.estado = 'deshecho'; cambio();
    return [vistaTarjeta(b)];
  }

  // Guarda de verdad según el tipo. Devuelve cómo deshacerlo.
  function aplicar(b) {
    // Si viene de "cambia el último gasto", primero se quita el movimiento viejo (y Deshacer lo regresa)
    if (b.reemplaza) {
      const viejo = D.borrar(db(), 'movimientos', b.reemplaza);
      const r = aplicarNuevo({ ...b, reemplaza: null });
      return { ...r, deshacer: () => { r.deshacer(); if (viejo) D.restaurar(db(), 'movimientos', viejo); } };
    }
    return aplicarNuevo(b);
  }
  function aplicarNuevo(b) {
    const d = db(); const creados = []; const lineas = [];
    const pagoDe = (v, extra) => { const p = asegurarPago(v, extra); if (p.creado) creados.push(p.creado); return p; };
    const quitarCreados = () => { for (const [col, cid] of creados) D.borrar(db(), col, cid); };
    const copia = (col, rid) => { const x = D.obtener(db(), col, rid); return x ? JSON.parse(JSON.stringify(x)) : null; };
    switch (b.tipo) {
      case 'gasto': {
        const p = pagoDe(b.pago);
        const rec = { tipo: 'gasto', monto: b.monto, fecha: b.fecha, categoria: b.categoria, descripcion: b.descripcion, cuenta: p.id, pagoTipo: p.tipo === 'tarjeta' ? 'tarjeta' : 'cuenta' };
        if (b.micro === 'si') rec.micro = true; if (b.micro === 'no') rec.micro = false;
        // ¿Es el pago de un gasto fijo de este mes? (ej. "pagué la luz") → se marca como pagado
        const fijo = D.lista(d, 'fijos').find((f) => new RegExp(`\\b${escRe(norm(f.nombre))}\\b`).test(norm(b.descripcion || '')) && !D.fijoPagadoEsteMes(d, f, hoy()));
        if (fijo) rec.fijo = fijo.id;
        const movs = [];
        if (b.pago2 && b.monto2 > 0 && b.monto2 < b.monto) {
          rec.monto = b.monto - b.monto2; movs.push(D.guardar(d, 'movimientos', rec));
          const p2 = pagoDe(b.pago2);
          movs.push(D.guardar(d, 'movimientos', { ...rec, id: undefined, monto: b.monto2, cuenta: p2.id, pagoTipo: p2.tipo === 'tarjeta' ? 'tarjeta' : 'cuenta', fijo: undefined }));
          lineas.push(`Quedó en dos partes: ${D.dinero(rec.monto)} con ${nombrePagoValor(b.pago)} y ${D.dinero(b.monto2)} con ${nombrePagoValor(b.pago2)}.`);
        } else movs.push(D.guardar(d, 'movimientos', rec));
        if (fijo) lineas.push(`Marqué ${fijo.nombre} como pagado este mes.`);
        const cuentaInfo = p.tipo === 'tarjeta' ? `${D.obtener(db(), 'tarjetas', p.id)?.nombre}: ahora debes ${D.dinero(D.deudaTarjeta(db(), p.id))}` : `${D.obtener(db(), 'cuentas', p.id)?.nombre}: te quedan ${D.dinero(D.saldoCuenta(db(), p.id))}`;
        lineas.push(cuentaInfo);
        return { deshacer: () => { for (const m of movs) D.borrar(db(), 'movimientos', m.id); quitarCreados(); }, lineas };
      }
      case 'ingreso': {
        const p = pagoDe(b.cuenta);
        let fuenteId = b.fuente;
        if (String(fuenteId).startsWith('nueva:')) { const nombre = fuenteId.slice(6); const f = D.guardar(d, 'fuentes', { nombre, palabras: [norm(nombre)] }); fuenteId = f.id; creados.push(['fuentes', f.id]); }
        const m = D.guardar(d, 'movimientos', { tipo: 'ingreso', monto: b.monto, fecha: b.fecha, fuente: fuenteId, descripcion: String(b.descripcion || '').startsWith('nueva:') ? b.descripcion.slice(6) : b.descripcion, cuenta: p.id, pagoTipo: 'cuenta' });
        lineas.push(`Este mes llevas ${D.dinero(D.sumar(D.delMes(db(), D.mesDe(hoy()), 'ingreso')))} de ingresos.`);
        return { deshacer: () => { D.borrar(db(), 'movimientos', m.id); quitarCreados(); }, lineas };
      }
      case 'saldo': {
        const p = pagoDe(b.cuenta); const antes = copia('cuentas', p.id);
        const c = D.obtener(d, 'cuentas', p.id); const actual = D.saldoCuenta(d, p.id);
        // Si la cuenta es nueva, el saldo es su punto de partida; si ya existía, queda como corrección en su historial
        let aj = null;
        if (creados.length) { const delta = b.operacion === 'restar' ? -b.monto : b.monto; c.saldoInicial = (Number(c.saldoInicial) || 0) + delta; D.guardar(d, 'cuentas', c); }
        else aj = D.ajustarSaldo(d, 'cuenta', c.id, b.monto, b.operacion || 'total');
        if (aj) lineas.push(`Antes tenías ${D.dinero(actual)}.`);
        lineas.push(`${c.nombre}: ahora tienes ${D.dinero(D.saldoCuenta(db(), c.id))}. En total: ${D.dinero(D.saldoDisponible(db()))} disponible y ${D.dinero(D.saldoAhorrado(db()))} ahorrado.`);
        return { deshacer: () => { if (aj) D.borrar(db(), 'movimientos', aj.id); quitarCreados(); }, lineas };
      }
      case 'deuda': {
        const p = pagoDe(b.tarjeta, { diaCorte: b.diaCorte, diaPago: b.diaPago }); const antes = creados.length ? null : copia('tarjetas', p.id);
        const t = D.obtener(d, 'tarjetas', p.id); const actual = D.deudaTarjeta(d, p.id);
        let ajD = null;
        if (creados.length) { t.deudaInicial = (Number(t.deudaInicial) || 0) + (b.operacion === 'restar' ? -b.monto : b.monto); }
        else if (b.monto != null) { D.guardar(d, 'tarjetas', t); ajD = D.ajustarSaldo(d, 'tarjeta', t.id, b.monto, b.operacion || 'total'); }
        if (b.limite > 0) t.limite = b.limite; if (b.diaCorte) t.diaCorte = b.diaCorte; if (b.diaPago) t.diaPago = b.diaPago;
        if (b.diaCorte && b.diaPago) delete t.diasSinConfirmar; else if (creados.length) t.diasSinConfirmar = true;
        D.guardar(d, 'tarjetas', t);
        const disp = D.creditoDisponible(db(), t.id);
        lineas.push(`${t.nombre}: ahora debes ${D.dinero(D.deudaTarjeta(db(), t.id))}.${disp != null ? ` Puedes usar todavía ${D.dinero(disp)}.` : ' Si me dices el límite, te digo cuánto puedes usar todavía.'}`);
        return { lineas, deshacer: () => { if (ajD) D.borrar(db(), 'movimientos', ajD.id); if (antes && !creados.length) D.guardar(db(), 'tarjetas', antes); quitarCreados(); } };
      }
      case 'suscripcion': {
        const p = pagoDe(b.pago);
        const antes = b.editando ? copia('suscripciones', b.editando) : null;
        const s = D.guardar(d, 'suscripciones', { ...(antes || {}), id: b.editando || undefined, nombre: b.nombre, monto: b.monto, frecuencia: b.frecuencia, inicio: b.inicio, proxima: b.proxima,
          renueva: b.renueva !== false, estado: b.renueva === false ? 'cancelada' : 'activa', pagaCon: p.id, pagaTipo: p.tipo === 'tarjeta' ? 'tarjeta' : 'cuenta' });
        let mov = null;
        if (b.registrarPago && b.inicio <= hoy()) mov = D.pagoDeSuscripcion(d, s, b.inicio, false);
        D.procesarAutomaticos(d, hoy());
        lineas.push(`${s.nombre}: ${D.estadoSuscripcion(D.obtener(db(), 'suscripciones', s.id), hoy()).texto}. En suscripciones pagas ${D.dinero(D.costoMensualSuscripciones(db()))} al mes.`);
        return { deshacer: () => { if (antes) D.guardar(db(), 'suscripciones', antes); else D.borrar(db(), 'suscripciones', s.id); if (mov) D.borrar(db(), 'movimientos', mov.id); quitarCreados(); }, lineas };
      }
      case 'datosTarjeta': {
        const p = pagoDe(b.tarjeta); const antes = creados.length ? null : copia('tarjetas', p.id);
        const t = D.obtener(d, 'tarjetas', p.id);
        if (b.limite > 0) t.limite = b.limite; if (b.diaCorte) t.diaCorte = b.diaCorte; if (b.diaPago) t.diaPago = b.diaPago;
        if (b.diaCorte && b.diaPago) delete t.diasSinConfirmar;
        D.guardar(d, 'tarjetas', t);
        const disp = D.creditoDisponible(db(), t.id);
        lineas.push(`${t.nombre}: corte el día ${t.diaCorte}, pago el día ${t.diaPago}.${disp != null ? ` Debes ${D.dinero(D.deudaTarjeta(db(), t.id))} y puedes usar todavía ${D.dinero(disp)}.` : ''}`);
        return { deshacer: () => { if (antes) D.guardar(db(), 'tarjetas', antes); quitarCreados(); }, lineas };
      }
      case 'transferencia': {
        const o = pagoDe(b.origen), de = pagoDe(b.destino);
        const m = D.guardar(d, 'movimientos', { tipo: 'transferencia', monto: b.monto, fecha: b.fecha, cuenta: o.id, destino: de.id, descripcion: `De ${D.obtener(d, 'cuentas', o.id)?.nombre} a ${D.obtener(d, 'cuentas', de.id)?.nombre}` });
        return { deshacer: () => { D.borrar(db(), 'movimientos', m.id); quitarCreados(); } };
      }
      case 'pagoTarjeta': {
        const t = pagoDe(b.tarjeta), o = pagoDe(b.origen);
        const movs = []; const parte2 = b.origen2 && b.monto2 > 0 && b.monto2 < b.monto;
        movs.push(D.guardar(d, 'movimientos', { tipo: 'pagoTarjeta', monto: parte2 ? b.monto - b.monto2 : b.monto, fecha: b.fecha, cuenta: o.id, destino: t.id, descripcion: 'Pago de tarjeta' }));
        if (parte2) { const o2 = pagoDe(b.origen2); movs.push(D.guardar(d, 'movimientos', { tipo: 'pagoTarjeta', monto: b.monto2, fecha: b.fecha, cuenta: o2.id, destino: t.id, descripcion: 'Pago de tarjeta' })); }
        const disp = D.creditoDisponible(db(), t.id);
        lineas.push(`${D.obtener(db(), 'tarjetas', t.id)?.nombre}: ahora debes ${D.dinero(D.deudaTarjeta(db(), t.id))}${disp != null ? ` y puedes usar ${D.dinero(disp)}` : ''}. ${D.obtener(db(), 'cuentas', o.id)?.nombre}: te quedan ${D.dinero(D.saldoCuenta(db(), o.id))}.`);
        return { deshacer: () => { for (const m of movs) D.borrar(db(), 'movimientos', m.id); quitarCreados(); }, lineas };
      }
      case 'prestamo': {
        const pv = leerPago(b.cuentaPrestamo); const p = pv.tipo === 'nada' ? { id: null } : pagoDe(b.cuentaPrestamo);
        const r = D.guardar(d, 'prestamos', { persona: b.persona, direccion: b.direccion, monto: b.monto, fecha: b.fecha, cuenta: p.id, abonos: [] });
        return { deshacer: () => { D.borrar(db(), 'prestamos', r.id); quitarCreados(); } };
      }
      case 'abono': {
        const antes = copia('prestamos', b.prestamo); const pr = D.obtener(d, 'prestamos', b.prestamo);
        pr.abonos = [...(pr.abonos || []), { monto: b.monto, fecha: b.fecha, cuenta: pr.cuenta || null }]; D.guardar(d, 'prestamos', pr);
        const queda = D.prestamoSaldo(pr); lineas.push(queda > 0 ? `Queda pendiente: ${D.dinero(queda)}.` : '¡Quedó saldado!');
        return { deshacer: () => D.guardar(db(), 'prestamos', antes), lineas };
      }
      case 'meta': {
        let mt; let creada = false;
        if (b.meta.startsWith('nueva:')) { mt = D.guardar(d, 'metas', { nombre: b.meta.slice(6), objetivo: 0, ahorrado: 0 }); creada = true; } else mt = D.obtener(d, 'metas', b.meta);
        const antes = JSON.parse(JSON.stringify(mt));
        mt.ahorrado = Math.max(0, (Number(mt.ahorrado) || 0) + (b.operacionMeta === 'sacar' ? -b.monto : b.monto)); D.guardar(d, 'metas', mt);
        lineas.push(mt.objetivo ? `Llevas ${D.dinero(mt.ahorrado)} de ${D.dinero(mt.objetivo)} para ${mt.nombre}.` : `Llevas ${D.dinero(mt.ahorrado)} para ${mt.nombre}. Ponle cuánto quieres juntar en Más → Metas.`);
        return { deshacer: () => { if (creada) D.borrar(db(), 'metas', mt.id); else D.guardar(db(), 'metas', antes); }, lineas };
      }
      case 'fijo': {
        const p = pagoDe(b.pago); const h = hoy(); const [a, mm] = h.split('-').map(Number);
        const diaEste = D.fechaConDia(a, mm, b.dia);
        const f = D.guardar(d, 'fijos', { nombre: b.nombre, monto: b.monto, dia: b.dia, categoria: b.categoria, pagaCon: p.id, pagaTipo: p.tipo === 'tarjeta' ? 'tarjeta' : 'cuenta', auto: true, desde: b.registrarPago || diaEste > h ? h : D.sumarMeses(`${a}-${String(mm).padStart(2, '0')}-01`, 1) });
        let mov = null;
        if (b.registrarPago) mov = D.guardar(d, 'movimientos', { id: `auto-fijo-${f.id}-${D.mesDe(h)}`, tipo: 'gasto', monto: b.monto, fecha: diaEste <= h ? diaEste : h, categoria: b.categoria, descripcion: b.nombre, cuenta: p.id, pagoTipo: p.tipo === 'tarjeta' ? 'tarjeta' : 'cuenta', fijo: f.id });
        lineas.push(`${b.nombre}: ${D.dinero(b.monto)} el día ${b.dia} de cada mes. Se anota solo cada mes y te aviso antes.${mov ? ' Ya anoté el de este mes.' : ''}`);
        return { deshacer: () => { D.borrar(db(), 'fijos', f.id); if (mov) D.borrar(db(), 'movimientos', mov.id); quitarCreados(); }, lineas };
      }
      case 'msi': {
        const t = pagoDe(b.tarjeta);
        const x = D.guardar(d, 'msi', { tarjeta: t.id, descripcion: b.descripcion, total: b.monto, meses: b.meses, fecha: b.fecha, categoria: b.categoria });
        return { deshacer: () => { D.borrar(db(), 'msi', x.id); quitarCreados(); } };
      }
      case 'cancelarSus': {
        const antes = copia('suscripciones', b.suscripcion); const s = D.obtener(d, 'suscripciones', b.suscripcion);
        if (b.modo === 'hoy') { s.estado = 'terminada'; s.proxima = hoy(); s.renueva = false; } else { s.estado = 'cancelada'; s.renueva = false; }
        D.guardar(d, 'suscripciones', s);
        lineas.push(b.modo === 'hoy' ? `${s.nombre} quedó terminada y guardada por si la reactivas.` : `${s.nombre} ya no se renovará. La usas hasta el ${fechaCorta(s.proxima)}; después queda guardada para reactivarla.`);
        return { deshacer: () => D.guardar(db(), 'suscripciones', antes), lineas };
      }
      case 'reactivarSus': {
        const antes = copia('suscripciones', b.suscripcion); const s = D.obtener(d, 'suscripciones', b.suscripcion);
        if (b.monto > 0) s.monto = b.monto;
        s.inicio = b.inicio; s.proxima = D.siguientePeriodo(b.inicio, s.frecuencia, Number(b.inicio.slice(8, 10))); s.estado = 'activa'; s.renueva = true;
        D.guardar(d, 'suscripciones', s);
        const mov = b.registrarPago && b.inicio <= hoy() ? D.pagoDeSuscripcion(d, s, b.inicio, false) : null;
        D.procesarAutomaticos(d, hoy());
        lineas.push(`${s.nombre} está activa otra vez. Se renueva el ${fechaCorta(D.obtener(db(), 'suscripciones', s.id).proxima)}.`);
        return { deshacer: () => { D.guardar(db(), 'suscripciones', antes); if (mov) D.borrar(db(), 'movimientos', mov.id); }, lineas };
      }
      case 'borrar': {
        const c = D.borrar(d, 'movimientos', b.movimiento);
        return { deshacer: () => c && D.restaurar(db(), 'movimientos', c) };
      }
      default: return { deshacer: () => {} };
    }
  }

  // ───────── Entender una frase nueva ─────────
  function analizar(t0, original) {
    const h = hoy();
    // Fechas, día de cobro, frecuencia, MSI y monto (en ese orden para no confundir números)
    const esSus = L.RE_SUSCRIPCION.test(t0) || !!servicioEn(t0);
    let t = t0;
    const dt = datosTarjetaDe(t); if (dt.hay) t = dt.resto;
    const dc = esSus ? extraerDiaCobro(t) : { dia: null, resto: t }; t = dc.resto;
    const futuro = L.RE_CONSULTA.test(t0);
    const f = extraerFecha(t, h, futuro); t = f.resto;
    const msi = /\b(msi|meses sin intereses|a \d{1,2} meses)\b/.test(t) ? extraerMSI(t) : null; if (msi) t = msi.resto;
    const frecuencia = extraerFrecuencia(t0);
    const { monto, resto } = extraerMonto(t.replace(RE_FRECUENCIA, ' '));
    const palabras = palabrasDe(resto);
    // Texto para buscar verbos: sin nombres de bancos ni cuentas ("Mercado Pago" no es el verbo pagar)
    let tv = ` ${t0} `;
    const nombres = [...new Set([...pagosPosibles().flatMap((p) => [p.clave, p.banco]), ...Object.keys(L.BANCOS)])].filter((n) => n && n.length > 1).sort((x, y) => y.length - x.length);
    for (const n of nombres) tv = tv.replace(new RegExp(`\\b${escRe(n)}\\b`, 'g'), ' cuentax ');
    tv = tv.replace(/\s+/g, ' ').trim();
    const tokens = tv.split(' ');
    // Verbos encontrados (con persona y si va con "me")
    const hits = [];
    tokens.forEach((w, i) => {
      for (const x of L.FORMAS.get(w) || []) {
        const conMe = ['me', 'nos'].includes(tokens[i - 1]) || (['me', 'nos'].includes(tokens[i - 2]) && ['lo', 'la', 'los', 'las', 'le'].includes(tokens[i - 1]));
        const conSe = tokens[i - 1] === 'se' || (tokens[i - 2] === 'se' && tokens[i - 1] === 'me');
        hits.push({ ...x, i, conMe, conSe });
      }
    });
    const tiene = (re) => re.test(tv);
    const frase = (lista) => lista.some((p) => new RegExp(`\\b${escRe(p)}\\b`).test(tv));
    return { t0, tv, original, h, esSus, dt, diaCobro: dc.dia, fecha: f.fecha, msi, frecuencia, monto, palabras, hits, tiene, frase, resto };
  }

  function decidir(a) {
    const { t0, hits, tiene, frase } = a;
    // 1) Préstamos y deudas con personas
    if (tiene(/\b(le|les)\s+(preste|prestamos|fie)\b|\bpreste\b/)) return 'prestamo-meDeben';
    if (tiene(/\b(me|nos)\s+(presto|prestaron|fio|fiaron)\b|\bpedi prestado\b|\bme endeude\b/)) return 'prestamo-debo';
    if (tiene(/\b(me|nos)\s+(deben|debe)\b/)) return 'prestamo-meDeben';
    // 0) Claves y NIPs: nunca se guardan en el chat
    if (tiene(/\b(nip|nips|pin|pines|contrasena|contrasenas|clave secreta|password)\b/)) return 'secreto';
    // 0b) Cambiar un movimiento ya guardado ("cambia el último gasto a 90")
    if (tiene(/\b(cambia|cambiale|corrige|corrigele|edita|modifica|arregla)\b/) && tiene(/\b(ultimo|ultima|gasto|ingreso|movimiento|pago|transferencia|compra)\b/)) return 'editarMov';
    // 0c) Sacar dinero de una meta
    const metaNombrada = D.lista(db(), 'metas').some((x) => new RegExp(`\\b${escRe(norm(x.nombre))}\\b`).test(t0));
    if (tiene(/\b(saque|sacamos|use|tome|retire|agarre|ocupe|quite)\b/) && (tiene(/\b(meta|apartado para|lo apartado)\b/) || metaNombrada)) return 'meta-sacar';
    // 1a) Pagar un crédito / deuda ("pagué 2000 de mi deuda de Mercado Pago", "voy a pagar la tarjeta")
    const pagaVerbo = tiene(/\b(pague|pagamos|pago|pagare|pagar|pagarle|pagarla|voy a pagar|abone|abono|abonar|abonare|abonarle|liquide|liquidar|liquidare|salde|saldar|cubri|cubrir|deposite|depositar|depositarle|transferi|transferir|mande|meti)\b/);
    const conTarjeta = tiene(/\b(con|en)\s+(la\s+|mi\s+|el\s+)?(tarjeta|credito|tdc)\b/);
    const aPersona = D.lista(db(), 'prestamos').some((p) => new RegExp(`\\b${escRe(norm(p.persona))}\\b`).test(t0));
    if (pagaVerbo && !aPersona && (tiene(/\b(deuda|adeudo|lo que debo)\b/) || (tiene(/\b(tarjeta|credito|tdc)\b/) && !conTarjeta))) return 'pagoTarjeta';
    // 1b) Sumar o restar a una cuenta, ahorro o crédito ("súmale 200 a BBVA", "quítale 100 a mis ahorros")
    const hablaDeCuenta = !!bancoMencionado(t0) || RE_AHORRO.test(t0) || /\b(cuenta|banco|efectivo|cartera|saldo|tarjeta|credito|deuda)\b/.test(t0);
    const esDeuda = /\b(tarjeta|credito|tdc|deuda|debo)\b/.test(t0);
    if (a.monto != null && hablaDeCuenta && tiene(/\b(sumale|sumar|suma|agregale|agrega|anadele|anade|aumentale|aumenta|subele|sube|ponle mas|metele)\b/)) return esDeuda ? 'deuda-sumar' : 'saldo-sumar';
    if (a.monto != null && hablaDeCuenta && tiene(/\b(restale|restar|resta|quitale|bajale|baja|descuentale|descuenta|disminuye|disminuyele)\b/)) return esDeuda ? 'deuda-restar' : 'saldo-restar';
    // 1c) Meter o sacar dinero de los ahorros (es pasar dinero entre tus cuentas)
    if (RE_AHORRO.test(t0) && tiene(/\b(saque|sacamos|retire|tome|use|agarre|saco|retiro|ocupe|gaste de)\b/) && !tiene(/\b(tengo|llevo)\b/)) return 'sacarAhorro';
    if ((hits.some((x) => x.tipo === 'apartar') || tiene(/\b(meti|metimos|deposite|pase|transferi|mande|movi|guarde|aparte|ahorre|separe|puse)\b/)) && (RE_AHORRO.test(t0) || (hits.some((x) => x.tipo === 'apartar') && bancoMencionado(t0))) && !tiene(/\bpara\b/) && !tiene(/\b(tengo|llevo|tenemos)\b/)) return 'meterAhorro';
    // 2) Deuda de tarjeta / crédito / deuda con alguien
    if (tiene(/\b(debo|debemos|adeudo|tengo una deuda|tengo de deuda|mi deuda|la deuda|deuda de|deuda en|le debo|deuda con|debiendo|tengo usado|llevo usado|saldo deudor|estoy endeudado)\b/)) {
      if (tiene(/\b(tarjeta|credito|tdc)\b/) || buscarExistente(t0, 'tarjeta') || bancoMencionado(t0)) return 'deuda';
      if (tiene(/\ble debo\b|\bdebo\b.*\ba\s+[a-z]/)) return 'prestamo-debo';
      return 'deuda';
    }
    // 2b) Datos de la tarjeta: corte, pago, límite
    if (a.dt.hay && (tiene(/\b(tarjeta|credito|tdc|corte|corta|limite|linea)\b/) || buscarExistente(t0, 'tarjeta') || bancoMencionado(t0)) && !tiene(/\b(pague|abone|liquide|gaste|compre)\b/)) return 'datosTarjeta';
    // 3) Abono a préstamo existente
    const prs = D.lista(db(), 'prestamos').filter((p) => D.prestamoSaldo(p) > 0);
    if (prs.some((p) => new RegExp(`\\b${escRe(norm(p.persona))}\\b`).test(t0)) && tiene(/\b(pago|pagaron|devolvio|regreso|abono|dio|deposito|transfirio|pague|devolvi|regrese|abone|di|deposite|transferi|mande)\b/)) return 'abono';
    // 4) Cancelar / reactivar suscripción
    if (tiene(/\b(cancele|cancelar|cancela|cancelo|cancelamos|di de baja|dar de baja|me di de baja|ya no (voy a )?(pagar|pago|renovar|uso)|desactive|quite la suscripcion|deje de pagar)\b/) && (buscarSuscripcion(t0) || a.esSus)) return 'cancelarSus';
    if (tiene(/\b(reactiv\w*|volvi a|me volvi a|de nuevo|otra vez|reanude|regrese a|renove)\b/) && buscarSuscripcion(t0)) return 'reactivarSus';
    // 5) Pago de tarjeta
    if (!conTarjeta && tiene(/\b(pague|abone|liquide|salde|pagamos|cubri|deposite|pago|abono)\b/) && (tiene(/\b(tarjeta|credito|tdc)\b/) || (buscarExistente(t0, 'tarjeta') && !a.palabras.filter((w) => !buscarExistente(w, 'tarjeta') && w !== 'tarjeta').length)) && !a.msi) return 'pagoTarjeta';
    // 6) Transferencias entre mis cuentas, cajero
    if (tiene(/\b(saque|retire|sacamos)\b/) && tiene(/\b(cajero|banco|cuenta|retiro)\b/)) return 'retiro';
    if (tiene(/\b(retiro|retire)\b.*\b(efectivo|cajero)\b/)) return 'retiro';
    const mDeA = t0.match(/\b(?:de|del|desde)\s+(.+?)\s+(?:a|al|hacia|para)\s+(.+)$/);
    const esCuentaTexto = (x) => !!(buscarExistente(x, 'cuenta') || Object.keys(L.BANCOS).some((b) => new RegExp(`\\b${escRe(b)}\\b`).test(x)) || /\b(cuenta|banco|ahorro|ahorros)\b/.test(x));
    if (tiene(/\b(pase|pasamos|transferi|transfiero|movi|traspase|mande|envie|meti|deposite|mandamos)\b/) && mDeA && esCuentaTexto(mDeA[1]) && esCuentaTexto(mDeA[2])) return 'transferencia';
    const cuentasMencionadas = pagosPosibles().filter((p) => p.tipo === 'cuenta' && new RegExp(`\\b${escRe(p.clave)}\\b`).test(t0)).length + (L.PALABRAS_EFECTIVO.test(t0) ? 1 : 0);
    if (tiene(/\b(deposite|meti|ingrese)\b/) && (cuentasMencionadas >= 1 || esCuentaTexto(t0)) && !tiene(/\ba\s+(mi|su|la|el)\s+[a-z]+/) && !tiene(/\b(a|para)\s+(mama|papa|hermano|hermana|abuela|abuelo|tio|tia|amigo|amiga|novia|novio|esposa|esposo)\b/)) return 'deposito';
    // 7) Apartar para metas
    if (hits.some((x) => x.tipo === 'apartar' || x.lema === 'juntar') && tiene(/\bpara\b/) && !tiene(/\b(tengo|llevo)\s+(ahorrado|guardado|juntado)\b/)) return 'meta';
    // 8) Meses sin intereses
    if (a.msi && (hits.some((x) => x.tipo === 'gasto' || x.tipo === 'doble') || tiene(/\bcompra\b/))) return 'msi';
    // 8b) Gasto fijo de cada mes (renta, luz, internet…)
    const RE_FIJO = /\b(renta|luz|cfe|agua|gas|internet|telefono|telmex|izzi|totalplay|megacable|telcel|plan del celular|colegiatura|mantenimiento|predial|seguro|hipoteca|credito hipotecario|infonavit|guarderia|pension|gimnasio)\b/;
    if (RE_FIJO.test(t0) && (a.frecuencia === 'mensual' || a.diaCobro || tiene(/\b(cada mes|al mes|mensual|todos los meses|de cada mes)\b/))) return 'fijo';
    // 9) Suscripción nueva
    if (a.esSus && (hits.some((x) => x.tipo === 'gasto' || (x.tipo === 'doble' && !x.conMe) || (x.tipo === 'cobrar' && x.conMe)) || tiene(/\b(suscribi|subscribi|inscribi|contrate|me uni)\w*\b/) || !hits.length) && !hits.some((x) => x.tipo === 'saldo' || x.tipo === 'ingreso' || x.tipo === 'llegar')) return 'suscripcion';
    // 10) Frases hechas de gasto o ingreso
    if (frase(L.FRASES_INGRESO) && !tiene(/\bme cobr\w*/)) return 'ingreso';
    if (frase(L.FRASES_GASTO)) return 'gasto';
    // 11) Saldo: tengo / traigo / me quedan / hay / mi saldo…
    if (!tiene(/\btengo que\b|\btenemos que\b/) && (frase(L.FRASES_SALDO) || hits.some((x) => x.tipo === 'saldo')) && !hits.some((x) => x.tipo === 'gasto' && x.i < (hits.find((y) => y.tipo === 'saldo')?.i ?? 99))) return 'saldo';
    if (tiene(/\b(tengo|tenemos) que\b/)) return 'consulta';
    // 12) Verbos sueltos: el primero que decida
    for (const x of hits) {
      if (x.tipo === 'gasto') { if (x.conSe && x.lema !== 'ir') return 'gasto'; return x.lema === 'hacer' ? (x.conMe ? 'gasto' : 'ingreso') : 'gasto'; }
      if (x.tipo === 'ingreso') { if (x.lema === 'hacer' && x.conMe) return 'gasto'; return 'ingreso'; }
      if (x.tipo === 'llegar') return 'ingreso';
      if (x.tipo === 'doble') { if (x.conMe) return 'ingreso'; if (x.persona === '3' && !tiene(/\b(le|les|a mi|a la|al)\b/)) return 'ingreso'; return 'gasto'; }
      if (x.tipo === 'cobrar') return x.conMe ? 'gasto' : 'ingreso';
      if (x.tipo === 'saldo') return 'saldo';
      if (x.tipo === 'apartar') return tiene(/\b(ahorrado|guardado)\b/) ? 'saldo' : 'meta';
    }
    // 13) Sin verbo: sustantivos que dicen qué es
    const ws = t0.split(' ');
    if (ws.some((w) => L.PALABRAS_INGRESO.has(w)) && !ws.some((w) => ['gasto', 'compra', 'pague'].includes(w))) return 'ingreso';
    if (ws.some((w) => L.PALABRAS_GASTO.has(w))) return 'gasto';
    if (a.monto && categoriaDe(a.palabras)) return 'gasto';
    if (a.monto && a.palabras.length) return 'preguntar';
    return null;
  }

  function construir(intencion, a) {
    const { t0, monto, palabras, fecha } = a;
    const base = { monto, fecha: fecha || undefined, palabras };
    switch (intencion) {
      case 'gasto': {
        // Pago en dos partes: "400 con bbva y 200 con mercado pago"
        const mDos = partirEnDos(t0);
        const mDosViejo = null && t0.match(/(\d[\d,.]*)\s*(?:pesos\s+)?(?:con|de|en|desde)\s+(?:la\s+|el\s+|mi\s+)?(.+?)\s+y\s+(?:los\s+|el\s+|otros\s+)*(\d[\d,.]*)\s*(?:pesos\s+)?(?:con|de|en|desde)\s+(?:la\s+|el\s+|mi\s+)?(.+)$/);
        if (mDos) {
          const n1 = Number(mDos[1].replace(/,/g, '')), n2 = Number(mDos[3].replace(/,/g, ''));
          const p1 = pagoDeGasto(` ${mDos[2]} `) , p2 = pagoDeGasto(` ${mDos[4]} `);
          if (p1 && p2 && n1 > 0 && n2 > 0) {
            const total = monto && Math.abs(monto - (n1 + n2)) < 0.01 ? monto : (monto && monto > n1 + n2 ? monto : n1 + n2);
            return { ...base, tipo: 'gasto', monto: total, pago: valorPago(p1), pago2: valorPago(p2), monto2: n2 };
          }
        }
        return { ...base, tipo: 'gasto', pago: valorPago(pagoDeGasto(t0)) || undefined, categoria: /\b(comision|comisiones|interes|intereses|anualidad|recargo|recargos|penalizacion)\b/.test(t0) && D.obtener(db(), 'categorias', 'comisiones') ? 'comisiones' : undefined };
      }
      case 'ingreso': {
        // El banco de destino solo sale de "en / a / al …"; lo que va después de "de / desde" es quién te pagó.
        const mDest = t0.match(/\b(?:en|a|al|hacia|a la cuenta de|a mi cuenta de)\s+(?:mi\s+|la\s+|el\s+)?(?:cuenta\s+(?:de\s+)?)?(.+)$/);
        let p = null;
        if (mDest) { const seg = mDest[1].replace(/\b(de|desde|por)\b.*$/, ' '); const plat = Object.keys(L.PLATAFORMAS).some((x) => contiene(seg, x) && !L.BANCOS[x]); if (!plat) p = buscarExistente(seg, 'cuenta', RE_AHORRO.test(seg)) || (bancoMencionado(seg) ? cuentaMencionada(` en ${seg}`, 'cuenta') : null); }
        let fuente = fuenteDe(t0);
        if (!fuente) { const pl = Object.keys(L.PLATAFORMAS).sort((x, y) => y.length - x.length).find((x) => contiene(t0, x)); if (pl) { const nombre = L.PLATAFORMAS[pl]; const ya = D.lista(db(), 'fuentes').find((f) => norm(f.nombre) === norm(nombre)); fuente = ya ? ya.id : `nueva:${nombre}`; } }
        const destinoWs = new Set(mDest ? mDest[1].split(' ') : []);
        const pal = palabras.filter((w) => !D.lista(db(), 'fuentes').some((x) => (x.palabras || []).includes(w)) && !(p && destinoWs.has(w)));
        return { ...base, tipo: 'ingreso', palabras: pal, fuente: fuente || undefined, cuenta: p ? valorPago(p) : undefined, descripcion: pal.length ? cap(textoOriginal(pal)) : undefined };
      }
      case 'saldo': {
        const p = cuentaMencionada(t0, 'cuenta');
        return { tipo: 'saldo', monto, cuenta: p ? valorPago(p) : undefined };
      }
      case 'deuda': case 'deuda-sumar': case 'deuda-restar': {
        const p = cuentaMencionada(t0, 'tarjeta', false);
        return { tipo: 'deuda', monto, tarjeta: p ? valorPago(p) : undefined, operacion: intencion === 'deuda-sumar' ? 'sumar' : intencion === 'deuda-restar' ? 'restar' : 'total', limite: a.dt.limite, diaCorte: a.dt.diaCorte, diaPago: a.dt.diaPago };
      }
      case 'datosTarjeta': {
        const p = cuentaMencionada(t0, 'tarjeta', false) || (D.lista(db(), 'tarjetas').length === 1 ? { tipo: 'tarjeta', id: D.lista(db(), 'tarjetas')[0].id } : null);
        return { tipo: 'datosTarjeta', tarjeta: p ? valorPago(p) : undefined, limite: a.dt.limite, diaCorte: a.dt.diaCorte, diaPago: a.dt.diaPago };
      }
      case 'saldo-sumar': case 'saldo-restar': {
        const p = cuentaMencionada(t0, 'cuenta');
        return { tipo: 'saldo', monto, cuenta: p ? valorPago(p) : undefined, operacion: intencion === 'saldo-sumar' ? 'sumar' : 'restar' };
      }
      case 'meterAhorro': case 'sacarAhorro': {
        const banco = bancoMencionado(t0);
        const ahorro = banco ? cuentaDeBanco(banco, true) : (pagosPosibles().find((p) => p.ahorro) || cuentaMencionada(t0, 'cuenta', true));
        const bancoAhorro = ahorro?.bancoNombre || ahorro?.banco || banco;
        const disp = (bancoAhorro && pagosPosibles().find((p) => p.tipo === 'cuenta' && !p.ahorro && !p.efectivo && p.banco === norm(bancoAhorro))) || null;
        const dispValor = disp ? valorPago(disp) : (L.PALABRAS_EFECTIVO.test(t0) ? valorPago(buscarExistente('efectivo', 'cuenta', false)) : pagoPredeterminado());
        return intencion === 'meterAhorro'
          ? { tipo: 'transferencia', monto, fecha, origen: dispValor, destino: ahorro ? valorPago(ahorro) : undefined }
          : { tipo: 'transferencia', monto, fecha, origen: ahorro ? valorPago(ahorro) : undefined, destino: dispValor };
      }
      case 'suscripcion': {
        const s = buscarSuscripcion(t0);
        if (s && s.estado !== 'activa') return { tipo: 'reactivarSus', suscripcion: s.id, inicio: fecha || (a.diaCobro ? D.anteriorDia(a.diaCobro, hoy()) : undefined), monto: monto || s.monto };
        const servicio = servicioEn(t0);
        let nombre = servicio;
        if (servicio && /^ChatGPT$/.test(servicio)) { const m = t0.match(/\bchat ?gpt\s+(go|plus|pro|team)\b/); if (m) nombre = `ChatGPT ${cap(m[1])}`; }
        if (!nombre) { const ws = palabras.filter((w) => !/^(suscribi\w*|subscri\w*|inscribi\w*|contrate|membresia|premium|plan|servicio)$/.test(w)); nombre = ws.length ? titulo(textoOriginal(ws.slice(0, 3))) : ''; }
        const p = pagoDeGasto(t0);
        return { tipo: 'suscripcion', nombre: s ? s.nombre : nombre, monto: monto || s?.monto, frecuencia: a.frecuencia || s?.frecuencia, diaCobro: a.diaCobro || undefined, inicio: fecha || undefined,
          renueva: /\b(no se renueva|se cancela|sin renovacion|una sola vez|solo este mes)\b/.test(t0) ? false : undefined, pago: p ? valorPago(p) : undefined, editando: s?.id };
      }
      case 'transferencia': case 'retiro': case 'deposito': {
        const cuentas = pagosPosibles().filter((p) => p.tipo === 'cuenta');
        const efectivo = cuentas.find((c) => c.efectivo);
        const mOri = t0.match(/\b(?:de|del|desde)\s+(?:la\s+|mi\s+|el\s+)?(?:cuenta\s+)?([a-z0-9ñ ]+?)(?=\s+(?:a|al|para|hacia)\b|$)/);
        const mDes = t0.match(/\b(?:a|al|para|hacia)\s+(?:la\s+|mi\s+|el\s+)?(?:cuenta\s+)?([a-z0-9ñ ]+)$/);
        let o = mOri ? (buscarExistente(mOri[1], 'cuenta') || cuentaMencionada(` en ${mOri[1]}`, 'cuenta')) : null; let de = mDes ? (buscarExistente(mDes[1], 'cuenta') || cuentaMencionada(` en ${mDes[1]}`, 'cuenta')) : null;
        if (intencion === 'retiro') { de = de || efectivo; o = o || buscarExistente(t0.replace(L.PALABRAS_EFECTIVO, ' '), 'cuenta'); }
        if (intencion === 'deposito') { o = o || efectivo; de = de || buscarExistente(t0.replace(L.PALABRAS_EFECTIVO, ' '), 'cuenta'); }
        return { tipo: 'transferencia', monto, fecha, origen: o ? valorPago(o) : undefined, destino: de ? valorPago(de) : undefined };
      }
      case 'pagoTarjeta': {
        const tj = buscarExistente(t0, 'tarjeta') || cuentaMencionada(t0, 'tarjeta', false) || (D.lista(db(), 'tarjetas').length === 1 ? { tipo: 'tarjeta', id: D.lista(db(), 'tarjetas')[0].id } : null);
        const mO = t0.match(/\b(?:con|desde|usando|de mi cuenta(?: de)?|de la cuenta(?: de)?|con el dinero de|con lo de|de mis)\s+(.+)$/);
        let o = null;
        const dos = partirEnDos(t0);
        if (dos) {
          const n1 = Number(dos[1].replace(/,/g, '')), n2 = Number(dos[3].replace(/,/g, ''));
          const o1 = cuentaDeSegmento(dos[2]), o2 = cuentaDeSegmento(dos[4]);
          if (o1 && o2 && n1 > 0 && n2 > 0) return { tipo: 'pagoTarjeta', monto: monto && monto > n1 + n2 ? monto : n1 + n2, fecha, tarjeta: tj ? valorPago(tj) : undefined, origen: valorPago(o1), origen2: valorPago(o2), monto2: monto && monto > n1 + n2 ? monto - n1 : n2 };
        }
        if (mO) o = cuentaDeSegmento(mO[1]);
        return { tipo: 'pagoTarjeta', monto, fecha, tarjeta: tj ? valorPago(tj) : undefined, origen: o ? valorPago(o) : undefined };
      }
      case 'prestamo-meDeben': case 'prestamo-debo': {
        const m = t0.match(/\b(?:a|de|con)\s+(?:mi\s+)?([a-zñ]{3,})\b/) || t0.match(/^(?:mi\s+)?([a-zñ]{3,})\s+me\s+/) || t0.match(/\bmi\s+([a-zñ]{3,})\b/);
        const malas = new Set(['tarjeta', 'cuenta', 'efectivo', 'pesos', 'que', 'hoy', 'ayer', 'deber', 'debo', 'prestado', 'presto', 'prestaron', 'preste', 'deben', 'debe']);
        const persona = m && !malas.has(m[1]) ? cap(mapaOriginal[m[1]] || m[1]) : undefined;
        return { tipo: 'prestamo', direccion: intencion === 'prestamo-debo' ? 'debo' : 'meDeben', persona, monto, fecha };
      }
      case 'abono': {
        const prs = D.lista(db(), 'prestamos').filter((p) => D.prestamoSaldo(p) > 0);
        const p = prs.find((x) => new RegExp(`\\b${escRe(norm(x.persona))}\\b`).test(t0));
        return { tipo: 'abono', prestamo: p?.id, monto: monto || (p ? D.prestamoSaldo(p) : null), fecha };
      }
      case 'meta': {
        const mt = D.lista(db(), 'metas').find((x) => new RegExp(`\\b${escRe(norm(x.nombre))}\\b`).test(t0));
        const m = t0.match(/\bpara\s+(?:la\s+|el\s+|mi\s+|una\s+|un\s+|los\s+|las\s+)?([a-z0-9ñ ]{2,30})/);
        const nombre = m ? titulo(textoOriginal(m[1].trim().split(' ').filter((w) => w && !/^\d+$/.test(w) && !['la', 'el', 'los', 'las', 'mi', 'mis', 'un', 'una', 'unos', 'unas', 'hoy', 'ayer'].includes(w)))) : '';
        return { tipo: 'meta', monto, meta: mt ? mt.id : nombre ? `nueva:${nombre}` : undefined };
      }
      case 'msi': {
        const tj = buscarExistente(t0, 'tarjeta');
        return { ...base, tipo: 'msi', meses: a.msi.meses, tarjeta: tj ? valorPago(tj) : undefined, palabras: palabras.filter((w) => !/^(meses|msi|intereses|sin)$/.test(w)) };
      }
      case 'fijo': {
        const RE_F = /\b(renta|luz|agua|gas|internet|telefono|colegiatura|mantenimiento|predial|seguro|hipoteca|infonavit|guarderia|pension|gimnasio|cfe|telmex|izzi|totalplay|megacable|telcel)\b/;
        const ws = palabras.filter((w) => !/^(pago|pagar|cada|mes)$/.test(w));
        const nombre = ws.length ? titulo(textoOriginal(ws.slice(0, 3))) : (t0.match(RE_F) ? cap(t0.match(RE_F)[1]) : '');
        return { tipo: 'fijo', nombre, monto, dia: a.diaCobro || (fecha ? Number(fecha.slice(8, 10)) : undefined), pago: valorPago(pagoDeGasto(t0)) || undefined, palabras: ws };
      }
      case 'meta-sacar': {
        const mt = D.lista(db(), 'metas').find((x) => new RegExp(`\\b${escRe(norm(x.nombre))}\\b`).test(t0)) || (D.lista(db(), 'metas').length === 1 ? D.lista(db(), 'metas')[0] : null);
        return { tipo: 'meta', operacionMeta: 'sacar', monto, meta: mt?.id };
      }
      case 'editarMov': {
        const tipoBusca = /\bingreso\b/.test(t0) ? 'ingreso' : /\b(gasto|compra)\b/.test(t0) ? 'gasto' : /\btransferencia\b/.test(t0) ? 'transferencia' : /\bpago\b/.test(t0) ? 'pagoTarjeta' : null;
        let movs = D.movimientos(db()).filter((m) => !m.auto && (!tipoBusca || m.tipo === tipoBusca)).sort((x, y) => (y.u || 0) - (x.u || 0));
        const conPalabra = movs.find((m) => palabras.some((w) => norm(m.descripcion || '').includes(w) && !/^(ultimo|ultima|gasto|ingreso|movimiento|cambia|corrige|edita|modifica|arregla)$/.test(w)));
        const m = conPalabra || movs[0];
        if (!m) return { sinMov: true };
        const base2 = { tipo: m.tipo, monto: a.monto ?? m.monto, fecha: a.fecha || m.fecha, descripcion: m.descripcion, reemplaza: m.id };
        if (m.tipo === 'gasto') Object.assign(base2, { categoria: m.categoria, pago: `${m.pagoTipo === 'tarjeta' ? 'tarjeta' : 'cuenta'}:${m.cuenta}`, micro: m.micro === true ? 'si' : m.micro === false ? 'no' : 'auto' });
        if (m.tipo === 'ingreso') Object.assign(base2, { fuente: m.fuente, cuenta: `cuenta:${m.cuenta}` });
        if (m.tipo === 'transferencia') Object.assign(base2, { origen: `cuenta:${m.cuenta}`, destino: `cuenta:${m.destino}` });
        if (m.tipo === 'pagoTarjeta') Object.assign(base2, { origen: `cuenta:${m.cuenta}`, tarjeta: `tarjeta:${m.destino}` });
        return base2;
      }
      case 'secreto': return { secreto: true };
      case 'cancelarSus': {
        const s = buscarSuscripcion(t0);
        if (!s && servicioEn(t0)) return { noExiste: servicioEn(t0) };
        if (!s && !D.lista(db(), 'suscripciones').some((x) => x.estado === 'activa')) return { noExiste: 'esa suscripción' };
        return { tipo: 'cancelarSus', suscripcion: s?.id, modo: /\b(hoy|ya termino|ya no la puedo usar|ya se acabo)\b/.test(t0) ? 'hoy' : undefined };
      }
      case 'reactivarSus': {
        const s = buscarSuscripcion(t0);
        return { tipo: 'reactivarSus', suscripcion: s?.id, inicio: fecha || undefined, monto: monto || s?.monto };
      }
      default: return null;
    }
  }

  // ── Correcciones escritas sobre la tarjeta pendiente ──
  function corregir(b, original) {
    const t = norm(original);
    if (L.RE_SI.test(t) && t.split(' ').length <= 4) return { accion: 'confirmar' };
    if (L.RE_NO.test(t)) return { accion: 'cancelar' };
    let cambio = false;
    const mTipo = t.match(/\b(?:es|era|fue|son|eran|ponlo como|cambialo a|como)\s+(?:un|una)?\s*(gasto|ingreso|saldo|suscripcion|prestamo|transferencia|pago de tarjeta|meta|deuda|compra a meses)\b/);
    if (mTipo) { const mapa = { gasto: 'gasto', ingreso: 'ingreso', saldo: 'saldo', suscripcion: 'suscripcion', prestamo: 'prestamo', transferencia: 'transferencia', 'pago de tarjeta': 'pagoTarjeta', meta: 'meta', deuda: 'deuda', 'compra a meses': 'msi' }; cambiarTipo(b, mapa[mTipo[1]]); cambio = true; }
    const mNom = t.match(/\b(?:nombre|descripcion|concepto|se llama|ponle|llamalo|ponle de nombre)\s+(.+)$/);
    let resto = t;
    if (b.tipo === 'deuda' || b.tipo === 'datosTarjeta' || /\b(corta|corte|limite)\b/.test(t)) {
      const dt = datosTarjetaDe(resto);
      if (dt.hay) { if (b.tipo !== 'deuda' && b.tipo !== 'datosTarjeta') cambiarTipo(b, 'datosTarjeta'); for (const k of ['limite', 'diaCorte', 'diaPago']) if (dt[k] != null) b[k] = dt[k]; resto = dt.resto; cambio = true; }
    }
    const dc = b.tipo === 'suscripcion' ? extraerDiaCobro(resto) : { dia: null, resto };
    if (dc.dia) { b.diaCobro = dc.dia; b.inicio = D.anteriorDia(dc.dia, hoy()); b.proximaManual = false; b.registrarPago = !b.editando && b.inicio <= hoy(); resto = dc.resto; cambio = true; }
    const f = extraerFecha(resto, hoy(), b.tipo === 'suscripcion' && /\b(renueva|termina|vence|proxim)\w*/.test(t));
    if (f.fecha) {
      if (b.tipo === 'suscripcion' && /\b(renueva|termina|vence|proxim)\w*/.test(t)) { b.proxima = f.fecha; b.proximaManual = true; }
      else if (b.tipo === 'suscripcion' || b.tipo === 'reactivarSus') { b.inicio = f.fecha; b.proximaManual = false; }
      else b.fecha = f.fecha;
      resto = f.resto; cambio = true;
    }
    if (b.tipo === 'saldo' || b.tipo === 'deuda') {
      if (/\b(sumale|sumar|suma|agregale|agrega|mas)\b/.test(t)) { b.operacion = 'sumar'; cambio = true; }
      else if (/\b(restale|restar|resta|quitale|menos|pague)\b/.test(t)) { b.operacion = 'restar'; cambio = true; }
      else if (/\b(en total|total|es lo que tengo|es lo que debo)\b/.test(t)) { b.operacion = 'total'; cambio = true; }
    }
    if (b.tipo === 'saldo' && RE_AHORRO.test(t) && !bancoMencionado(t)) { const actual = leerPago(b.cuenta); const c = actual.tipo === 'cuenta' ? D.obtener(db(), 'cuentas', actual.id) : null; const bn = c ? D.bancoDe(c) : (actual.id.split('|')[2] || 'Mis ahorros'); b.cuenta = valorPago(cuentaDeBanco(bn, true)); cambio = true; }
    const fr = extraerFrecuencia(t); if (fr && b.tipo === 'suscripcion') { b.frecuencia = fr; b.proximaManual = false; cambio = true; }
    if (/\b(no se renueva|se cancela|sin renovacion)\b/.test(t)) { b.renueva = false; cambio = true; } else if (/\bse renueva\b/.test(t)) { b.renueva = true; cambio = true; }
    if (/\bno (lo )?registres el pago|no me cobraron|prueba gratis|era gratis\b/.test(t)) { b.registrarPago = false; cambio = true; }
    if (/\bno (es|era|cuenta como) micro\w*/.test(t)) { b.micro = 'no'; cambio = true; } else if (/\b(si )?(es|cuenta como) micro\w*/.test(t)) { b.micro = 'si'; cambio = true; }
    const mm = extraerMonto(resto.replace(RE_FRECUENCIA, ' '));
    if (mm.monto != null && !(b.tipo === 'msi' && /\bmeses\b/.test(t))) { b.monto = mm.monto; cambio = true; }
    if (b.tipo === 'msi') { const ms = extraerMSI(t); if (ms) { b.meses = ms.meses; cambio = true; } }
    // Cuenta / tarjeta
    const kPago = { gasto: 'pago', suscripcion: 'pago', ingreso: 'cuenta', saldo: 'cuenta', transferencia: /\b(a|al|llega|hacia)\b/.test(t) && !/\b(de|desde|sale)\b/.test(t) ? 'destino' : 'origen', pagoTarjeta: 'origen', prestamo: 'cuentaPrestamo' }[b.tipo];
    if (kPago) {
      const tipoBusca = (kPago === 'pago' && /\b(tarjeta|credito)\b/.test(t)) || (kPago === 'pago' && buscarExistente(t, 'tarjeta')) ? 'tarjeta' : 'cuenta';
      const sinPlataformas = b.tipo === 'ingreso' ? t.replace(/\b(?:de|desde|por)\s+[a-z0-9ñ ]+$/, ' ') : t;
      const p = (kPago === 'pago' ? buscarExistente(sinPlataformas, tipoBusca) : buscarExistente(sinPlataformas, 'cuenta')) || (/\b(cuenta|banco|en|con|a|al)\b/.test(sinPlataformas) ? cuentaMencionada(sinPlataformas, tipoBusca) : null);
      if (p) { b[kPago] = valorPago(p); cambio = true; }
    }
    if (['deuda', 'pagoTarjeta', 'msi'].includes(b.tipo)) { const tj = buscarExistente(t, 'tarjeta'); if (tj) { b.tarjeta = valorPago(tj); cambio = true; } }
    if (b.tipo === 'gasto' || b.tipo === 'msi') { const cat = categoriaDe(palabrasDe(t)); if (cat) { b.categoria = cat; cambio = true; } const mc = t.match(/\bcategoria\s+(.+)$/); if (mc) { const c2 = D.lista(db(), 'categorias').find((c) => norm(c.nombre).startsWith(mc[1].trim())); if (c2) { b.categoria = c2.id; cambio = true; } } }
    if (b.tipo === 'ingreso') {
      const fu = fuenteDe(t); if (fu) { b.fuente = fu; cambio = true; }
      else { const pl = Object.keys(L.PLATAFORMAS).find((x) => contiene(t, x) && !L.BANCOS[x]); if (pl) { const ya = D.lista(db(), 'fuentes').find((f) => norm(f.nombre) === norm(L.PLATAFORMAS[pl])); b.fuente = ya ? ya.id : `nueva:${L.PLATAFORMAS[pl]}`; cambio = true; } }
    }
    if (mNom) {
      const texto = mNom[1].trim();
      if (b.tipo === 'suscripcion') b.nombre = titulo(textoOriginal(texto.split(' ')));
      else if (b.tipo === 'prestamo') b.persona = cap(textoOriginal(texto.split(' ')));
      else if (b.tipo === 'gasto' || b.tipo === 'ingreso' || b.tipo === 'msi') { const ws = palabrasDe(texto); if (ws.length) { b.descripcion = cap(textoOriginal(ws)); b.palabras = ws; if (b.tipo === 'gasto') { const c = categoriaDe(ws); if (c) b.categoria = c; } } }
      cambio = true;
    }
    return cambio ? { accion: 'cambio' } : null;
  }

  // ───────── Preguntas (no guardan nada) ─────────
  function periodoDe(t) {
    const h = hoy();
    if (/\bhoy\b/.test(t)) return { desde: h, hasta: h, nombre: 'hoy' };
    if (/\bayer\b/.test(t)) return { desde: D.sumarDias(h, -1), hasta: D.sumarDias(h, -1), nombre: 'ayer' };
    if (/\bsemana\b/.test(t)) { const dia = (D.aFecha(h).getDay() + 6) % 7; return { desde: D.sumarDias(h, -dia), hasta: h, nombre: 'esta semana' }; }
    if (/\bmes pasado\b/.test(t)) { const m = D.mesDe(D.sumarMeses(D.mesDe(h) + '-01', -1)); return { desde: m + '-01', hasta: D.finDeMes(m + '-01'), nombre: `en ${D.nombreMes(m)}` }; }
    if (/\bano\b/.test(t)) return { desde: h.slice(0, 4) + '-01-01', hasta: h, nombre: 'este año' };
    return { desde: D.mesDe(h) + '-01', hasta: h, nombre: 'este mes' };
  }
  function infoSuscripcion(s) {
    const est = D.estadoSuscripcion(s, hoy());
    return bot([`🔁 **${s.nombre}** · ${D.dinero(s.monto)} ${(D.FRECUENCIAS[s.frecuencia] || '').toLowerCase()}`, `Empezó: ${D.fechaBonita(s.inicio, hoy())} · ${est.texto}`, `Se paga con ${D.nombrePago(db(), { pagoTipo: s.pagaTipo, cuenta: s.pagaCon })}.`],
      { chips: [
        chip('Cambiar datos', () => [nuevaTarjeta({ tipo: 'suscripcion', editando: s.id, nombre: s.nombre, monto: s.monto, frecuencia: s.frecuencia, inicio: s.inicio, proxima: s.proxima, proximaManual: true, renueva: s.renueva !== false && s.estado === 'activa', pago: s.pagaCon ? `${s.pagaTipo || 'cuenta'}:${s.pagaCon}` : undefined, registrarPago: false })]),
        ...(s.estado === 'activa' ? [chip('Cancelarla', () => [nuevaTarjeta({ tipo: 'cancelarSus', suscripcion: s.id })])] : [chip('Reactivarla', () => [nuevaTarjeta({ tipo: 'reactivarSus', suscripcion: s.id, monto: s.monto })])]),
      ] });
  }
  function preguntas(t) {
    const d = db(); const h = hoy(); const mes = D.mesDe(h);
    if (/\b(micro|microgasto|microgastos|hormiga|hormigas|gastitos)\b/.test(t)) {
      const lista = D.microDelMes(d, mes, h); const total = D.sumar(lista); const tope = D.topeMicro(d, h); const semana = D.sumar(D.microDeSemana(d, h));
      const porCat = {}; for (const m of lista) porCat[m.categoria] = (porCat[m.categoria] || 0) + Number(m.monto);
      const top = Object.entries(porCat).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, v]) => `${D.categoria(d, c).emoji} ${D.categoria(d, c).nombre}: ${D.dinero(v)}`);
      return [bot([`🐜 Microgastos de este mes: **${D.dinero(total)}** de ${D.dinero(tope)} (${lista.length} compras).`, `Esta semana: ${D.dinero(semana)}.`,
        total > tope ? `Te pasaste del tope por ${D.dinero(total - tope)}.` : `Te quedan ${D.dinero(tope - total)} para microgastos.`, ...(top.length ? ['En lo que más se te va:', ...top] : []),
        `Cuenta como microgasto lo que sea de hasta ${D.dinero(D.umbralMicro(d, h))}.`], { semaforo: total > tope ? 'rojo' : total > tope * 0.8 ? 'amarillo' : 'verde' })];
    }
    const sub = buscarSuscripcion(t);
    if (sub) return [infoSuscripcion(sub)];
    const serv = servicioEn(t);
    if (serv && /\b(cuando|vence|termina|renueva|acaba|cancela|cuanto)\b/.test(t)) return [bot(`No tienes ${serv} guardada. Escribe por ejemplo: "me suscribí a ${serv} por 99 cada 20 del mes".`)];
    if (/\bsuscripcion|suscripciones\b/.test(t)) {
      const subs = D.lista(d, 'suscripciones').filter((s) => s.estado !== 'terminada');
      if (!subs.length) return [bot('No tienes suscripciones guardadas. Escribe por ejemplo: "pago Netflix 219 cada 15 del mes".')];
      return [bot([`🔁 Tus suscripciones (${D.dinero(D.costoMensualSuscripciones(d))} al mes):`, ...subs.sort((a, b) => (a.proxima || '').localeCompare(b.proxima || '')).map((s) => `• ${s.nombre}: ${D.dinero(s.monto)} ${(D.FRECUENCIAS[s.frecuencia] || '').toLowerCase()} — ${D.estadoSuscripcion(s, h).texto}`)])];
    }
    const tarjeta = buscarExistente(t, 'tarjeta');
    if (/\b(corte|corta|tarjeta|tarjetas|limite|credito)\b/.test(t) || tarjeta) {
      const ts = tarjeta ? [D.obtener(d, 'tarjetas', tarjeta.id)] : D.lista(d, 'tarjetas');
      if (!ts.length) return [bot('No tienes tarjetas guardadas. Escribe "debo 3,000 en mi tarjeta Nu" o agrégala en Más → Tarjetas de crédito.')];
      const l = [];
      for (const x of ts) {
        l.push(`💳 **${x.nombre}** — debes ${D.dinero(D.deudaTarjeta(d, x.id))}`, `Corte: ${D.fechaBonita(D.proximoDia(Number(x.diaCorte) || 1, h), h)} · Pago: ${D.fechaBonita(D.proximoDia(Number(x.diaPago) || 1, h), h)}`, `Para no generar intereses paga: ${D.dinero(D.pagoSinIntereses(d, x.id, h))}`);
        if (x.limite) l.push(`✅ Puedes usar todavía: **${D.dinero(Number(x.limite) - D.deudaTarjeta(d, x.id))}** de ${D.dinero(x.limite)}`); else l.push('No sé su límite. Dime por ejemplo: "el límite de mi tarjeta es 3,000".');
        if (x.diasSinConfirmar) l.push('⚠️ Falta su día de corte y de pago. Dime por ejemplo: "corta el 13 y se paga el 3".');
      }
      return [bot(l)];
    }
    if (/\b(me deben|me debe)\b/.test(t)) { const ps = D.lista(d, 'prestamos').filter((p) => p.direccion === 'meDeben' && D.prestamoSaldo(p) > 0); return [bot(ps.length ? ['🤝 Te deben:', ...ps.map((p) => `• ${p.persona}: ${D.dinero(D.prestamoSaldo(p))}`)] : 'Nadie te debe nada ahora.')]; }
    if (/\b(debo|deuda|deudas|adeudo)\b/.test(t)) {
      const l = [`📉 Debes en total: **${D.dinero(D.deudaTotalTarjetas(d) + D.totalesPrestamos(d).debo)}**`];
      for (const x of D.lista(d, 'tarjetas')) l.push(`• ${x.nombre}: ${D.dinero(D.deudaTarjeta(d, x.id))}`);
      for (const p of D.lista(d, 'prestamos').filter((p) => p.direccion === 'debo' && D.prestamoSaldo(p) > 0)) l.push(`• A ${p.persona}: ${D.dinero(D.prestamoSaldo(p))}`);
      return [bot(l)];
    }
    if (/\b(pagos|pagar|vence|vencen|proximos|proximo|toca pagar|tengo que pagar|fechas)\b/.test(t)) {
      const ev = D.proximosEventos(d, h, 31);
      if (!ev.length) return [bot('No tienes pagos en los próximos 30 días.')];
      return [bot(['📅 Lo que viene (30 días):', ...ev.slice(0, 12).map((e) => `• ${D.fechaBonita(e.fecha, h)}: ${e.texto}${e.monto ? ` — ${D.dinero(e.monto)}` : ''}`), `Por pagar este mes: ${D.dinero(D.porPagar(d, h).total)}.`])];
    }
    if (/\b(gane|ganado|ganancia|ganancias|ingresos|ingreso|ingrese|entro|entrado|recibi|recibido|cobre|cobrado)\b/.test(t)) {
      const p = periodoDe(t); const movs = D.movimientos(d).filter((m) => m.tipo === 'ingreso' && m.fecha >= p.desde && m.fecha <= p.hasta);
      const porF = {}; for (const m of movs) porF[m.fuente] = (porF[m.fuente] || 0) + Number(m.monto);
      return [bot([`💰 Ingresos ${p.nombre}: **${D.dinero(D.sumar(movs))}**`, ...Object.entries(porF).sort((a, b) => b[1] - a[1]).map(([f, v]) => `• ${D.fuente(d, f).nombre}: ${D.dinero(v)}`)])];
    }
    if (/\b(gaste|gastado|gasto|gastos|gastamos|se me fue|se fue|compre|comprado)\b/.test(t)) {
      const p = periodoDe(t);
      const cat = categoriaDe(palabrasDe(t.replace(/\b(cuanto|cuantos|he|llevo|esta|este|semana|mes|ano|pasado|hoy|ayer|gastado|gastos)\b/g, ' ')));
      let movs = D.movimientos(d).filter((m) => m.tipo === 'gasto' && m.fecha >= p.desde && m.fecha <= p.hasta); if (cat) movs = movs.filter((m) => m.categoria === cat);
      const porC = {}; for (const m of movs) porC[m.categoria] = (porC[m.categoria] || 0) + Number(m.monto);
      return [bot([`💸 Gastaste ${cat ? `en ${D.categoria(d, cat).nombre} ` : ''}${p.nombre}: **${D.dinero(D.sumar(movs))}** (${movs.length} gastos)`, ...(!cat ? Object.entries(porC).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, v]) => `• ${D.categoria(d, c).emoji} ${D.categoria(d, c).nombre}: ${D.dinero(v)}`) : [])])];
    }
    if (/\b(libre|disponible|alcanza|sobra|queda|quedan)\b/.test(t)) { const pp = D.porPagar(d, h); return [bot([`🟢 Dinero libre: **${D.dinero(D.dineroLibre(d, h))}**`, `Tienes ${D.dinero(D.saldoTotal(d))} en cuentas, menos ${D.dinero(pp.total)} por pagar y ${D.dinero(D.totalApartado(d))} apartados.`])]; }
    if (/\b(negocio|negocios|proyeccion|podria ganar)\b/.test(t)) {
      const ns = D.lista(d, 'negocios').filter((n) => n.estado !== 'cobrado' && n.estado !== 'descartado');
      if (!ns.length) return [bot('No tienes negocios en proceso. Agrégalos en Más → Negocios.')];
      return [bot([`📈 Podrías ganar: **${D.dinero(ns.reduce((s, n) => s + (Number(n.ganancia) || 0) - (Number(n.costo) || 0), 0))}**`, ...ns.map((n) => `• ${n.nombre}: ${D.dinero((Number(n.ganancia) || 0) - (Number(n.costo) || 0))}`)])];
    }
    if (RE_AHORRO.test(t) && !bancoMencionado(t)) {
      const as = D.lista(d, 'cuentas').filter((c) => c.tipo === 'ahorro');
      if (!as.length) return [bot('No tienes ahorros guardados. Escribe por ejemplo: "tengo ahorrados 2,000 en BBVA".')];
      return [bot([`🐷 Tienes ahorrado: **${D.dinero(D.saldoAhorrado(d))}**`, ...as.map((c) => `• ${D.bancoDe(c)}: ${D.dinero(D.saldoCuenta(d, c.id))}`)])];
    }
    if (/\b(meta|metas)\b/.test(t)) {
      const ms = D.lista(d, 'metas'); if (!ms.length) return [bot('No tienes metas. Escribe por ejemplo: "aparté 500 para la PC".')];
      return [bot(['🎯 Tus metas:', ...ms.map((m) => `• ${m.nombre}: ${D.dinero(m.ahorrado)}${m.objetivo ? ` de ${D.dinero(m.objetivo)}` : ''}`)])];
    }
    const banco = bancoMencionado(t);
    if (banco && /\b(cuanto|que|como|dime|saldo)\b/.test(t)) {
      const g = D.bancos(d).find((x) => x.nombre.toLowerCase() === banco.toLowerCase());
      if (!g) return [bot(`No tienes ${banco} guardado. Escribe por ejemplo: "tengo 1,000 en ${banco}".`)];
      return [bot([`🏦 **${g.nombre}**`, `💵 Disponible: ${D.dinero(g.disponible)}`, ...(g.ahorrado ? [`🐷 Ahorrado: ${D.dinero(g.ahorrado)}`] : []), ...(g.tarjetas.length ? [`💳 Debes de crédito: ${D.dinero(g.deuda)}`] : []), `Total: ${D.dinero(g.neto)}`])];
    }
    if (/\b(bancos|cada banco|mis cuentas|cuentas)\b/.test(t)) {
      const bs = D.bancos(d); if (!bs.length) return [bot('No tienes bancos guardados. Escribe por ejemplo: "tengo 1,000 en Mercado Pago".')];
      return [bot([`🏦 Tus bancos (disponible ${D.dinero(D.saldoDisponible(d))} · ahorrado ${D.dinero(D.saldoAhorrado(d))} · debes ${D.dinero(D.deudaTotalTarjetas(d))}):`, ...bs.map((g) => `• ${g.nombre}: ${D.dinero(g.disponible)}${g.ahorrado ? ` · ahorro ${D.dinero(g.ahorrado)}` : ''}${g.tarjetas.length ? ` · debes ${D.dinero(g.deuda)}` : ''}`)])];
    }
    const cuenta = buscarExistente(t, 'cuenta');
    if (cuenta) return [bot(`🏦 En ${cuenta.nombre} tienes **${D.dinero(D.saldoCuenta(d, cuenta.id))}**.`)];
    if (/\b(tengo|saldo|saldos|dinero|cuentas|cuenta|banco|bancos|efectivo|lana|feria)\b/.test(t)) {
      const l = [`🏦 Tienes en total: **${D.dinero(D.saldoTotal(d))}** (disponible ${D.dinero(D.saldoDisponible(d))} · ahorrado ${D.dinero(D.saldoAhorrado(d))})`];
      for (const c of D.lista(d, 'cuentas')) l.push(`• ${c.nombre}: ${D.dinero(D.saldoCuenta(d, c.id))}`);
      l.push(`Libre después de tus pagos: ${D.dinero(D.dineroLibre(d, h))}`);
      return [bot(l)];
    }
    return resumen();
  }
  function resumen() {
    const d = db(); const h = hoy(); const mes = D.mesDe(h);
    const ev = D.proximosEventos(d, h, 7);
    return [bot([`📊 **Resumen de ${D.nombreMes(mes)}**`, `Tienes: ${D.dinero(D.saldoTotal(d))} · Debes: ${D.dinero(D.deudaTotalTarjetas(d) + D.totalesPrestamos(d).debo)}`,
      `Ganaste: ${D.dinero(D.sumar(D.delMes(d, mes, 'ingreso')))} · Gastaste: ${D.dinero(D.sumar(D.delMes(d, mes, 'gasto')))}`,
      `Microgastos: ${D.dinero(D.sumar(D.microDelMes(d, mes, h)))} de ${D.dinero(D.topeMicro(d, h))}`, `Libre: ${D.dinero(D.dineroLibre(d, h))}`,
      ...(ev.length ? ['Esta semana:', ...ev.slice(0, 4).map((e) => `• ${D.fechaBonita(e.fecha, h)}: ${e.texto}${e.monto ? ` — ${D.dinero(e.monto)}` : ''}`)] : [])])];
  }
  function consulta(a) {
    const { monto, palabras } = a;
    if (!monto) {
      espera = { manejar: (txt) => { const r = extraerMonto(norm(txt)); if (!r.monto) return null; espera = null; return consulta({ ...a, monto: r.monto }); } };
      return [bot(`¿Cuánto cuesta${palabras.length ? ` ${textoOriginal(palabras)}` : ''}?`)];
    }
    const cat = categoriaDe(palabras) || 'otros';
    // ¿Con tarjeta de crédito? Entonces lo que importa es cuánto crédito te queda
    const tj = buscarExistente(a.t0, 'tarjeta') || (/\b(tarjeta|credito|tdc)\b/.test(a.t0) && D.lista(db(), 'tarjetas').length === 1 ? { id: D.lista(db(), 'tarjetas')[0].id } : null);
    if (tj && /\b(tarjeta|credito|tdc|con)\b/.test(a.t0)) {
      const t = D.obtener(db(), 'tarjetas', tj.id); const disp = D.creditoDisponible(db(), t.id); const deuda = D.deudaTarjeta(db(), t.id);
      if (disp == null) return [bot([`No sé el límite de ${t.nombre}, así que no sé cuánto te queda.`, 'Dime por ejemplo: "el límite de mi tarjeta es 3,000".'])];
      const nivel = monto > disp ? 'rojo' : disp - monto < Number(t.limite) * 0.1 ? 'amarillo' : 'verde';
      const lineas = nivel === 'rojo'
        ? [`**No te alcanza** con ${t.nombre}: solo puedes usar ${D.dinero(disp)}.`]
        : [`**Sí te alcanza** con ${t.nombre}.`, `Puedes usar ${D.dinero(disp)}; después te quedarían ${D.dinero(disp - monto)}.`, `Ojo: se suma a tu deuda (de ${D.dinero(deuda)} a ${D.dinero(deuda + monto)}). Págala antes del día ${t.diaPago} para no generar intereses.`];
      return [bot(lineas, { semaforo: nivel, chips: [
        chip('Lo pagué con la tarjeta: anotarlo', () => [nuevaTarjeta({ tipo: 'gasto', monto, palabras, pago: `tarjeta:${t.id}` })]),
        chip('Mejor no', () => [bot('👍 Va, no anoto nada.')]),
      ] })];
    }
    const r = D.consultarGasto(db(), monto, cat, hoy());
    return [bot([`**${r.titulo}** — ${D.dinero(monto)} en ${palabras.length ? textoOriginal(palabras) : 'eso'}`, ...r.lineas], { semaforo: r.nivel, chips: [
      chip('Lo compré: anotarlo', () => [nuevaTarjeta({ tipo: 'gasto', monto, palabras })]),
      chip('Mejor no', () => [bot('👍 Buena decisión. Ese dinero sigue contigo.')]),
    ] })];
  }
  function ayuda() {
    return [bot(['Escríbeme normal. Antes de guardar te muestro todo para que lo confirmes o lo cambies. Por ejemplo:',
      '• "gasté 120 en un juego" · "me compré unos chetos de 25" · "le di 50 a la tienda" · "se me fueron 200 en uber"',
      '• "hoy gané 3,000 de Twitch" · "me depositaron 500" · "me cayeron 300 de TikTok" · "vendí una llave por 399"',
      '• "tengo 1,500 en Mercado Pago" · "en efectivo traigo 200" · "mi saldo en BBVA es 8,000"',
      '• "debo 3,000 en mi tarjeta Nu" · "pagué 2,000 de la tarjeta" · "le presté 200 a Juan" · "Juan me pagó 100"',
      '• "pago ChatGPT Go 110 cada 20 del mes" · "cancelé Spotify" · "reactiva Netflix"',
      '• "saqué 500 del cajero" · "pasé 300 de BBVA a Mercado Pago" · "aparté 500 para la PC"',
      '• "¿puedo gastar 150 en una nieve?" · "¿cuánto llevo en microgastos?" · "¿qué pagos tengo?"',
      '• Para corregir mientras confirmas: "no, eran 120", "fue en efectivo", "es ingreso", "el día 15". Para borrar algo: "borra el último".'])];
  }

  // ───────── Entrada principal ─────────
  const APARTADOS = [
    [/^(inicio|menu|principal|pantalla principal)$/, 'inicio', 'Inicio'],
    [/^(creditos|credito|tarjetas|tarjetas de credito)$/, 'bancos', 'Mis créditos', '_creditos'],
    [/^(bancos|banco|cuentas|ahorros|bancos y creditos)$/, 'bancos', 'Bancos', 'todos'],
    [/^(gastos fijos|fijos)$/, 'fijos', 'Gastos fijos'],
    [/^(gastos|movimientos|historial|ingresos|gastos e ingresos)$/, 'movimientos', 'Gastos e ingresos'],
    [/^(pagos|fechas|calendario|pagos y fechas)$/, 'pagos', 'Pagos y fechas'],
    [/^(resumen|resumen del mes)$/, 'resumen', 'Resumen del mes'],
    [/^(suscripciones)$/, 'suscripciones', 'Suscripciones'],
    [/^(msi|meses sin intereses|compras a meses)$/, 'msi', 'Meses sin intereses'],
    [/^(prestamos)$/, 'prestamos', 'Préstamos'], [/^(metas|apartados)$/, 'metas', 'Metas'], [/^(negocios)$/, 'negocios', 'Negocios'],
    [/^(categorias)$/, 'categorias', 'Categorías'], [/^(fuentes|fuentes de ingreso)$/, 'fuentes', 'Fuentes de ingreso'],
    [/^(ajustes|configuracion)$/, 'ajustes', 'Ajustes'], [/^(conexion|drive|seguridad|conexion y seguridad)$/, 'conexion', 'Conexión y seguridad'],
  ];
  function respuestaNip(resto) {
    const xs = D.lista(db(), 'secretos').sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    if (!xs.length) return bot(['Todavía no guardas ningún NIP.', 'Guárdalo en **Claves y NIPs**: queda cifrado y para verlo te pido tu huella o contraseña.'], { botones: [{ ir: 'claves', texto: '🔑 Abrir Claves y NIPs' }] });
    const palabras = norm(resto).replace(/\b(de|del|la|el|mi|en)\b/g, ' ').split(' ').filter((w) => w.length > 1);
    const coinciden = palabras.length ? xs.filter((x) => palabras.every((w) => norm(x.nombre).includes(w))) : [];
    const lista = coinciden.length ? coinciden : xs;
    return bot(coinciden.length === 1 ? '¿Quieres ver este?' : '¿Cuál quieres ver?', { botones: [...lista.map((x) => ({ ir: 'claves', clave: x.id, texto: `🔑 ${x.nombre}` })), { no: true, texto: 'No' }] });
  }
  function aDondeIr(t0) {
    const limpio = t0.replace(/^(quiero )?(ir a|ir al|irme a|llevame a|abre|abrir|abreme|ver|ensename|muestrame|quiero ver|vamos a|ve a)\s+/, '').replace(/^(mis|mi|los|las|el|la|al|a)\s+/, '').trim();
    const directo = limpio !== t0 || t0.split(' ').length <= 3;
    if (!directo) return null;
    for (const [re, p, nombre, banco] of APARTADOS) if (re.test(limpio)) return { p, nombre, banco };
    return null;
  }
  function procesar(original) {
    const t0 = norm(original);
    if (!t0) return [];
    // ¿Quiere ir a un apartado? ("gastos", "ir a bancos", "abre mis pagos")
    // "nip", "nip mercado pago": te da los que guardaste (el número nunca se escribe en el chat)
    const mNip = t0.match(/^(?:dame |ver |muestrame |cual es |cual era )?(?:mi |mis |el |los |la |las )?(nip|nips|pin|pines|clave|claves|contrasena|contrasenas)\b(.*)$/);
    if (mNip && !/\d{3,}/.test(t0)) return [respuestaNip(mNip[2])];
    const ir = aDondeIr(t0);
    if (ir) return [bot(`¿Quieres ir a **${ir.nombre}**?`, { botones: [{ ir: ir.p, banco: ir.banco, texto: `Sí, ir a ${ir.nombre}` }, { no: true, texto: 'No' }] })];
    mapaOriginal = {};
    for (const w of String(original).split(/\s+/)) { const limpio = w.replace(/[¿?¡!"“”'`´,;:()\[\]{}.]/g, ''); const n = norm(limpio).replace(/[^a-z0-9ñ+-]/g, ''); if (n && limpio) mapaOriginal[n] = limpio; }
    const a = analizar(t0, original);
    const intencionPrevia = decidir(a);
    const corrFuerte = /^(no|nop|nel|era|eran|fue|fueron|es|son|cambia\w*|pon|ponle|ponlo|mejor|perdon|corrijo|correccion|en realidad|mas bien|el dia|la fecha|categoria|nombre|descripcion)\b/.test(t0);
    const corrDebil = /^(con|en|desde|de)\b/.test(t0) && (t0.split(' ').length <= 4 || !intencionPrevia || intencionPrevia === 'preguntar');
    const esCorreccion = corrFuerte || corrDebil;
    const pend = activa && tarjetas.get(activa)?.estado === 'pendiente' ? tarjetas.get(activa) : null;
    let datosNuevos = false;
    if (intencionPrevia === 'datosTarjeta') {
      if (!pend || !['deuda', 'datosTarjeta'].includes(pend.tipo)) datosNuevos = true;
      else { const tm = buscarExistente(t0, 'tarjeta') || bancoMencionado(t0); const tv = leerPago(pend.tarjeta || ''); const misma = !tm || (typeof tm === 'string' ? norm(tv.id).includes(norm(tm)) || (tv.tipo === 'tarjeta' && norm(D.bancoDe(D.obtener(db(), 'tarjetas', tv.id) || {})) === norm(tm)) : tv.id === tm.id); datosNuevos = !misma; }
    }
    const pareceNuevo = !esCorreccion && (datosNuevos || ['cancelarSus', 'reactivarSus', 'editarMov', 'secreto'].includes(intencionPrevia) || (intencionPrevia && intencionPrevia !== 'preguntar' && a.monto != null) || L.RE_CONSULTA.test(a.tv) || /^(cuanto|cuantos|cuanta|cuando|que|cual|cuales|como|dime|muestrame|resumen|ayuda|borra|deshaz|deshacer|hola|buenas)\b/.test(t0));

    // 1) ¿Es una corrección de la tarjeta que está esperando confirmación?
    if (activa && tarjetas.get(activa)?.estado === 'pendiente' && !pareceNuevo) {
      const b = tarjetas.get(activa);
      const r = corregir(b, original);
      if (r?.accion === 'confirmar') return confirmar(b.id);
      if (r?.accion === 'cancelar') return cancelar(b.id);
      if (r?.accion === 'cambio') { completar(b); return [{ ...vistaTarjeta(b), mover: true }]; }
    }
    // 2) ¿Respuesta a una pregunta mía?
    if (espera && !pareceNuevo) { const r = espera.manejar(original); if (r) return r; }
    espera = null;

    if (/^(ayuda|que puedo (decir|hacer|escribir)|comandos|como funciona|ejemplos)\b/.test(t0)) return ayuda();
    if (/\b(deshace|deshacer|deshaz)\b|\b(borra|borrar|elimina|eliminar|quita|quitar)\s+(el\s+|lo\s+|la\s+)?(ultimo|ultima)\b|\bme equivoque\b/.test(t0)) {
      const ult = D.movimientos(db()).filter((m) => !m.auto).sort((x, y) => (y.u || 0) - (x.u || 0))[0];
      if (!ult) return [bot('No hay movimientos para borrar.')];
      return [nuevaTarjeta({ tipo: 'borrar', movimiento: ult.id })];
    }
    if (/^(hola|buenas|buenos dias|buen dia|buenas tardes|buenas noches|que onda|hey|que tal|que hay)\b/.test(t0) && a.monto == null) return [bot(`¡Hola${db().ajustes.nombre ? ' ' + db().ajustes.nombre : ''}! 👋`), ...resumen()];
    if (/^(resumen|como voy|como vamos|estado|como estoy)\b/.test(t0)) return resumen();

    // 3) ¿Puedo gastar…?
    const registrable = ['pagoTarjeta', 'transferencia', 'retiro', 'deposito', 'meterAhorro', 'sacarAhorro', 'abono', 'meta', 'meta-sacar', 'fijo', 'suscripcion', 'datosTarjeta'].includes(intencionPrevia);
    if (L.RE_CONSULTA.test(a.tv) && !registrable && !/^(cuanto|cuando)\b/.test(t0)) return consulta(a);
    // 4) Preguntas
    const esPregunta = /^(cuanto|cuantos|cuanta|cuando|que|cual|cuales|como|dime|muestrame|ensename|saldo de|en que|donde|ver|mis bancos|mis cuentas|mis ahorros|mis deudas|mis tarjetas|todos mis)\b/.test(t0) || (/\?\s*$/.test(String(original).trim()) && a.monto == null);
    if (esPregunta) return preguntas(t0);

    // 5) Entender y armar la tarjeta para confirmar
    const intencion = intencionPrevia;
    if (intencion === 'consulta') return consulta(a);
    if (intencion === 'preguntar' || (!intencion && a.monto != null)) {
      return [bot(`¿Qué es "${original}"?`, { chips: [
        chip('Un gasto', () => [nuevaTarjeta({ tipo: 'gasto', monto: a.monto, palabras: a.palabras, fecha: a.fecha })]),
        chip('Un ingreso', () => [nuevaTarjeta({ tipo: 'ingreso', monto: a.monto, palabras: a.palabras, fecha: a.fecha })]),
        chip('Lo que tengo en una cuenta', () => [nuevaTarjeta({ tipo: 'saldo', monto: a.monto, cuenta: (() => { const p = cuentaMencionada(t0); return p ? valorPago(p) : undefined; })() })]),
        chip('Una suscripción', () => [nuevaTarjeta({ tipo: 'suscripcion', monto: a.monto, palabras: a.palabras })]),
      ] })];
    }
    if (!intencion) {
      if (buscarSuscripcion(t0)) return [infoSuscripcion(buscarSuscripcion(t0))];
      return [bot([`No entendí "${original}".`, 'Prueba con algo como "gasté 120 en tacos", "gané 500" o "tengo 1,500 en BBVA".'], { chips: [chip('Ver ejemplos', () => ayuda())] })];
    }
    const datos = construir(intencion, a);
    if (datos?.secreto) return [bot(['🔑 Por seguridad, los NIP y claves no se escriben en el chat.', 'Se guardan en **Claves y NIPs** (cifrados, con tu huella o contraseña para verlos, y funcionan sin internet).'], { boton: { ir: 'claves', texto: '🔑 Abrir Claves y NIPs' } })];
    if (datos?.sinMov) return [bot('No encontré un movimiento para cambiar. Búscalo en Historial y tócalo.', { boton: { ir: 'movimientos', texto: '📒 Abrir Historial' } })];
    if (datos && /\b(dolares|dolar|usd|dls|dlls)\b/.test(t0) && datos.monto) { datos.enDolares = datos.monto; datos.monto = null; }
    if (datos?.noExiste) return [bot(`No tienes ${datos.noExiste} guardada en tus suscripciones, así que no hay nada que cancelar.`)];
    if (!datos) return [bot(`No entendí "${original}".`, { chips: [chip('Ver ejemplos', () => ayuda())] })];
    return [nuevaTarjeta(datos)];
  }

  function tocar(id, valor) {
    const fn = manejadores[id];
    if (!fn) return [bot('Ese botón ya no está disponible. Escríbelo de nuevo, por favor.')];
    return (valor !== undefined ? fn(valor) : fn()) || [];
  }
  function saludo() {
    const d = db(); const h = hoy(); const hora = new Date().getHours();
    const lineas = [`${hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches'}${d.ajustes.nombre ? ', ' + d.ajustes.nombre : ''} 👋 ¿Qué gastaste o ganaste hoy?`];
    for (const e of D.proximosEventos(d, h, Number(d.ajustes.avisosDiasAntes) || 3).slice(0, 4)) lineas.push(`📅 ${cap(D.fechaBonita(e.fecha, h))}: ${e.texto}${e.monto ? ` — ten listos ${D.dinero(e.monto)}` : ''}`);
    return [bot(lineas, { chips: [chip('¿Cuánto llevo en microgastos?', () => procesar('cuanto llevo en microgastos')), chip('Resumen del mes', () => resumen()), chip('Próximos pagos', () => procesar('que pagos tengo')), chip('Ejemplos de lo que entiendo', () => ayuda())] })];
  }
  function avisoAutomaticos(hechos) { return hechos.length ? [bot(hechos.map((x) => `🔔 ${x}`))] : []; }

  // Tarjeta vacía de cualquier tipo (para el botón "+ Movimiento" de la app)
  function nuevo(tipo, datos = {}) {
    const efectivo = pagosPosibles().find((p) => p.efectivo);
    const ahorro = pagosPosibles().find((p) => p.ahorro) || { tipo: 'cuenta', nuevo: true, nombre: 'Mis ahorros', tipoCuenta: 'ahorro', banco: 'Mis ahorros' };
    const mapa = {
      retiro: { tipo: 'transferencia', destino: efectivo ? valorPago(efectivo) : undefined },
      meterAhorro: { tipo: 'transferencia', destino: valorPago(ahorro) },
      sacarAhorro: { tipo: 'transferencia', origen: valorPago(ahorro), destino: pagoPredeterminado() },
      sacarMeta: { tipo: 'meta', operacionMeta: 'sacar' },
    };
    return nuevaTarjeta({ ...(mapa[tipo] || { tipo }), desdeMenu: true, ...datos });
  }
  return { procesar, tocar, saludo, avisoAutomaticos, campo, poner, ponerTexto, confirmar, cancelar, reabrir, deshacer, nuevo,
    get esperando() { return !!espera; }, get activa() { return activa; } };
}
