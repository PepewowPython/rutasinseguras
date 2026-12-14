// Sesión (JWT en cookie httpOnly o cabecera Bearer), control de roles y límite de intentos
import jwt from 'jsonwebtoken';
import { JWT_SECRET, ROLES } from './config.js';
import { store } from './db.js';

export const COOKIE_NAME = 'ri_token';
const COOKIE_OPTS = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.COOKIE_SECURE !== 'false', // Secure por defecto; solo se desactiva explícitamente
  path: '/'
});

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export const signToken = (userId, source) => jwt.sign({ userId: String(userId), src: source }, JWT_SECRET, { expiresIn: '7d' });
export const sourceName = () => (store.isDatabase() ? 'mysql' : 'json');
export const setAuthCookie = (res, token) => res.cookie(COOKIE_NAME, token, { ...COOKIE_OPTS(), maxAge: 7 * 24 * 60 * 60 * 1000 });
export const clearAuthCookie = (res) => res.clearCookie(COOKIE_NAME, COOKIE_OPTS());

async function resolveUser(req) {
  const [scheme, bearer] = (req.headers.authorization || '').split(' ');
  const token = (scheme === 'Bearer' && bearer) ? bearer : readCookie(req, COOKIE_NAME);
  if (!token) return { error: 'No autorizado', code: 401 };

  let decoded;
  try { decoded = jwt.verify(token, JWT_SECRET); } catch { return { error: 'Token inválido o expirado', code: 401 }; }

  // Un token emitido por un modo de almacenamiento no sirve en el otro
  if ((decoded.src === 'mysql') !== store.isDatabase()) return { error: 'Sesión no válida para este servidor', code: 401 };
  const user = await store.findUserById(decoded.userId);
  if (!user) return { error: 'Usuario no encontrado', code: 401 };
  if (user.status === 'suspendido') return { error: 'Cuenta suspendida', code: 403 };
  return { user };
}

export async function requireAuth(req, res, next) {
  try {
    const r = await resolveUser(req);
    if (r.error) return res.status(r.code).json({ error: r.error });
    req.user = r.user;
    next();
  } catch { res.status(500).json({ error: 'Error de autenticación' }); }
}

export async function optionalAuth(req, res, next) {
  try {
    if (req.headers.authorization || req.headers.cookie) {
      const r = await resolveUser(req);
      if (r.user) req.user = r.user;
    }
  } catch { /* anónimo */ }
  next();
}

// Exige uno de los roles indicados. El Administrador siempre tiene acceso.
export const requireRole = (...allowed) => (req, res, next) => {
  const role = req.user?.role;
  if (role === ROLES.ADMIN || allowed.includes(role)) return next();
  return res.status(403).json({ error: 'No tienes permisos para esta acción' });
};

// Límite de intentos por IP guardado en la base de datos (compartido entre instancias).
// En el login solo cuentan los intentos fallidos.
const VENTANA_SEG = 15 * 60;
export function limitarIntentos(clave, { max = 10, soloFallidos = false } = {}) {
  return async (req, res, next) => {
    try {
      const id = `${clave}:${req.ip}`;
      if (await store.rateBlocked(id, max, VENTANA_SEG)) return res.status(429).json({ error: 'Demasiados intentos. Intenta más tarde.' });
      if (soloFallidos) {
        res.on('finish', () => { if (res.statusCode >= 400 && res.statusCode !== 429) store.rateHit(id, VENTANA_SEG).catch(() => {}); });
      } else {
        await store.rateHit(id, VENTANA_SEG);
      }
      next();
    } catch (e) { next(e); }
  };
}
export const purgarIntentos = () => store.ratePurge(VENTANA_SEG);
