// Economua — pantallas (Resumen, Movimientos, Pagos, Más y cada apartado).
import * as D from './datos.js';
import * as C from './cripto.js';
import * as S from './sync.js';
import { esc, m, aviso, editorHTML, leerEditor, numeroValido } from './ui.js';
import { ic } from './iconos.js';

export const NAV = {
  // Cel: botones redondos de arriba
  circulos: [['chat', 'Chat'], ['inicio', 'Inicio'], ['bancos', 'Bancos'], ['movimientos', 'Gastos'], ['pagos', 'Pagos'], ['resumen', 'Resumen'], ['claves', 'NIPs'], ['mas', 'Más']],
  // PC: menú de la izquierda, por grupos
  grupos: [
    [null, [['inicio', 'Inicio'], ['bancos', 'Bancos y créditos'], ['movimientos', 'Gastos e ingresos'], ['pagos', 'Pagos y fechas'], ['resumen', 'Resumen del mes'], ['chat', 'Chat']]],
    ['Cada mes', [['suscripciones', 'Suscripciones'], ['fijos', 'Gastos fijos'], ['msi', 'Meses sin intereses']]],
    ['Mis cosas', [['prestamos', 'Préstamos'], ['negocios', 'Negocios'], ['metas', 'Metas'], ['claves', 'Claves y NIPs']]],
    ['Ajustes', [['categorias', 'Categorías'], ['fuentes', 'Fuentes de ingreso'], ['ajustes', 'Ajustes'], ['conexion', 'Conexión y seguridad']]],
  ],
};
export const TITULOS = { inicio: 'Inicio', chat: 'Chat', bancos: 'Bancos y créditos', resumen: 'Resumen del mes', movimientos: 'Gastos e ingresos', pagos: 'Pagos y fechas', mas: 'Más', cuentas: 'Cuentas', tarjetas: 'Tarjetas de crédito', msi: 'Meses sin intereses',
  suscripciones: 'Suscripciones', fijos: 'Gastos fijos', negocios: 'Negocios', prestamos: 'Préstamos', metas: 'Metas y apartados', categorias: 'Categorías', fuentes: 'Fuentes de ingreso', ajustes: 'Ajustes', conexion: 'Conexión y seguridad', claves: 'Claves y NIPs' };
export const SUBTITULOS = { bancos: 'Cuánto tienes y debes en cada banco, y qué lo movió', movimientos: 'Toca cualquiera para cambiarlo o borrarlo', pagos: 'Lo que viene: cortes, pagos, renovaciones', claves: 'Cifradas. Se ven con tu huella o contraseña',
  suscripciones: 'Lo que se cobra solo cada mes o año', fijos: 'Renta, luz, internet… lo de cada mes', msi: 'Cuánto pagas al mes y cuántos meses faltan', prestamos: 'Quién te debe y a quién le debes', negocios: 'Lo que podrías ganar', metas: 'Lo que estás juntando',
  categorias: 'Y las palabras que entiende el chat', fuentes: 'De dónde te llega dinero', ajustes: 'Microgastos, avisos y tu nombre', conexion: 'Drive, contraseña, notificaciones y actualizaciones', mas: 'Todo lo demás' };
// Pantallas con botón "+ Movimiento" arriba
export const CON_MOVIMIENTO = ['inicio', 'bancos', 'movimientos'];

const TIPOS_CUENTA = [['banco', 'Dinero disponible (cuenta de banco)'], ['digital', 'Dinero disponible (cartera digital: Mercado Pago, PayPal…)'], ['ahorro', 'Ahorro / inversión (no cuenta como dinero libre)'], ['efectivo', 'Efectivo']];
const ESTADOS_NEGOCIO = [['idea', 'Idea'], ['proceso', 'En proceso'], ['cobrado', 'Cobrado'], ['descartado', 'Descartado']];
const ESTADOS_SUS = [['activa', 'Activa'], ['cancelada', 'Cancelada (ya no se renueva)'], ['terminada', 'Terminada (guardada para reactivar)']];

export function crearPantallas(app) {
  const E = app.estado;
  const db = () => E.db;
  const hoy = () => D.hoyISO();
  const cap1 = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

  // ───────── Ayudantes ─────────
  const opcionesCuentas = (vacio) => [...(vacio ? [['', vacio]] : []), ...D.lista(db(), 'cuentas').map((c) => [c.id, c.nombre])];
  const opcionesTarjetas = () => D.lista(db(), 'tarjetas').map((t) => [t.id, t.nombre]);
  const opcionesPago = () => [...D.lista(db(), 'cuentas').map((c) => [`cuenta:${c.id}`, `🏦 ${c.nombre}`]), ...D.lista(db(), 'tarjetas').map((t) => [`tarjeta:${t.id}`, `💳 ${t.nombre}`])];
  const opcionesCategorias = () => D.lista(db(), 'categorias').sort((a, b) => a.nombre.localeCompare(b.nombre)).map((c) => [c.id, `${c.emoji || ''} ${c.nombre}`]);
  const opcionesFuentes = () => D.lista(db(), 'fuentes').map((f) => [f.id, f.nombre]);
  const pagoValor = (tipo, id) => (id ? `${tipo || 'cuenta'}:${id}` : '');
  const pagoLeer = (v) => { const [tipo, ...r] = String(v || '').split(':'); return { tipo: tipo || 'cuenta', id: r.join(':') || null }; };
  const fila = ({ emo, titulo, sub, cant, cantSub, clase = '', acc = 'editar', id }) => `<div class="fila tocable" data-acc="${acc}" data-id="${esc(id)}" role="button" tabindex="0">
    <div class="emo">${emo || '•'}</div><div class="txt"><b>${esc(titulo)}</b>${sub ? `<span>${sub}</span>` : ''}</div>
    ${cant !== undefined ? `<div class="cant ${clase}">${cant}${cantSub ? `<small>${cantSub}</small>` : ''}</div>` : ''}<span class="t-lapiz">${acc === 'cancelar' ? '▴' : '✏️'}</span></div>`;
  const botonesEditor = (col, id, nombre, extra = '') => `<div class="botones">
    <button class="btn prim" data-acc="guardar" data-col="${col}" data-id="${esc(id)}">${id === 'nuevo' ? `Agregar ${nombre}` : 'Guardar cambios'}</button>
    <button class="btn" data-acc="cancelar">Cancelar</button>
    ${extra}
    ${id !== 'nuevo' ? `<button class="btn peligro" data-acc="borrar" data-col="${col}" data-id="${esc(id)}">Borrar ${nombre}</button>` : ''}</div>`;

  // ───────── Configuración de cada apartado (listas editables) ─────────
  const COL = {
    cuentas: {
      nombre: 'cuenta', texto: 'Bancos, efectivo y carteras digitales. El saldo se calcula solo con tus movimientos.',
      campos: (r) => [
        { k: 'nombre', label: 'Nombre (como la vas a llamar en el chat)', tipo: 'texto' },
        { k: 'tipo', label: 'Tipo', tipo: 'select', opciones: TIPOS_CUENTA },
        { k: 'banco', label: 'Banco (para agruparla en Bancos)', tipo: 'texto', ayuda: 'Ej. BBVA. Si lo dejas vacío se usa el nombre.' },
        r.id ? { k: 'saldoActual', label: 'Saldo actual', tipo: 'dinero', ayuda: 'Si no coincide con tu banco, escribe el saldo real y se corrige.' } : { k: 'saldoActual', label: 'Cuánto tienes ahora', tipo: 'dinero' },
      ],
      valores: (r) => ({ ...r, saldoActual: r.id ? Math.round(D.saldoCuenta(db(), r.id) * 100) / 100 : '' }),
      aplicar: (r, v) => {
        if (!v.nombre) return 'Ponle un nombre.';
        const actual = r.id && db().col.cuentas[r.id] && !db().col.cuentas[r.id].del ? D.saldoCuenta(db(), r.id) : 0;
        const ini = Number(r.saldoInicial) || 0;
        r.nombre = v.nombre; r.tipo = v.tipo; r.banco = v.banco || '';
        if (numeroValido(v.saldoActual)) { if (r.id && Math.abs(v.saldoActual - actual) > 0.005) r._ajuste = v.saldoActual; else if (!r.id) r.saldoInicial = v.saldoActual; } else if (!r.id) r.saldoInicial = 0;
        void ini;
      },
      fila: (r) => ({ emo: r.tipo === 'efectivo' ? '💵' : r.tipo === 'digital' ? '📱' : r.tipo === 'ahorro' ? '🐷' : '🏦', titulo: r.nombre, sub: `${esc(D.bancoDe(r))} · ${r.tipo === 'ahorro' ? 'Ahorro' : r.tipo === 'efectivo' ? 'Efectivo' : 'Disponible'}`, cant: m(D.saldoCuenta(db(), r.id)) }),
      antesDeBorrar: (r) => (D.movimientos(db()).some((x) => x.cuenta === r.id || x.destino === r.id) ? 'Esta cuenta tiene movimientos. Si la borras, esos movimientos se quedan pero sin cuenta.' : null),
    },
    tarjetas: {
      nombre: 'tarjeta', texto: 'Te avisa la fecha de corte y cuánto pagar para no generar intereses.',
      campos: (r) => [
        { k: 'nombre', label: 'Nombre (ej. Nu, BBVA Azul)', tipo: 'texto' },
        { k: 'banco', label: 'Banco (para agruparla en Bancos)', tipo: 'texto', ayuda: 'Ej. Mercado Pago. Si lo dejas vacío se usa el nombre.' },
        { k: 'limite', label: 'Límite de crédito', tipo: 'dinero' },
        { k: 'diaCorte', label: 'Día de corte', tipo: 'dia' },
        { k: 'diaPago', label: 'Día límite de pago', tipo: 'dia' },
        { k: 'deudaActual', label: r.id ? 'Deuda actual' : 'Cuánto debes ahora', tipo: 'dinero', ayuda: r.id ? 'Si no coincide con tu banco, escribe la deuda real y se corrige.' : '' },
        { k: 'tasa', label: 'Tasa de interés anual % (opcional)', tipo: 'numero' },
      ],
      valores: (r) => ({ ...r, deudaActual: r.id ? Math.round(D.deudaTarjeta(db(), r.id) * 100) / 100 : '' }),
      aplicar: (r, v) => {
        if (!v.nombre) return 'Ponle un nombre.';
        if (!(v.diaCorte >= 1 && v.diaCorte <= 31) || !(v.diaPago >= 1 && v.diaPago <= 31)) return 'El día de corte y el de pago deben ser del 1 al 31.';
        const actual = r.id && db().col.tarjetas[r.id] && !db().col.tarjetas[r.id].del ? D.deudaTarjeta(db(), r.id) : 0;
        const ini = Number(r.deudaInicial) || 0;
        delete r.diasSinConfirmar;
        Object.assign(r, { nombre: v.nombre, banco: v.banco || '', limite: v.limite, diaCorte: v.diaCorte, diaPago: v.diaPago, tasa: v.tasa });
        if (numeroValido(v.deudaActual)) { if (r.id && Math.abs(v.deudaActual - actual) > 0.005) r._ajuste = v.deudaActual; else if (!r.id) r.deudaInicial = v.deudaActual; } else if (!r.id) r.deudaInicial = 0;
        void ini;
      },
      fila: (r) => ({ emo: '💳', titulo: r.nombre, sub: `Corte día ${r.diaCorte} · Pago día ${r.diaPago} · Sin intereses: ${m(D.pagoSinIntereses(db(), r.id, hoy()))}`, cant: m(D.deudaTarjeta(db(), r.id)), cantSub: r.limite ? `de ${m(r.limite)}` : '' }),
    },
    msi: {
      nombre: 'compra a meses', texto: 'Compras a meses sin intereses: cuánto pagas al mes y cuántos meses faltan.',
      campos: () => [
        { k: 'descripcion', label: '¿Qué compraste?', tipo: 'texto' },
        { k: 'tarjeta', label: 'Tarjeta', tipo: 'select', opciones: opcionesTarjetas() },
        { k: 'total', label: 'Precio total', tipo: 'dinero' },
        { k: 'meses', label: 'Meses', tipo: 'select', opciones: [3, 6, 9, 12, 13, 15, 18, 24, 36, 48].map((n) => [n, `${n} meses`]) },
        { k: 'fecha', label: 'Fecha de compra', tipo: 'fecha' },
        { k: 'categoria', label: 'Categoría', tipo: 'select', opciones: opcionesCategorias() },
      ],
      nuevo: () => ({ fecha: hoy(), meses: 3, categoria: 'tecnologia' }),
      aplicar: (r, v) => {
        if (!v.tarjeta) return 'Primero agrega una tarjeta de crédito.';
        if (!numeroValido(v.total) || v.total <= 0) return 'Escribe el precio total.';
        if (!v.fecha) return 'Pon la fecha de compra.';
        Object.assign(r, { descripcion: v.descripcion || 'Compra a meses', tarjeta: v.tarjeta, total: v.total, meses: Number(v.meses), fecha: v.fecha, categoria: v.categoria });
      },
      fila: (r) => { const e = D.msiEstado(db(), r, hoy()); return { emo: '🗓️', titulo: r.descripcion, sub: `${esc(D.obtener(db(), 'tarjetas', r.tarjeta)?.nombre || 'Tarjeta')} · ${e.terminado ? 'Terminado' : `faltan ${e.restantes} de ${r.meses}`}`, cant: m(e.mensualidad), cantSub: 'al mes' }; },
      orden: (a, b) => (b.fecha || '').localeCompare(a.fecha || ''),
    },
    suscripciones: {
      nombre: 'suscripción', texto: 'Cuándo se renueva o termina cada una, cuánto pagas y si la cancelaste. Las terminadas se guardan para reactivarlas.',
      campos: () => [
        { k: 'nombre', label: 'Nombre', tipo: 'texto' },
        { k: 'monto', label: 'Precio', tipo: 'dinero' },
        { k: 'frecuencia', label: '¿Cada cuándo?', tipo: 'select', opciones: Object.entries(D.FRECUENCIAS) },
        { k: 'inicio', label: 'Día que empezó', tipo: 'fecha' },
        { k: 'proxima', label: 'Se renueva / termina el', tipo: 'fecha', ayuda: 'Si lo dejas vacío se calcula con el día que empezó.' },
        { k: 'estado', label: 'Estado', tipo: 'select', opciones: ESTADOS_SUS },
        { k: 'pago', label: 'Se paga con', tipo: 'select', opciones: opcionesPago() },
      ],
      nuevo: () => ({ frecuencia: 'mensual', inicio: hoy(), estado: 'activa' }),
      valores: (r) => ({ ...r, pago: pagoValor(r.pagaTipo, r.pagaCon) }),
      aplicar: (r, v) => {
        if (!v.nombre) return 'Ponle un nombre.';
        if (!numeroValido(v.monto)) return 'Escribe el precio.';
        if (!v.inicio) return 'Pon el día que empezó.';
        const p = pagoLeer(v.pago);
        const proxima = v.proxima || D.siguientePeriodo(v.inicio, v.frecuencia, Number(v.inicio.slice(8, 10)));
        Object.assign(r, { nombre: v.nombre, monto: v.monto, frecuencia: v.frecuencia, inicio: v.inicio, proxima, estado: v.estado, renueva: v.estado === 'activa', pagaCon: p.id, pagaTipo: p.tipo });
      },
      fila: (r) => { const e = D.estadoSuscripcion(r, hoy()); return { emo: '🔁', titulo: r.nombre, sub: `<span class="etiqueta ${e.clase}">${esc(e.texto)}</span>`, cant: m(r.monto), cantSub: esc(D.FRECUENCIAS[r.frecuencia] || '') }; },
      orden: (a, b) => (a.estado === 'terminada') - (b.estado === 'terminada') || (a.proxima || '').localeCompare(b.proxima || ''),
      extra: (r) => r.id === 'nuevo' ? '' : `${r.estado === 'activa' ? `<button class="btn" data-acc="sus-cancelar" data-id="${r.id}">Ya la cancelé (que no se renueve)</button>` : `<button class="btn" data-acc="sus-reactivar" data-id="${r.id}">Reactivar desde hoy</button>`}
        <button class="btn" data-acc="sus-pago" data-id="${r.id}">Registrar un pago hoy</button>`,
      despues: (r, nuevo) => { if (nuevo && r.inicio <= hoy()) { D.pagoDeSuscripcion(db(), r, r.inicio, false); D.procesarAutomaticos(db(), hoy()); return 'Guardé la suscripción y su primer pago.'; } return null; },
    },
    fijos: {
      nombre: 'gasto fijo', texto: 'Renta, luz, internet… Se registran solos el día que toca (lo puedes apagar si el monto cambia cada mes).',
      campos: () => [
        { k: 'nombre', label: 'Nombre', tipo: 'texto' },
        { k: 'monto', label: 'Monto', tipo: 'dinero' },
        { k: 'dia', label: 'Día del mes que se paga', tipo: 'dia' },
        { k: 'categoria', label: 'Categoría', tipo: 'select', opciones: opcionesCategorias() },
        { k: 'pago', label: 'Se paga con', tipo: 'select', opciones: opcionesPago() },
        { k: 'auto', label: 'Registrarlo solo cada mes', tipo: 'bool' },
      ],
      nuevo: () => ({ categoria: 'hogar', auto: true, dia: 1 }),
      valores: (r) => ({ ...r, pago: pagoValor(r.pagaTipo, r.pagaCon) }),
      aplicar: (r, v) => {
        if (!v.nombre) return 'Ponle un nombre.';
        if (!numeroValido(v.monto)) return 'Escribe el monto.';
        if (!(v.dia >= 1 && v.dia <= 31)) return 'El día debe ser del 1 al 31.';
        const p = pagoLeer(v.pago);
        if (!r.id) r.desde = D.fechaConDia(...hoy().split('-').slice(0, 2).map(Number), Number(v.dia)) >= hoy() ? hoy() : D.sumarDias(hoy(), 1);
        Object.assign(r, { nombre: v.nombre, monto: v.monto, dia: v.dia, categoria: v.categoria, pagaCon: p.id, pagaTipo: p.tipo, auto: v.auto });
      },
      fila: (r) => { const pagado = D.fijoPagadoEsteMes(db(), r, hoy()); return { emo: D.categoria(db(), r.categoria).emoji, titulo: r.nombre, sub: `Día ${r.dia} · <span class="etiqueta ${pagado ? 'verde' : 'amarillo'}">${pagado ? 'Pagado este mes' : 'Pendiente este mes'}</span>${r.auto === false ? ' · se marca a mano' : ''}`, cant: m(r.monto) }; },
      extra: (r) => r.id !== 'nuevo' && !D.fijoPagadoEsteMes(db(), r, hoy()) ? `<button class="btn" data-acc="fijo-pagado" data-id="${r.id}">Marcar pagado este mes</button>` : '',
    },
    negocios: {
      nombre: 'negocio', texto: 'Lo que podrías ganar. No cuenta como dinero real hasta que lo cobras.',
      campos: () => [
        { k: 'nombre', label: 'Negocio', tipo: 'texto' },
        { k: 'ganancia', label: 'Lo que podría ganar', tipo: 'dinero' },
        { k: 'costo', label: 'Lo que me cuesta', tipo: 'dinero' },
        { k: 'estado', label: 'Estado', tipo: 'select', opciones: ESTADOS_NEGOCIO },
        { k: 'fechaEstimada', label: 'Fecha estimada de cobro', tipo: 'fecha' },
        { k: 'notas', label: 'Notas', tipo: 'area' },
      ],
      nuevo: () => ({ estado: 'idea' }),
      aplicar: (r, v) => { if (!v.nombre) return 'Ponle un nombre.'; Object.assign(r, v); },
      fila: (r) => ({ emo: '📈', titulo: r.nombre, sub: `<span class="etiqueta ${r.estado === 'cobrado' ? 'verde' : r.estado === 'descartado' ? 'gris' : 'amarillo'}">${esc(ESTADOS_NEGOCIO.find((x) => x[0] === r.estado)?.[1] || '')}</span>${r.fechaEstimada ? ' · ' + esc(D.fechaBonita(r.fechaEstimada, hoy())) : ''}`, cant: m((Number(r.ganancia) || 0) - (Number(r.costo) || 0)), cantSub: 'ganancia neta' }),
      orden: (a, b) => ['proceso', 'idea', 'cobrado', 'descartado'].indexOf(a.estado) - ['proceso', 'idea', 'cobrado', 'descartado'].indexOf(b.estado),
      extra: (r) => r.id !== 'nuevo' && r.estado !== 'cobrado' ? `<button class="btn" data-acc="neg-cobrar" data-id="${r.id}">Ya cobré: pasarlo a ingreso</button>` : '',
    },
    prestamos: {
      nombre: 'préstamo', texto: 'Quién te debe y a quién le debes.',
      campos: () => [
        { k: 'persona', label: 'Persona', tipo: 'texto' },
        { k: 'direccion', label: '¿Quién debe?', tipo: 'select', opciones: [['meDeben', 'Me debe a mí'], ['debo', 'Yo le debo']] },
        { k: 'monto', label: 'Monto', tipo: 'dinero' },
        { k: 'fecha', label: 'Fecha', tipo: 'fecha' },
        { k: 'cuenta', label: 'Cuenta donde salió o entró el dinero', tipo: 'select', opciones: opcionesCuentas('Solo anotar (no movió mis cuentas)') },
        { k: 'notas', label: 'Notas', tipo: 'area' },
      ],
      nuevo: () => ({ direccion: 'meDeben', fecha: hoy(), abonos: [] }),
      aplicar: (r, v) => { if (!v.persona) return 'Escribe el nombre de la persona.'; if (!numeroValido(v.monto)) return 'Escribe el monto.'; Object.assign(r, v, { cuenta: v.cuenta || null, abonos: r.abonos || [] }); },
      fila: (r) => { const s = D.prestamoSaldo(r); return { emo: '🤝', titulo: r.persona, sub: `${r.direccion === 'meDeben' ? 'Te debe' : 'Le debes'}${(r.abonos || []).length ? ` · ${r.abonos.length} abono(s)` : ''}${s <= 0 ? ' · <span class="etiqueta verde">Saldado</span>' : ''}`, cant: m(Math.max(0, s)), clase: r.direccion === 'meDeben' ? 'mas' : '' }; },
      extra: (r) => r.id === 'nuevo' ? '' : `<div class="campo" style="margin-top:8px;width:100%"><label for="abono-${r.id}">Agregar abono</label><div style="display:flex;gap:8px"><input id="abono-${r.id}" inputmode="decimal" placeholder="$0" style="flex:1"><button class="btn" data-acc="prest-abono" data-id="${r.id}">Agregar abono</button></div>
        ${(r.abonos || []).length ? `<div class="ayuda">${r.abonos.map((a) => `${esc(D.fechaBonita(a.fecha, hoy()))}: ${m(a.monto)}`).join(' · ')}</div>` : ''}</div>`,
    },
    metas: {
      nombre: 'meta', texto: 'Dinero apartado para algo. Lo apartado no cuenta como dinero libre.',
      campos: () => [
        { k: 'nombre', label: 'Meta (ej. PC nueva)', tipo: 'texto' },
        { k: 'objetivo', label: 'Cuánto quiero juntar', tipo: 'dinero' },
        { k: 'ahorrado', label: 'Cuánto llevo apartado', tipo: 'dinero' },
        { k: 'fechaLimite', label: 'Para cuándo (opcional)', tipo: 'fecha' },
      ],
      nuevo: () => ({ ahorrado: 0 }),
      aplicar: (r, v) => { if (!v.nombre) return 'Ponle un nombre.'; Object.assign(r, v, { ahorrado: Number(v.ahorrado) || 0, objetivo: Number(v.objetivo) || 0 }); },
      fila: (r) => { const pct = r.objetivo ? Math.min(100, Math.round((Number(r.ahorrado) || 0) / r.objetivo * 100)) : 0; return { emo: '🎯', titulo: r.nombre, sub: `${r.objetivo ? `${pct}% de ${m(r.objetivo)}` : 'Sin cantidad objetivo'}${r.fechaLimite ? ' · para el ' + esc(D.fechaBonita(r.fechaLimite, hoy())) : ''}`, cant: m(r.ahorrado) }; },
      extra: (r) => r.id === 'nuevo' ? '' : `<div class="campo" style="margin-top:8px;width:100%"><label for="meta-${r.id}">Mover dinero</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="meta-${r.id}" inputmode="decimal" placeholder="$0" style="flex:1;min-width:100px"><button class="btn" data-acc="meta-apartar" data-id="${r.id}">Apartar</button><button class="btn" data-acc="meta-sacar" data-id="${r.id}">Sacar</button></div></div>`,
    },
    categorias: {
      nombre: 'categoría', texto: 'Las palabras sirven para que el chat ponga cada gasto en su categoría sin preguntarte.',
      campos: () => [
        { k: 'emoji', label: 'Emoji', tipo: 'texto' },
        { k: 'nombre', label: 'Nombre', tipo: 'texto' },
        { k: 'palabras', label: 'Palabras que la identifican (separadas por comas)', tipo: 'palabras', ancho: true },
      ],
      nuevo: () => ({ emoji: '🏷️', palabras: [] }),
      aplicar: (r, v) => { if (!v.nombre) return 'Ponle un nombre.'; Object.assign(r, v); },
      fila: (r) => ({ emo: esc(r.emoji || '🏷️'), titulo: r.nombre, sub: esc((r.palabras || []).slice(0, 8).join(', ')) || 'Sin palabras' }),
      orden: (a, b) => a.nombre.localeCompare(b.nombre),
      noBorrar: (r) => (r.id === 'otros' ? 'La categoría "Otros" no se puede borrar.' : null),
    },
    fuentes: {
      nombre: 'fuente', texto: 'De dónde viene tu dinero (Twitch, Kick, TikTok…). Las palabras ayudan al chat a reconocerla.',
      campos: () => [{ k: 'nombre', label: 'Nombre', tipo: 'texto' }, { k: 'palabras', label: 'Palabras que la identifican (separadas por comas)', tipo: 'palabras', ancho: true }],
      nuevo: () => ({ palabras: [] }),
      aplicar: (r, v) => { if (!v.nombre) return 'Ponle un nombre.'; Object.assign(r, v); },
      fila: (r) => ({ emo: '💰', titulo: r.nombre, sub: esc((r.palabras || []).join(', ')) || 'Sin palabras', cant: m(D.sumar(D.delMes(db(), D.mesDe(hoy()), 'ingreso').filter((x) => x.fuente === r.id))), cantSub: 'este mes' }),
      noBorrar: (r) => (r.id === 'otros-ing' ? 'Esta fuente no se puede borrar.' : null),
    },
  };

  function pantallaLista(col) {
    const cfg = COL[col]; const ab = E.abierto;
    let items = D.lista(db(), col);
    if (cfg.orden) items.sort(cfg.orden);
    const editor = (r, id) => {
      const vals = cfg.valores ? cfg.valores(r) : r;
      return `<div class="editor" data-editor="${col}">${editorHTML(cfg.campos(r), vals)}<p class="error" id="error-editor"></p>${botonesEditor(col, id, cfg.nombre, cfg.extra ? cfg.extra({ ...r, id }) : '')}</div>`;
    };
    let html = `<p class="nota" style="margin-top:0">${esc(cfg.texto)}</p>`;
    html += ab === 'nuevo' ? editor(cfg.nuevo ? cfg.nuevo() : {}, 'nuevo') : `<button class="btn-agregar" data-acc="nuevo">+ Agregar ${esc(cfg.nombre)}</button>`;
    html += `<div class="tarjeta" style="padding:6px 10px">${items.length ? items.map((r) => (ab === r.id ? fila({ ...cfg.fila(r), id: r.id, acc: 'cancelar' }) + editor(r, r.id) : fila({ ...cfg.fila(r), id: r.id }))).join('') : `<div class="vacio">Todavía no hay nada aquí.</div>`}</div>`;
    return html;
  }


  // ───────── Bancos y ahorros ─────────
  function pantallaBancos() {
    const d = db(); const ab = E.abierto; const mes = D.mesDe(hoy());
    const bs = D.bancos(d);
    const disp = D.saldoDisponible(d), aho = D.saldoAhorrado(d), deu = D.deudaTotalTarjetas(d);
    const editorAjuste = (tipo, r) => `<div class="editor" data-editor="ajuste"><h3 class="ed-tit">${tipo === 'tarjeta' ? `💳 ${esc(r.nombre)}` : `${r.tipo === 'ahorro' ? '🐷' : '💵'} ${esc(D.bancoDe(r))} · ${r.tipo === 'ahorro' ? 'Ahorro' : r.tipo === 'efectivo' ? 'Efectivo' : 'Disponible'}`}</h3>
        <p class="nota" style="margin-top:-6px">${tipo === 'tarjeta' ? `Ahora debes ${m(D.deudaTarjeta(d, r.id))}` : `Ahora tienes ${m(D.saldoCuenta(d, r.id))}`}. Escribe la cantidad y elige qué hacer. El cambio queda anotado en los movimientos.</p>
        <div class="campo"><label for="aj-monto">${tipo === 'tarjeta' ? 'Cantidad (lo que debes)' : 'Cantidad'}</label><input id="aj-monto" inputmode="decimal" placeholder="$0" autocomplete="off"></div>
        <p class="error" id="error-editor"></p>
        <div class="botones">
          <button class="btn prim" data-acc="banco-ajustar" data-modo="total" data-tipo="${tipo}" data-id="${r.id}">${tipo === 'tarjeta' ? 'Debo esto en total' : 'Tengo esto en total'}</button>
          <button class="btn" data-acc="banco-ajustar" data-modo="sumar" data-tipo="${tipo}" data-id="${r.id}">${tipo === 'tarjeta' ? 'Sumar a la deuda' : 'Sumar'}</button>
          <button class="btn" data-acc="banco-ajustar" data-modo="restar" data-tipo="${tipo}" data-id="${r.id}">${tipo === 'tarjeta' ? 'Restar (ya pagué)' : 'Restar'}</button>
          <button class="btn" data-acc="cancelar">Cancelar</button>
          <button class="btn chico" data-acc="banco-opciones" data-tipo="${tipo}" data-id="${r.id}">Más opciones (nombre, tipo, días…)</button>
        </div>
        ${tipo === 'tarjeta' ? `<div class="campos" style="margin-top:12px">${editorHTML([
          { k: 'limite', label: 'Límite (lo máximo que te prestan)', tipo: 'dinero' }, { k: 'diaCorte', label: 'Día de corte (1 a 31)', tipo: 'dia' }, { k: 'diaPago', label: 'Día límite de pago (1 a 31)', tipo: 'dia' },
        ], { limite: r.limite || '', diaCorte: r.diasSinConfirmar ? '' : r.diaCorte, diaPago: r.diasSinConfirmar ? '' : r.diaPago }, 'tj')}</div>
        <div class="botones"><button class="btn" data-acc="tarjeta-datos" data-id="${r.id}">Guardar límite y días</button></div>` : ''}</div>`;
    const filaCuenta = (c, g) => {
      const id = `aj:${c.id}`;
      const etiqueta = c.tipo === 'ahorro' ? '🐷 Ahorro' : c.tipo === 'efectivo' ? '💵 Efectivo' : '💵 Disponible';
      const varias = g.cuentas.filter((x) => (x.tipo === 'ahorro') === (c.tipo === 'ahorro')).length > 1;
      return `<div class="fila tocable" data-acc="${ab === id ? 'cancelar' : 'banco-editar'}" data-id="${id}" role="button" tabindex="0"><div class="txt"><b>${etiqueta}${varias ? ` · ${esc(c.nombre)}` : ''}</b><span>Toca para corregir la cantidad</span></div><div class="cant">${m(c.saldo)}</div><span class="t-lapiz">✏️</span></div>${ab === id ? editorAjuste('cuenta', c) : ''}`;
    };
    const filaTarjeta = (t) => {
      const id = `aj:${t.id}`;
      const disp = t.limite ? Number(t.limite) - t.deuda : null;
      return `<div class="fila tocable" data-acc="${ab === id ? 'cancelar' : 'banco-editar'}" data-id="${id}" role="button" tabindex="0"><div class="txt"><b>💳 Crédito${t.nombre && t.nombre !== D.bancoDe(t) && t.nombre !== `${D.bancoDe(t)} Crédito` ? ` · ${esc(t.nombre)}` : ''}</b>
        <span>Debes ${m(t.deuda)}${t.limite ? ` de ${m(t.limite)}` : ''} · ${t.diasSinConfirmar ? '⚠️ falta día de corte y de pago' : `corte día ${t.diaCorte}, pago día ${t.diaPago}`}</span></div>
        <div class="cant">${disp != null ? `${m(disp)}<small>puedes usar</small>` : `${m(t.deuda)}<small>debes</small>`}</div><span class="t-lapiz">✏️</span></div>${ab === id ? editorAjuste('tarjeta', t) : ''}`;
    };
    const sel = E.bancoSel && (E.bancoSel === '_creditos' || bs.some((g) => g.nombre === E.bancoSel)) ? E.bancoSel : 'todos';
    const tarjetas = D.lista(d, 'tarjetas');
    let html = `<div class="pestanas">
      <button class="${sel === 'todos' ? 'on' : ''}" data-acc="ver-banco" data-banco="todos">Todos</button>
      ${bs.map((g) => `<button class="${sel === g.nombre ? 'on' : ''}" data-acc="ver-banco" data-banco="${esc(g.nombre)}">${esc(g.nombre)}</button>`).join('')}
      ${tarjetas.length ? `<button class="${sel === '_creditos' ? 'on' : ''}" data-acc="ver-banco" data-banco="_creditos">💳 Créditos <small>${tarjetas.length}</small></button>` : ''}</div>`;
    if (ab === 'nuevo-banco') {
      html += `<div class="editor" data-editor="banco-nuevo"><h3 class="ed-tit">Agregar banco</h3>${editorHTML([
        { k: 'nombre', label: 'Nombre del banco (ej. BBVA, Mercado Pago, Nu)', tipo: 'texto', ancho: true },
        { k: 'disponible', label: '💵 Dinero disponible', tipo: 'dinero' },
        { k: 'ahorro', label: '🐷 Ahorrado (vacío si no tienes)', tipo: 'dinero' },
        { k: 'deuda', label: '💳 Debo de crédito (vacío si no tienes)', tipo: 'dinero' },
        { k: 'limite', label: 'Límite de crédito (opcional)', tipo: 'dinero' },
      ], {}, 'nb')}<p class="error" id="error-editor"></p>
      <div class="botones"><button class="btn prim" data-acc="banco-crear">Agregar banco</button><button class="btn" data-acc="cancelar">Cancelar</button></div>
      <p class="nota">Si tiene crédito, después pon su día de corte y de pago.</p></div>`;
    }
    // ── Todos ──
    if (sel === 'todos') {
      if (!bs.length) return html + `<div class="tarjeta vacio">Todavía no tienes bancos.<br>Agrégalo aquí o escríbelo en el chat: "tengo 1,000 en Mercado Pago".<div class="botones" style="justify-content:center"><button class="btn prim" data-acc="banco-nuevo">${ic('mas1')} Agregar banco</button></div></div>`;
      html += `<div class="botones" style="margin:0 0 14px"><button class="btn" data-acc="mover">${ic('sync')} Pasar dinero o pagar un crédito</button></div>`;
      html += `<div class="bancos-grid">${bs.map((g) => tarjetaBanco(g, mes)).join('')}</div>`;
      html += `<button class="btn-agregar" data-acc="banco-nuevo">${ic('mas1')} Agregar banco</button>`;
      return html + '<p class="nota">Toca un banco para ver sus movimientos uno por uno, corregir cantidades o guardar su NIP.</p>';
    }
    // ── Créditos ──
    if (sel === '_creditos') {
      html += `<div class="tarjeta"><h2>💳 Mis créditos</h2>${tarjetas.map((t) => {
        const deuda = D.deudaTarjeta(d, t.id); const libreT = D.creditoDisponible(d, t.id); const id = `aj:${t.id}`;
        return `<div class="fila tocable" data-acc="banco-editar" data-id="${id}" role="button" tabindex="0"><div class="emo">💳</div><div class="txt"><b>${esc(t.nombre)}</b>
          <span>${t.diasSinConfirmar ? '⚠️ Falta día de corte y de pago' : `Corte día ${t.diaCorte} · Pago día ${t.diaPago} · Para no generar intereses: ${m(D.pagoSinIntereses(d, t.id, hoy()))}`}</span></div>
          <div class="cant">${m(deuda)}<small>debes${libreT != null ? ` · puedes usar ${m(libreT)}` : ''}</small></div><span class="t-lapiz">✏️</span></div>${ab === id ? editorAjuste('tarjeta', { ...t, deuda }) : ''}`;
      }).join('')}</div>`;
      return html;
    }
    // ── Un banco ──
    const g = bs.find((x) => x.nombre === sel);
    const ordenadas = [...g.cuentas].sort((a, b) => (a.tipo === 'ahorro') - (b.tipo === 'ahorro'));
    const tieneAhorro = g.cuentas.some((c) => c.tipo === 'ahorro'); const esEfectivo = g.nombre === 'Efectivo';
    html += `<div class="tarjeta banco"><div class="banco-cab"><h2>${esEfectivo ? '💵' : '🏦'} ${esc(g.nombre)}</h2><div class="banco-neto"><small>Total</small>${m(g.neto)}</div></div>
      <div class="partes">${ordenadas.map((c) => filaCuenta(c, g)).join('')}${g.tarjetas.map(filaTarjeta).join('')}</div>
      <div class="botones"><button class="btn chico prim" data-acc="mover" data-de="${esc((ordenadas.find((c) => c.tipo !== 'ahorro') || ordenadas[0] || {}).id || '')}">${ic('sync')} Pasar dinero a otra cuenta</button>${g.tarjetas.map((t) => `<button class="btn chico" data-acc="mover" data-de="${esc((D.cuentaDelMismoBanco(d, t.id) || ordenadas[0] || {}).id || '')}" data-a="tarjeta:${esc(t.id)}">${ic('tarjetas')} Pagar ${esc(t.nombre)}</button>`).join('')}</div>
      ${esEfectivo ? '' : `<div class="botones">${!tieneAhorro ? `<button class="btn chico" data-acc="banco-agregar" data-que="ahorro" data-banco="${esc(g.nombre)}">+ Ahorro en ${esc(g.nombre)}</button>` : ''}${!g.tarjetas.length ? `<button class="btn chico" data-acc="banco-agregar" data-que="credito" data-banco="${esc(g.nombre)}">+ Crédito en ${esc(g.nombre)}</button>` : ''}${!g.cuentas.some((c) => c.tipo !== 'ahorro') ? `<button class="btn chico" data-acc="banco-agregar" data-que="disponible" data-banco="${esc(g.nombre)}">+ Dinero disponible en ${esc(g.nombre)}</button>` : ''}</div>`}
    </div>`;
    // Historial: todo lo que movió este banco, con cuánto quedó después
    const partes = [...ordenadas.map((c) => ({ tipo: 'cuenta', r: c, et: c.tipo === 'ahorro' ? 'Ahorro' : c.tipo === 'efectivo' ? 'Efectivo' : 'Disponible' })), ...g.tarjetas.map((t) => ({ tipo: 'tarjeta', r: t, et: 'Crédito' }))];
    const varias = partes.length > 1;
    let filas = [];
    for (const pt of partes) {
      const hh = D.historial(d, pt.tipo, pt.r.id);
      for (const f of hh.filas) filas.push({ ...f, parte: pt });
      filas.push({ inicioDe: pt, saldo: hh.inicio, fecha: '' });
    }
    filas.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || ((b.mov?.u || 0) - (a.mov?.u || 0)));
    const total = filas.length; const limite = E.histTodo ? 1e9 : 40;
    html += `<div class="tarjeta hist"><h2>Movimientos de ${esc(g.nombre)} <small>${filas.filter((f) => !f.inicioDe).length} en total</small></h2>
      ${filas.slice(0, limite).map((f) => {
        if (f.inicioDe) return `<div class="fila inicio"><div class="emo">🏁</div><div class="txt"><b>Así empezó${varias ? ` (${f.inicioDe.et})` : ''}</b><span>Lo que tenía${f.inicioDe.tipo === 'tarjeta' ? ' de deuda' : ''} antes de lo que está anotado aquí</span></div><div class="cant">${m(f.saldo)}</div></div>`;
        const tarjeta = f.parte.tipo === 'tarjeta'; const sube = f.efecto > 0;
        const clase = tarjeta ? (sube ? 'ef-menos' : 'ef-mas') : (sube ? 'ef-mas' : 'ef-menos');
        const tocar = f.mov ? `tocable" data-acc="mov-editar" data-id="${esc(f.mov.id)}" role="button" tabindex="0` : '';
        return `<div class="fila ${tocar}"><div class="emo">${f.mov?.tipo === 'ajuste' ? '⚖️' : sube ? (tarjeta ? '🛒' : '⬆️') : (tarjeta ? '✅' : '⬇️')}</div>
          <div class="txt"><b>${esc(f.titulo)}</b><span>${esc(cap1(D.fechaBonita(f.fecha, hoy())))}${f.sub ? ` · ${esc(f.sub)}` : ''}${varias ? ` · ${esc(f.parte.et)}` : ''}</span></div>
          <div class="cant"><span class="${clase}">${f.efecto > 0 ? '+' : '−'}${m(Math.abs(f.efecto))}</span><small>${tarjeta ? 'debes' : 'quedó'} ${m(f.saldo)}</small></div>${f.mov ? '<span class="t-lapiz">✏️</span>' : ''}</div>`;
      }).join('')}
      ${total > limite ? `<div class="botones"><button class="btn chico" data-acc="hist-todo">Ver todo (${total})</button></div>` : ''}</div>`;
    return html;
  }

  // Cuadro con número que se abre y dice de dónde sale
  // Un movimiento chiquito que al tocarlo te lleva a cambiarlo o borrarlo
  function filaMovChica(x) {
    return `<button class="desg-mov" data-acc="ir-mov" data-id="${esc(x.id)}" data-fecha="${esc(x.fecha || '')}"><span>${esc(x.descripcion || 'Sin descripción')}<small>${esc(cap1(D.fechaBonita(x.fecha, hoy())))} · ${esc(D.nombrePago(db(), x))}</small></span><b>${m(x.monto)}</b><span class="desg-lapiz">✏️</span></button>`;
  }
  function cuadroDesglose(titulo, valorHtml, sub, filas, ir) {
    const total = filas.reduce((s2, f) => s2 + (Number(f[1]) || 0), 0);
    return `<details class="cuadro desglose"><summary><div class="et">${esc(titulo)} <span class="flecha">▾</span></div><div class="val">${valorHtml}</div><div class="sub">${sub}</div></summary>
      <div class="desg">${filas.length ? filas.map(([n, v, movs]) => movs?.length ? `<details class="desg-grupo"><summary class="desg-fila"><span>${n} <small>(${movs.length}) ▾</small></span><b>${m(v)}</b></summary>${movs.map(filaMovChica).join('')}</details>` : `<div class="desg-fila"><span>${n}</span><b class="${v < 0 ? 'menos-rojo' : ''}">${m(v)}</b></div>`).join('') + (filas.length > 1 ? `<div class="desg-fila total"><span>Total</span><b>${m(total)}</b></div>` : '') : '<div class="nota">Nada todavía.</div>'}
      ${ir ? `<button class="btn chico" data-ir="${ir}" style="margin-top:6px">${ir === "movimientos" ? "Ver todos en Gastos" : "Ver y cambiar"}</button>` : ''}</div></details>`;
  }

  // ───────── Resumen ─────────
  function pantallaResumen() {
    const d = db(); const h = hoy(); const mes = D.mesDe(h);
    const tengo = D.saldoTotal(d), deudas = D.deudaTotalTarjetas(d) + D.totalesPrestamos(d).debo, libre = D.dineroLibre(d, h);
    const ing = D.sumar(D.delMes(d, mes, 'ingreso')), gas = D.sumar(D.delMes(d, mes, 'gasto'));
    const micro = D.sumar(D.microDelMes(d, mes, h)), tope = D.topeMicro(d, h);
    const movsMes = (tipo) => D.delMes(d, mes, tipo).slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    const pctMicro = Math.min(100, Math.round(micro / Math.max(1, tope) * 100));
    const colorMicro = micro > tope ? 'var(--rojo)' : micro > tope * 0.8 ? 'var(--amarillo)' : 'var(--verde)';
    const textoMicro = micro > tope ? '🔴 Te pasaste del tope' : micro > tope * 0.8 ? '🟡 Cerca del tope' : '🟢 Vas bien';
    const cats = D.gastosPorCategoria(d, mes); const maxCat = Math.max(1, ...cats.map((c) => c[1]));
    const fuentes = D.ingresosPorFuente(d, mes); const maxF = Math.max(1, ...fuentes.map((c) => c[1]));
    const hist = D.historialMeses(d, 6, h); const maxH = Math.max(1, ...hist.flatMap((x) => [x.ingresos, x.gastos]));
    const negocios = D.lista(d, 'negocios').filter((n) => n.estado === 'idea' || n.estado === 'proceso');
    const proy = negocios.reduce((s, n) => s + (Number(n.ganancia) || 0) - (Number(n.costo) || 0), 0);
    const metas = D.lista(d, 'metas');
    const pr = D.totalesPrestamos(d);
    return `
      <p class="nota" style="margin-top:0">Toca cualquier número para ver de dónde sale.</p>
      <div class="cuadros desglosables">
        ${cuadroDesglose('Tengo', m(tengo), `Disponible ${m(D.saldoDisponible(d))} · Ahorrado ${m(D.saldoAhorrado(d))}`,
          D.lista(d, 'cuentas').map((c) => [`${c.tipo === 'ahorro' ? '🐷' : c.tipo === 'efectivo' ? '💵' : '🏦'} ${esc(c.nombre)}`, D.saldoCuenta(d, c.id)]), 'bancos')}
        ${cuadroDesglose('Debo', m(deudas), 'Créditos y préstamos',
          [...D.lista(d, 'tarjetas').map((t) => [`💳 ${esc(t.nombre)}`, D.deudaTarjeta(d, t.id)]), ...D.lista(d, 'prestamos').filter((p) => p.direccion === 'debo' && D.prestamoSaldo(p) > 0).map((p) => [`🤝 A ${esc(p.persona)}`, D.prestamoSaldo(p)])], 'bancos')}
        ${cuadroDesglose('Libre', `<span style="color:${libre < 0 ? 'var(--rojo)' : 'inherit'}">${m(libre)}</span>`, 'Lo que puedes gastar',
          [['💵 Dinero disponible', D.saldoDisponible(d)], ...D.porPagar(d, h).items.map((i) => [`− ${esc(i.nombre)} (${esc(cap1(D.fechaBonita(i.fecha, h)))})`, -i.monto]), ...D.lista(d, 'metas').filter((x) => Number(x.ahorrado) > 0).map((x) => [`− Apartado para ${esc(x.nombre)}`, -Number(x.ahorrado)])], 'pagos')}
        ${cuadroDesglose('Lo que valgo', m(D.patrimonio(d)), 'Tengo + me deben − debo',
          [['Tengo', tengo], ['Me deben', pr.meDeben], ['− Debo', -deudas]], 'bancos')}
      </div>
      <div class="tarjeta"><h2>🐜 Microgastos de ${esc(D.MESES[Number(mes.slice(5)) - 1])} <small>(gastos de hasta ${m(D.umbralMicro(d, h))})</small></h2>
        <div style="display:flex;justify-content:space-between"><b>${m(micro)} de ${m(tope)}</b><span style="color:var(--txt2)">${textoMicro}</span></div>
        <div class="medidor" role="img" aria-label="Microgastos ${pctMicro}% del tope"><div style="width:${pctMicro}%;background:${colorMicro}"></div></div>
        <div class="nota">Esta semana: ${m(D.sumar(D.microDeSemana(d, h)))} · ${D.microDelMes(d, mes, h).length} compras chiquitas este mes. El tope ${d.ajustes.topeMicroModo === 'manual' ? 'lo pusiste tú' : `es el ${d.ajustes.topeMicroPct}% de lo que ganas al mes`} (se cambia en Ajustes).</div>
        ${D.microDelMes(d, mes, h).length ? `<details class="desg-grupo" style="margin-top:8px"><summary class="desg-fila"><span>Ver cada microgasto ▾</span><b>${m(micro)}</b></summary>${D.microDelMes(d, mes, h).slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).map(filaMovChica).join('')}</details>` : ''}</div>
      <div class="tarjeta"><h2>Este mes</h2>
        <div class="cuadros desglosables" style="margin:0">
          ${cuadroDesglose('Gané', `<span class="mas">${m(ing)}</span>`, 'Toca para ver cada uno', fuentes.map(([f, v]) => [esc(D.fuente(d, f).nombre), v, movsMes('ingreso').filter((x) => (x.fuente || 'otros-ing') === f)]), 'movimientos')}
          ${cuadroDesglose('Gasté', m(gas), 'Toca para ver cada gasto', cats.map(([c, v]) => [`${esc(D.categoria(d, c).emoji)} ${esc(D.categoria(d, c).nombre)}`, v, movsMes('gasto').filter((x) => (x.categoria || 'otros') === c)]), 'movimientos')}
          ${cuadroDesglose('Me queda del mes', m(ing - gas), 'Gané − gasté', [['Gané', ing], ['− Gasté', -gas]], 'movimientos')}
          ${cuadroDesglose('Suscripciones al mes', m(D.costoMensualSuscripciones(d)), 'Ver cuáles', D.lista(d, 'suscripciones').filter((x) => x.estado === 'activa').map((x) => [`🔁 ${esc(x.nombre)} (${esc((D.FRECUENCIAS[x.frecuencia] || '').toLowerCase())})`, Number(x.monto)]), 'suscripciones')}
        </div></div>
      <div class="tarjeta"><h2>🏦 Mis bancos</h2>
        ${D.bancos(d).length ? D.bancos(d).map((g) => `<div class="fila tocable" data-ir="bancos"><div class="emo">${g.nombre === 'Efectivo' ? '💵' : '🏦'}</div><div class="txt"><b>${esc(g.nombre)}</b><span>Disponible ${m(g.disponible)}${g.ahorrado ? ` · Ahorro ${m(g.ahorrado)}` : ''}${g.tarjetas.length ? ` · Debes ${m(g.deuda)}` : ''}</span></div><div class="cant">${m(g.neto)}<small>total</small></div></div>`).join('') : '<div class="vacio">Sin bancos. Agrégalos en Bancos.</div>'}</div>
      ${D.lista(d, 'tarjetas').length ? `<div class="tarjeta"><h2>💳 Mis créditos</h2>${D.lista(d, 'tarjetas').map((t) => { const disp = D.creditoDisponible(d, t.id); return `<div class="fila tocable" data-ir="bancos"><div class="emo">💳</div><div class="txt"><b>${esc(t.nombre)}</b><span>${t.diasSinConfirmar ? '⚠️ Falta día de corte y de pago' : `Corte día ${t.diaCorte} · Pago día ${t.diaPago} · Para no generar intereses: ${m(D.pagoSinIntereses(d, t.id, h))}`}</span></div><div class="cant">${disp != null ? `${m(disp)}<small>puedes usar</small>` : `${m(D.deudaTarjeta(d, t.id))}<small>debes</small>`}</div></div>`; }).join('')}</div>` : ''}
      <div class="tarjeta"><h2>En qué se me va <small>(${esc(D.nombreMes(mes))})</small></h2>
        ${cats.length ? `<div class="barras">${cats.slice(0, 8).map(([c, v]) => { const cat = D.categoria(d, c); return `<div class="b" title="${esc(cat.nombre)}: ${esc(D.dinero(v))}"><div class="lin"><span>${esc(cat.emoji)} ${esc(cat.nombre)}</span><span>${m(v)}</span></div><div class="riel"><div class="rel" style="width:${Math.max(2, v / maxCat * 100)}%"></div></div></div>`; }).join('')}</div>` : '<div class="vacio">Sin gastos este mes.</div>'}</div>
      <div class="tarjeta"><h2>De dónde viene mi dinero <small>(${esc(D.nombreMes(mes))})</small></h2>
        ${fuentes.length ? `<div class="barras">${fuentes.map(([f, v]) => `<div class="b" title="${esc(D.fuente(d, f).nombre)}: ${esc(D.dinero(v))}"><div class="lin"><span>${esc(D.fuente(d, f).nombre)}</span><span>${m(v)}</span></div><div class="riel"><div class="rel" style="width:${Math.max(2, v / maxF * 100)}%"></div></div></div>`).join('')}</div>` : '<div class="vacio">Sin ingresos este mes.</div>'}</div>
      <div class="tarjeta"><h2>Últimos 6 meses</h2>
        <div class="leyenda"><span><i style="background:var(--serie1)"></i>Ingresos</span><span><i style="background:var(--serie2)"></i>Gastos</span></div>
        <div class="meses">${hist.map((x) => `<div class="m" title="${esc(D.nombreMes(x.mes))}: ganaste ${esc(D.dinero(x.ingresos))}, gastaste ${esc(D.dinero(x.gastos))}"><div class="pares"><div style="height:${x.ingresos / maxH * 100}%;background:var(--serie1)"></div><div style="height:${x.gastos / maxH * 100}%;background:var(--serie2)"></div></div><span>${esc(D.MESES[Number(x.mes.slice(5)) - 1].slice(0, 3))}</span></div>`).join('')}</div>
        <details style="margin-top:8px"><summary class="nota">Ver como tabla</summary><div style="margin-top:6px">${hist.map((x) => `<div class="fila"><div class="txt"><b>${esc(cap1(D.nombreMes(x.mes)))}</b></div><div class="cant">${m(x.ingresos)}<small>gastos ${m(x.gastos)}</small></div></div>`).join('')}</div></details></div>
      <div class="tarjeta"><h2>📈 Negocios <small>(lo que podría ganar)</small></h2>
        ${negocios.length ? `<b>${m(proy)}</b> <span class="nota">en ${negocios.length} negocio(s) — no cuenta como dinero real</span>` : '<span class="nota">Sin negocios en proceso.</span>'}
        <div class="botones"><button class="btn chico" data-ir="negocios">Ver negocios</button></div></div>
      ${metas.length ? `<div class="tarjeta"><h2>🎯 Metas</h2><div class="barras">${metas.map((x) => `<div class="b"><div class="lin"><span>${esc(x.nombre)}</span><span>${m(x.ahorrado)}${x.objetivo ? ` / ${m(x.objetivo)}` : ''}</span></div><div class="riel"><div class="rel" style="width:${x.objetivo ? Math.min(100, (Number(x.ahorrado) || 0) / x.objetivo * 100) : 0}%"></div></div></div>`).join('')}</div></div>` : ''}
      ${pr.meDeben || pr.debo ? `<div class="tarjeta"><h2>🤝 Préstamos</h2>Te deben ${m(pr.meDeben)} · Debes ${m(pr.debo)}</div>` : ''}`;
  }

  // ───────── Movimientos ─────────
  function camposMovimiento(tipo) {
    const base = [{ k: 'tipo', label: 'Tipo', tipo: 'select', opciones: [['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['transferencia', 'Pasar dinero entre mis cuentas'], ['pagoTarjeta', 'Pago de tarjeta']] },
      { k: 'monto', label: 'Monto', tipo: 'dinero' }, { k: 'descripcion', label: 'Descripción', tipo: 'texto' }, { k: 'fecha', label: 'Fecha', tipo: 'fecha' }];
    if (tipo === 'gasto') base.push({ k: 'categoria', label: 'Categoría', tipo: 'select', opciones: opcionesCategorias() }, { k: 'pago', label: 'Pagado con', tipo: 'select', opciones: opcionesPago() }, { k: 'micro', label: '¿Microgasto?', tipo: 'select', opciones: [['auto', 'Automático (según el monto)'], ['si', 'Sí, contarlo'], ['no', 'No contarlo']] });
    if (tipo === 'ingreso') base.push({ k: 'fuente', label: '¿De dónde vino?', tipo: 'select', opciones: opcionesFuentes() }, { k: 'cuenta', label: 'Entró a', tipo: 'select', opciones: opcionesCuentas() });
    if (tipo === 'transferencia') base.push({ k: 'cuenta', label: 'Sale de', tipo: 'select', opciones: opcionesCuentas() }, { k: 'destino', label: 'Llega a', tipo: 'select', opciones: opcionesCuentas() });
    if (tipo === 'pagoTarjeta') base.push({ k: 'cuenta', label: 'Pagué desde', tipo: 'select', opciones: opcionesCuentas() }, { k: 'destino', label: 'Tarjeta', tipo: 'select', opciones: opcionesTarjetas() });
    return base;
  }
  function editorMovimiento(r, id) {
    const tipo = r.tipo || 'gasto';
    if (tipo === 'ajuste') {
      const quien = r.pagoTipo === 'tarjeta' ? D.obtener(db(), 'tarjetas', r.cuenta)?.nombre : D.obtener(db(), 'cuentas', r.cuenta)?.nombre;
      return `<div class="editor" data-editor="movimientos" data-ajuste="1"><h3 class="ed-tit">⚖️ Corrección de ${esc(quien || 'saldo')}</h3>
        <p class="nota">${esc(r.descripcion || '')}</p>
        ${editorHTML([{ k: 'signo', label: '¿Qué pasó?', tipo: 'select', opciones: r.pagoTipo === 'tarjeta' ? [['1', 'La deuda subió'], ['-1', 'La deuda bajó']] : [['1', 'Subió el saldo'], ['-1', 'Bajó el saldo']] }, { k: 'monto', label: 'Cuánto', tipo: 'dinero' }, { k: 'fecha', label: 'Fecha', tipo: 'fecha' }, { k: 'descripcion', label: 'Nota', tipo: 'texto' }], { ...r, signo: String(r.signo < 0 ? -1 : 1) })}
        <p class="error" id="error-editor"></p>${botonesEditor('movimientos', id, 'corrección')}</div>`;
    }
    const vals = { ...r, pago: pagoValor(r.pagoTipo, r.cuenta), micro: r.micro === true ? 'si' : r.micro === false ? 'no' : 'auto' };
    return `<div class="editor" data-editor="movimientos">${editorHTML(camposMovimiento(tipo), vals)}<p class="error" id="error-editor"></p>${botonesEditor('movimientos', id, 'movimiento')}</div>`;
  }
  function pantallaMovimientos() {
    const d = db(); const f = E.filtros; const ab = E.abierto;
    const busca = (f.busca || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    let movs = D.movimientos(d).filter((x) => D.mesDe(x.fecha || '') === f.mes);
    if (f.tipo === 'gastos') movs = movs.filter((x) => x.tipo === 'gasto');
    const catsMes = f.tipo === 'gastos' ? [...new Set(movs.map((x) => x.categoria || 'otros'))] : [];
    if (f.tipo === 'gastos' && f.cat && catsMes.includes(f.cat)) movs = movs.filter((x) => (x.categoria || 'otros') === f.cat);
    if (f.tipo === 'ingresos') movs = movs.filter((x) => x.tipo === 'ingreso');
    if (f.tipo === 'micro') movs = movs.filter((x) => D.esMicro(d, x, hoy()));
    if (f.tipo === 'otros') movs = movs.filter((x) => x.tipo === 'transferencia' || x.tipo === 'pagoTarjeta' || x.tipo === 'ajuste');
    if (busca) movs = movs.filter((x) => `${x.descripcion} ${D.categoria(d, x.categoria).nombre} ${x.monto}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(busca));
    movs.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.u || 0) - (a.u || 0));
    const totalG = D.sumar(movs.filter((x) => x.tipo === 'gasto')), totalI = D.sumar(movs.filter((x) => x.tipo === 'ingreso'));
    let html = `<div class="buscador"><input type="search" id="busca" placeholder="Buscar (ej. tacos, Netflix, 120)" value="${esc(f.busca)}" aria-label="Buscar movimientos"></div>
      <div class="filtros">${[['todos', 'Todos'], ['gastos', 'Gastos'], ['ingresos', 'Ingresos'], ['micro', 'Microgastos'], ['otros', 'Transferencias y pagos']].map(([k, t]) => `<button data-acc="filtro" data-v="${k}" class="${f.tipo === k ? 'activo' : ''}">${t}</button>`).join('')}</div>
      ${catsMes.length > 1 ? `<div class="pestanas"><button class="${!f.cat || !catsMes.includes(f.cat) ? 'on' : ''}" data-acc="filtro-cat" data-v="">Todas las categorías</button>${catsMes.map((c) => `<button class="${f.cat === c ? 'on' : ''}" data-acc="filtro-cat" data-v="${esc(c)}">${esc(D.categoria(d, c).emoji)} ${esc(D.categoria(d, c).nombre)}</button>`).join('')}</div>` : ''}
      <div class="selector-mes"><button class="icono-btn" data-acc="mes" data-v="-1" aria-label="Mes anterior">‹</button><b>${esc(D.nombreMes(f.mes))}</b><button class="icono-btn" data-acc="mes" data-v="1" aria-label="Mes siguiente">›</button></div>
      <div class="cuadros" style="margin-bottom:12px"><div class="cuadro"><div class="et">Gastos</div><div class="val">${m(totalG)}</div></div><div class="cuadro"><div class="et">Ingresos</div><div class="val mas">${m(totalI)}</div></div><div class="cuadro"><div class="et">Movimientos</div><div class="val">${movs.length}</div></div><div class="cuadro"><div class="et">Me quedó</div><div class="val">${m(totalI - totalG)}</div></div></div>`;
    html += ab === 'nuevo' ? editorMovimiento({ tipo: 'gasto', fecha: hoy(), pagoTipo: 'cuenta', cuenta: d.ajustes.cuentaPredeterminada, categoria: 'otros' }, 'nuevo') : '';
    if (!movs.length) return html + '<div class="vacio">No hay movimientos con esos filtros.</div>';
    let fechaAnt = '';
    html += '<div class="tarjeta" style="padding:4px 10px">';
    for (const x of movs) {
      if (x.fecha !== fechaAnt) { html += `<div class="grupo-fecha">${esc(cap1(D.fechaBonita(x.fecha, hoy())))}</div>`; fechaAnt = x.fecha; }
      const info = infoMovimiento(x);
      html += ab === x.id ? fila({ ...info, id: x.id, acc: 'cancelar' }) + editorMovimiento(x, x.id) : fila({ ...info, id: x.id });
    }
    return html + '</div>';
  }
  function infoMovimiento(x) {
    const d = db();
    if (x.tipo === 'ingreso') return { emo: '💰', titulo: x.descripcion || 'Ingreso', sub: `${esc(D.fuente(d, x.fuente).nombre)} · ${esc(D.nombrePago(d, x))}`, cant: '+' + m(x.monto), clase: 'mas' };
    if (x.tipo === 'ajuste') { const quien = x.pagoTipo === 'tarjeta' ? D.obtener(d, 'tarjetas', x.cuenta)?.nombre : D.obtener(d, 'cuentas', x.cuenta)?.nombre; return { emo: '⚖️', titulo: `Corrección · ${quien || 'cuenta'}`, sub: esc(x.descripcion || ''), cant: `${x.signo < 0 ? '−' : '+'}${m(x.monto)}`, clase: 'neutro' }; }
    if (x.tipo === 'transferencia') return { emo: '🔄', titulo: x.descripcion || 'Transferencia', sub: 'Entre mis cuentas', cant: m(x.monto), clase: 'neutro' };
    if (x.tipo === 'pagoTarjeta') return { emo: '💳', titulo: `Pago a ${D.obtener(d, 'tarjetas', x.destino)?.nombre || 'tarjeta'}`, sub: `Desde ${esc(D.obtener(d, 'cuentas', x.cuenta)?.nombre || 'cuenta')}`, cant: m(x.monto), clase: 'neutro' };
    const c = D.categoria(d, x.categoria);
    return { emo: c.emoji, titulo: x.descripcion || c.nombre, sub: `${esc(c.nombre)} · ${esc(D.nombrePago(d, x))}${D.esMicro(d, x, hoy()) ? ' · 🐜 micro' : ''}${x.auto ? ' · automático' : ''}`, cant: '−' + m(x.monto) };
  }

  // ───────── Pagos ─────────
  function pantallaPagos() {
    const d = db(); const h = hoy(); const ab = E.abierto;
    const todosEv = D.proximosEventos(d, h, 45); const pp = D.porPagar(d, h);
    const fp = E.pagosFiltro || 'todo';
    const grupos = [['todo', 'Todo'], ['tarjetas', '💳 Tarjetas'], ['suscripciones', '🔁 Suscripciones'], ['fijos', '🏠 Gastos fijos']].filter(([k]) => k === 'todo' || todosEv.some((e) => e.col === k));
    const ev = fp === 'todo' ? todosEv : todosEv.filter((e) => e.col === fp);
    const pestanasPagos = grupos.length > 2 ? `<div class="pestanas">${grupos.map(([k, t]) => `<button class="${fp === k ? 'on' : ''}" data-acc="filtro-pagos" data-v="${k}">${t}</button>`).join('')}</div>` : '';
    const ico = { corte: '✂️', pago: '💳', renovacion: '🔁', fin: '⏹️', fijo: '🏠' };
    const editorEvento = (e) => {
      if (e.col === 'tarjetas') {
        const t = D.obtener(d, 'tarjetas', e.id); const disp = D.creditoDisponible(d, t.id);
        return `<div class="editor" data-editor="evento"><p class="nota" style="margin-top:0">Debes ${m(D.deudaTarjeta(d, t.id))}${disp != null ? ` · puedes usar ${m(disp)}` : ''} · para no generar intereses: ${m(D.pagoSinIntereses(d, t.id, h))}</p>
          ${editorHTML([{ k: 'limite', label: 'Límite (lo máximo que te prestan)', tipo: 'dinero' }, { k: 'diaCorte', label: 'Día de corte (1 a 31)', tipo: 'dia' }, { k: 'diaPago', label: 'Día límite de pago (1 a 31)', tipo: 'dia' }],
            { limite: t.limite || '', diaCorte: t.diasSinConfirmar ? '' : t.diaCorte, diaPago: t.diasSinConfirmar ? '' : t.diaPago }, 'ev')}
          <p class="error" id="error-editor"></p>
          <div class="botones"><button class="btn prim" data-acc="tarjeta-datos" data-id="${t.id}">Guardar límite y días</button><button class="btn" data-acc="cancelar">Cerrar</button></div>
          <div class="campos" style="margin-top:12px">${editorHTML([{ k: 'pagoMonto', label: 'Registrar un pago a esta tarjeta: cuánto pagaste', tipo: 'dinero' }, { k: 'pagoCuenta', label: 'Lo pagaste desde', tipo: 'select', opciones: opcionesCuentas() }], { pagoMonto: '', pagoCuenta: (D.cuentaDelMismoBanco(d, t.id) || {}).id || d.ajustes.cuentaPredeterminada }, 'pg')}</div>
          <div class="botones"><button class="btn" data-acc="tarjeta-pagar" data-id="${t.id}">Registrar pago a ${esc(t.nombre)}</button></div></div>`;
      }
      if (e.col === 'suscripciones') {
        const x = D.obtener(d, 'suscripciones', e.id);
        return `<div class="editor" data-editor="evento">${editorHTML([{ k: 'monto', label: 'Precio', tipo: 'dinero' }, { k: 'proxima', label: x.estado === 'activa' ? 'Se renueva el' : 'Termina el', tipo: 'fecha' }, { k: 'estado', label: 'Estado', tipo: 'select', opciones: ESTADOS_SUS }], x, 'ev')}
          <p class="error" id="error-editor"></p><div class="botones"><button class="btn prim" data-acc="ev-guardar" data-col="suscripciones" data-id="${x.id}">Guardar cambios</button><button class="btn" data-acc="cancelar">Cerrar</button><button class="btn chico" data-ir="suscripciones">Todos los datos de la suscripción</button></div></div>`;
      }
      const f = D.obtener(d, 'fijos', e.id); const pag = D.fijoPagadoEsteMes(d, f, h);
      return `<div class="editor" data-editor="evento">${editorHTML([{ k: 'monto', label: 'Cuánto se paga', tipo: 'dinero' }, { k: 'dia', label: 'Día del mes que se paga', tipo: 'dia' }], f, 'ev')}
        <p class="error" id="error-editor"></p><div class="botones"><button class="btn prim" data-acc="ev-guardar" data-col="fijos" data-id="${f.id}">Guardar cambios</button>${pag ? '<span class="etiqueta verde">Pagado este mes</span>' : `<button class="btn" data-acc="fijo-pagado" data-id="${f.id}">Marcar pagado este mes</button>`}<button class="btn" data-acc="cancelar">Cerrar</button></div></div>`;
    };
    let html = `${pestanasPagos}
      <div class="cuadros"><div class="cuadro"><div class="et">Por pagar este mes</div><div class="val">${m(pp.total)}</div><div class="sub">Fijos, suscripciones y créditos</div></div><div class="cuadro"><div class="et">Libre después de pagar</div><div class="val">${m(D.dineroLibre(d, h))}</div><div class="sub">Sin contar ahorros</div></div></div>`;
    const sinDias = D.lista(d, 'tarjetas').filter((t) => t.diasSinConfirmar);
    if (sinDias.length) html += `<div class="tarjeta" style="border-color:#6a5a2a"><b>⚠️ Falta el día de corte y de pago de: ${sinDias.map((t) => esc(t.nombre)).join(', ')}</b><p class="nota">Tócala abajo y ponlos, o escríbelo en el chat: "corta el 13 y se paga el 3".</p></div>`;
    html += `<div class="tarjeta" style="padding:6px 10px">${ev.length ? ev.map((e) => {
      const key = `ev:${e.tipo}:${e.id}`;
      return `<div class="fila tocable" data-acc="${ab === key ? 'cancelar' : 'editar'}" data-id="${key}" role="button" tabindex="0"><div class="emo">${ico[e.tipo]}</div><div class="txt"><b>${esc(e.texto)}</b><span>${esc(cap1(D.fechaBonita(e.fecha, h)))}${D.diasEntre(h, e.fecha) > 1 ? ` · en ${D.diasEntre(h, e.fecha)} días` : ''}</span></div>${e.monto != null ? `<div class="cant">${m(e.monto)}<small>${esc(e.montoTexto || '')}</small></div>` : ''}<span class="t-lapiz">✏️</span></div>${ab === key ? editorEvento(e) : ''}`;
    }).join('') : '<div class="vacio">Nada en los próximos 45 días. Agrega tus créditos, suscripciones y gastos fijos.</div>'}</div>`;
    html += `<div class="botones"><button class="btn" data-ir="suscripciones">🔁 Suscripciones</button><button class="btn" data-ir="fijos">🏠 Gastos fijos</button><button class="btn" data-ir="bancos">💳 Créditos (en Bancos)</button><button class="btn" data-ir="msi">🗓️ Meses sin intereses</button></div>`;
    return html;
  }

  // ───────── Menú de todos los movimientos (abre la tarjeta en el chat) ─────────
  const MOVS = [
    ['Lo que más usas', [['gasto', '💸', 'Gasté'], ['ingreso', '💰', 'Me pagaron / recibí dinero'], ['transferencia', '🔄', 'Pasé dinero entre mis cuentas'], ['pagoTarjeta', '💳', 'Pagué una tarjeta o crédito']]],
    ['Efectivo y ahorro', [['retiro', '🏧', 'Saqué efectivo del cajero'], ['meterAhorro', '🐷', 'Metí dinero a mi ahorro'], ['sacarAhorro', '🐷', 'Saqué dinero de mi ahorro'], ['saldo', '🏦', 'Corregir lo que tengo en una cuenta']]],
    ['Créditos', [['deuda', '💳', 'Corregir lo que debo de un crédito'], ['datosTarjeta', '🗓️', 'Límite, día de corte y de pago'], ['msi', '🗓️', 'Compré a meses sin intereses']]],
    ['Cada mes', [['fijo', '🏠', 'Gasto fijo (renta, luz, internet…)'], ['suscripcion', '🔁', 'Suscripción nueva'], ['cancelarSus', '⛔', 'Cancelar una suscripción'], ['reactivarSus', '▶️', 'Reactivar una suscripción']]],
    ['Préstamos y metas', [['prestamo', '🤝', 'Presté o me prestaron'], ['abono', '🤝', 'Abono de un préstamo'], ['meta', '🎯', 'Apartar para una meta'], ['sacarMeta', '🎯', 'Sacar dinero de una meta']]],
  ];
  function menuMovimientos() {
    return `<div class="editor menu-mov"><h3 class="ed-tit">¿Qué movimiento quieres anotar?</h3><p class="nota">Se abre una tarjeta en el chat para llenarla y confirmarla. Ahí mismo la puedes deshacer.</p>
      ${MOVS.map(([g, xs]) => `<h3>${esc(g)}</h3><div class="mov-opc">${xs.map(([t, ic, txt]) => `<button data-acc="mov-nuevo" data-tipo="${t}"><span class="ic">${ic}</span>${esc(txt)}</button>`).join('')}</div>`).join('')}
      <div class="botones"><button class="btn" data-acc="cancelar">Cerrar</button><button class="btn chico" data-acc="nuevo">Escribirlo a mano aquí (sin chat)</button></div></div>`;
  }

  // ───────── Claves y NIPs ─────────
  // Cifradas junto con todo lo demás. Para ver una se pide huella (cel) o contraseña (PC). Se ve 20 segundos.
  function pedirPassHTML() {
    return E.pedirPass ? `<div class="tarjeta"><h2>${ic('candado')} Escribe tu contraseña para ver la clave</h2><div class="campo"><input id="clave-pass" type="password" autocomplete="current-password" aria-label="Contraseña"></div><p class="error" id="error-editor"></p><div class="botones"><button class="btn prim" data-acc="clave-pass-ok" data-id="${esc(E.pedirPass)}">Ver clave</button><button class="btn" data-acc="clave-pass-no">Cancelar</button></div></div>` : '';
  }
  function pantallaClaves() {
    const d = db(); const xs = D.lista(d, 'secretos').sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    const vis = E.claveVisible && E.claveVisible.hasta > Date.now() ? E.claveVisible.id : null;
    let html = `<div class="av"><div class="ic-c ic-lila">${ic('candado')}</div><div class="tx"><b>Tus claves están cifradas</b><span class="s">Funcionan sin internet. Para ver una te pido ${S.ES_PC ? 'tu contraseña' : 'tu huella'} y se oculta sola a los 20 segundos.</span></div></div>`;
    html += pedirPassHTML();
    html += `<div class="tarjeta">${xs.length ? xs.map((x) => `<div class="fila clave"><div class="emo">🔑</div><div class="txt"><b>${esc(x.nombre)}</b><span class="clave-valor">${vis === x.id ? esc(x.valor) : '••••'}</span>${x.nota ? `<span>${esc(x.nota)}</span>` : ''}</div>
      <div class="botones-fila">${vis === x.id ? `<button class="btn chico" data-acc="clave-copiar" data-id="${x.id}">Copiar</button><button class="btn chico" data-acc="clave-ocultar">Ocultar</button>` : `<button class="btn chico prim" data-acc="clave-ver" data-id="${x.id}">👁️ Ver</button>`}<button class="btn chico" data-acc="clave-editar" data-id="${x.id}">Cambiar</button></div></div>`).join('') : '<div class="vacio">Todavía no guardas ninguna clave.</div>'}</div>`;
    html += `<button class="btn-agregar" data-acc="clave-nueva">${ic('mas1')} Guardar una clave o NIP</button>`;
    return html;
  }
  function editorClave(x) {
    return `<div class="editor" data-editor="clave"><h3 class="ed-tit">${x.id === 'nuevo' ? 'Guardar clave o NIP' : 'Cambiar clave'}</h3><div class="campo"><label for="cl-nombre">¿De qué es? (el nombre que tú quieras, ej. "Mercado Pago" o "Tarjeta azul")</label><input id="cl-nombre" value="${esc(x.nombre || '')}" autocomplete="off"></div>
      <div class="campo"><label for="cl-valor">Clave o NIP</label><input id="cl-valor" type="password" inputmode="text" value="${esc(x.id === 'nuevo' ? '' : x.valor || '')}" autocomplete="new-password"><label class="interruptor"><input type="checkbox" id="cl-mostrar"> <span>Mostrar mientras escribo</span></label></div>
      <div class="campo"><label for="cl-nota">Nota (opcional)</label><input id="cl-nota" value="${esc(x.nota || '')}" autocomplete="off"></div>
      <p class="error" id="error-editor"></p><div class="botones"><button class="btn prim" data-acc="clave-guardar" data-id="${x.id}">Guardar</button><button class="btn" data-acc="clave-cerrar">Cancelar</button>${x.id !== 'nuevo' ? `<button class="btn peligro" data-acc="clave-borrar" data-id="${x.id}">Borrar</button>` : ''}</div></div>`;
  }
  function mostrarClave(id) {
    E.claveVisible = { id, hasta: Date.now() + 20000 }; E.pedirPass = null; app.render();
    clearTimeout(E.tClave); E.tClave = setTimeout(() => { E.claveVisible = null; if (app.estado.pantalla === 'claves') app.render(); }, 20000);
  }

  // ───────── Más ─────────
  function pantallaMas() {
    const d = db();
    const colores = ['ic-verde', 'ic-azul', 'ic-lila', 'ic-amar'];
    const sub = { suscripciones: `${D.dinero(D.costoMensualSuscripciones(d))} al mes`, fijos: `${D.lista(d, 'fijos').length} gasto(s)`, msi: `${D.lista(d, 'msi').length} compra(s)`, prestamos: 'Quién te debe y a quién le debes', negocios: 'Lo que podrías ganar', metas: `${D.lista(d, 'metas').length} meta(s)`,
      claves: 'Guardadas y cifradas', categorias: 'Y palabras del chat', fuentes: 'Twitch, Kick, TikTok…', ajustes: 'Microgastos, avisos, nombre', conexion: 'Drive, contraseña, actualizar', inicio: 'Todo de un vistazo', resumen: 'Gané, gasté y me queda' };
    let html = '';
    for (const [g, items] of NAV.grupos.slice(1)) {
      html += `<h3 style="margin:6px 4px 10px">${esc(g)}</h3><div class="menu-mas" style="margin-bottom:18px">${items.map(([k, t], n) => `<button data-ir="${k}"><span class="ic-c ${colores[n % 4]}">${ic(k)}</span><b>${esc(t)}</b><span>${esc(sub[k] || '')}</span></button>`).join('')}</div>`;
    }
    return html;
  }

  // ───────── Inicio: todo a la vista ─────────
  function pantallaInicio() {
    const d = db(); const h = hoy(); const mes = D.mesDe(h);
    const disp = D.saldoDisponible(d), aho = D.saldoAhorrado(d), deuT = D.deudaTotalTarjetas(d), pres = D.totalesPrestamos(d), libre = D.dineroLibre(d, h);
    const gas = D.sumar(D.delMes(d, mes, 'gasto')), ing = D.sumar(D.delMes(d, mes, 'ingreso'));
    const micro = D.sumar(D.microDelMes(d, mes, h)), tope = D.topeMicro(d, h);
    const nombre = d.ajustes.nombre;
    const fecha = new Date(h + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
    let html = `<div class="saludo"><div class="tt"><h2>Hola${nombre ? `, ${esc(nombre)}` : ''}</h2><div class="sub">${esc(cap1(fecha))}</div></div><button class="btn prim" data-acc="mov-menu">${ic('mas1')} Movimiento</button></div>`;
    const bsI = D.bancos(d);
    html += bsI.length ? `<div class="bancos-grid">${bsI.map((g) => tarjetaBanco(g, mes)).join('')}</div>` : `<div class="tarjeta vacio">Todavía no tienes bancos.<div class="botones" style="justify-content:center"><button class="btn prim" data-acc="banco-nuevo-ir">${ic('mas1')} Agregar banco</button></div></div>`;
    // Avisos
    const avs = [];
    for (const t of D.lista(d, 'tarjetas')) if (t.diasSinConfirmar) avs.push({ c: 'ic-amar', i: 'alerta', t: `Falta el día de corte de ${t.nombre}`, s: 'Pónselo para avisarte antes de que te cobren intereses.', acc: 'banco-editar', datos: `data-id="aj:${t.id}" data-banco="${esc(D.bancoDe(t))}"` });
    // Cosas que pueden descuadrar tus números
    for (const su of D.lista(d, 'suscripciones').filter((x) => x.estado !== 'terminada' && x.pagaTipo !== 'tarjeta' && D.obtener(d, 'cuentas', x.pagaCon)?.tipo === 'efectivo')) avs.push({ c: 'ic-amar', i: 'alerta', t: `¿${su.nombre} se paga en efectivo?`, s: 'Está anotada así y cada cobro se resta de tu efectivo. Si se paga con un banco o tarjeta, cámbialo.', acc: 'ir-a', datos: 'data-p="suscripciones"' });
    for (const c of D.lista(d, 'cuentas').filter((x) => D.saldoCuenta(d, x.id) < -0.005)) avs.push({ c: 'ic-rojo', i: 'alerta', t: `${c.nombre} quedó en negativo`, s: 'Algo se restó de aquí que no salió de esta cuenta. Toca para ver sus movimientos.', acc: 'ver-banco', datos: `data-banco="${esc(D.bancoDe(c))}"` });
    for (const e of D.proximosEventos(d, h, 7).filter((x) => !D.eventoVisto(d, x))) avs.push({ visto: `${e.tipo}|${e.id}|${e.fecha}`, c: e.tipo === 'pago' ? 'ic-rojo' : 'ic-azul', i: e.col === 'tarjetas' ? 'tarjetas' : e.col === 'suscripciones' ? 'suscripciones' : 'fijos', t: e.texto, s: `${cap1(D.fechaBonita(e.fecha, h))}${D.diasEntre(h, e.fecha) > 1 ? ` · en ${D.diasEntre(h, e.fecha)} días` : ''}${e.monto != null ? ` · ${e.montoTexto || ''} ${D.dinero(e.monto)}` : ''}`, acc: 'ev-ir', datos: `data-id="ev:${e.tipo}:${e.id}"` });
    if (micro > tope * 0.8) avs.push({ c: micro > tope ? 'ic-rojo' : 'ic-amar', i: 'hormiga', t: micro > tope ? 'Ya te pasaste de tu tope de microgastos' : 'Vas cerca de tu tope de microgastos', s: `${D.dinero(micro)} de ${D.dinero(tope)} este mes`, acc: 'ir-gastos', datos: 'data-v="micro"' });
    if (pres.meDeben > 0) avs.push({ c: 'ic-verde', i: 'prestamos', t: `Te deben ${D.dinero(pres.meDeben)}`, s: D.lista(d, 'prestamos').filter((x) => x.direccion === 'meDeben' && D.prestamoSaldo(x) > 0).map((x) => x.persona).join(', '), acc: 'ir-a', datos: 'data-p="prestamos"' });
    const enProceso = D.lista(d, 'negocios').filter((x) => x.estado === 'proceso');
    if (enProceso.length) avs.push({ c: 'ic-lila', i: 'negocios', t: `${enProceso.length} pago(s) por cobrar de negocios`, s: enProceso.map((x) => `${x.nombre} (${D.dinero((Number(x.ganancia) || 0))})`).join(' · '), acc: 'ir-a', datos: 'data-p="negocios"' });
    html += `<div class="tarjeta"><h2>${ic('campana')} Lo que necesitas ver</h2>${avs.length ? avs.map((a) => `<div class="av-fila"><button class="av" data-acc="${a.acc}" ${a.datos}><span class="ic-c ${a.c}">${ic(a.i)}</span><span class="tx"><b>${esc(a.t)}</b><span class="s">${esc(a.s)}</span></span><span class="ir">${ic('ir')}</span></button>${a.visto ? `<button class="btn chico ya-visto" data-acc="ya-lo-vi" data-ev="${esc(a.visto)}" title="Ya no mostrar este aviso">${ic('ok')} Ya lo vi</button>` : ''}</div>`).join('') : `<div class="av"><span class="ic-c ic-verde">${ic('ok')}</span><span class="tx"><b>Todo en orden</b><span class="s">No hay pagos ni cortes en los próximos 7 días.</span></span></div>`}</div>`;
    // Próximos pagos
    const ev = D.proximosEventos(d, h, 31).slice(0, 6);
    html += `<div class="tarjeta"><h2>${ic('pagos')} Próximos pagos <button class="ver" data-acc="ir-a" data-p="pagos">Ver todo</button></h2>${ev.length ? ev.map((e) => `<div class="fila tocable" data-acc="ev-ir" data-id="ev:${e.tipo}:${e.id}" role="button" tabindex="0"><div class="emo">${{ corte: '✂️', pago: '💳', renovacion: '🔁', fin: '⏹️', fijo: '🏠' }[e.tipo] || '📅'}</div><div class="txt"><b>${esc(e.texto)}</b><span>${esc(cap1(D.fechaBonita(e.fecha, h)))}</span></div>${e.monto != null ? `<div class="cant">${m(e.monto)}<small>${esc(e.montoTexto || '')}</small></div>` : ''}</div>`).join('') : '<div class="vacio">Nada en los próximos 31 días.</div>'}</div>`;
    // Últimos movimientos
    const ult = D.movimientos(d).slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.u || 0) - (a.u || 0)).slice(0, 8);
    html += `<div class="tarjeta"><h2>${ic('movimientos')} Últimos movimientos <button class="ver" data-acc="ir-gastos" data-v="todos">Ver todos</button></h2>${ult.length ? ult.map((x) => { const info = infoMovimiento(x); return `<div class="fila tocable" data-acc="mov-editar" data-id="${esc(x.id)}" role="button" tabindex="0"><div class="emo">${info.emo}</div><div class="txt"><b>${esc(info.titulo)}</b><span>${esc(cap1(D.fechaBonita(x.fecha, h)))} · ${info.sub}</span></div><div class="cant ${info.clase || ''}">${info.cant}${efectoEnCuenta(x)}</div><span class="t-lapiz">✏️</span></div>`; }).join('') : '<div class="vacio">Todavía no hay movimientos. Escríbelos en el chat o con "+ Movimiento".</div>'}</div>`;
    return html;
  }
  // Pasar dinero de una cuenta a otra, o pagar un crédito con el dinero de una cuenta
  function editorMover() {
    const d = db(); const pre = E.mover || {};
    const cuentas = D.lista(d, 'cuentas').map((c) => [`cuenta:${c.id}`, `${c.tipo === 'ahorro' ? '🐷' : c.tipo === 'efectivo' ? '💵' : '🏦'} ${c.nombre}${c.tipo === 'ahorro' ? ' (ahorro)' : ''}`]);
    const tarjetas = D.lista(d, 'tarjetas').map((t) => [`tarjeta:${t.id}`, `💳 Pagar ${t.nombre}`]);
    return `<div class="editor" data-editor="mover"><h3 class="ed-tit">${ic('sync')} Pasar dinero o pagar un crédito</h3>
      ${editorHTML([
        { k: 'de', label: 'Sale de', tipo: 'select', opciones: cuentas },
        { k: 'a', label: 'Va a', tipo: 'select', opciones: [...cuentas, ...tarjetas] },
        { k: 'monto', label: 'Cuánto', tipo: 'dinero' },
        { k: 'fecha', label: 'Fecha', tipo: 'fecha' },
      ], { de: pre.de ? `cuenta:${pre.de}` : cuentas[0]?.[0], a: pre.a || (cuentas.find(([v]) => v !== `cuenta:${pre.de}`) || [])[0], monto: '', fecha: hoy() })}
      <p class="nota">Si eliges una tarjeta en "Va a", se anota como pago de ese crédito y baja lo que debes.</p>
      <p class="error" id="error-editor"></p><div class="botones"><button class="btn prim" data-acc="mover-guardar">Guardar</button><button class="btn" data-acc="cancelar">Cancelar</button></div></div>`;
  }
  // Tarjeta de un banco: lo que tienes y lo que debes AHÍ (sin sumar todo junto)
  function tarjetaBanco(g, mes) {
    const d = db(); const mv = D.movimientoBanco(d, g.nombre, mes); const esEf = g.nombre === 'Efectivo';
    const lineas = [];
    if (g.cuentas.some((c) => c.tipo !== 'ahorro')) lineas.push([esEf ? '💵 En efectivo' : '💵 Disponible', m(g.disponible)]);
    if (g.cuentas.some((c) => c.tipo === 'ahorro')) lineas.push(['🐷 Ahorro', m(g.ahorrado)]);
    for (const t of g.tarjetas) {
      lineas.push([`💳 Debo${g.tarjetas.length > 1 ? ` (${esc(t.nombre)})` : ''}`, `<span class="rojo-t">${m(t.deuda)}</span>`]);
      if (t.limite) lineas.push(['　Puedo usar', m(Number(t.limite) - t.deuda)]);
    }
    return `<button class="banco-c" data-acc="ver-banco" data-banco="${esc(g.nombre)}"><div class="bc-top"><span class="bc-ini">${esEf ? '💵' : esc(g.nombre.slice(0, 2).toUpperCase())}</span><b>${esc(g.nombre)}</b>${ic('ir')}</div>
      <div class="bc-body">${lineas.map(([a, b]) => `<span class="bc-l"><span>${a}</span><b>${b}</b></span>`).join('')}
      ${mv.entro || mv.salio ? `<span class="nota">Este mes: entró ${m(mv.entro)} · salió ${m(mv.salio)}</span>` : ''}</div></button>`;
  }
  // Debajo de la cantidad: cómo quedó la cuenta después de ese movimiento ("BBVA quedó $3,700")
  function efectoEnCuenta(x) {
    const d = db(); const esTj = x.pagoTipo === 'tarjeta' && (x.tipo === 'gasto' || x.tipo === 'ajuste');
    const id = x.tipo === 'pagoTarjeta' ? x.cuenta : x.cuenta; if (!id) return '';
    const hh = D.historial(d, esTj ? 'tarjeta' : 'cuenta', id);
    const f = hh.filas.find((y) => y.mov?.id === x.id); if (!f) return '';
    const nombre = esTj ? D.obtener(d, 'tarjetas', id)?.nombre : D.obtener(d, 'cuentas', id)?.nombre;
    return `<small>${esc(nombre || '')} ${esTj ? 'debías' : 'quedó'} ${m(f.saldo)}</small>`;
  }

  // ───────── Ajustes ─────────
  function pantallaAjustes() {
    const d = db(); const a = d.ajustes; const h = hoy();
    const ref = D.ingresoReferencia(d, h);
    const campos = [
      { k: 'nombre', label: '¿Cómo te llamo?', tipo: 'texto' },
      { k: 'cuentaPredeterminada', label: 'Cuenta que uso si no digo cuál', tipo: 'select', opciones: opcionesCuentas() },
      { k: 'umbralMicroModo', label: 'Qué cuenta como microgasto', tipo: 'select', opciones: [['auto', `Automático (ahora: hasta ${D.dinero(D.umbralMicro({ ...d, ajustes: { ...a, umbralMicroModo: 'auto' } }, h))})`], ['manual', 'Lo pongo yo']] },
      { k: 'umbralMicro', label: 'Microgasto: gastos de hasta', tipo: 'dinero', ayuda: 'Solo si elegiste "Lo pongo yo".' },
      { k: 'topeMicroModo', label: 'Tope de microgastos al mes', tipo: 'select', opciones: [['auto', 'Automático (un % de lo que gano)'], ['manual', 'Una cantidad fija']] },
      { k: 'topeMicroPct', label: 'Porcentaje de lo que gano (automático)', tipo: 'numero', ayuda: `5% es una buena base. ${ref ? `Ganas en promedio ${D.dinero(ref)} al mes.` : 'Se ajusta solo cuando tenga al menos un mes completo de tus ingresos; mientras, usa $600.'}` },
      { k: 'topeMicro', label: 'Cantidad fija al mes', tipo: 'dinero', ayuda: 'Solo si elegiste "Una cantidad fija".' },
      { k: 'avisosDiasAntes', label: 'Avisarme cuántos días antes', tipo: 'numero' },
      { k: 'cantidadesEnAvisos', label: 'Mostrar cantidades en las notificaciones', tipo: 'bool', ayuda: 'Apagado es más privado: la notificación no dice cuánto.' },
    ];
    if (!S.ES_PC) campos.push({ k: 'bloqueoMinutos', label: 'Bloquear el cel si salgo de la app por (minutos)', tipo: 'numero' });
    return `<div class="tarjeta"><div class="editor" data-editor="ajustes" style="margin:0;background:none;border:0;padding:0">${editorHTML(campos, a, 'aj')}<p class="error" id="error-editor"></p>
      <div class="botones"><button class="btn prim" data-acc="ajustes-guardar">Guardar ajustes</button></div></div></div>
      <div class="tarjeta"><h2>Tope de microgastos ahora</h2>Gastos de hasta <b>${m(D.umbralMicro(d, h))}</b> cuentan como microgasto. Tope del mes: <b>${m(D.topeMicro(d, h))}</b>.</div>
      <div class="tarjeta"><h2>${ic('alerta')} Empezar de cero</h2><p class="nota" style="margin-top:0">Borra bancos, tarjetas, movimientos, préstamos, metas, negocios y gastos fijos. Se quedan tus suscripciones, tus NIPs, tus categorías y estos ajustes. Antes se guarda un respaldo.</p>
        <div class="botones"><button class="btn peligro" data-acc="cero-borrar">Borrar todo menos suscripciones</button></div></div>`;
  }

  // ───────── Conexión y seguridad ─────────
  function pantallaConexion() {
    const cfg = window.ECONOMUA_CONFIG || {};
    if (S.ES_PC) {
      const e = E.estadoPC || {};
      return `<div class="tarjeta"><h2>☁ Google Drive</h2>
          <p>${e.driveConectado ? '✅ Conectado' : '❌ Sin conectar'}${e.ultimaSync ? ` · ${esc(e.ultimaSync)}` : ''}${e.celConAvisos ? ' · 🔔 Cel con avisos' : ''}</p>
          ${e.error ? `<p class="error">${esc(e.error)}</p>` : ''}
          <div class="editor" data-editor="google">${editorHTML([
            { k: 'clientIdWeb', label: 'ID de cliente WEB (para el cel)', tipo: 'texto', ancho: true },
            { k: 'clientIdEscritorio', label: 'ID de cliente de ESCRITORIO (para esta PC)', tipo: 'texto', ancho: true },
            { k: 'secretoEscritorio', label: 'Secreto del cliente de ESCRITORIO', tipo: 'clave', ancho: true, ayuda: e.tieneSecreto ? 'Ya está guardado (cifrado). Déjalo vacío para no cambiarlo.' : '' },
            { k: 'paginaCel', label: 'Dirección de la app del cel (GitHub Pages)', tipo: 'texto', ancho: true },
          ], { clientIdWeb: e.clientIdWeb || (S.driveConfigurado() ? cfg.clientIdWeb : ''), clientIdEscritorio: e.clientIdEscritorio || '', paginaCel: e.paginaCel || cfg.paginaCel || 'https://johncitoymeru-eng.github.io/economua/' }, 'g')}
          <p class="error" id="error-editor"></p>
          <div class="botones"><button class="btn" data-acc="google-guardar">1. Guardar datos de Google</button><button class="btn prim" data-acc="google-conectar">2. Conectar con Google Drive</button>
          <button class="btn" data-acc="google-sync">Sincronizar ahora</button>${e.driveConectado ? '<button class="btn peligro" data-acc="google-desconectar">Desconectar Drive</button>' : ''}</div></div>
          <p class="nota">La guía paso a paso está en el archivo <b>LEEME - Como conectar.txt</b> de tu carpeta economua.</p></div>
        <div class="tarjeta"><h2>📱 Tu cel</h2>${cfg.paginaCel || e.paginaCel ? `<p>Abre en Chrome de tu cel: <span class="mono">${esc(e.paginaCel || cfg.paginaCel)}</span> y elige "Agregar a pantalla principal".</p>` : '<p class="nota">Primero termina la conexión con Google y sube la carpeta app a GitHub.</p>'}</div>
        <div class="tarjeta"><h2>${ic('subir')} Actualizar el cel solo (GitHub)</h2>
          ${S.github.configurado(db()) ? `<p>✅ Configurado: cuando haya versión nueva, el botón <b>Actualizar ahora</b> también la sube a tu cel${S.github.repo(db()) ? ` (repositorio <span class="mono">${esc(S.github.repo(db()).owner)}/${esc(S.github.repo(db()).repo)}</span>)` : ''}.</p>` : `<p>Así ya no tienes que arrastrar archivos a GitHub. Se hace <b>una sola vez</b>:</p>
          <ol class="pasos"><li>Entra a <span class="mono">github.com/settings/personal-access-tokens/new</span></li><li>Nombre: <b>Economua</b>. Vencimiento: el más largo que te deje.</li><li>En <b>Repository access</b> elige <b>Only select repositories</b> y escoge el repositorio de tu app.</li><li>En <b>Permissions → Repository permissions → Contents</b> elige <b>Read and write</b>.</li><li>Toca <b>Generate token</b>, cópialo y pégalo aquí abajo.</li></ol>`}
          <div class="editor" data-editor="github" style="margin-top:10px">${editorHTML([{ k: 'githubToken', label: S.github.configurado(db()) ? 'Token nuevo (déjalo vacío para no cambiarlo)' : 'Token de GitHub', tipo: 'clave', ancho: true }, { k: 'githubRepo', label: 'Repositorio (solo si no lo encuentra solo, ej. usuario/economua)', tipo: 'texto', ancho: true }], { githubRepo: db().ajustes.githubRepo || '' })}
          <p class="error" id="error-github"></p><div class="botones"><button class="btn prim" data-acc="github-guardar">Guardar</button>${S.github.configurado(db()) ? '<button class="btn" data-acc="github-subir">Subir al cel ahora</button><button class="btn peligro" data-acc="github-quitar">Quitar token</button>' : ''}</div></div></div>
        <div class="tarjeta"><h2>🖥️ Esta PC</h2>
          <label class="interruptor"><input type="checkbox" data-acc2="inicio-windows" ${e.inicioWindows ? 'checked' : ''}> <span>Abrir Economua en segundo plano al encender la PC</span></label>
          <div class="botones"><button class="btn" data-acc="probar-aviso">Probar notificación en esta PC</button><button class="btn" data-acc="respaldo">Guardar un respaldo cifrado ahora</button></div>
          <p class="nota">Respaldos automáticos (cifrados) en la carpeta datos\\respaldos: uno por día, se guardan los últimos 30.</p></div>
        <div class="tarjeta"><h2>🔒 Seguridad</h2>
          <div class="editor" data-editor="pass">${editorHTML([{ k: 'nueva', label: 'Contraseña nueva (mínimo 8)', tipo: 'clave' }, { k: 'nueva2', label: 'Repite la contraseña nueva', tipo: 'clave' }], {}, 'pw')}<p class="error" id="error-pass"></p>
          <div class="botones"><button class="btn" data-acc="cambiar-pass">Cambiar contraseña</button></div></div>
          <div class="botones"><button class="btn peligro" data-acc="olvidar-pc">Olvidar esta PC (pedir contraseña al abrir)</button></div></div>`;
    }
    const perm = typeof Notification !== 'undefined' ? Notification.permission : 'no';
    return `<div class="tarjeta"><h2>☁ Google Drive</h2><p id="drive-estado">${S.tokenValido() ? '✅ Conectado' : '⚪ Toca "Sincronizar ahora" para conectar'}</p>
        <div class="botones"><button class="btn prim" data-acc="cel-sync">Sincronizar ahora</button></div>
        <p class="nota">Lo que anotas aquí se guarda cifrado en el cel y se manda a tu PC por una carpeta privada de Drive. Funciona sin internet y se manda cuando vuelve la señal.</p></div>
      <div class="tarjeta"><h2>🔔 Notificaciones</h2><p>${perm === 'granted' ? '✅ Activadas' : perm === 'denied' ? '❌ Bloqueadas en Chrome (actívalas en los ajustes del sitio)' : '⚪ Sin activar'}</p>
        <div class="botones">${perm !== 'granted' ? '<button class="btn prim" data-acc="cel-notif">Activar notificaciones</button>' : ''}<button class="btn" data-acc="cel-probar">Probar notificación</button></div>
        <p class="nota">Con la app cerrada, el aviso llega cuando tu PC está prendida (ella manda el toque) y además Chrome revisa tus fechas una vez al día.</p></div>
      <div class="tarjeta"><h2>🔒 Seguridad</h2>
        <div class="botones"><button class="btn" data-acc="cel-bloquear">Bloquear ahora</button><button class="btn peligro" data-acc="cel-olvidar">Olvidar este cel</button></div>
        <div class="campo" style="margin-top:12px"><label for="cel-pass">Volver a registrar mi huella (escribe tu contraseña)</label><div style="display:flex;gap:8px"><input id="cel-pass" type="password" autocomplete="current-password" style="flex:1"><button class="btn" data-acc="cel-huella">Registrar huella</button></div></div>
        <p class="nota">La contraseña se cambia desde la PC.</p></div>`;
  }

  // ───────── HTML por pantalla ─────────
  function html(p) {
    let h;
    switch (p) {
      case 'inicio': h = pantallaInicio(); break;
      case 'bancos': h = pantallaBancos(); break;
      case 'resumen': h = pantallaResumen(); break;
      case 'movimientos': h = pantallaMovimientos(); break;
      case 'pagos': h = pantallaPagos(); break;
      case 'mas': h = pantallaMas(); break;
      case 'ajustes': h = pantallaAjustes(); break;
      case 'conexion': h = pantallaConexion(); break;
      case 'claves': h = pantallaClaves(); break;
      default: h = COL[p] ? pantallaLista(p) : '<div class="vacio">Pantalla no encontrada.</div>';
    }
    // Ventanas que se pueden abrir desde cualquier pantalla
    const ab = E.abierto;
    if (ab === 'menu-mov') h += menuMovimientos();
    else if (ab === 'mover') h += editorMover();
    else if (ab === 'nuevo-clave') h += editorClave({ id: 'nuevo', banco: E.claveBanco || '' });
    else if (ab && String(ab).startsWith('mov:')) { const x = D.obtener(db(), 'movimientos', ab.slice(4)); if (x) h += editorMovimiento(x, x.id); }
    else if (ab && D.obtener(db(), 'secretos', ab)) h += editorClave(D.obtener(db(), 'secretos', ab));
    return h;
  }

  // ───────── Acciones ─────────
  const errorEditor = (t) => { const el = document.getElementById('error-editor'); if (el) el.textContent = t; else aviso(t); };
  const leerEditorAbierto = () => { const ed = document.querySelector('.editor[data-editor]'); return ed ? leerEditor(ed) : {}; };
  const montoDe = (id) => { const v = Number(String(document.getElementById(id)?.value || '').replace(/[$\s,]/g, '')); return isFinite(v) && v > 0 ? v : null; };
  const listo = (texto, deshacer) => { app.guardar(); aviso(texto, deshacer ? { texto: 'Deshacer', fn: () => { deshacer(); app.guardar(); app.render(); } } : null); };

  function guardarRegistro(col, id) {
    const d = db();
    const v = leerEditorAbierto();
    if (col === 'movimientos') {
      if (!numeroValido(v.monto) || v.monto <= 0) return errorEditor('Escribe un monto mayor a 0.');
      if (!v.fecha) return errorEditor('Pon la fecha.');
      const r = id === 'nuevo' ? {} : { ...D.obtener(d, 'movimientos', id) };
      if (r.tipo === 'ajuste') { Object.assign(r, { monto: v.monto, signo: Number(v.signo) < 0 ? -1 : 1, fecha: v.fecha, descripcion: v.descripcion || r.descripcion }); D.guardar(d, 'movimientos', r); app.cerrar(); listo('Cambios guardados'); return; }
      Object.assign(r, { tipo: v.tipo, monto: v.monto, descripcion: v.descripcion, fecha: v.fecha });
      if (v.tipo === 'gasto') { const p = pagoLeer(v.pago); Object.assign(r, { categoria: v.categoria, cuenta: p.id, pagoTipo: p.tipo }); if (v.micro === 'si') r.micro = true; else if (v.micro === 'no') r.micro = false; else delete r.micro; }
      if (v.tipo === 'ingreso') Object.assign(r, { fuente: v.fuente, cuenta: v.cuenta, pagoTipo: 'cuenta' });
      if (v.tipo === 'transferencia' || v.tipo === 'pagoTarjeta') { if (!v.cuenta || !v.destino) return errorEditor('Elige de dónde sale y a dónde llega.'); if (v.tipo === 'transferencia' && v.cuenta === v.destino) return errorEditor('La cuenta de salida y la de llegada deben ser distintas.'); Object.assign(r, { cuenta: v.cuenta, destino: v.destino, pagoTipo: 'cuenta' }); }
      if (!r.descripcion) r.descripcion = v.tipo === 'gasto' ? D.categoria(d, r.categoria).nombre : v.tipo === 'ingreso' ? D.fuente(d, r.fuente).nombre : v.tipo === 'transferencia' ? 'Transferencia' : 'Pago de tarjeta';
      delete r.auto;
      D.guardar(d, 'movimientos', r);
      app.cerrar(); listo(id === 'nuevo' ? 'Movimiento agregado' : 'Cambios guardados');
      return;
    }
    const cfg = COL[col];
    const r = id === 'nuevo' ? { ...(cfg.nuevo ? cfg.nuevo() : {}) } : { ...D.obtener(d, col, id) };
    const err = cfg.aplicar(r, v);
    if (err) return errorEditor(err);
    const nuevoTotal = r._ajuste; delete r._ajuste;
    const guardado = D.guardar(d, col, r);
    if (nuevoTotal != null) D.ajustarSaldo(d, col === 'tarjetas' ? 'tarjeta' : 'cuenta', guardado.id, nuevoTotal, 'total');
    const extra = cfg.despues ? cfg.despues(guardado, id === 'nuevo') : null;
    app.cerrar(); listo(extra || (id === 'nuevo' ? `Agregué ${cfg.nombre}` : 'Cambios guardados'));
  }
  function borrarRegistro(boton, col, id) {
    const d = db(); const cfg = COL[col] || {};
    const r = D.obtener(d, col, id); if (!r) return;
    const no = cfg.noBorrar?.(r); if (no) return errorEditor(no);
    if (!boton.classList.contains('confirmar')) {
      boton.classList.add('confirmar');
      const aviso2 = cfg.antesDeBorrar?.(r);
      boton.textContent = aviso2 ? `${aviso2} Toca otra vez para borrar.` : '¿Seguro? Toca otra vez para borrar';
      return;
    }
    const copia = D.borrar(d, col, id);
    app.cerrar(); listo('Borrado', () => D.restaurar(db(), col, copia));
  }

  async function accion(a, el) {
    const d = db(); const id = el.dataset.id;
    switch (a) {
      case 'nuevo': app.abrir('nuevo'); return;
      case 'editar': app.abrir(id); return;
      case 'cancelar': app.cerrar(); return;
      case 'guardar': guardarRegistro(el.dataset.col, id); return;
      case 'borrar': borrarRegistro(el, el.dataset.col, id); return;
      case 'filtro': E.filtros.tipo = el.dataset.v; E.filtros.cat = ''; app.render(); return;
      case 'filtro-cat': E.filtros.cat = el.dataset.v; app.render(); return;
      case 'filtro-pagos': E.pagosFiltro = el.dataset.v; app.render(); return;
      case 'mes': E.filtros.mes = D.mesDe(D.sumarMeses(E.filtros.mes + '-01', Number(el.dataset.v))); app.render(); return;
      case 'sus-cancelar': { const s = { ...D.obtener(d, 'suscripciones', id) }; const antes = { ...s }; s.estado = 'cancelada'; s.renueva = false; D.guardar(d, 'suscripciones', s); app.cerrar(); listo(`${s.nombre} ya no se renovará. La puedes usar hasta el ${D.fechaBonita(s.proxima, hoy())}.`, () => D.guardar(db(), 'suscripciones', antes)); return; }
      case 'sus-reactivar': {
        const s = { ...D.obtener(d, 'suscripciones', id) }; const antes = { ...s };
        if (s.estado === 'cancelada' && s.proxima >= hoy()) { s.estado = 'activa'; s.renueva = true; D.guardar(d, 'suscripciones', s); app.cerrar(); listo(`${s.nombre} se volverá a renovar el ${D.fechaBonita(s.proxima, hoy())}.`, () => D.guardar(db(), 'suscripciones', antes)); return; }
        s.inicio = hoy(); s.proxima = D.siguientePeriodo(hoy(), s.frecuencia, Number(hoy().slice(8, 10))); s.estado = 'activa'; s.renueva = true;
        const g = D.guardar(d, 'suscripciones', s); const mov = D.pagoDeSuscripcion(d, g, hoy(), false);
        app.cerrar(); listo(`Reactivé ${s.nombre} desde hoy y registré el pago. Se renueva el ${D.fechaBonita(s.proxima, hoy())}.`, () => { D.guardar(db(), 'suscripciones', antes); if (mov) D.borrar(db(), 'movimientos', mov.id); });
        return;
      }
      case 'sus-pago': { const s = D.obtener(d, 'suscripciones', id); const mov = D.pagoDeSuscripcion(d, s, hoy(), false); app.cerrar(); listo(`Registré el pago de ${s.nombre}: ${D.dinero(s.monto)}`, () => mov && D.borrar(db(), 'movimientos', mov.id)); return; }
      case 'fijo-pagado': {
        const f = D.obtener(d, 'fijos', id);
        const mov = D.guardar(d, 'movimientos', { id: `auto-fijo-${f.id}-${D.mesDe(hoy())}`, tipo: 'gasto', monto: Number(f.monto) || 0, fecha: hoy(), categoria: f.categoria || 'hogar', descripcion: f.nombre, cuenta: f.pagaCon || d.ajustes.cuentaPredeterminada, pagoTipo: f.pagaTipo || 'cuenta', fijo: f.id });
        if (E.abierto) app.cerrar(); else app.render();
        listo(`Marqué ${f.nombre} como pagado`, () => D.borrar(db(), 'movimientos', mov.id)); return;
      }
      case 'neg-cobrar': {
        const n = { ...D.obtener(d, 'negocios', id) }; const antes = { ...n };
        const monto = (Number(n.ganancia) || 0) - (Number(n.costo) || 0);
        if (monto <= 0) return errorEditor('Pon cuánto ganaste en "Lo que podría ganar" antes de pasarlo a ingreso.');
        const mov = D.guardar(d, 'movimientos', { tipo: 'ingreso', monto, fecha: hoy(), fuente: 'ventas', descripcion: n.nombre, cuenta: d.ajustes.cuentaPredeterminada, pagoTipo: 'cuenta' });
        n.estado = 'cobrado'; D.guardar(d, 'negocios', n);
        app.cerrar(); listo(`Pasé ${D.dinero(monto)} a ingresos. Puedes cambiar la cuenta o la fuente en Movimientos.`, () => { D.borrar(db(), 'movimientos', mov.id); D.guardar(db(), 'negocios', antes); });
        return;
      }
      case 'prest-abono': {
        const monto = montoDe(`abono-${id}`); if (!monto) return errorEditor('Escribe cuánto abonó.');
        const p = { ...D.obtener(d, 'prestamos', id) }; const antes = { ...p, abonos: [...(p.abonos || [])] };
        p.abonos = [...(p.abonos || []), { monto, fecha: hoy(), cuenta: p.cuenta || null }]; D.guardar(d, 'prestamos', p);
        app.render(); listo(`Abono de ${D.dinero(monto)} agregado. Queda ${D.dinero(Math.max(0, D.prestamoSaldo(p)))}.`, () => D.guardar(db(), 'prestamos', antes)); return;
      }
      case 'meta-apartar': case 'meta-sacar': {
        const monto = montoDe(`meta-${id}`); if (!monto) return errorEditor('Escribe la cantidad.');
        const mt = { ...D.obtener(d, 'metas', id) }; const antes = { ...mt };
        mt.ahorrado = Math.max(0, (Number(mt.ahorrado) || 0) + (a === 'meta-apartar' ? monto : -monto)); D.guardar(d, 'metas', mt);
        app.render(); listo(a === 'meta-apartar' ? `Apartaste ${D.dinero(monto)} para ${mt.nombre}` : `Sacaste ${D.dinero(monto)} de ${mt.nombre}`, () => D.guardar(db(), 'metas', antes)); return;
      }
      case 'tarjeta-datos': {
        const ed = el.closest('.editor'); const v = leerEditor(ed);
        if (v.diaCorte != null && !(v.diaCorte >= 1 && v.diaCorte <= 31)) return errorEditor('El día de corte debe ser del 1 al 31.');
        if (v.diaPago != null && !(v.diaPago >= 1 && v.diaPago <= 31)) return errorEditor('El día de pago debe ser del 1 al 31.');
        const t = { ...D.obtener(d, 'tarjetas', id) }; const antes = { ...t };
        if (numeroValido(v.limite)) t.limite = v.limite; if (v.diaCorte) t.diaCorte = v.diaCorte; if (v.diaPago) t.diaPago = v.diaPago;
        if (v.diaCorte && v.diaPago) delete t.diasSinConfirmar;
        D.guardar(d, 'tarjetas', t); app.cerrar(); listo(`${t.nombre}: guardado`, () => D.guardar(db(), 'tarjetas', antes)); return;
      }
      case 'tarjeta-pagar': {
        const ed = el.closest('.editor'); const v = leerEditor(ed);
        if (!(v.pagoMonto > 0)) return errorEditor('Escribe cuánto pagaste.');
        const mov = D.guardar(d, 'movimientos', { tipo: 'pagoTarjeta', monto: v.pagoMonto, fecha: hoy(), cuenta: v.pagoCuenta, destino: id, descripcion: 'Pago de tarjeta' });
        app.cerrar(); listo(`Pago registrado. Ahora debes ${D.dinero(D.deudaTarjeta(d, id))}`, () => D.borrar(db(), 'movimientos', mov.id)); return;
      }
      case 'ev-guardar': {
        const ed = el.closest('.editor'); const v = leerEditor(ed); const col = el.dataset.col;
        const r = { ...D.obtener(d, col, id) }; const antes = { ...r };
        if (v.monto != null && !numeroValido(v.monto)) return errorEditor('Revisa la cantidad.');
        if (col === 'suscripciones') { if (v.monto != null) r.monto = v.monto; if (v.proxima) r.proxima = v.proxima; r.estado = v.estado; r.renueva = v.estado === 'activa'; }
        if (col === 'fijos') { if (!(v.dia >= 1 && v.dia <= 31)) return errorEditor('El día debe ser del 1 al 31.'); if (v.monto != null) r.monto = v.monto; r.dia = v.dia; }
        D.guardar(d, col, r); app.cerrar(); listo('Cambios guardados', () => D.guardar(db(), col, antes)); return;
      }
      case 'banco-nuevo': app.abrir('nuevo-banco'); return;
      case 'mov-menu': app.abrir('menu-mov'); return;
      case 'mover': E.mover = { de: el.dataset.de || '', a: el.dataset.a || '' }; app.abrir('mover'); return;
      case 'mover-guardar': {
        const v = leerEditor(el.closest('.editor'));
        if (!(v.monto > 0)) return errorEditor('Escribe cuánto.');
        if (!v.de || !v.a || v.de === v.a) return errorEditor('Elige de dónde sale y a dónde va (no puede ser la misma).');
        const de = v.de.split(':')[1]; const [tipoA, idA] = v.a.split(':');
        const mov = tipoA === 'tarjeta'
          ? D.guardar(d, 'movimientos', { tipo: 'pagoTarjeta', monto: v.monto, fecha: v.fecha || hoy(), cuenta: de, destino: idA, descripcion: 'Pago de tarjeta' })
          : D.guardar(d, 'movimientos', { tipo: 'transferencia', monto: v.monto, fecha: v.fecha || hoy(), cuenta: de, destino: idA, descripcion: 'Pasé dinero' });
        app.cerrar(); listo(tipoA === 'tarjeta' ? 'Pago del crédito guardado' : 'Guardado', () => D.borrar(db(), 'movimientos', mov.id)); return;
      }
      case 'ya-lo-vi': { const [tipo, idE, fecha] = el.dataset.ev.split('|'); D.marcarVisto(d, { tipo, id: idE, fecha }, hoy()); app.guardar(); app.render(); return; }
      case 'cero-no': D.guardarAjustes(d, { reinicio20261128: 'no' }); app.guardar(); app.render(); return;
      case 'cero-borrar': {
        if (!el.classList.contains('confirmar')) { el.classList.add('confirmar'); el.textContent = 'Toca otra vez para borrar'; return; }
        el.disabled = true; el.textContent = 'Borrando…';
        try { if (S.ES_PC) await S.pc.respaldo(); } catch (e) { /* si falla el respaldo manual, quedan los automáticos */ }
        const n = D.empezarDeCero(d); await app.guardarYa?.(); app.render();
        aviso(`Listo: borré ${n} registro(s). Quedaron tus suscripciones. Ahora agrega tus bancos.`); return;
      }
      case 'github-guardar': {
        const ed = document.querySelector('[data-editor="github"]'); const v = leerEditor(ed);
        const cambios = { githubRepo: (v.githubRepo || '').trim() }; if (v.githubToken) cambios.githubToken = v.githubToken.trim();
        if (!cambios.githubToken && !S.github.configurado(d)) { document.getElementById('error-github').textContent = 'Pega el token.'; return; }
        D.guardarAjustes(d, cambios); app.guardarYa?.(); app.render(); aviso('Guardado. Toca "Subir al cel ahora" para probar.'); return;
      }
      case 'github-quitar': D.guardarAjustes(d, { githubToken: '' }); app.guardarYa?.(); app.render(); aviso('Quité el token.'); return;
      case 'github-subir': {
        el.disabled = true; el.textContent = 'Subiendo…';
        try { const n = await S.github.subir(d, (t) => { el.textContent = t; }); aviso(n ? `Listo: subí ${n} archivo(s). Tu cel se actualiza al abrir la app.` : 'Tu cel ya tiene todo al día.'); }
        catch (e) { document.getElementById('error-github').textContent = e.message; }
        el.disabled = false; el.textContent = 'Subir al cel ahora'; return;
      }
      case 'mov-editar': app.abrir('mov:' + id); return;
      case 'ver-banco': E.bancoSel = el.dataset.banco; E.histTodo = false; if (app.estado.pantalla !== 'bancos') app.ir('bancos'); else app.render(); document.querySelector('main')?.scrollTo(0, 0); return;
      case 'hist-todo': E.histTodo = true; app.render(); return;
      case 'ir-a': app.ir(el.dataset.p); return;
      case 'ir-gastos': E.filtros.tipo = el.dataset.v || 'todos'; E.filtros.mes = D.mesDe(hoy()); app.ir('movimientos'); return;
      case 'ev-ir': app.ir('pagos'); app.abrir(id); return;
      case 'banco-nuevo-ir': E.bancoSel = 'todos'; app.ir('bancos'); app.abrir('nuevo-banco'); return;
      case 'ir-mov': {
        E.filtros.tipo = 'todos'; E.filtros.busca = ''; if (el.dataset.fecha) E.filtros.mes = D.mesDe(el.dataset.fecha);
        app.ir('movimientos'); app.abrir(id); return;
      }
      case 'mov-nuevo': E.abierto = null; app.estado.abierto = null; app.nuevoMovimiento(el.dataset.tipo); return;
      case 'clave-nueva': E.claveVisible = null; E.claveBanco = el.dataset.banco || ''; app.abrir('nuevo-clave'); return;
      case 'clave-cerrar': E.claveVisible = null; app.cerrar(); return;
      case 'clave-ocultar': E.claveVisible = null; app.render(); return;
      case 'clave-pass-no': E.pedirPass = null; app.render(); return;
      case 'clave-editar': {
        if (!(E.claveVisible && E.claveVisible.id === id && E.claveVisible.hasta > Date.now())) { aviso('Primero toca 👁️ Ver para confirmar que eres tú.'); return; }
        app.abrir(id); return;
      }
      case 'clave-ver': {
        try { if (await app.tieneHuella()) { if (await app.confirmarConHuella()) { mostrarClave(id); return; } } }
        catch (e) { if (e.name === 'NotAllowedError') { aviso('Se canceló. Puedes usar tu contraseña.'); } }
        E.pedirPass = id; app.render(); setTimeout(() => document.getElementById('clave-pass')?.focus(), 50); return;
      }
      case 'clave-pass-ok': {
        const pass = document.getElementById('clave-pass')?.value || '';
        el.disabled = true; el.textContent = 'Revisando…';
        try { await app.confirmarContrasena(pass); mostrarClave(id); }
        catch { el.disabled = false; el.textContent = 'Ver clave'; errorEditor('Contraseña incorrecta.'); }
        return;
      }
      case 'clave-copiar': { const x = D.obtener(d, 'secretos', id); try { await navigator.clipboard.writeText(x?.valor || ''); aviso('Copiada. Se borra del portapapeles en 30 segundos.'); setTimeout(() => navigator.clipboard.writeText('').catch(() => {}), 30000); } catch { aviso('No se pudo copiar.'); } return; }
      case 'clave-guardar': {
        const nombre = document.getElementById('cl-nombre')?.value.trim(); const valor = document.getElementById('cl-valor')?.value.trim(); const nota = document.getElementById('cl-nota')?.value.trim();
        if (!nombre) return errorEditor('Ponle un nombre para reconocerla.');
        if (!valor) return errorEditor('Escribe la clave o NIP.');
        const r = id === 'nuevo' ? {} : { ...D.obtener(d, 'secretos', id) };
        Object.assign(r, { nombre, valor, nota }); delete r.banco; D.guardar(d, 'secretos', r);
        E.claveVisible = null; app.guardarYa?.(); app.cerrar(); aviso('Clave guardada (cifrada).'); return;
      }
      case 'clave-borrar': {
        if (el.dataset.seguro !== '1') { el.dataset.seguro = '1'; el.textContent = 'Toca otra vez para borrar'; return; }
        const viejo = D.borrar(d, 'secretos', id); E.claveVisible = null; app.cerrar();
        listo('Clave borrada.', () => D.restaurar(db(), 'secretos', viejo)); return;
      }
      case 'banco-editar': if (el.dataset.banco && app.estado.pantalla !== 'bancos') { E.bancoSel = el.dataset.banco; app.ir('bancos'); } app.abrir(id); return;
      case 'banco-ajustar': {
        const v = Number(String(document.getElementById('aj-monto')?.value || '').replace(/[$\s,]/g, ''));
        if (!isFinite(v) || String(document.getElementById('aj-monto')?.value || '').trim() === '') return errorEditor('Escribe la cantidad.');
        const tipo = el.dataset.tipo; const modo = el.dataset.modo;
        const col = tipo === 'tarjeta' ? 'tarjetas' : 'cuentas'; const campoIni = tipo === 'tarjeta' ? 'deudaInicial' : 'saldoInicial';
        void campoIni; const r = D.obtener(d, col, id);
        const actual = tipo === 'tarjeta' ? D.deudaTarjeta(d, id) : D.saldoCuenta(d, id);
        const aj = D.ajustarSaldo(d, tipo === 'tarjeta' ? 'tarjeta' : 'cuenta', id, v, modo);
        const nuevo = tipo === 'tarjeta' ? D.deudaTarjeta(d, id) : D.saldoCuenta(d, id);
        app.cerrar(); listo(tipo === 'tarjeta' ? `${r.nombre}: debías ${D.dinero(actual)}, ahora debes ${D.dinero(nuevo)}` : `${r.nombre}: tenías ${D.dinero(actual)}, ahora tienes ${D.dinero(nuevo)}`, aj ? () => D.borrar(db(), 'movimientos', aj.id) : null);
        return;
      }
      case 'banco-opciones': { const col = el.dataset.tipo === 'tarjeta' ? 'tarjetas' : 'cuentas'; E.pantalla = col; E.abierto = id; history.replaceState({ p: col, abierto: id }, ''); app.render(); return; }
      case 'banco-crear': {
        const v = leerEditorAbierto();
        if (!v.nombre) return errorEditor('Escribe el nombre del banco.');
        if (D.bancos(d).some((g) => g.nombre.toLowerCase() === v.nombre.trim().toLowerCase())) return errorEditor('Ese banco ya está. Tócalo en la lista para cambiar sus cantidades.');
        const nombre = v.nombre.trim(); const creados = [];
        const digital = /mercado pago|paypal|spin|didi|uala|rappi|klar|stori|nu\b/i.test(nombre);
        creados.push(['cuentas', D.guardar(d, 'cuentas', { nombre, banco: nombre, tipo: digital ? 'digital' : 'banco', saldoInicial: Number(v.disponible) || 0 }).id]);
        if (numeroValido(v.ahorro) && v.ahorro > 0) creados.push(['cuentas', D.guardar(d, 'cuentas', { nombre: `${nombre} Ahorro`, banco: nombre, tipo: 'ahorro', saldoInicial: v.ahorro }).id]);
        if ((numeroValido(v.deuda) && v.deuda > 0) || (numeroValido(v.limite) && v.limite > 0)) creados.push(['tarjetas', D.guardar(d, 'tarjetas', { nombre: `${nombre} Crédito`, banco: nombre, limite: v.limite || null, diaCorte: 1, diaPago: 20, deudaInicial: Number(v.deuda) || 0, diasSinConfirmar: true }).id]);
        app.cerrar(); listo(`Agregué ${nombre}`, () => { for (const [c, cid] of creados) D.borrar(db(), c, cid); });
        return;
      }
      case 'banco-agregar': {
        const banco = el.dataset.banco; const que = el.dataset.que;
        let rec;
        if (que === 'ahorro') rec = D.guardar(d, 'cuentas', { nombre: `${banco} Ahorro`, banco, tipo: 'ahorro', saldoInicial: 0 });
        else if (que === 'disponible') rec = D.guardar(d, 'cuentas', { nombre: banco, banco, tipo: /mercado pago|paypal|spin|nu\b/i.test(banco) ? 'digital' : 'banco', saldoInicial: 0 });
        else rec = D.guardar(d, 'tarjetas', { nombre: `${banco} Crédito`, banco, diaCorte: 1, diaPago: 20, deudaInicial: 0, diasSinConfirmar: true });
        app.guardar(); app.abrir(`aj:${rec.id}`);
        aviso(que === 'credito' ? 'Escribe cuánto debes y abajo pon el límite y los días de corte y pago.' : 'Escribe cuánto tienes y toca "Tengo esto en total".');
        return;
      }
      case 'ajustes-guardar': {
        const v = leerEditorAbierto();
        if (v.umbralMicroModo === 'manual' && !(v.umbralMicro > 0)) return errorEditor('Escribe hasta cuánto cuenta como microgasto.');
        if (v.topeMicroModo === 'manual' && !(v.topeMicro > 0)) return errorEditor('Escribe el tope fijo de microgastos.');
        if (v.topeMicroModo === 'auto' && !(v.topeMicroPct > 0 && v.topeMicroPct <= 50)) return errorEditor('El porcentaje debe ser entre 1 y 50.');
        const cambios = { ...v, avisosDiasAntes: Math.min(15, Math.max(1, Math.round(v.avisosDiasAntes || 3))) };
        if ('bloqueoMinutos' in v) cambios.bloqueoMinutos = Math.min(120, Math.max(0, Math.round(v.bloqueoMinutos ?? 5)));
        D.guardarAjustes(d, cambios); app.render(); listo('Ajustes guardados'); return;
      }
      // ── PC ──
      case 'google-guardar': {
        const v = leerEditorAbierto();
        if (!v.clientIdWeb || !v.clientIdEscritorio) return errorEditor('Pega los dos ID de cliente.');
        try { await S.pc.configGoogle(v); E.estadoPC = await S.pc.estado(); aviso('Datos de Google guardados. Ahora toca "2. Conectar con Google Drive".'); app.render(); } catch (e) { errorEditor(e.message); }
        return;
      }
      case 'google-conectar': {
        try { await S.pc.conectarGoogle(); aviso('Se abrió Google en tu navegador. Acepta el permiso y regresa aquí.'); esperarConexion(); } catch (e) { errorEditor(e.message); }
        return;
      }
      case 'google-sync': try { await S.pc.sincronizar(); aviso('Sincronizando…'); setTimeout(async () => { E.estadoPC = await S.pc.estado(); app.render(); }, 4000); } catch (e) { errorEditor(e.message); } return;
      case 'google-desconectar': if (!el.classList.contains('confirmar')) { el.classList.add('confirmar'); el.textContent = '¿Seguro? Toca otra vez para desconectar'; return; } try { await S.pc.desconectarGoogle(); E.estadoPC = await S.pc.estado(); app.render(); aviso('Drive desconectado'); } catch (e) { errorEditor(e.message); } return;
      case 'probar-aviso': try { await S.pc.probarAviso(); aviso('Mira junto al reloj: debe salir una notificación.'); } catch (e) { aviso(e.message); } return;
      case 'respaldo': try { const r = await S.pc.respaldo(); aviso(`Respaldo guardado: ${r.archivo || 'listo'}`); } catch (e) { aviso(e.message); } return;
      case 'cambiar-pass': {
        const v = leerEditor(el.closest('.editor')); const err = document.getElementById('error-pass');
        if ((v.nueva || '').length < 8) { err.textContent = 'Mínimo 8 caracteres.'; return; }
        if (v.nueva !== v.nueva2) { err.textContent = 'No son iguales.'; return; }
        try {
          const r = await S.pc.llaveDispositivo(); if (!r?.mk) { err.textContent = 'Esta PC no está reconocida; vuelve a entrar con tu contraseña y marca "Recordar esta PC".'; return; }
          await S.pc.guardarLlave(await C.envolverConContrasena(C.deB64(r.mk), v.nueva));
          el.closest('.editor').querySelectorAll('input').forEach((i) => { i.value = ''; }); err.textContent = '';
          aviso('Contraseña cambiada. En el cel usa la nueva la próxima vez que te la pida.');
        } catch (e) { err.textContent = e.message; }
        return;
      }
      case 'olvidar-pc': if (!el.classList.contains('confirmar')) { el.classList.add('confirmar'); el.textContent = '¿Seguro? Al abrir te pedirá la contraseña. Toca otra vez.'; return; } await S.pc.olvidarDispositivo(); location.reload(); return;
      // ── Cel ──
      case 'cel-sync': await app.sincronizarCel(true); app.render(); return;
      case 'cel-notif': try { await app.activarNotificacionesCel(); aviso('Notificaciones activadas'); app.render(); } catch (e) { aviso(e.message); } return;
      case 'cel-probar': {
        if (Notification.permission !== 'granted') { aviso('Primero activa las notificaciones.'); return; }
        const reg = await navigator.serviceWorker.ready; await reg.showNotification('Economua', { body: 'Así te van a llegar los avisos de tus pagos.', icon: 'iconos/icono-192.png', badge: 'iconos/icono-192.png', tag: 'prueba' });
        return;
      }
      case 'cel-bloquear': app.bloquear(); return;
      case 'cel-huella': {
        const pass = document.getElementById('cel-pass')?.value || ''; if (!pass) { aviso('Escribe tu contraseña.'); return; }
        try { const mk = await C.abrirConContrasena(await S.kvLeer('llaveSobre'), pass); await app.registrarHuella(mk); document.getElementById('cel-pass').value = ''; aviso('Huella registrada de nuevo'); } catch (e) { aviso(e.message); }
        return;
      }
      case 'cel-olvidar': if (!el.classList.contains('confirmar')) { el.classList.add('confirmar'); el.textContent = '¿Seguro? Se borra todo de este cel (tus datos siguen en la PC). Toca otra vez.'; return; }
        for (const k of ['dispositivo', 'base', 'llaveSobre', 'enviadoHasta', 'baseMod', 'llaveMod', 'tokenDrive', 'avisos', 'llaveAvisos', 'pushClave', 'mostrados']) await S.kvBorrar(k);
        location.reload(); return;
      default: return;
    }
  }
  let reloj = null;
  function esperarConexion() {
    clearInterval(reloj); let vueltas = 0;
    reloj = setInterval(async () => {
      vueltas++;
      try { const e = await S.pc.estado(); E.estadoPC = e; if (e.driveConectado || vueltas > 60) { clearInterval(reloj); if (e.driveConectado) { aviso('✅ Google Drive conectado'); app.render(); } } } catch (er) { /* sigue */ }
    }, 3000);
  }

  function cambio(e) {
    const t = e.target;
    if (t.matches('[data-editor="movimientos"] [data-campo="tipo"]')) {
      const ed = t.closest('.editor'); const v = leerEditor(ed); const id = ed.querySelector('[data-acc="guardar"]').dataset.id;
      const orig = (id !== 'nuevo' && D.obtener(db(), 'movimientos', id)) || {};
      ed.outerHTML = editorMovimiento({ ...orig, ...v, tipo: t.value, cuenta: v.cuenta || orig.cuenta || db().ajustes.cuentaPredeterminada, categoria: v.categoria || orig.categoria || 'otros', fuente: v.fuente || orig.fuente || 'otros-ing' }, id);
    }
    if (t.id === 'cl-mostrar') { const v = document.getElementById('cl-valor'); if (v) v.type = t.checked ? 'text' : 'password'; }
    if (t.dataset.acc2 === 'inicio-windows') S.pc.inicioWindows(t.checked).then(() => aviso(t.checked ? 'Economua se abrirá al encender la PC' : 'Economua ya no se abrirá solo')).catch((er) => aviso(er.message));
  }
  function montar(p, main) {
    if (p === 'claves' && E.claveVer) { const id = E.claveVer; E.claveVer = null; setTimeout(() => accion('clave-ver', { dataset: { id } }), 50); }
    if (p === 'movimientos') {
      const b = main.querySelector('#busca');
      if (b) { b.oninput = () => { E.filtros.busca = b.value; clearTimeout(b._t); b._t = setTimeout(() => { app.render(); const nb = document.querySelector('#busca'); if (nb) { nb.focus(); nb.setSelectionRange(nb.value.length, nb.value.length); } }, 350); }; }
    }
    if (p === 'conexion' && S.ES_PC && !E.estadoPC) S.pc.estado().then((e) => { E.estadoPC = e; app.render(); }).catch(() => {});
    main.querySelectorAll('.fila.tocable').forEach((f) => { f.onkeydown = (ev) => { if (ev.key === 'Enter') f.click(); }; });
  }

  return { html, accion, cambio, montar };
}
