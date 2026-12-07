// Economua — guardar y sincronizar.
//  · En la PC: habla con el programa de fondo (localhost), que guarda el archivo cifrado en tu disco
//    y hace de cartero con Google Drive.
//  · En el cel: guarda una copia cifrada en el teléfono y usa una carpeta privada de Google Drive
//    (appDataFolder: solo esta app la puede ver) como buzón.

export const ES_PC = ['localhost', '127.0.0.1'].includes(location.hostname);

// ───────── Almacén local del navegador (IndexedDB) ─────────
let idbPromesa = null;
function idb() {
  if (!idbPromesa) idbPromesa = new Promise((ok, mal) => {
    const r = indexedDB.open('economua', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
  return idbPromesa;
}
export async function kvLeer(k) { const d = await idb(); return new Promise((ok, mal) => { const t = d.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => ok(t.result); t.onerror = () => mal(t.error); }); }
export async function kvGuardar(k, v) { const d = await idb(); return new Promise((ok, mal) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => ok(); t.onerror = () => mal(t.error); }); }
export async function kvBorrar(k) { const d = await idb(); return new Promise((ok, mal) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => ok(); t.onerror = () => mal(t.error); }); }

// ───────── PC: programa de fondo ─────────
const TOKEN = document.querySelector('meta[name="economua-token"]')?.content || '';
async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  const r = await fetch(ruta, { method: metodo, headers: { 'X-Economua': TOKEN, ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined, cache: 'no-store' });
  if (r.status === 404) return null;
  if (!r.ok) { let msg = `Error ${r.status}`; try { msg = (await r.json()).error || msg; } catch (e) { /* nada */ } throw new Error(msg); }
  const tx = await r.text();
  return tx ? JSON.parse(tx) : {};
}
export const pc = {
  llaveDispositivo: () => api('/api/dispositivo'),
  guardarLlaveDispositivo: (mk) => api('/api/dispositivo', { metodo: 'POST', cuerpo: { mk } }),
  olvidarDispositivo: () => api('/api/dispositivo', { metodo: 'DELETE' }),
  leerLlave: () => api('/api/llave'),
  guardarLlave: (sobre) => api('/api/llave', { metodo: 'PUT', cuerpo: sobre }),
  leerBase: () => api('/api/base'),
  guardarBase: (sobre) => api('/api/base', { metodo: 'PUT', cuerpo: sobre }),
  leerBuzon: () => api('/api/buzon'),
  confirmarBuzon: (nombres) => api('/api/buzon/listo', { metodo: 'POST', cuerpo: { nombres } }),
  avisos: (lista) => api('/api/avisos', { metodo: 'POST', cuerpo: { lista } }),
  estado: () => api('/api/estado'),
  configGoogle: (datos) => api('/api/google/config', { metodo: 'POST', cuerpo: datos }),
  conectarGoogle: () => api('/api/google/conectar', { metodo: 'POST', cuerpo: {} }),
  desconectarGoogle: () => api('/api/google/desconectar', { metodo: 'POST', cuerpo: {} }),
  sincronizar: () => api('/api/sync', { metodo: 'POST', cuerpo: {} }),
  inicioWindows: (activar) => api('/api/inicio-windows', { metodo: 'POST', cuerpo: { activar } }),
  probarAviso: () => api('/api/probar-aviso', { metodo: 'POST', cuerpo: {} }),
  respaldo: () => api('/api/respaldo', { metodo: 'POST', cuerpo: {} }),
};

// ───────── Cel: Google Drive (carpeta privada de la app) ─────────
const CFG = window.ECONOMUA_CONFIG || {};
const ALCANCE = 'https://www.googleapis.com/auth/drive.appdata';
let token = null; let tokenVence = 0; let clienteToken = null;

export function driveConfigurado() { return !!(CFG.clientIdWeb && !CFG.clientIdWeb.startsWith('PEGA')); }
export function tokenValido() { return token && Date.now() < tokenVence - 60000; }

function cargarGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => ok(); s.onerror = () => mal(new Error('No se pudo cargar Google (¿sin internet?)'));
    document.head.appendChild(s);
  });
}
// Tu correo de Google: se recuerda para no tener que elegirlo cada vez
let correoGoogle = '';
export async function prepararGoogle() {
  if (!driveConfigurado()) throw new Error('Falta el ID de Google en config.js');
  await cargarGoogle();
  correoGoogle = (await kvLeer('googleCorreo')) || '';
  const guardado = await kvLeer('tokenDrive');
  if (guardado && Date.now() < guardado.vence - 60000) { token = guardado.token; tokenVence = guardado.vence; }
}
// Debe llamarse desde un toque del usuario (Google abre una ventanita).
export function pedirToken(primeraVez = false) {
  return new Promise((ok, mal) => {
    if (!window.google?.accounts?.oauth2) { mal(new Error('Google no está listo')); return; }
    clienteToken = google.accounts.oauth2.initTokenClient({
      client_id: CFG.clientIdWeb, scope: ALCANCE, ...(correoGoogle ? { login_hint: correoGoogle } : {}),
      callback: async (r) => {
        if (r.error) { mal(new Error(r.error_description || r.error)); return; }
        token = r.access_token; tokenVence = Date.now() + (Number(r.expires_in) || 3600) * 1000;
        await kvGuardar('tokenDrive', { token, vence: tokenVence });
        ok();
        // Guardar con qué correo entraste (la próxima vez Google ya no te pregunta cuál)
        try {
          const r2 = await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', { headers: { Authorization: `Bearer ${token}` } });
          const correo = r2.ok ? (await r2.json())?.user?.emailAddress : '';
          if (correo) { correoGoogle = correo; await kvGuardar('googleCorreo', correo); }
        } catch (e) { /* no pasa nada */ }
      },
      error_callback: (e) => mal(new Error(e?.message || 'Se cerró la ventana de Google')),
    });
    clienteToken.requestAccessToken({ prompt: primeraVez ? 'consent' : '' });
  });
}
async function g(url, opciones = {}) {
  if (!tokenValido()) throw new Error('SIN_TOKEN');
  const r = await fetch(url, { ...opciones, headers: { Authorization: `Bearer ${token}`, ...(opciones.headers || {}) } });
  if (r.status === 401) { token = null; await kvBorrar('tokenDrive'); throw new Error('SIN_TOKEN'); }
  if (!r.ok && r.status !== 204) throw new Error(`Drive respondió ${r.status}`);
  return r;
}
export const drive = {
  async listar() {
    const r = await g('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=1000&fields=files(id,name,modifiedTime)');
    return (await r.json()).files || [];
  },
  async leer(id) { const r = await g(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`); return r.text(); },
  async crear(nombre, texto) {
    const limite = 'economua' + Math.random().toString(36).slice(2);
    const cuerpo = `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nombre, parents: ['appDataFolder'] })}\r\n--${limite}\r\nContent-Type: application/json\r\n\r\n${texto}\r\n--${limite}--`;
    const r = await g('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${limite}` }, body: cuerpo });
    return (await r.json()).id;
  },
  async actualizar(id, texto) { await g(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: texto }); },
  async borrar(id) { await g(`https://www.googleapis.com/drive/v3/files/${id}`, { method: 'DELETE' }); },
  async guardarPorNombre(nombre, texto, archivos) {
    const ya = (archivos || await this.listar()).find((f) => f.name === nombre);
    if (ya) await this.actualizar(ya.id, texto); else await this.crear(nombre, texto);
  },
};

// ───────── PC: subir la actualización a GitHub (para que el cel la tenga sin arrastrar archivos) ─────────
// Usa un "token" de GitHub que solo puede escribir en el repositorio de la app (se guarda cifrado con tus datos).
export const github = {
  configurado: (db) => !!(db?.ajustes?.githubToken),
  repo(db) {
    const manual = (db?.ajustes?.githubRepo || '').trim();
    if (manual.includes('/')) { const [owner, repo] = manual.split('/'); return { owner, repo }; }
    try {
      const u = new URL(CFG.paginaCel || '');
      const owner = u.hostname.split('.')[0];
      const repo = u.pathname.split('/').filter(Boolean)[0] || `${owner}.github.io`;
      return owner ? { owner, repo } : null;
    } catch (e) { return null; }
  },
  async pedir(db, ruta, opciones = {}) {
    const r = await fetch(`https://api.github.com${ruta}`, { ...opciones, headers: { Authorization: `Bearer ${db.ajustes.githubToken}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opciones.body ? { 'Content-Type': 'application/json' } : {}) }, cache: 'no-store' });
    if (r.status === 401) throw new Error('GitHub no aceptó el token (revisa que lo copiaste completo o que no haya vencido).');
    if (r.status === 403) throw new Error('El token no tiene permiso de escribir en el repositorio (debe tener "Contents: Read and write").');
    if (r.status === 404) throw new Error('No encontré el repositorio. Revisa el nombre en Conexión.');
    if (!r.ok) throw new Error(`GitHub respondió ${r.status}`);
    return r.json();
  },
  // Huella de un archivo igual a la que usa GitHub (para subir solo lo que cambió)
  async huella(bytes) {
    const cab = new TextEncoder().encode(`blob ${bytes.length}\0`);
    const todo = new Uint8Array(cab.length + bytes.length); todo.set(cab); todo.set(bytes, cab.length);
    return [...new Uint8Array(await crypto.subtle.digest('SHA-1', todo))].map((b) => b.toString(16).padStart(2, '0')).join('');
  },
  // Lee un archivo de la carpeta app tal como debe ir a GitHub
  async leerLocal(ruta) {
    const r = await fetch(`${ruta}?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`No pude leer ${ruta}`);
    if (ruta.endsWith('.html')) { // el programa de la PC le pone una llave a la página: esa no se sube
      const t = (await r.text()).replace(/<meta name="economua-token" content="[^"]*">/, '<!--ECONOMUA_TOKEN-->');
      return new TextEncoder().encode(t);
    }
    return new Uint8Array(await r.arrayBuffer());
  },
  async subir(db, progreso = () => {}) {
    const rp = github.repo(db); if (!rp) throw new Error('Falta la dirección de la app del cel en Conexión.');
    const v = await (await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' })).json();
    const archivos = [...(v.archivos || [])];
    // version.json y sw.js al final: así el cel no se recarga antes de tener todo
    archivos.sort((a, b) => (a === 'version.json') - (b === 'version.json') || (a === 'sw.js') - (b === 'sw.js'));
    if (!archivos.includes('version.json')) archivos.push('version.json');
    const info = await github.pedir(db, `/repos/${rp.owner}/${rp.repo}`);
    const rama = info.default_branch || 'main';
    let remoto = {};
    try { const arbol = await github.pedir(db, `/repos/${rp.owner}/${rp.repo}/git/trees/${rama}?recursive=1`); for (const x of arbol.tree || []) if (x.type === 'blob') remoto[x.path] = x.sha; } catch (e) { remoto = {}; }
    let subidos = 0;
    for (const ruta of archivos) {
      const bytes = await github.leerLocal(ruta);
      const h = await github.huella(bytes);
      if (remoto[ruta] === h) continue;
      progreso(`Subiendo ${ruta}…`);
      let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      await github.pedir(db, `/repos/${rp.owner}/${rp.repo}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}`, { method: 'PUT', body: JSON.stringify({ message: `Economua ${v.version}: ${ruta}`, content: btoa(bin), branch: rama, ...(remoto[ruta] ? { sha: remoto[ruta] } : {}) }) });
      subidos++;
    }
    return subidos;
  },
};
