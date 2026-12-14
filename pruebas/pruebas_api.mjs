// Pruebas de funcionamiento (caja negra) de Rutas Inseguras contra una instancia en ejecución.
//
// Uso:
//   TEST_PASSWORD='<contraseña de los usuarios semilla>' node pruebas/pruebas_api.mjs [URL] [--rate-limit]
// URL por defecto: http://localhost:5000. La opción --rate-limit agrega la prueba de bloqueo por intentos
// (deja bloqueado el login de tu IP durante 15 min o hasta reiniciar el servicio `app`).
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const BASE = (args.find(a => a.startsWith('http')) || 'http://localhost:5000').replace(/\/$/, '');
const RATE = args.includes('--rate-limit');
const PASS = process.env.TEST_PASSWORD;
if (!PASS) { console.error('Define TEST_PASSWORD con la contraseña de los usuarios semilla.'); process.exit(2); }

let ok = 0, fail = 0, seccion = '';
const resultados = [];
function check(nombre, cond, detalle = '') {
  (cond ? ok++ : fail++);
  resultados.push({ seccion, nombre, ok: !!cond, detalle });
  console.log(`${cond ? '  ✔' : '  ✘'} ${nombre}${!cond && detalle ? `  -> ${detalle}` : ''}`);
}
function titulo(t) { seccion = t; console.log(`\n## ${t}`); }

async function http(method, path, { token, body, origin } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (origin) headers.origin = origin;
  const r = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const texto = await r.text();
  let json = null; try { json = JSON.parse(texto); } catch { /* no es JSON */ }
  return { status: r.status, json, texto, headers: r.headers };
}
const login = async (email, password = PASS) => http('POST', '/api/auth/login', { body: { email, password } });

// ---------------------------------------------------------------
titulo('1. Disponibilidad y frontend');
let r = await http('GET', '/');
check('GET / devuelve el frontend (HTML)', r.status === 200 && r.texto.includes('<div id="root">'));
check('El HTML carga la tipografía Pliant', r.texto.includes('family=Pliant'));
check('El HTML usa favicon.svg', r.texto.includes('/favicon.svg'));
for (const ruta of ['/favicon.svg', '/logos/icono.svg', '/logos/icono_negativo_animado.svg', '/logos/logo_primario.svg']) {
  r = await http('GET', ruta);
  check(`GET ${ruta} es un SVG`, r.status === 200 && r.texto.includes('<svg'));
}
r = await http('GET', '/moderador');
check('Ruta del SPA (/moderador) devuelve index.html', r.status === 200 && r.texto.includes('<div id="root">'));
r = await http('GET', '/api/zones');
check('GET /api/zones devuelve un arreglo de zonas', r.status === 200 && Array.isArray(r.json) && r.json.length > 0);
check('Las zonas traen nivel y color', r.json?.every(z => z.level && z.color));

// ---------------------------------------------------------------
titulo('2. Autenticación y registro (MariaDB)');
const email = `prueba_${crypto.randomBytes(4).toString('hex')}@test.local`;
const claveNueva = 'Clave' + crypto.randomBytes(6).toString('hex') + '!';
r = await http('POST', '/api/auth/register', { body: { name: 'Usuario Prueba', email, password: claveNueva } });
check('Registro válido responde 201 con token', r.status === 201 && !!r.json?.token);
check('El usuario nuevo es Ciudadano y activo', r.json?.user?.role === 'Usuario Ciudadano' && r.json?.user?.status === 'activo');
check('La respuesta no expone la contraseña ni su hash', !/contrasena|password|\$2[aby]\$/.test(r.texto));
const tokenCiudadano = r.json?.token;
r = await http('POST', '/api/auth/register', { body: { name: 'Usuario Prueba', email, password: claveNueva } });
check('Registro con correo repetido → 400', r.status === 400);
r = await http('POST', '/api/auth/register', { body: { name: 'Ana', email: 'no-es-correo', password: claveNueva } });
check('Registro con correo inválido → 400', r.status === 400);
r = await http('POST', '/api/auth/register', { body: { name: 'Ana', email: 'otro@test.local', password: '123' } });
check('Registro con contraseña corta → 400', r.status === 400);
r = await http('POST', '/api/auth/register', { body: { name: 'Ana', email: 'largo@test.local', password: 'a'.repeat(73) } });
check('Registro con contraseña > 72 bytes → 400', r.status === 400);
r = await http('POST', '/api/auth/register', { body: { email } });
check('Registro con campos faltantes → 400', r.status === 400);
r = await login(email, claveNueva);
check('Login del usuario recién registrado → 200', r.status === 200 && !!r.json?.token);
r = await login(email, 'incorrecta123');
check('Login con contraseña errónea → 400', r.status === 400);
r = await login('no-existe@test.local', 'incorrecta123');
check('Login con usuario inexistente → 400 (mismo mensaje, sin revelar si existe)', r.status === 400 && r.json?.error === 'Credenciales inválidas');
r = await http('GET', '/api/auth/me', { token: tokenCiudadano });
check('GET /api/auth/me con token válido → 200', r.status === 200 && r.json?.user?.email === email);
r = await http('GET', '/api/auth/me');
check('GET /api/auth/me sin token → 401', r.status === 401);
r = await http('GET', '/api/auth/me', { token: 'token.falso.aqui' });
check('GET /api/auth/me con token falso → 401', r.status === 401);
// token con el payload alterado (firma inválida)
const partes = (tokenCiudadano || 'a.b.c').split('.');
const payloadFalso = Buffer.from(JSON.stringify({ userId: '1', src: 'mariadb' })).toString('base64url');
r = await http('GET', '/api/auth/me', { token: `${partes[0]}.${payloadFalso}.${partes[2]}` });
check('Token con payload alterado (suplantar al admin) → 401', r.status === 401);

// ---------------------------------------------------------------
titulo('3. Control de acceso por rol (RBAC)');
const sesiones = {};
for (const [rol, correo] of [['admin', 'admin@rutasinseguras.com'], ['moderador', 'moderador@rutasinseguras.com'], ['analista', 'analista@rutasinseguras.com']]) {
  r = await login(correo);
  sesiones[rol] = r.json?.token;
  check(`Login del usuario semilla ${rol} → 200 con el rol correcto`, r.status === 200 && !!r.json?.token, `estado ${r.status}`);
}
const rutasProtegidas = [
  ['GET', '/api/admin/users', 'admin'],
  ['GET', '/api/moderator/incidents', 'moderador'],
  ['GET', '/api/analytics/metrics', 'analista'],
];
for (const [m, ruta, rolOk] of rutasProtegidas) {
  r = await http(m, ruta);
  check(`${ruta} sin token → 401`, r.status === 401);
  r = await http(m, ruta, { token: tokenCiudadano });
  check(`${ruta} como ciudadano → 403`, r.status === 403);
  r = await http(m, ruta, { token: sesiones[rolOk] });
  check(`${ruta} como ${rolOk} → 200`, r.status === 200);
}
r = await http('GET', '/api/admin/users', { token: sesiones.moderador });
check('/api/admin/users como moderador → 403', r.status === 403);
r = await http('GET', '/api/analytics/metrics', { token: sesiones.admin });
check('El administrador accede a analítica → 200', r.status === 200);
r = await http('GET', '/api/admin/users', { token: sesiones.admin });
check('Listado de usuarios no incluye hashes de contraseña', r.status === 200 && !/"password"|\$2[aby]\$/.test(r.texto));
r = await http('PATCH', '/api/admin/users/1', { token: sesiones.admin, body: { role: 'Superusuario' } });
check('Admin: rol inexistente → 400', r.status === 400);
r = await http('PATCH', '/api/admin/users/1', { token: sesiones.admin, body: { role: 'Moderador' } });
check('Admin no puede quitarse su propio rol → 400', r.status === 400);
r = await http('DELETE', '/api/admin/users/1', { token: sesiones.admin });
check('Admin no puede eliminar su propia cuenta → 400', r.status === 400);
r = await http('PATCH', '/api/admin/users/2', { token: tokenCiudadano, body: { role: 'Administrador' } });
check('Escalada de privilegios: ciudadano intenta volverse admin → 403', r.status === 403);

// ---------------------------------------------------------------
titulo('4. Incidentes y moderación');
r = await http('POST', '/api/incidents', { body: { title: 'Prueba automática', type: 'Hurto', description: 'incidente de prueba', latitude: 6.2442, longitude: -75.5812, status: 'aprobado' } });
const idInc = r.json?.id;
check('Reporte anónimo → 201', r.status === 201 && !!idInc);
check('El estado enviado por el cliente se ignora (queda pendiente)', r.json?.status === 'pendiente');
r = await http('POST', '/api/incidents', { body: { title: 'x', type: 'Hurto', latitude: 999, longitude: 0 } });
check('Coordenadas fuera de rango → 400', r.status === 400);
r = await http('POST', '/api/incidents', { body: { type: 'Hurto' } });
check('Reporte sin título/coordenadas → 400', r.status === 400);
r = await http('GET', '/api/incidents');
check('El público no ve incidentes pendientes', r.status === 200 && !r.json.some(i => i.id === idInc));
r = await http('GET', '/api/incidents?all=true');
check('?all=true sin sesión → 401', r.status === 401);
r = await http('GET', '/api/incidents?all=true', { token: tokenCiudadano });
check('?all=true como ciudadano → 403', r.status === 403);
r = await http('GET', '/api/incidents?all=true', { token: sesiones.moderador });
check('?all=true como moderador incluye el pendiente', r.status === 200 && r.json.some(i => i.id === idInc));
r = await http('PATCH', `/api/moderator/incidents/${idInc}`, { token: tokenCiudadano, body: { status: 'aprobado' } });
check('Ciudadano no puede moderar → 403', r.status === 403);
r = await http('PATCH', `/api/moderator/incidents/${idInc}`, { token: sesiones.moderador, body: { status: 'inventado' } });
check('Estado de moderación inválido → 400', r.status === 400);
r = await http('PATCH', `/api/moderator/incidents/${idInc}`, { token: sesiones.moderador, body: { status: 'aprobado' } });
check('Moderador aprueba el incidente → 200 y queda registrado quién moderó', r.status === 200 && r.json?.status === 'aprobado' && !!r.json?.moderatedBy);
r = await http('GET', '/api/incidents');
check('Tras aprobarse, el incidente es público', r.json?.some(i => i.id === idInc));
r = await http('DELETE', `/api/moderator/incidents/${idInc}`, { token: sesiones.moderador });
check('Moderador elimina el incidente de prueba → 200', r.status === 200);
r = await http('DELETE', `/api/moderator/incidents/${idInc}`, { token: sesiones.moderador });
check('Eliminarlo otra vez → 404', r.status === 404);

// ---------------------------------------------------------------
titulo('5. Cálculo de rutas');
r = await http('POST', '/api/routes', { body: { origin: 'El Poblado', destination: 'Universidad de Antioquia' } });
check('POST /api/routes → 200', r.status === 200);
check('Devuelve ruta segura y alternativa con coordenadas', Array.isArray(r.json?.safeRoute) && r.json.safeRoute.length >= 2 && Array.isArray(r.json?.altRoute));
check('Devuelve nivel de seguridad y recomendación', !!r.json?.safeRiskScore && !!r.json?.recommendation);
r = await http('POST', '/api/routes', { body: { origin: 'Solo origen' } });
check('Sin destino → 400', r.status === 400);

// ---------------------------------------------------------------
titulo('6. Seguridad HTTP y configuración');
r = await http('GET', '/api/zones', { origin: 'http://sitio-malicioso.example' });
check('CORS: origen no autorizado no recibe Access-Control-Allow-Origin', !r.headers.get('access-control-allow-origin'));
r = await http('GET', '/api/zones', { origin: BASE });
check('CORS: el origen propio sí está permitido', r.headers.get('access-control-allow-origin') === BASE);
r = await http('POST', '/api/dev/test-user', { body: {} });
check('Endpoint de desarrollo /api/dev/test-user deshabilitado → 404', r.status === 404);
r = await http('GET', '/api/zones');
check('Cabecera X-Powered-By oculta', !r.headers.get('x-powered-by'));
check('Content-Security-Policy y X-Content-Type-Options presentes', !!r.headers.get('content-security-policy') && r.headers.get('x-content-type-options') === 'nosniff');
r = await http('POST', '/api/incidents', { body: { title: 'x', type: 'Hurto', latitude: 6.2, longitude: -75.5 }, origin: 'http://sitio-malicioso.example' });
check('Escritura desde un origen no autorizado → 403 (defensa CSRF)', r.status === 403);

titulo('6b. Contactos de confianza y sesión por cookie');
r = await http('POST', '/api/auth/contacts', { token: tokenCiudadano, body: { contacts: [{ name: 'Mamá', phone: '3000000000' }] } });
check('Guardar contactos → 200', r.status === 200, `status ${r.status}`);
r = await http('GET', '/api/auth/me', { token: tokenCiudadano });
check('Los contactos persisten y se devuelven en /me', r.status === 200 && r.json?.user?.contacts?.[0]?.name === 'Mamá');
r = await http('POST', '/api/auth/contacts', { token: tokenCiudadano, body: { contacts: [{ name: '', phone: '' }] } });
check('Contacto sin nombre/teléfono → 400', r.status === 400);
r = await http('POST', '/api/auth/contacts', { token: tokenCiudadano, body: { contacts: [] } });
check('Vaciar contactos → 200', r.status === 200);
{
  const lr = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'prueba_inexistente@test.local', password: 'ClaveIncorrecta123' }) });
  check('Login fallido no crea cookie de sesión', !lr.headers.get('set-cookie'));
  const ok = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'moderador@rutasinseguras.com', password: PASS }) });
  const ck = ok.headers.get('set-cookie') || '';
  check('Login correcto crea cookie httpOnly + SameSite=Strict', /ri_token=/.test(ck) && /HttpOnly/i.test(ck) && /SameSite=Strict/i.test(ck), ck.slice(0, 60));
  const me = await fetch(`${BASE}/api/auth/me`, { headers: { cookie: ck.split(';')[0] } });
  check('La cookie autentica /api/auth/me sin cabecera Authorization → 200', me.status === 200);
  const lo = await fetch(`${BASE}/api/auth/logout`, { method: 'POST' });
  check('Logout borra la cookie', /ri_token=;/.test(lo.headers.get('set-cookie') || ''));
}

if (RATE) {
  titulo('7. Límite de intentos (fuerza bruta)');
  const codigos = [];
  for (let i = 0; i < 12; i++) codigos.push((await login('victima@test.local', `mala-${i}`)).status);
  check('Tras superar 10 intentos el login responde 429', codigos.includes(429), codigos.join(' '));
}

console.log(`\nResultado: ${ok} correctas, ${fail} fallidas, ${ok + fail} en total`);
console.log(`Usuario de prueba creado: ${email}`);
if (process.env.JSON_OUT) (await import('node:fs')).writeFileSync(process.env.JSON_OUT, JSON.stringify({ base: BASE, ok, fail, resultados, email }, null, 2));
process.exit(fail ? 1 : 0);
