#!/usr/bin/env node
// Checker de la matriz de requerimientos (documentacion/Matriz_Rutas_Seguras 5_09_2026.xlsx)
//
// Verifica, requisito por requisito (RF, RN, RI y RNF), si el proyecto lo cumple "al milímetro":
//   - Cada requisito se descompone en comprobaciones atómicas (código fuente, esquema SQL y
//     comportamiento real de la API en ejecución).
//   - Veredicto: CUMPLE (todas pasan) · PARCIAL (algunas) · NO CUMPLE (ninguna).
//
// Uso:
//   TEST_PASSWORD='<contraseña semilla>' node pruebas/checker_matriz.mjs [URL] [--md ruta.md] [--json ruta.json] [--strict]
// Sin servidor en marcha o sin TEST_PASSWORD, las comprobaciones dinámicas se marcan como fallidas.
// Efectos: crea y borra 1-2 incidentes de prueba y 1 usuario `prueba_xxxx@test.local`.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const BASE = (args.find(a => /^https?:\/\//.test(a)) || 'http://localhost:5000').replace(/\/$/, '');
const PASS = process.env.TEST_PASSWORD || '';
const STRICT = args.includes('--strict');

// ---------------------------------------------------------------- utilidades
const read = (rel) => { try { return fs.readFileSync(path.join(ROOT, rel), 'utf-8'); } catch { return ''; } };
const walk = (dir, exts, out = []) => {
  let ents = []; try { ents = fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    if (['node_modules', 'dist', 'graphify-out', '.git'].includes(e.name)) continue;
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) walk(rel, exts, out); else if (exts.some(x => e.name.endsWith(x))) out.push(rel);
  }
  return out;
};
const BACKEND_FILES = walk('backend', ['.js']);
const SERVER = read('backend/server.js');
const STORE = read('backend/store.js');
const BACKEND = BACKEND_FILES.map(f => read(f)).join('\n');
const SQL = read('database/rutas_inseguras_mariadb.sql');
const CSS = read('frontend/src/index.css');
const FRONT_FILES = walk('frontend/src', ['.jsx', '.js']);
const FRONT = FRONT_FILES.map(f => read(f)).join('\n');
const has = (text, re) => re.test(text);

// Esquema SQL: tabla -> columnas
function parseTables(sql) {
  const tablas = {};
  for (const m of sql.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\)\s*ENGINE/g)) {
    const cols = new Set();
    for (const linea of m[2].split('\n')) {
      const c = linea.trim().match(/^(\w+)\s+(INT|VARCHAR|TEXT|DATETIME|DECIMAL|ENUM|TINYINT|BOOLEAN|DATE|JSON|BIGINT|FLOAT|DOUBLE|TIMESTAMP)/i);
      if (c) cols.add(c[1].toLowerCase());
    }
    tablas[m[1].toLowerCase()] = cols;
  }
  return tablas;
}
const TABLAS = parseTables(SQL);

// HTTP
async function http(method, ruta, { token, body, query, headers = {} } = {}) {
  const h = { 'content-type': 'application/json', ...headers };
  if (token) h.authorization = `Bearer ${token}`;
  const t0 = performance.now();
  try {
    const r = await fetch(BASE + ruta + (query ? '?' + new URLSearchParams(query) : ''), { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    const texto = await r.text(); let json = null; try { json = JSON.parse(texto); } catch { /* no JSON */ }
    return { status: r.status, json, texto, headers: r.headers, ms: performance.now() - t0 };
  } catch (e) { return { status: 0, json: null, texto: '', headers: new Headers(), ms: performance.now() - t0, error: e.message }; }
}

// Contraste WCAG
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const token = (n) => (CSS.match(new RegExp(`--${n}:\\s*(#[0-9A-Fa-f]{6})`)) || [])[1];

// ---------------------------------------------------------------- sesiones de prueba
const S = { ok: false, tokens: {}, ciudadano: null };
async function prepararSesiones() {
  const ping = await http('GET', '/api/zones');
  if (ping.status !== 200) return `No se pudo contactar con ${BASE} (${ping.error || ping.status})`;
  if (!PASS) return 'Falta TEST_PASSWORD (las comprobaciones dinámicas se marcarán como no superadas)';
  for (const [rol, correo] of [['admin', 'admin@rutasinseguras.com'], ['moderador', 'moderador@rutasinseguras.com'], ['analista', 'analista@rutasinseguras.com']]) {
    const r = await http('POST', '/api/auth/login', { body: { email: correo, password: PASS } });
    S.tokens[rol] = r.json?.token;
  }
  const email = `prueba_${crypto.randomBytes(4).toString('hex')}@test.local`;
  const reg = await http('POST', '/api/auth/register', { body: { name: 'Checker Matriz', email, password: PASS } });
  S.tokens.ciudadano = reg.json?.token; S.ciudadano = { email, id: reg.json?.user?.id };
  S.ok = !!(S.tokens.admin && S.tokens.moderador && S.tokens.analista && S.tokens.ciudadano);
  return S.ok ? null : 'No se pudieron iniciar las sesiones de prueba (¿TEST_PASSWORD correcta? ¿límite de intentos?)';
}
const dyn = (fn) => async () => (S.ok ? fn() : { ok: false, detalle: 'requiere servidor activo y TEST_PASSWORD' });

// Incidente de prueba (se crea una vez, lo reutilizan varios checks y se borra al final)
const TIPO_PRUEBA = 'ZZ-Checker';
let incPendiente = null;
async function crearIncidente() {
  if (incPendiente || !S.ok) return incPendiente;
  const r = await http('POST', '/api/incidents', { token: S.tokens.ciudadano, body: { title: 'Prueba checker', type: TIPO_PRUEBA, description: 'Incidente creado por el checker', latitude: 6.2442, longitude: -75.5812, ubicacion: 'Centro de Medellín' } });
  incPendiente = r.json; incPendiente && (incPendiente._status = r.status);
  return incPendiente;
}

// ---------------------------------------------------------------- definición de requisitos
const R = []; // { id, tipo, texto, partes:{RF:[],RN:[],RI:[]} }
const ok = (b, detalle = '') => ({ ok: !!b, detalle });
const C = (nombre, fn) => ({ nombre, fn });
const usaTabla = (t) => has(BACKEND, new RegExp(`(FROM|INTO|UPDATE|JOIN|TABLE)\\s+${t}\\b`, 'i'));
const colsRI = (tabla, cols) => [
  C(`Esquema: tabla ${tabla} con ${cols.join(', ')}`, () => {
    const t = TABLAS[tabla]; if (!t) return ok(false, `la tabla ${tabla} no existe`);
    const falta = cols.filter(c => !t.has(c)); return ok(!falta.length, falta.length ? `faltan columnas: ${falta.join(', ')}` : '');
  }),
  C(`Uso: el backend lee/escribe ${tabla}`, () => ok(usaTabla(tabla), usaTabla(tabla) ? '' : `ninguna consulta del backend usa ${tabla}`))
];
function RF(id, texto, rf, rn, ri) { R.push({ id, tipo: 'RF', texto, partes: { RF: rf, RN: rn, RI: ri } }); }

// ---------- RF-01 / RN-01 / RI-01
RF('RF-01', 'Registro, inicio de sesión, recuperación de contraseña y cierre de sesión',
  [
    C('Registro: POST /api/auth/register crea usuario (201) con contraseña hasheada (bcrypt)', dyn(async () => ok(S.tokens.ciudadano && has(BACKEND, /bcrypt\.hash/), 'registro o bcrypt ausente'))),
    C('Inicio de sesión: POST /api/auth/login devuelve JWT', dyn(async () => { const r = await http('POST', '/api/auth/login', { body: { email: S.ciudadano.email, password: PASS } }); return ok(r.status === 200 && r.json?.token?.split('.').length === 3, `status ${r.status}`); })),
    C('Recuperación: POST /api/auth/forgot responde igual exista o no el correo (sin revelar cuentas)', dyn(async () => { const a = await http('POST', '/api/auth/forgot', { body: { email: S.ciudadano.email } }); const b = await http('POST', '/api/auth/forgot', { body: { email: 'no_existe_checker@test.local' } }); return ok(a.status === 200 && b.status === 200 && a.json?.message === b.json?.message, `${a.status}/${b.status}`); })),
    C('Recuperación: un token inválido no restablece nada (POST /api/auth/reset → 400)', dyn(async () => { const r = await http('POST', '/api/auth/reset', { body: { token: 'x'.repeat(43), password: 'NuevaClave123' } }); return ok(r.status === 400, `status ${r.status}`); })),
    C('Recuperación: el token se guarda solo como hash SHA-256 y caduca', () => ok(has(BACKEND, /token_hash/) && has(BACKEND, /expira > NOW\(\)/) && has(SQL, /token_hash CHAR\(64\)/))),
    C('Recuperación: existe pantalla en el frontend (¿Olvidaste tu contraseña?)', () => ok(has(FRONT, /olvid[eé]|forgot/i) && FRONT_FILES.some(f => f.includes('ForgotPassword')))),
    C('Cierre de sesión: POST /api/auth/logout borra la cookie', dyn(async () => { const r = await http('POST', '/api/auth/logout'); return ok(r.status === 200 && /ri_token=;/.test(r.headers.get('set-cookie') || ''), `status ${r.status}`); })),
    C('Seguro: límite de intentos, JWT con secreto obligatorio y cookie httpOnly', () => ok(has(BACKEND, /limitarIntentos/) && has(BACKEND, /JWT_SECRET/) && has(BACKEND, /httpOnly:\s*true/)))
  ],
  [
    C('Sin sesión no hay acceso a funciones personalizadas (/api/auth/me → 401)', dyn(async () => { const r = await http('GET', '/api/auth/me'); return ok(r.status === 401, `status ${r.status}`); })),
    C('El rol se aplica en el servidor (ciudadano → /api/admin/users = 403)', dyn(async () => { const r = await http('GET', '/api/admin/users', { token: S.tokens.ciudadano }); return ok(r.status === 403, `status ${r.status}`); })),
    C('Funcionalidades personalizadas por rol (paneles de administrador, moderador y analista)', () => ok(['AdminDashboard', 'ModeratorDashboard', 'AnalystDashboard'].every(n => FRONT_FILES.some(f => f.includes(n)))))
  ],
  colsRI('roles', ['id_rol', 'nombre_rol', 'descripcion', 'nivel_acceso']));

// ---------- RF-02
RF('RF-02', 'Actualizar información personal y preferencias del usuario',
  [
    C('PATCH /api/auth/me actualiza nombre y teléfono del usuario autenticado', dyn(async () => { const r = await http('PATCH', '/api/auth/me', { token: S.tokens.ciudadano, body: { name: 'Checker Actualizado', phone: '3001112233' } }); return ok(r.status === 200 && r.json?.user?.name === 'Checker Actualizado' && r.json.user.phone === '3001112233', `status ${r.status}`); })),
    C('Datos inválidos se rechazan (nombre de 1 letra → 400)', dyn(async () => { const r = await http('PATCH', '/api/auth/me', { token: S.tokens.ciudadano, body: { name: 'A' } }); return ok(r.status === 400, `status ${r.status}`); })),
    C('Cambio de contraseña exige la contraseña actual', dyn(async () => { const r = await http('PATCH', '/api/auth/me', { token: S.tokens.ciudadano, body: { currentPassword: 'incorrecta123', newPassword: 'OtraClave12345' } }); return ok(r.status === 400, `status ${r.status}`); })),
    C('El frontend permite editar el perfil', () => ok(has(FRONT, /handleUpdateProfile/) && FRONT_FILES.some(f => f.includes('ProfileEditor')))),
    C('Las preferencias del usuario (notificaciones) se configuran y guardan (ver RF-11)', dyn(async () => { const r = await http('GET', '/api/alerts/preferences', { token: S.tokens.ciudadano }); return ok(r.status === 200 && r.json?.length >= 2, `status ${r.status}`); }))
  ],
  [
    C('Sin sesión no se puede editar ningún perfil (401)', dyn(async () => { const r = await http('PATCH', '/api/auth/me', { body: { name: 'Hacker' } }); return ok(r.status === 401, `status ${r.status}`); })),
    C('El id sale siempre de la sesión: el cuerpo no puede apuntar a otra cuenta', dyn(async () => { const r = await http('PATCH', '/api/auth/me', { token: S.tokens.ciudadano, body: { id: '1', name: 'Checker Propio' } }); const admin = await http('GET', '/api/auth/me', { token: S.tokens.admin }); return ok(r.status === 200 && r.json?.user?.id === S.ciudadano.id && admin.json?.user?.name !== 'Checker Propio'); })),
    C('Un ciudadano no puede modificar a otro (PATCH /api/admin/users/:id = 403)', dyn(async () => { const r = await http('PATCH', '/api/admin/users/1', { token: S.tokens.ciudadano, body: { name: 'x' } }); return ok(r.status === 403, `status ${r.status}`); }))
  ],
  colsRI('usuarios', ['id_usuario', 'nombre', 'correo', 'contrasena', 'telefono', 'estado', 'fecha_registro', 'id_rol']));

// ---------- RF-03
RF('RF-03', 'Obtener y mostrar la ubicación actual del usuario en tiempo real',
  [
    C('El frontend usa la API de geolocalización del navegador (navigator.geolocation)', () => ok(has(FRONT, /navigator\.geolocation/))),
    C('Seguimiento continuo (watchPosition) para "tiempo real"', () => ok(has(FRONT, /watchPosition/))),
    C('Se muestra un marcador con la ubicación actual en el mapa', () => ok(has(FRONT, /userMarker/) && has(FRONT, /Tu ubicaci[oó]n actual/))),
    C('POST /api/locations guarda la ubicación del usuario (201)', dyn(async () => { const r = await http('POST', '/api/locations', { token: S.tokens.ciudadano, body: { latitude: 6.2442, longitude: -75.5812, consent: true } }); return ok(r.status === 201, `status ${r.status}`); })),
    C('GET /api/locations/last devuelve la última posición', dyn(async () => { const r = await http('GET', '/api/locations/last', { token: S.tokens.ciudadano }); return ok(r.status === 200 && Math.abs(r.json?.latitude - 6.2442) < 1e-6, `status ${r.status}`); }))
  ],
  [
    C('Sin autorización expresa del usuario el servidor no guarda la ubicación (403)', dyn(async () => { const r = await http('POST', '/api/locations', { token: S.tokens.ciudadano, body: { latitude: 6.2442, longitude: -75.5812 } }); return ok(r.status === 403, `status ${r.status}`); })),
    C('El frontend pide consentimiento antes de activar la geolocalización', () => ok(has(FRONT, /Autorizo/) && has(FRONT, /Autorizaci[oó]n de ubicaci[oó]n/))),
    C('Sin sesión no se almacena ninguna ubicación (401)', dyn(async () => { const r = await http('POST', '/api/locations', { body: { latitude: 6.2442, longitude: -75.5812, consent: true } }); return ok(r.status === 401, `status ${r.status}`); }))
  ],
  colsRI('ubicaciones', ['id_ubicacion', 'id_usuario', 'latitud', 'longitud', 'fecha_hora']));

// ---------- RF-04
const RISK = await import(path.join(ROOT, 'backend/lib/risk.js'));
const ZONA_ALTA = { latitude: 6.2453, longitude: -75.5684, radius: 600, level: 'alto' };
const hace = (dias) => new Date(Date.now() - dias * 86400000).toISOString();
RF('RF-04', 'Analizar las rutas disponibles y recomendar la de menor riesgo',
  [
    C('POST /api/routes devuelve ruta segura, alternativa y recomendación', dyn(async () => { const r = await http('POST', '/api/routes', { body: { origin: 'Parque Lleras', destination: 'Universidad de Antioquia' } }); const j = r.json || {}; return ok(r.status === 200 && j.safeRoute?.length && j.altRoute?.length && j.recommendation, `status ${r.status}`); })),
    C('Calcula un nivel de riesgo (Bajo/Medio/Alto) para cada ruta', dyn(async () => { const j = (await http('POST', '/api/routes', { body: { origin: 'Parque Lleras', destination: 'Universidad de Antioquia' } })).json || {}; return ok(['Bajo', 'Medio', 'Alto'].includes(j.safeRiskScore) && ['Bajo', 'Medio', 'Alto'].includes(j.altRiskScore)); })),
    C('Recomienda la ruta de menor riesgo (prueba de la lógica: la más segura gana aunque sea más lenta)', () => ok(RISK.recomendar({ avgRisk: 5, time: 10 }, { avgRisk: 1, time: 60 }).choice === 'alternative' && RISK.recomendar({ avgRisk: 1, time: 60 }, { avgRisk: 5, time: 10 }).choice === 'primary')),
    C('Una dirección que no se puede ubicar se rechaza (400) en lugar de usar un punto inventado', dyn(async () => { const r = await http('POST', '/api/routes', { body: { origin: 'zzzz qqqq inexistente 99999', destination: 'Parque Lleras' } }); return ok(r.status === 400, `status ${r.status}`); }))
  ],
  [
    C('El cálculo considera incidentes (aprobados y vigentes) cercanos', () => ok(RISK.calculateSecurityRisk(6.2629, -75.5684, [{ id: 'a', latitude: 6.2629, longitude: -75.5684, date: hace(1), status: 'aprobado' }], [], 14).riskScore > 0)),
    C('El cálculo considera zonas peligrosas', () => ok(RISK.calculateSecurityRisk(6.2453, -75.5684, [], [ZONA_ALTA], 14).riskScore > 0)),
    C('El cálculo del RIESGO considera el horario (la misma zona pesa más de noche)', () => ok(RISK.calculateSecurityRisk(6.2453, -75.5684, [], [ZONA_ALTA], 23).riskScore > RISK.calculateSecurityRisk(6.2453, -75.5684, [], [ZONA_ALTA], 14).riskScore)),
    C('Los incidentes pendientes/rechazados no cuentan en el cálculo de rutas', () => ok(!RISK.esVigente({ status: 'pendiente', date: hace(1) }, 90) && !RISK.esVigente({ status: 'rechazado', date: hace(1) }, 90) && RISK.esVigente({ status: 'aprobado', date: hace(1) }, 90))),
    C('El endpoint de rutas filtra por vigencia antes de calcular', () => ok(has(read('backend/routes/routing.js'), /esVigente\(i, cfg\.incidente_vigencia_dias\)/)))
  ],
  [...colsRI('rutas', ['id_ruta', 'origen', 'destino', 'distancia', 'duracion_estimada_min', 'nivel_riesgo', 'fecha_consulta', 'id_usuario']),
   C('La ruta consultada por un usuario autenticado queda en su historial (GET /api/routes/history)', dyn(async () => { await http('POST', '/api/routes', { token: S.tokens.ciudadano, body: { origin: 'Laureles', destination: 'Poblado' } }); const r = await http('GET', '/api/routes/history', { token: S.tokens.ciudadano }); return ok(r.status === 200 && r.json?.some(x => x.origin === 'Laureles'), `status ${r.status}`); }))]);

// ---------- RF-05
RF('RF-05', 'Ofrecer rutas alternativas seguras',
  [
    C('La respuesta incluye al menos una ruta alternativa con coordenadas, distancia y duración', dyn(async () => { const j = (await http('POST', '/api/routes', { body: { origin: 'Terminal del Norte', destination: 'Laureles' } })).json || {}; return ok(j.altRoute?.length > 1 && j.altRouteDistance > 0 && j.altRouteDuration > 0); })),
    C('La alternativa se evalúa también por seguridad (altRiskScore)', dyn(async () => { const j = (await http('POST', '/api/routes', { body: { origin: 'Terminal del Norte', destination: 'Laureles' } })).json || {}; return ok(!!j.altRiskScore); })),
    C('La interfaz dibuja la ruta alternativa en el mapa', () => ok(has(FRONT, /altRoute/)))
  ],
  [
    C('La seguridad tiene prioridad sobre la rapidez (una ruta más rápida pero más riesgosa nunca se recomienda)', () => ok(RISK.recomendar({ avgRisk: 4, time: 10 }, { avgRisk: 1, time: 90 }).choice === 'alternative')),
    C('Solo con riesgo prácticamente igual se desempata por tiempo', () => ok(RISK.recomendar({ avgRisk: 2, time: 40 }, { avgRisk: 2.1, time: 10 }).choice === 'alternative'))
  ],
  [...colsRI('alternativas_ruta', ['id_alternativa', 'id_ruta', 'descripcion', 'distancia_alt', 'duracion_min', 'nivel_riesgo']),
   C('La alternativa queda guardada junto a la ruta (historial con alternativa)', dyn(async () => { const r = await http('GET', '/api/routes/history', { token: S.tokens.ciudadano }); return ok(r.json?.some(x => x.alternative && x.alternative.distance > 0)); }))]);

// ---------- RF-06
RF('RF-06', 'Visualizar en un mapa interactivo las zonas clasificadas por riesgo',
  [
    C('Mapa interactivo (Leaflet) con zonas dibujadas (Circle/Polygon)', () => ok(has(FRONT, /leaflet/i) && has(FRONT, /(<(Circle|Polygon)|L\.(circle|polygon))/))),
    C('Color distinto por nivel de riesgo', () => ok(has(FRONT, /zone\.(color|level)|color:\s*zone/i))),
    C('GET /api/zones devuelve las zonas con nivel y coordenadas', dyn(async () => { const r = await http('GET', '/api/zones'); const z = r.json?.[0] || {}; return ok(r.status === 200 && z.level && z.latitude && z.longitude && z.radius, `status ${r.status}`); }))
  ],
  [
    C('Todas las zonas están clasificadas solo como bajo, medio o alto', dyn(async () => { const z = (await http('GET', '/api/zones')).json || []; return ok(z.length > 0 && z.every(x => ['bajo', 'medio', 'alto'].includes(x.level))); })),
    C('El esquema restringe nivel_riesgo a Bajo/Medio/Alto (ENUM)', () => ok(/nivel_riesgo ENUM\('Bajo', 'Medio', 'Alto'\)/.test(SQL.split('CREATE TABLE zonas_riesgo')[1] || '')))
  ],
  colsRI('zonas_riesgo', ['id_zona', 'nombre_zona', 'nivel_riesgo', 'coordenadas', 'latitud', 'longitud', 'radio_metros', 'fecha_creacion']));

// ---------- RF-07
const JOBS = await import(path.join(ROOT, 'backend/jobs.js'));
const CFG = { umbral_zona_alto: 3, umbral_zona_medio: 1 };
const incEn = (z, n, dias = 1) => Array.from({ length: n }, () => ({ latitude: z.latitude, longitude: z.longitude, date: hace(dias), status: 'aprobado' }));
RF('RF-07', 'Actualizar periódicamente las zonas de riesgo con reportes validados y fuentes autorizadas',
  [
    C('Existe un proceso periódico que recalcula las zonas (setTimeout/setInterval en jobs.js)', () => ok(has(read('backend/jobs.js'), /setTimeout\(ciclo/) && has(read('backend/server.js'), /iniciarTareas\(\)/))),
    C('Lógica: reportes validados vigentes elevan el nivel de una zona de base baja', () => ok(JOBS.nivelDeZona({ ...ZONA_ALTA, baseLevel: 'bajo', level: 'bajo' }, incEn(ZONA_ALTA, 3), CFG).nivel === 'alto')),
    C('Lógica: el nivel nunca baja del que fijaron las fuentes autorizadas (nivel_base)', () => ok(JOBS.nivelDeZona({ ...ZONA_ALTA, baseLevel: 'alto' }, [], CFG).nivel === 'alto')),
    C('El administrador puede forzar el recálculo (POST /api/admin/zones/recalculate → 200)', dyn(async () => { const r = await http('POST', '/api/admin/zones/recalculate', { token: S.tokens.admin }); return ok(r.status === 200 && 'cambios' in (r.json || {}), `status ${r.status}`); })),
    C('Cada cambio de nivel queda en historial_riesgo y se consulta (GET /api/admin/zones/history)', dyn(async () => { const r = await http('GET', '/api/admin/zones/history', { token: S.tokens.admin }); return ok(r.status === 200 && Array.isArray(r.json) && usaTabla('historial_riesgo'), `status ${r.status}`); }))
  ],
  [
    C('Los incidentes vencidos no afectan el nivel (3 incidentes de hace 200 días no elevan una zona baja)', () => ok(JOBS.nivelDeZona({ ...ZONA_ALTA, baseLevel: 'bajo', level: 'bajo' }, incEn(ZONA_ALTA, 3, 200).filter(i => RISK.esVigente(i, 90)), CFG).nivel === 'bajo')),
    C('La vigencia es configurable por el administrador (incidente_vigencia_dias)', dyn(async () => { const r = await http('GET', '/api/admin/config', { token: S.tokens.admin }); return ok(r.status === 200 && !!r.json?.incidente_vigencia_dias, `status ${r.status}`); }))
  ],
  colsRI('historial_riesgo', ['id_historial', 'id_zona', 'fecha_actualizacion', 'nivel_riesgo_anterior', 'nivel_riesgo_nuevo', 'motivo']));

// ---------- RF-08
RF('RF-08', 'Permitir reportar incidentes de inseguridad',
  [
    C('POST /api/incidents crea el incidente en estado pendiente (201)', dyn(async () => { const i = await crearIncidente(); return ok(i?._status === 201 && i.status === 'pendiente', `status ${i?._status}`); })),
    C('El incidente queda persistido en MySQL (tabla incidentes)', () => ok(has(STORE, /INSERT INTO incidentes/))),
    C('La interfaz tiene flujo de reporte (modo reporte + formulario)', () => ok(has(FRONT, /reportMode/) && has(FRONT, /api\/incidents/))),
    C('Se permite reportar sin sesión (Anónimo) o con sesión (autor asociado)', dyn(async () => { const r = await http('POST', '/api/incidents', { body: { title: 'Anon checker', type: TIPO_PRUEBA, latitude: 6.25, longitude: -75.57 } }); if (r.json?.id) await http('DELETE', `/api/moderator/incidents/${r.json.id}`, { token: S.tokens.moderador }); return ok(r.status === 201 && r.json?.reportedBy === 'Anónimo', `status ${r.status}`); }))
  ],
  [
    C('Un reporte sin ubicación se rechaza (400)', dyn(async () => { const r = await http('POST', '/api/incidents', { body: { title: 'x', type: 'Hurto' } }); return ok(r.status === 400, `status ${r.status}`); })),
    C('Coordenadas fuera de rango se rechazan (400)', dyn(async () => { const r = await http('POST', '/api/incidents', { body: { title: 'x', type: 'Hurto', latitude: 999, longitude: 0 } }); return ok(r.status === 400, `status ${r.status}`); })),
    C('Una ubicación fuera del área de cobertura (Medellín/Valle de Aburrá) se rechaza (400)', dyn(async () => { const r = await http('POST', '/api/incidents', { body: { title: 'Fuera de cobertura', type: TIPO_PRUEBA, latitude: 40.4, longitude: -3.7 } }); if (r.json?.id) await http('DELETE', `/api/moderator/incidents/${r.json.id}`, { token: S.tokens.moderador }); return ok(r.status === 400, `status ${r.status}`); }))
  ],
  colsRI('incidentes', ['id_incidente', 'id_usuario', 'tipo_incidente', 'descripcion', 'ubicacion', 'fecha_reporte', 'latitud', 'longitud', 'estado']));

// ---------- RF-09
RF('RF-09', 'Consultar y visualizar los incidentes CERCANOS aprobados por moderadores',
  [
    C('GET /api/incidents devuelve incidentes aprobados', dyn(async () => { const r = await http('GET', '/api/incidents'); return ok(r.status === 200 && Array.isArray(r.json) && r.json.length > 0 && r.json.every(i => i.status === 'aprobado')); })),
    C('Filtro por cercanía (lat/lng/radius): un punto lejano devuelve 0', dyn(async () => { const r = await http('GET', '/api/incidents', { query: { lat: 6.5, lng: -75.3, radius: 500 } }); return ok(r.status === 200 && Array.isArray(r.json) && r.json.length === 0, 'el endpoint ignora lat/lng/radius'); })),
    C('Filtro por cercanía: junto a un incidente aprobado devuelve resultados', dyn(async () => { const all = (await http('GET', '/api/incidents')).json; const p = all[0]; const r = await http('GET', '/api/incidents', { query: { lat: p.latitude, lng: p.longitude, radius: 300 } }); return ok(r.json?.length >= 1 && r.json.every(i => i.status === 'aprobado')); })),
    C('La interfaz muestra los incidentes en el mapa', () => ok(has(FRONT, /incidents\.map|<Marker/))),
    C('La interfaz permite ver solo los incidentes cercanos a la posición del usuario', () => ok(has(FRONT, /solo-cercanos/) && has(FRONT, /radius:\s*2000/)))
  ],
  [
    C('Un incidente pendiente no aparece en la consulta pública', dyn(async () => { const i = await crearIncidente(); const r = await http('GET', '/api/incidents'); return ok(i?.id && !r.json.some(x => x.id === i.id)); })),
    C('Un incidente rechazado tampoco aparece', dyn(async () => { const c = await http('POST', '/api/incidents', { token: S.tokens.ciudadano, body: { title: 'Rechazado checker', type: TIPO_PRUEBA, latitude: 6.24, longitude: -75.57 } }); await http('PATCH', `/api/moderator/incidents/${c.json.id}`, { token: S.tokens.moderador, body: { status: 'rechazado' } }); const r = await http('GET', '/api/incidents'); const visible = r.json.some(x => x.id === c.json.id); await http('DELETE', `/api/moderator/incidents/${c.json.id}`, { token: S.tokens.moderador }); return ok(!visible); }))
  ],
  [...colsRI('reportes', ['id_reporte', 'id_incidente', 'estado', 'fecha_publicacion']),
   C('La consulta pública se apoya en reportes publicados (tabla reportes)', () => ok(has(BACKEND, /JOIN reportes r ON r\.id_incidente = i\.id_incidente AND r\.estado = 'publicado'/)))]);

// ---------- RF-10
RF('RF-10', 'Generar y enviar alertas preventivas al aproximarse a una zona de alto riesgo',
  [
    C('El frontend compara la posición del usuario con las zonas de riesgo alto (geocerca)', () => ok(has(FRONT, /dentroDeZona/) && has(FRONT, /z\.level === 'alto'/))),
    C('Se notifica al usuario (aviso en pantalla + Notification API)', () => ok(has(FRONT, /new Notification/) && has(FRONT, /Notification\.requestPermission/) && has(FRONT, /tt\?\.\(mensaje/))),
    C('El servidor registra la alerta cuando la última ubicación está cerca de una zona alta (POST /api/alerts → 201)', dyn(async () => { await http('POST', '/api/locations', { token: S.tokens.ciudadano, body: { latitude: 6.2453, longitude: -75.5684, consent: true } }); const r = await http('POST', '/api/alerts', { token: S.tokens.ciudadano, body: { type: 'Zonas de Alto Riesgo', refId: '1' } }); return ok(r.status === 201 && r.json?.created, `status ${r.status}`); })),
    C('No repite la misma alerta en 30 minutos', dyn(async () => { const r = await http('POST', '/api/alerts', { token: S.tokens.ciudadano, body: { type: 'Zonas de Alto Riesgo', refId: '1' } }); return ok(r.status === 200 && r.json?.created === false, `status ${r.status}`); })),
    C('Las alertas se listan (GET /api/alerts)', dyn(async () => { const r = await http('GET', '/api/alerts', { token: S.tokens.ciudadano }); return ok(r.status === 200 && r.json?.length >= 1, `status ${r.status}`); }))
  ],
  [
    C('Se activan automáticamente por ubicación (watchPosition + geocerca, sin acción del usuario)', () => ok(has(FRONT, /watchPosition/) && has(FRONT, /evaluarGeocerca/))),
    C('No se puede fabricar una alerta lejana: sin cercanía el servidor la rechaza (400)', dyn(async () => { await http('POST', '/api/locations', { token: S.tokens.ciudadano, body: { latitude: 6.3400, longitude: -75.3000, consent: true } }); const r = await http('POST', '/api/alerts', { token: S.tokens.ciudadano, body: { type: 'Zonas de Alto Riesgo', refId: '3' } }); return ok(r.status === 400, `status ${r.status}`); }))
  ],
  colsRI('alertas', ['id_alerta', 'id_usuario', 'tipo_alerta', 'descripcion', 'fecha_alerta', 'estado']));

// ---------- RF-11
RF('RF-11', 'Personalizar las notificaciones',
  [
    C('GET /api/alerts/preferences devuelve los tipos de alerta con su estado', dyn(async () => { const r = await http('GET', '/api/alerts/preferences', { token: S.tokens.ciudadano }); return ok(r.status === 200 && r.json?.length >= 2 && r.json.every(p => typeof p.enabled === 'boolean'), `status ${r.status}`); })),
    C('PUT /api/alerts/preferences guarda los cambios', dyn(async () => { const r = await http('PUT', '/api/alerts/preferences', { token: S.tokens.ciudadano, body: { preferences: [{ type: 'Zonas de Alto Riesgo', enabled: false }] } }); return ok(r.status === 200 && r.json.find(p => p.type === 'Zonas de Alto Riesgo').enabled === false, `status ${r.status}`); })),
    C('Tipos de alerta inválidos se rechazan (400)', dyn(async () => { const r = await http('PUT', '/api/alerts/preferences', { token: S.tokens.ciudadano, body: { preferences: [{ type: 'Inventada', enabled: true }] } }); return ok(r.status === 400, `status ${r.status}`); })),
    C('La interfaz tiene ajustes de notificaciones con interruptores', () => ok(has(FRONT, /Notificaciones[\s\S]{0,600}(switch|checkbox|toggle)/)))
  ],
  [
    C('El usuario puede desactivar una alerta específica y deja de recibirla (created:false)', dyn(async () => { const r = await http('POST', '/api/alerts', { token: S.tokens.ciudadano, body: { type: 'Zonas de Alto Riesgo', refId: '1' } }); await http('PUT', '/api/alerts/preferences', { token: S.tokens.ciudadano, body: { preferences: [{ type: 'Zonas de Alto Riesgo', enabled: true }] } }); return ok(r.status === 200 && r.json?.created === false && /desactivada/.test(r.json?.reason || ''), `status ${r.status}`); }))
  ],
  colsRI('preferencias_alertas', ['id_preferencia', 'id_usuario', 'tipo_alerta', 'estado']));

// ---------- RF-12
let contactoId = null;
RF('RF-12', 'Registrar contactos de confianza',
  [
    C('POST /api/auth/contacts guarda contactos (200)', dyn(async () => { const r = await http('POST', '/api/auth/contacts', { token: S.tokens.ciudadano, body: { contacts: [{ name: 'Contacto checker', phone: '3000000000' }] } }); contactoId = r.json?.contacts?.[0]?.id; return ok(r.status === 200 && contactoId, `status ${r.status}`); })),
    C('Los contactos persisten (se devuelven en /api/auth/me)', dyn(async () => { const r = await http('GET', '/api/auth/me', { token: S.tokens.ciudadano }); return ok(r.json?.user?.contacts?.[0]?.name === 'Contacto checker'); })),
    C('Valida nombre y teléfono obligatorios (400)', dyn(async () => { const r = await http('POST', '/api/auth/contacts', { token: S.tokens.ciudadano, body: { contacts: [{ name: '', phone: '' }] } }); return ok(r.status === 400, `status ${r.status}`); })),
    C('Requiere sesión (401 sin token)', dyn(async () => { const r = await http('POST', '/api/auth/contacts', { body: { contacts: [] } }); return ok(r.status === 401, `status ${r.status}`); })),
    C('La interfaz permite agregar y eliminar contactos', () => ok(has(FRONT, /handleDeleteContact/) && has(FRONT, /newContactName/)))
  ],
  [
    C('Un token de ubicación compartida inventado no muestra nada (404)', dyn(async () => { const r = await http('GET', `/api/share/public/${'A'.repeat(43)}`); return ok(r.status === 404, `status ${r.status}`); })),
    C('Un usuario no puede compartir con un contacto ajeno (404)', dyn(async () => { const r = await http('POST', '/api/share', { token: S.tokens.moderador, body: { contactId: contactoId } }); return ok(r.status === 404, `status ${r.status}`); }))
  ],
  colsRI('contactos_confianza', ['id_contacto', 'id_usuario', 'nombre_contacto', 'telefono', 'relacion']));

// ---------- RF-13
let share = null;
RF('RF-13', 'Compartir la ubicación en tiempo real con contactos autorizados',
  [
    C('POST /api/share inicia el uso compartido con un contacto y devuelve un enlace secreto (201)', dyn(async () => { const r = await http('POST', '/api/share', { token: S.tokens.ciudadano, body: { contactId: contactoId } }); share = r.json; return ok(r.status === 201 && share?.token?.length >= 40, `status ${r.status}`); })),
    C('El contacto ve la última posición con el enlace (GET /api/share/public/:token)', dyn(async () => { await http('POST', '/api/locations', { token: S.tokens.ciudadano, body: { latitude: 6.2300, longitude: -75.5900, consent: true } }); const r = await http('GET', `/api/share/public/${share.token}`); return ok(r.status === 200 && r.json?.active && Math.abs(r.json.location?.latitude - 6.23) < 1e-6, `status ${r.status}`); })),
    C('Tiempo real: el servidor emite eventos (Server-Sent Events) y el cliente los recibe (EventSource)', dyn(async () => { const ctrl = new AbortController(); const res = await fetch(`${BASE}/api/share/public/${share.token}/stream`, { signal: ctrl.signal }); const ct = res.headers.get('content-type') || ''; const { value } = await res.body.getReader().read(); ctrl.abort(); return ok(/text\/event-stream/.test(ct) && /"active":true/.test(Buffer.from(value).toString()) && has(FRONT, /new EventSource/)); })),
    C('La interfaz tiene el botón "Compartir mi ubicación" y la página del contacto', () => ok(has(FRONT, /Compartir mi ubicaci[oó]n/) && FRONT_FILES.some(f => f.includes('SharedLocation')))),
    C('El propietario ve sus usos compartidos activos (GET /api/share)', dyn(async () => { const r = await http('GET', '/api/share', { token: S.tokens.ciudadano }); return ok(r.status === 200 && r.json?.some(s => s.id === share.id)); }))
  ],
  [
    C('El usuario puede cancelar cuando quiera (DELETE /api/share/:id → 200)', dyn(async () => { const r = await http('DELETE', `/api/share/${share.id}`, { token: S.tokens.ciudadano }); return ok(r.status === 200, `status ${r.status}`); })),
    C('Tras cancelar, el contacto ya no ve la ubicación (active:false, sin coordenadas)', dyn(async () => { const r = await http('GET', `/api/share/public/${share.token}`); return ok(r.status === 200 && r.json?.active === false && !r.json?.location); })),
    C('La interfaz ofrece "Detener compartir ubicación"', () => ok(has(FRONT, /Detener compartir ubicaci[oó]n/)))
  ],
  colsRI('ubicaciones_compartidas', ['id_compartido', 'id_usuario', 'id_contacto', 'fecha_inicio', 'fecha_fin', 'estado']));

// ---------- RF-14
RF('RF-14', 'El moderador aprueba o rechaza reportes ciudadanos',
  [
    C('El moderador aprueba un reporte pendiente (PATCH → 200, estado aprobado)', dyn(async () => { const i = await crearIncidente(); const r = await http('PATCH', `/api/moderator/incidents/${i.id}`, { token: S.tokens.moderador, body: { status: 'aprobado', notes: 'checker' } }); return ok(r.status === 200 && r.json?.status === 'aprobado', `status ${r.status}`); })),
    C('El moderador rechaza un reporte (PATCH → 200, estado rechazado)', dyn(async () => { const c = await http('POST', '/api/incidents', { body: { title: 'Rech', type: TIPO_PRUEBA, latitude: 6.24, longitude: -75.57 } }); const r = await http('PATCH', `/api/moderator/incidents/${c.json.id}`, { token: S.tokens.moderador, body: { status: 'rechazado' } }); await http('DELETE', `/api/moderator/incidents/${c.json.id}`, { token: S.tokens.moderador }); return ok(r.status === 200 && r.json?.status === 'rechazado', `status ${r.status}`); })),
    C('Un ciudadano no puede moderar (403)', dyn(async () => { const i = await crearIncidente(); const r = await http('PATCH', `/api/moderator/incidents/${i.id}`, { token: S.tokens.ciudadano, body: { status: 'aprobado' } }); return ok(r.status === 403, `status ${r.status}`); })),
    C('La decisión se registra en moderacion_reportes (quién y cuándo)', () => ok(has(STORE, /INSERT INTO moderacion_reportes/))),
    C('La aprobación publica el reporte (tabla reportes) y queda en la auditoría', dyn(async () => { const a = await http('GET', '/api/admin/audit', { token: S.tokens.admin, query: { limit: 200 } }); return ok(has(STORE, /INSERT INTO reportes/) && a.json?.some(x => x.action === 'INCIDENTE_MODERADO')); }))
  ],
  [
    C('Ningún reporte es visible sin validación previa (pendientes ocultos al público)', dyn(async () => { const c = await http('POST', '/api/incidents', { body: { title: 'Pend', type: TIPO_PRUEBA, latitude: 6.24, longitude: -75.57 } }); const r = await http('GET', '/api/incidents'); const v = r.json.some(x => x.id === c.json.id); await http('DELETE', `/api/moderator/incidents/${c.json.id}`, { token: S.tokens.moderador }); return ok(!v); })),
    C('Los pendientes tampoco influyen en el cálculo de rutas (solo validados y vigentes)', () => ok(has(read('backend/routes/routing.js'), /esVigente/)))
  ],
  colsRI('moderacion_reportes', ['id_moderacion', 'id_incidente', 'id_moderador', 'estado_revision', 'observaciones', 'fecha_revision']));

// ---------- RF-15
RF('RF-15', 'El administrador gestiona usuarios, roles y configuraciones',
  [
    C('Lista de usuarios (GET /api/admin/users → 200)', dyn(async () => { const r = await http('GET', '/api/admin/users', { token: S.tokens.admin }); return ok(r.status === 200 && Array.isArray(r.json) && r.json.length > 0, `status ${r.status}`); })),
    C('Cambio de rol y suspensión/activación de usuarios', dyn(async () => { const a = await http('PATCH', `/api/admin/users/${S.ciudadano.id}`, { token: S.tokens.admin, body: { role: 'Usuario Ciudadano' } }); const b = await http('PATCH', `/api/admin/users/${S.ciudadano.id}`, { token: S.tokens.admin, body: { status: 'activo' } }); return ok(a.status === 200 && b.status === 200); })),
    C('Eliminación de usuarios', () => ok(has(BACKEND, /router\.delete\(['"]\/users\/:id/))),
    C('Gestión de roles: crear un rol nuevo (POST /api/admin/roles → 201) y eliminarlo', dyn(async () => { const c = await http('POST', '/api/admin/roles', { token: S.tokens.admin, body: { name: 'Rol Checker', description: 'temporal', accessLevel: 1 } }); const d = c.json?.id ? await http('DELETE', `/api/admin/roles/${c.json.id}`, { token: S.tokens.admin }) : { status: 0 }; return ok(c.status === 201 && d.status === 200, `${c.status}/${d.status}`); })),
    C('Los roles base no se pueden eliminar (400)', dyn(async () => { const roles = (await http('GET', '/api/admin/roles', { token: S.tokens.admin })).json || []; const core = roles.find(r => r.core); const d = await http('DELETE', `/api/admin/roles/${core?.id}`, { token: S.tokens.admin }); return ok(d.status === 400, `status ${d.status}`); })),
    C('Gestión de configuraciones: leer y modificar un parámetro (PUT /api/admin/config/:clave)', dyn(async () => { const g = await http('GET', '/api/admin/config', { token: S.tokens.admin }); const v = Number(g.json?.alerta_radio_metros?.value); const p = await http('PUT', '/api/admin/config/alerta_radio_metros', { token: S.tokens.admin, body: { value: v } }); const mal = await http('PUT', '/api/admin/config/alerta_radio_metros', { token: S.tokens.admin, body: { value: -5 } }); return ok(g.status === 200 && p.status === 200 && mal.status === 400, `${g.status}/${p.status}/${mal.status}`); })),
    C('La auditoría es consultable (GET /api/admin/audit)', dyn(async () => { const r = await http('GET', '/api/admin/audit', { token: S.tokens.admin }); return ok(r.status === 200 && r.json?.length > 0, `status ${r.status}`); })),
    C('La interfaz administra roles, configuración y auditoría', () => ok(FRONT_FILES.some(f => f.includes('AdminSystemPanel'))))
  ],
  [
    C('Solo administradores modifican (moderador → PATCH admin = 403)', dyn(async () => { const r = await http('PATCH', `/api/admin/users/${S.ciudadano.id}`, { token: S.tokens.moderador, body: { status: 'activo' } }); return ok(r.status === 403, `status ${r.status}`); })),
    C('Solo administradores cambian configuraciones críticas (analista → PUT config = 403)', dyn(async () => { const r = await http('PUT', '/api/admin/config/alerta_radio_metros', { token: S.tokens.analista, body: { value: 300 } }); return ok(r.status === 403, `status ${r.status}`); })),
    C('Un admin no puede quitarse a sí mismo el rol', () => ok(has(BACKEND, /No puedes quitarte el rol de administrador/)))
  ],
  [...colsRI('auditoria', ['id_auditoria', 'id_usuario', 'accion', 'detalles', 'fecha_hora']), C('La auditoría se alimenta de triggers de la base de datos (≥ 6)', () => ok((SQL.match(/CREATE TRIGGER/g) || []).length >= 6))]);

// ---------- RF-16
RF('RF-16', 'Generar estadísticas e informes de seguridad',
  [
    C('GET /api/analytics/metrics devuelve totales, por tipo y por franja horaria (analista → 200)', dyn(async () => { const r = await http('GET', '/api/analytics/metrics', { token: S.tokens.analista }); const j = r.json || {}; return ok(r.status === 200 && j.byType && j.hourly && 'totalIncidents' in j, `status ${r.status}`); })),
    C('Un ciudadano no accede a las métricas (403)', dyn(async () => { const r = await http('GET', '/api/analytics/metrics', { token: S.tokens.ciudadano }); return ok(r.status === 403, `status ${r.status}`); })),
    C('Informe descargable: GET /api/analytics/export devuelve un CSV', dyn(async () => { const r = await http('GET', '/api/analytics/export', { token: S.tokens.analista }); return ok(r.status === 200 && /text\/csv/.test(r.headers.get('content-type') || '') && /Informe de seguridad/.test(r.texto), `status ${r.status}`); })),
    C('Los informes generados se guardan (tabla estadisticas) y se listan', dyn(async () => { const r = await http('GET', '/api/analytics/reports', { token: S.tokens.analista }); return ok(r.status === 200 && r.json?.length >= 1 && usaTabla('estadisticas'), `status ${r.status}`); })),
    C('La interfaz tiene "Exportar informe CSV"', () => ok(has(FRONT, /Exportar informe CSV/)))
  ],
  [C('Las estadísticas se basan SOLO en información validada (los incidentes pendientes no aparecen)', dyn(async () => { await http('POST', '/api/incidents', { body: { title: 'Pendiente métricas', type: 'ZZ-Pendiente', latitude: 6.24, longitude: -75.57 } }); const r = await http('GET', '/api/analytics/metrics', { token: S.tokens.analista }); return ok(r.status === 200 && !(r.json?.byType?.['ZZ-Pendiente']), 'las métricas cuentan incidentes pendientes/rechazados'); }))],
  colsRI('estadisticas', ['id_estadistica', 'tipo_reporte', 'fecha_generacion', 'resultado']));

// ---------- RNF
const RNF = [];
const rnf = (id, texto, atributo, checks) => RNF.push({ id, tipo: 'RNF', texto, atributo, partes: { RNF: checks } });
const tiempos = {};
async function medir(clave, fn, n = 3) { const t = []; for (let i = 0; i < n; i++) t.push((await fn()).ms); tiempos[clave] = Math.max(...t); return tiempos[clave]; }

rnf('RNF-01', 'JavaScript como lenguaje principal', 'Rendimiento', [
  C('No hay código fuente TypeScript/Python/Java en backend ni frontend', () => ok(walk('backend', ['.ts']).length + walk('frontend/src', ['.ts', '.tsx']).length === 0)),
  C('Todo el código de aplicación es .js/.jsx/.mjs', () => ok(FRONT_FILES.length > 0 && walk('backend', ['.js']).length > 0))
]);
rnf('RNF-02', 'Backend con Node.js y Express', 'Rendimiento', [
  C('express declarado en backend/package.json', () => ok(has(read('backend/package.json'), /"express"/))),
  C('El servidor usa express() y Node ESM', () => ok(has(SERVER, /import express from 'express'/) && has(read('backend/package.json'), /"type":\s*"module"/)))
]);
rnf('RNF-03', 'Frontend con React.js', 'Rendimiento', [
  C('react y react-dom declarados', () => ok(has(read('frontend/package.json'), /"react"/) && has(read('frontend/package.json'), /"react-dom"/))),
  C('La interfaz se compone de componentes JSX', () => ok(FRONT_FILES.filter(f => f.endsWith('.jsx')).length >= 5))
]);
rnf('RNF-04', 'Responder en menos de 3 segundos', 'Rendimiento', [
  C('GET /api/zones < 3 s (peor de 3)', async () => { const m = await medir('zones', () => http('GET', '/api/zones')); return ok(m < 3000, `${m.toFixed(0)} ms`); }),
  C('GET /api/incidents < 3 s', async () => { const m = await medir('incidents', () => http('GET', '/api/incidents')); return ok(m < 3000, `${m.toFixed(0)} ms`); }),
  C('POST /api/auth/login < 3 s', dyn(async () => { const m = await medir('login', () => http('POST', '/api/auth/login', { body: { email: 'admin@rutasinseguras.com', password: PASS } })); return ok(m < 3000, `${m.toFixed(0)} ms`); })),
  C('POST /api/routes < 3 s (incluye consulta externa a OSRM)', async () => { const m = await medir('routes', () => http('POST', '/api/routes', { body: { origin: 'Parque Lleras', destination: 'Universidad de Antioquia' } }), 3); return ok(m < 3000, `${m.toFixed(0)} ms`); })
]);
rnf('RNF-05', 'Base de datos PostgreSQL o MySQL', 'Rendimiento', [
  C('Driver compatible con MySQL (mysql2)', () => ok(has(read('backend/package.json'), /"mysql2"/))),
  C('El motor desplegado es literalmente MySQL (no MariaDB)', () => ok(has(read('docker-compose.yml'), /image:\s*mysql/i), 'se despliega MariaDB 11 (compatible con el protocolo MySQL, pero no es MySQL)'))
]);
rnf('RNF-06', 'HTTPS para proteger la información', 'Seguridad', [
  C('La aplicación o su despliegue terminan TLS (https.createServer, proxy nginx/caddy/traefik)', () => ok(has(read('docker-compose.yml') + read('Dockerfile'), /(nginx|caddy|traefik|certbot|letsencrypt)/i) && /tls internal|tls /i.test(read('deploy/Caddyfile')), 'el stack solo expone HTTP')),
  C('Cabecera Strict-Transport-Security enviada', async () => { const r = await http('GET', '/api/zones'); return ok(!!r.headers.get('strict-transport-security'), 'sin HSTS'); }),
  C('Cookie de sesión con atributo Secure por defecto', () => ok(has(BACKEND, /secure:\s*process\.env\.COOKIE_SECURE !== 'false'/), 'Secure solo si COOKIE_SECURE=true (por defecto desactivado)')),
  C('La app solo acepta tráfico HTTPS en producción (redirección HTTP→HTTPS)', () => ok(has(BACKEND, /x-forwarded-proto|req\.secure/i) || /redir/i.test(read('deploy/Caddyfile')), 'no hay redirección a HTTPS'))
]);
rnf('RNF-07', 'Disponibilidad del 99 %', 'Disponibilidad', [
  C('Healthcheck configurado en los servicios', () => ok((read('docker-compose.yml').match(/healthcheck:/g) || []).length + (read('Dockerfile').match(/HEALTHCHECK/g) || []).length >= 2, 'MariaDB (compose) y app (Dockerfile)')),
  C('Política de reinicio automático (restart: unless-stopped/always)', () => ok(has(read('docker-compose.yml'), /restart:\s*(unless-stopped|always)/))),
  C('Endpoint /api/health para monitoreo externo (uptime)', dyn(async () => { const r = await http('GET', '/api/health'); return ok(r.status === 200, `status ${r.status}`); }))
]);
rnf('RNF-08', 'Autenticación mediante JWT', 'Seguridad', [
  C('jsonwebtoken en uso (sign + verify)', () => ok(has(BACKEND, /jwt\.sign/) && has(BACKEND, /jwt\.verify/))),
  C('El token emitido tiene formato JWT y caducidad', dyn(async () => { const r = await http('POST', '/api/auth/login', { body: { email: 'admin@rutasinseguras.com', password: PASS } }); const p = r.json?.token?.split('.'); const pl = p && JSON.parse(Buffer.from(p[1], 'base64url').toString()); return ok(p?.length === 3 && pl?.exp, ''); })),
  C('Un token manipulado es rechazado (401)', dyn(async () => { const r = await http('GET', '/api/auth/me', { token: S.tokens.admin.slice(0, -3) + 'abc' }); return ok(r.status === 401, `status ${r.status}`); }))
]);
rnf('RNF-09', 'Integración con APIs de geolocalización como Google Maps', 'Interoperabilidad', [
  C('Integración con una API de mapas/rutas (OSM + OSRM)', () => ok(has(FRONT, /openstreetmap/i) && has(BACKEND, /router\.project-osrm\.org/))),
  C('Integración con Google Maps (Maps/Directions/Geocoding API)', () => ok(has(BACKEND, /maps\.googleapis\.com/) && has(BACKEND, /GOOGLE_MAPS_API_KEY/), 'no se usa Google Maps')),
  C('Geocodificación real de direcciones (no un diccionario fijo de lugares)', () => ok(has(BACKEND, /nominatim/i) && has(BACKEND, /NO_ENCONTRADA|return null/), 'sin geocodificador externo')),
  C('Geolocalización del dispositivo (Geolocation API)', () => ok(has(FRONT, /navigator\.geolocation/), 'no se usa'))
]);
rnf('RNF-10', 'Arquitectura escalable y mantenible', 'Escalabilidad', [
  C('Capa de datos separada de los endpoints (store.js)', () => ok(fs.existsSync(path.join(ROOT, 'backend/store.js')))),
  C('Despliegue contenerizado y reproducible (Dockerfile + compose)', () => ok(fs.existsSync(path.join(ROOT, 'Dockerfile')) && fs.existsSync(path.join(ROOT, 'docker-compose.yml')))),
  C('Sesión sin estado en servidor (JWT)', () => ok(has(BACKEND, /jwt\.verify/))),
  C('Estado compartido fuera de memoria (el límite de intentos no depende de un Map local)', () => ok(!has(BACKEND, /const intentos = new Map/) && usaTabla('intentos_acceso'), 'el límite de intentos vive en memoria de un solo proceso')),
  C('Código modular: ningún archivo de backend supera 600 líneas', () => { const mx = BACKEND_FILES.map(f => [f, read(f).split('\n').length]).sort((a, b) => b[1] - a[1])[0]; return ok(mx[1] <= 600, `${mx[0]} tiene ${mx[1]} líneas`); }),
  C('Pruebas automatizadas en el repositorio', () => ok(fs.existsSync(path.join(ROOT, 'pruebas/pruebas_api.mjs'))))
]);
rnf('RNF-11', 'BD en 3FN y triggers automáticos de logs y auditoría', 'Mantenibilidad', [
  C('Existen triggers de auditoría', () => ok((SQL.match(/CREATE TRIGGER/g) || []).length >= 1, `${(SQL.match(/CREATE TRIGGER/g) || []).length} trigger(s)`)),
  C('Triggers cubren inserciones, modificaciones y borrados de las entidades críticas (≥ 6 triggers)', () => ok((SQL.match(/CREATE TRIGGER/g) || []).length >= 6, `solo ${(SQL.match(/CREATE TRIGGER/g) || []).length}: nuevo usuario y nuevo incidente`)),
  C('Se audita la moderación y los cambios de rol/estado', () => ok(/CREATE TRIGGER[\s\S]{0,300}(AFTER UPDATE|BEFORE UPDATE)/i.test(SQL), 'no hay triggers AFTER UPDATE')),
  C('3FN: sin datos derivados duplicados (incidentes no guarda el nombre del autor)', () => ok(!TABLAS.incidentes?.has('reportado_por'), 'incidentes.reportado_por duplica usuarios.nombre'))
]);
rnf('RNF-12', 'Backend empaquetable y ejecutable en cualquier entorno Node sin modificar código', 'Portabilidad', [
  C('Configuración 100 % por variables de entorno (PORT, DB_*, JWT_SECRET, CORS_ORIGIN)', () => ok(['PORT', 'DB_HOST', 'JWT_SECRET', 'CORS_ORIGIN'].every(v => BACKEND.includes(`process.env.${v}`)))),
  C('Sin rutas absolutas del sistema de archivos en el código', () => ok(!has(BACKEND, /['"`]\/(home|Users|var\/www)\//))),
  C('Dockerfile + package.json con script de arranque', () => ok(fs.existsSync(path.join(ROOT, 'Dockerfile')) && has(read('backend/package.json'), /"start"/))),
  C('Funciona sin MariaDB (modo respaldo con db.json)', () => ok(has(BACKEND, /db\.json/)))
]);
rnf('RNF-13', 'Almacenamiento histórico de incidentes, rutas y reportes sin afectar el rendimiento', 'Escalabilidad', [
  C('Existen tablas históricas (incidentes, rutas, reportes, historial_riesgo)', () => ok(['incidentes', 'rutas', 'reportes', 'historial_riesgo'].every(t => TABLAS[t]))),
  C('El backend guarda el historial de rutas consultadas', () => ok(usaTabla('rutas'), 'las rutas calculadas no se guardan')),
  C('Índice por fecha en incidentes/rutas para consultas históricas', () => ok(/CREATE INDEX \w+ ON (incidentes|rutas|reportes)\([^)]*fecha/i.test(SQL), 'no hay índice por fecha')),
  C('Los listados históricos están paginados/limitados', () => ok(has(STORE, /LIMIT \?/) && has(BACKEND, /offset/i), 'sin paginación'))
]);
rnf('RNF-14', 'Arquitectura lista para integrar Redis 7.x como caché en Fase 2', 'Escalabilidad', [
  C('Acceso a datos centralizado en una capa (store) sustituible/decorable por caché', () => ok(fs.existsSync(path.join(ROOT, 'backend/store.js')))),
  C('Los endpoints (routes/) no consultan la BD directamente: toda lectura/escritura pasa por store', () => { const mal = walk('backend/routes', ['.js']).filter(f => /\.query\(|pool\./.test(read(f))); return ok(!mal.length, mal.join(', ')); }),
  C('server.js tampoco consulta la BD', () => ok(!/\.query\(/.test(SERVER))),
  C('Servicio Redis previsto en docker-compose (comentado o activo)', () => ok(has(read('docker-compose.yml'), /redis/i), 'no hay referencia a Redis'))
]);
rnf('RNF-15', 'Interfaz con Bootstrap 5.3, 100 % responsive', 'Usabilidad', [
  C('Bootstrap ≥ 5.3 instalado e importado', () => { const v = (read('frontend/package.json').match(/"bootstrap":\s*"\^?(\d+)\.(\d+)/) || []); return ok(+v[1] === 5 && +v[2] >= 3 && has(read('frontend/src/main.jsx'), /bootstrap\.min\.css/), `versión ${v[1]}.${v[2]}`); }),
  C('Meta viewport presente', () => ok(has(read('frontend/index.html'), /name="viewport"/))),
  C('Media queries para móvil/tableta/escritorio (≥ 3 puntos de corte)', () => ok((CSS.match(/@media/g) || []).length >= 3, `${(CSS.match(/@media/g) || []).length} media queries en index.css`)),
  C('Menú de navegación colapsable en móvil', () => ok(has(FRONT, /menuOpen/))),
  C('Uso de la rejilla de Bootstrap (container/row/col) en el diseño', () => ok(has(FRONT, /className="[^"]*\b(row|col-(sm|md|lg|xl)?-?\d*|container(-fluid)?)\b/), 'no se usa la rejilla de Bootstrap'))
]);
rnf('RNF-16', 'Accesibilidad WCAG 2.1 (contrastes adecuados y navegación intuitiva)', 'Usabilidad', [
  C('Atributo lang en <html>', () => ok(has(read('frontend/index.html'), /<html lang="es"/))),
  C('Texto principal sobre fondo blanco con contraste ≥ 4.5:1', () => { const c = contraste(token('text-dark'), token('bg-white')); return ok(c >= 4.5, c.toFixed(2) + ':1'); }),
  C('Texto atenuado (--text-muted) sobre blanco ≥ 4.5:1', () => { const c = contraste(token('text-muted'), token('bg-white')); return ok(c >= 4.5, c.toFixed(2) + ':1'); }),
  C('Texto blanco sobre azul navy y sobre granate ≥ 4.5:1', () => { const a = contraste('#FFFFFF', token('navy-primary')), b = contraste('#FFFFFF', token('maroon-danger')); return ok(a >= 4.5 && b >= 4.5, `${a.toFixed(1)}:1 / ${b.toFixed(1)}:1`); }),
  C('Texto blanco sobre el verde de éxito (botones) ≥ 4.5:1', () => { const c = contraste('#FFFFFF', token('green-accessible')); return ok(c >= 4.5, c.toFixed(2) + ':1'); }),
  C('Placeholder (--placeholder) sobre blanco ≥ 4.5:1 (WCAG 1.4.3 aplica también a placeholders)', () => { const c = contraste(token('placeholder'), token('bg-white')); return ok(c >= 4.5, c.toFixed(2) + ':1'); }),
  C('Foco visible en elementos interactivos (:focus-visible)', () => ok(/:focus-visible/.test(CSS))),
  C('Respeta prefers-reduced-motion', () => ok(/prefers-reduced-motion/.test(CSS))),
  C('Botones solo-icono con aria-label', () => ok((FRONT.match(/aria-label/g) || []).length >= 3, `${(FRONT.match(/aria-label/g) || []).length} aria-label`)),
  C('Imágenes con texto alternativo', () => { const imgs = (FRONT.match(/<img\b[^>]*>/g) || []); return ok(imgs.every(i => /alt=/.test(i)), `${imgs.length} <img>`); }),
  C('Etiquetas <label> asociadas a los campos de formulario', () => { const inputs = (FRONT.match(/<input\b/g) || []).length, labels = (FRONT.match(/<label\b/g) || []).length; return ok(labels >= inputs, `${labels} label / ${inputs} input`); }),
  C('Estructura semántica (<main>, <nav>, encabezados h1-h3)', () => ok(has(FRONT, /<main\b/) && has(FRONT, /<nav\b/) && has(FRONT, /<h1\b/), 'faltan landmarks <main>/<nav>/<h1>')),
  C('Enlace "saltar al contenido" para navegación por teclado', () => ok(has(FRONT, /skip-link/) && /\.skip-link/.test(CSS)))
]);

// ---------------------------------------------------------------- ejecución
async function evaluar(req) {
  const salida = { id: req.id, tipo: req.tipo, texto: req.texto, partes: {} };
  let total = 0, pasan = 0;
  for (const [parte, checks] of Object.entries(req.partes)) {
    const rs = [];
    for (const c of checks) {
      let r; try { r = await c.fn(); } catch (e) { r = { ok: false, detalle: 'error: ' + e.message }; }
      rs.push({ nombre: c.nombre, ok: r.ok, detalle: r.detalle || '' });
      total++; if (r.ok) pasan++;
    }
    salida.partes[parte] = rs;
  }
  salida.total = total; salida.pasan = pasan;
  salida.veredicto = pasan === total ? 'CUMPLE' : pasan === 0 ? 'NO CUMPLE' : 'PARCIAL';
  return salida;
}
const parteVeredicto = (rs) => { const p = rs.filter(x => x.ok).length; return p === rs.length ? 'CUMPLE' : p === 0 ? 'NO CUMPLE' : 'PARCIAL'; };

const aviso = await prepararSesiones();
if (aviso) console.log(`⚠️  ${aviso}\n`);
const resultados = [];
for (const r of [...R, ...RNF]) resultados.push(await evaluar(r));

// limpieza
if (S.ok) {
  const todos = await http('GET', '/api/moderator/incidents', { token: S.tokens.moderador });
  for (const i of todos.json || []) if (String(i.type).startsWith('ZZ-')) await http('DELETE', `/api/moderator/incidents/${i.id}`, { token: S.tokens.moderador });
  if (S.ciudadano?.id) await http('DELETE', `/api/admin/users/${S.ciudadano.id}`, { token: S.tokens.admin });
}

// ---------------------------------------------------------------- informe
const ICON = { 'CUMPLE': '✅', 'PARCIAL': '🟡', 'NO CUMPLE': '❌' };
const cuenta = (lista) => ({ CUMPLE: lista.filter(r => r.veredicto === 'CUMPLE').length, PARCIAL: lista.filter(r => r.veredicto === 'PARCIAL').length, 'NO CUMPLE': lista.filter(r => r.veredicto === 'NO CUMPLE').length });
const rfs = resultados.filter(r => r.tipo === 'RF'), rnfs = resultados.filter(r => r.tipo === 'RNF');

console.log(`\nCHECKER DE LA MATRIZ DE REQUERIMIENTOS — ${BASE}\n${'='.repeat(70)}`);
for (const r of resultados) {
  const partes = Object.entries(r.partes).map(([k, v]) => `${k}:${ICON[parteVeredicto(v)]}`).join(' ');
  console.log(`${ICON[r.veredicto]} ${r.id.padEnd(7)} ${r.veredicto.padEnd(10)} ${String(r.pasan).padStart(2)}/${String(r.total).padEnd(2)}  ${partes.padEnd(22)} ${r.texto}`);
  for (const [k, v] of Object.entries(r.partes)) for (const c of v) if (!c.ok) console.log(`      ✘ [${k}] ${c.nombre}${c.detalle ? ' — ' + c.detalle : ''}`);
}
const cf = cuenta(rfs), cn = cuenta(rnfs);
console.log(`\nRF  (${rfs.length}): ✅ ${cf.CUMPLE}  🟡 ${cf.PARCIAL}  ❌ ${cf['NO CUMPLE']}`);
console.log(`RNF (${rnfs.length}): ✅ ${cn.CUMPLE}  🟡 ${cn.PARCIAL}  ❌ ${cn['NO CUMPLE']}`);
const checksTot = resultados.reduce((a, r) => a + r.total, 0), checksOk = resultados.reduce((a, r) => a + r.pasan, 0);
console.log(`Comprobaciones superadas: ${checksOk}/${checksTot} (${(100 * checksOk / checksTot).toFixed(1)} %)`);

const mdPath = flag('--md'), jsonPath = flag('--json');
if (jsonPath) fs.writeFileSync(jsonPath, JSON.stringify({ base: BASE, fecha: new Date().toISOString(), resultados }, null, 2));
if (mdPath) {
  let md = `# 📋 Verificación de la matriz de requerimientos\n\n**Fuente:** \`documentacion/Matriz_Rutas_Seguras 5_09_2026.xlsx\` (hojas RF, RNF y Trazabilidad) · **Herramienta:** \`pruebas/checker_matriz.mjs\` · **Fecha:** ${new Date().toISOString().slice(0, 10)} · **Entorno:** ${BASE}\n\n`;
  md += `Criterio "al milímetro": cada requisito (RF + su regla de negocio RN + su requisito de información RI) se descompone en comprobaciones atómicas sobre el código, el esquema SQL y la API en ejecución. **CUMPLE** = todas superadas; **PARCIAL** = algunas; **NO CUMPLE** = ninguna.\n\n`;
  md += `## Resumen\n| Tipo | Total | ✅ Cumple | 🟡 Parcial | ❌ No cumple |\n|---|---|---|---|---|\n| Requisitos funcionales (RF-01…16) | ${rfs.length} | ${cf.CUMPLE} | ${cf.PARCIAL} | ${cf['NO CUMPLE']} |\n| Requisitos no funcionales (RNF-01…16) | ${rnfs.length} | ${cn.CUMPLE} | ${cn.PARCIAL} | ${cn['NO CUMPLE']} |\n\nComprobaciones superadas: **${checksOk}/${checksTot}** (${(100 * checksOk / checksTot).toFixed(1)} %).\n\n`;
  md += `## Tablero\n| Req. | Veredicto | RF | RN | RI | Comprobaciones | Descripción |\n|---|---|---|---|---|---|---|\n`;
  for (const r of resultados) {
    const p = r.partes; const f = (k) => p[k] ? `${ICON[parteVeredicto(p[k])]} ${p[k].filter(x => x.ok).length}/${p[k].length}` : '—';
    md += `| ${r.id} | ${ICON[r.veredicto]} ${r.veredicto} | ${r.tipo === 'RF' ? f('RF') : f('RNF')} | ${f('RN')} | ${f('RI')} | ${r.pasan}/${r.total} | ${r.texto} |\n`;
  }
  md += `\n## Detalle por requisito\n`;
  for (const r of resultados) {
    md += `\n### ${ICON[r.veredicto]} ${r.id} — ${r.texto}\n`;
    for (const [k, v] of Object.entries(r.partes)) {
      md += `\n**${k}** (${ICON[parteVeredicto(v)]})\n`;
      for (const c of v) md += `- ${c.ok ? '✅' : '❌'} ${c.nombre}${!c.ok && c.detalle ? ` — _${c.detalle}_` : ''}\n`;
    }
  }
  md += `\n## Cómo ejecutarlo\n\`\`\`bash\ndocker compose up -d --build\nTEST_PASSWORD='<contraseña semilla>' node pruebas/checker_matriz.mjs http://localhost:5000 --md documentacion/VERIFICACION_MATRIZ.md\n\`\`\`\nOpciones: \`--json ruta.json\`, \`--strict\` (código de salida 1 si algún requisito no cumple).\n`;
  fs.writeFileSync(path.join(ROOT, mdPath), md);
  console.log(`\nInforme escrito en ${mdPath}`);
}
if (STRICT && (cf.CUMPLE + cn.CUMPLE) < resultados.length) process.exit(1);
