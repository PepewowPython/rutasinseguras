import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import crypto from 'crypto';
import { createStore, statusFromDb } from './store.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'db.json');

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// JWT secret: obligatorio en producción. En desarrollo, si no está definido,
// se genera uno aleatorio por arranque (las sesiones se invalidan al reiniciar).
const JWT_SECRET = (() => {
  const secret = process.env.JWT_SECRET;
  if (secret && secret !== 'rutas-inseguras-super-secret-key' && secret.length >= 32) {
    return secret;
  }
  if (IS_PRODUCTION) {
    console.error('FATAL: define JWT_SECRET (mínimo 32 caracteres, distinto al de .env.example).');
    process.exit(1);
  }
  console.warn('⚠️  JWT_SECRET no definido o inseguro. Usando un secreto aleatorio temporal (solo desarrollo).');
  return crypto.randomBytes(48).toString('hex');
})();

// Roles y estados válidos
const ROLES = {
  ADMIN: 'Administrador',
  MODERATOR: 'Moderador',
  ANALYST: 'Analista de Seguridad',
  CITIZEN: 'Usuario Ciudadano'
};
const VALID_ROLES = Object.values(ROLES);
const VALID_USER_STATUS = ['activo', 'suspendido'];
const VALID_INCIDENT_STATUS = ['pendiente', 'aprobado', 'rechazado'];
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'rutas_inseguras_db',
  waitForConnections: true,
  connectionLimit: 10
};

let mariaDbPool = null;
let mariaDbReady = false;

async function initMariaDB() {
  try {
    const configuredFields = [process.env.DB_HOST, process.env.DB_PORT, process.env.DB_USER, process.env.DB_NAME];
    if (!configuredFields.some(Boolean)) {
      console.log('MariaDB not configured. Using local JSON database fallback.');
      return;
    }

    mariaDbPool = mysql.createPool(DB_CONFIG);
    const connection = await mariaDbPool.getConnection();
    await connection.ping();
    connection.release();
    mariaDbReady = true;
    console.log(`MariaDB connected to ${DB_CONFIG.database}@${DB_CONFIG.host}:${DB_CONFIG.port}`);
  } catch (error) {
    console.warn('MariaDB unavailable. Falling back to JSON database:', error.message);
    mariaDbPool = null;
    mariaDbReady = false;
  }
}

await initMariaDB();

function mapUserRow(row) {
  return {
    id: String(row.id_usuario ?? row.id),
    name: row.nombre ?? row.name,
    email: row.correo ?? row.email,
    phone: row.telefono ?? '',
    role: row.nombre_rol ?? row.role ?? 'Usuario Ciudadano',
    status: row.estado !== undefined ? statusFromDb(row.estado) : (row.status ?? 'activo'),
    contacts: []
  };
}

async function findUserByIdMaria(id) {
  if (!mariaDbPool) return null;
  const [rows] = await mariaDbPool.query(
    `SELECT u.*, r.nombre_rol
     FROM usuarios u
     LEFT JOIN roles r ON r.id_rol = u.id_rol
     WHERE u.id_usuario = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findUserByEmailMaria(email) {
  if (!mariaDbPool) return null;
  const [rows] = await mariaDbPool.query(
    `SELECT u.*, r.nombre_rol
     FROM usuarios u
     LEFT JOIN roles r ON r.id_rol = u.id_rol
     WHERE LOWER(u.correo) = LOWER(?) LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function createUserMaria({ name, email, password, phone }) {
  if (!mariaDbPool) return null;

  const [roleRows] = await mariaDbPool.query(
    'SELECT id_rol FROM roles WHERE nombre_rol = ? LIMIT 1',
    ['Usuario Ciudadano']
  );

  const roleId = roleRows[0]?.id_rol || 3;
  const [result] = await mariaDbPool.query(
    'INSERT INTO usuarios (nombre, correo, contrasena, telefono, estado, id_rol) VALUES (?, ?, ?, ?, ?, ?)',
    [name, email.toLowerCase(), password, phone || '', 'activo', roleId]
  );

  const [rows] = await mariaDbPool.query(
    `SELECT u.*, r.nombre_rol
     FROM usuarios u
     LEFT JOIN roles r ON r.id_rol = u.id_rol
     WHERE u.id_usuario = ? LIMIT 1`,
    [result.insertId]
  );

  return rows[0] || null;
}

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : process.env.TRUST_PROXY);

// Cabeceras de seguridad + Content-Security-Policy (Leaflet, OSM y Google Fonts son los únicos orígenes externos)
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", 'https://unpkg.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://unpkg.com', 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org', 'https://unpkg.com'],
      'connect-src': ["'self'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
      'upgrade-insecure-requests': null
    }
  },
  crossOriginEmbedderPolicy: false
}));

// CORS restringido: solo orígenes listados en CORS_ORIGIN (separados por coma)
const ORIGENES_PERMITIDOS = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5000')
  .split(',').map(o => o.trim()).filter(Boolean);
app.use(cors({ origin: (origin, cb) => cb(null, !origin || ORIGENES_PERMITIDOS.includes(origin)), credentials: true }));
// Defensa CSRF adicional (la cookie ya es SameSite=Strict): las peticiones que modifican datos
// desde un navegador deben venir de un origen permitido.
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !ORIGENES_PERMITIDOS.includes(origin)) {
    return res.status(403).json({ error: 'Origen no permitido' });
  }
  next();
});
app.use(express.json());
app.use(morgan('dev'));

// Helper to read database
async function readDB() {
  try {
    const data = await fs.readFile(DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading db.json, returning empty template:', error);
    return { users: [], incidents: [], zones: [] };
  }
}

// Helper to write database
async function writeDB(data) {
  await fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

// Capa de datos (MariaDB si está disponible; si no, db.json)
const store = createStore({ getPool: () => mariaDbPool, isReady: () => mariaDbReady, readDB, writeDB });

// Cookie de sesión httpOnly (el token no es accesible desde JavaScript del navegador)
const COOKIE_NAME = 'ri_token';
function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}
function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.COOKIE_SECURE === 'true', // activar en despliegues con HTTPS
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  });
}

// ==========================================
// AUTH MIDDLEWARE (JWT + RBAC)
// ==========================================

function signToken(userId, source) {
  return jwt.sign({ userId: String(userId), src: source }, JWT_SECRET, { expiresIn: '7d' });
}

// Carga el usuario real desde la base de datos (nunca confiar en el rol que envía el cliente)
async function loadUserFromToken(decoded) {
  if (decoded.src === 'mariadb') {
    if (!mariaDbReady) return null;
    const row = await findUserByIdMaria(decoded.userId);
    return row ? { ...mapUserRow(row), contacts: await store.getContacts(row.id_usuario) } : null;
  }
  const db = await readDB();
  const user = db.users.find(u => String(u.id) === String(decoded.userId));
  if (!user) return null;
  const { password, ...safeUser } = user;
  return { role: ROLES.CITIZEN, status: 'activo', ...safeUser };
}

async function resolveUser(req) {
  const authHeader = req.headers.authorization || '';
  const [scheme, bearer] = authHeader.split(' ');
  const token = (scheme === 'Bearer' && bearer) ? bearer : readCookie(req, COOKIE_NAME);
  if (!token) return { error: 'No autorizado', code: 401 };

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return { error: 'Token inválido o expirado', code: 401 };
  }

  const user = await loadUserFromToken(decoded);
  if (!user) return { error: 'Usuario no encontrado', code: 401 };
  if (user.status === 'suspendido') return { error: 'Cuenta suspendida', code: 403 };
  return { user, source: decoded.src || 'json' };
}

// Exige un token válido
async function requireAuth(req, res, next) {
  try {
    const result = await resolveUser(req);
    if (result.error) return res.status(result.code).json({ error: result.error });
    req.user = result.user;
    req.authSource = result.source;
    next();
  } catch (err) {
    res.status(500).json({ error: 'Error de autenticación' });
  }
}

// Si hay token válido lo usa; si no, continúa como anónimo
async function optionalAuth(req, res, next) {
  try {
    if (req.headers.authorization || req.headers.cookie) {
      const result = await resolveUser(req);
      if (result.user) req.user = result.user;
    }
  } catch { /* anónimo */ }
  next();
}

// Exige uno de los roles indicados. El Administrador siempre tiene acceso.
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    const role = req.user?.role;
    if (role === ROLES.ADMIN || allowedRoles.includes(role)) return next();
    return res.status(403).json({ error: 'No tienes permisos para esta acción' });
  };
}

// Límite de intentos por IP (en memoria; con varias instancias usar un almacén compartido como Redis).
// En el login solo cuentan los intentos FALLIDOS (los correctos no consumen cupo ni lo reinician).
const VENTANA_INTENTOS_MS = 15 * 60 * 1000;
const intentos = new Map();
setInterval(() => {
  const ahora = Date.now();
  for (const [k, v] of intentos) if (ahora - v.inicio > VENTANA_INTENTOS_MS) intentos.delete(k);
}, 60 * 1000).unref();

function limitarIntentos(clave, { max = 10, soloFallidos = false } = {}) {
  return (req, res, next) => {
    const id = `${clave}:${req.ip}`;
    const ahora = Date.now();
    let registro = intentos.get(id);
    if (!registro || ahora - registro.inicio > VENTANA_INTENTOS_MS) {
      registro = { inicio: ahora, cuenta: 0 };
      intentos.set(id, registro);
    }
    if (registro.cuenta >= max) {
      return res.status(429).json({ error: 'Demasiados intentos. Intenta más tarde.' });
    }
    if (soloFallidos) {
      res.on('finish', () => { if (res.statusCode >= 400 && res.statusCode !== 429) registro.cuenta += 1; });
    } else {
      registro.cuenta += 1;
    }
    next();
  };
}

// Validación de correo y contraseña en el registro
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validarRegistro({ name, email, password }) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.length > 100) return 'Nombre inválido';
  if (typeof email !== 'string' || !EMAIL_RE.test(email) || email.length > 254) return 'Correo inválido';
  if (typeof password !== 'string' || password.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (Buffer.byteLength(password, 'utf8') > 72) return 'La contraseña no puede superar 72 bytes';
  return null;
}

// Author signature
const AUTHOR = {
  name: 'Jean',
  lastname: 'Crespo'
};

// ==========================================
// AUTHENTICATION ENDPOINTS
// ==========================================

app.post('/api/auth/register', limitarIntentos('register'), async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }
    const errorValidacion = validarRegistro({ name, email, password });
    if (errorValidacion) {
      return res.status(400).json({ error: errorValidacion });
    }

    if (mariaDbReady) {
      const existing = await findUserByEmailMaria(email);
      if (existing) {
        return res.status(400).json({ error: 'El correo ya está registrado' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const created = await createUserMaria({ name, email, password: hashedPassword, phone });
      if (!created) {
        return res.status(500).json({ error: 'No se pudo crear el usuario en MariaDB' });
      }

      const user = mapUserRow(created);
      const token = signToken(user.id, 'mariadb');
      setAuthCookie(res, token);
      return res.status(201).json({ token, user });
    }

    const db = await readDB();
    const existing = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      return res.status(400).json({ error: 'El correo ya está registrado' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
      id: String(Date.now()),
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      phone: phone || '',
      role: ROLES.CITIZEN,
      status: 'activo',
      contacts: []
    };

    db.users.push(newUser);
    await writeDB(db);

    const token = signToken(newUser.id, 'json');

    setAuthCookie(res, token);
    const { password: _, ...userWithoutPassword } = newUser;
    res.status(201).json({ token, user: userWithoutPassword });
  } catch (err) {
    res.status(500).json({ error: 'Error del servidor al registrar usuario' });
  }
});

app.post('/api/auth/login', limitarIntentos('login', { soloFallidos: true }), async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }

    if (mariaDbReady) {
      const userRow = await findUserByEmailMaria(email);
      if (!userRow) {
        return res.status(400).json({ error: 'Credenciales inválidas' });
      }

      const isMatch = await bcrypt.compare(password, userRow.contrasena);
      if (!isMatch) {
        return res.status(400).json({ error: 'Credenciales inválidas' });
      }

      const user = { ...mapUserRow(userRow), contacts: await store.getContacts(userRow.id_usuario) };
      if (user.status === 'suspendido') {
        return res.status(403).json({ error: 'Tu cuenta está suspendida. Contacta al administrador.' });
      }
      const token = signToken(user.id, 'mariadb');
      setAuthCookie(res, token);
      return res.json({ token, user });
    }

    const db = await readDB();
    const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      return res.status(400).json({ error: 'Credenciales inválidas' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Credenciales inválidas' });
    }

    if (user.status === 'suspendido') {
      return res.status(403).json({ error: 'Tu cuenta está suspendida. Contacta al administrador.' });
    }

    const token = signToken(user.id, 'json');

    setAuthCookie(res, token);
    const { password: _, ...userWithoutPassword } = user;
    res.json({ token, user: { role: ROLES.CITIZEN, status: 'activo', ...userWithoutPassword } });
  } catch (err) {
    res.status(500).json({ error: 'Error del servidor al iniciar sesión' });
  }
});

// Cierra la sesión: borra la cookie httpOnly
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'strict', secure: process.env.COOKIE_SECURE === 'true', path: '/' });
  res.json({ success: true });
});

// Sesión actual: el frontend la usa para validar el token y obtener el rol real
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// Actualizar contactos de confianza (MariaDB o db.json)
app.post('/api/auth/contacts', requireAuth, async (req, res) => {
  try {
    const { contacts } = req.body; // array of {name, phone, relacion?}
    if (!Array.isArray(contacts) || contacts.length > 20) {
      return res.status(400).json({ error: 'El formato de contactos debe ser un array (máximo 20)' });
    }
    const cleanContacts = contacts.map(c => ({
      name: String(c?.name ?? '').slice(0, 100),
      phone: String(c?.phone ?? '').slice(0, 20),
      ...(c?.relacion ? { relacion: String(c.relacion).slice(0, 50) } : {})
    }));
    if (cleanContacts.some(c => !c.name || !c.phone)) {
      return res.status(400).json({ error: 'Cada contacto requiere nombre y teléfono' });
    }

    const saved = await store.setContacts(req.user.id, cleanContacts);
    if (saved === null) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ success: true, contacts: saved });
  } catch (err) {
    res.status(500).json({ error: 'Error al guardar contactos' });
  }
});

// Endpoint de utilidad SOLO para desarrollo
// Solo se activa con ENABLE_DEV_ROUTES=true y nunca en producción.
// Si no se envía contraseña, se genera una aleatoria (no hay contraseña fija).
app.post('/api/dev/test-user', async (req, res) => {
  if (IS_PRODUCTION || process.env.ENABLE_DEV_ROUTES !== 'true') {
    return res.status(404).json({ error: 'No encontrado' });
  }
  try {
    const payload = {
      name: req.body.name || 'Usuario Prueba',
      email: req.body.email || 'prueba@rutasinseguras.com',
      password: req.body.password || crypto.randomBytes(12).toString('base64url'),
      phone: req.body.phone || '3005551234'
    };

    if (mariaDbReady) {
      const existing = await findUserByEmailMaria(payload.email);
      if (existing) {
        return res.status(200).json({
          message: 'El usuario de prueba ya existe en MariaDB',
          source: 'mariadb',
          user: mapUserRow(existing)
        });
      }

      const hashedPassword = await bcrypt.hash(payload.password, 10);
      const created = await createUserMaria({
        name: payload.name,
        email: payload.email,
        password: hashedPassword,
        phone: payload.phone
      });

      return res.status(201).json({
        message: 'Usuario de prueba creado en MariaDB',
        source: 'mariadb',
        user: mapUserRow(created)
      });
    }

    const db = await readDB();
    const existing = db.users.find(u => u.email.toLowerCase() === payload.email.toLowerCase());
    if (existing) {
      const { password: _, ...safeExisting } = existing;
      return res.status(200).json({ message: 'El usuario de prueba ya existía en JSON', source: 'json', user: safeExisting });
    }

    const hashedPassword = await bcrypt.hash(payload.password, 10);
    const newUser = {
      id: String(Date.now()),
      name: payload.name,
      email: payload.email.toLowerCase(),
      password: hashedPassword,
      phone: payload.phone,
      role: ROLES.CITIZEN,
      status: 'activo',
      contacts: []
    };

    db.users.push(newUser);
    await writeDB(db);

    return res.status(201).json({
      message: 'Usuario de prueba creado en JSON',
      source: 'json',
      user: { ...newUser, password: undefined }
    });
  } catch (error) {
    res.status(500).json({ error: 'Error creando usuario de prueba', details: error.message });
  }
});

// ==========================================
// INCIDENTS & RISK ZONES ENDPOINTS
// ==========================================

app.get('/api/incidents', optionalAuth, async (req, res) => {
  try {
    const { status, all } = req.query;

    // Ver incidentes no aprobados (pendientes/rechazados) requiere rol de staff
    if (all === 'true' || (status && status !== 'aprobado')) {
      const role = req.user?.role;
      const isStaff = [ROLES.ADMIN, ROLES.MODERATOR, ROLES.ANALYST].includes(role);
      if (!req.user) return res.status(401).json({ error: 'No autorizado' });
      if (!isStaff) return res.status(403).json({ error: 'No tienes permisos para esta acción' });
    }

    const incidents = await store.listIncidents();
    if (all === 'true') {
      return res.json(incidents);
    }
    if (status) {
      return res.json(incidents.filter(i => i.status === status));
    }
    // Vista ciudadana: incidentes aprobados (o antiguos sin estado)
    res.json(incidents.filter(i => !i.status || i.status === 'aprobado'));
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener incidentes' });
  }
});

app.post('/api/incidents', optionalAuth, async (req, res) => {
  try {
    // Nota: 'status' del cliente se ignora a propósito; todo reporte entra a moderación.
    const { title, type, description, latitude, longitude, reportedBy, ubicacion } = req.body;
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (!title || !type || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: 'Faltan campos del incidente' });
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Coordenadas inválidas' });
    }

    // Si hay sesión, el autor es el usuario autenticado; si no, se respeta "Anónimo"
    const author = req.user
      ? (reportedBy === 'Anónimo' ? 'Anónimo' : req.user.name)
      : 'Anónimo';

    const newIncident = await store.createIncident({
      title: String(title).slice(0, 150),
      type: String(type).slice(0, 50),
      description: String(description || '').slice(0, 2000),
      latitude: lat,
      longitude: lng,
      ubicacion: ubicacion ? String(ubicacion).slice(0, 200) : `Lat ${lat.toFixed(4)}, Lng ${lng.toFixed(4)}`,
      reportedBy: author,
      reporterId: req.user ? String(req.user.id) : null
    });

    res.status(201).json(newIncident);
  } catch (err) {
    res.status(500).json({ error: 'Error al guardar incidente' });
  }
});

app.get('/api/zones', async (req, res) => {
  try {
    res.json(await store.listZones());
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener zonas de riesgo' });
  }
});

// ==========================================
// ADMIN ENDPOINTS (USER MANAGEMENT)
// ==========================================

app.get('/api/admin/users', requireAuth, requireRole(ROLES.ADMIN), async (req, res) => {
  try {
    res.json(await store.listUsers());
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener lista de usuarios' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireRole(ROLES.ADMIN), async (req, res) => {
  try {
    const { id } = req.params;
    const { role, status, name, phone } = req.body;

    if (role !== undefined && !VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Rol inválido' });
    }
    if (status !== undefined && !VALID_USER_STATUS.includes(status)) {
      return res.status(400).json({ error: 'Estado inválido' });
    }
    // Evitar que un admin se bloquee a sí mismo por accidente
    if (String(id) === String(req.user.id) && ((role && role !== ROLES.ADMIN) || status === 'suspendido')) {
      return res.status(400).json({ error: 'No puedes quitarte el rol de administrador ni suspender tu propia cuenta' });
    }

    const updated = await store.updateUser(id, {
      role,
      status,
      name: name ? String(name).slice(0, 100) : undefined,
      phone: phone !== undefined ? String(phone).slice(0, 20) : undefined
    });
    if (!updated) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar usuario' });
  }
});

app.delete('/api/admin/users/:id', requireAuth, requireRole(ROLES.ADMIN), async (req, res) => {
  try {
    const { id } = req.params;
    if (String(id) === String(req.user.id)) {
      return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta' });
    }
    const result = await store.deleteUser(id);
    if (result === 'notfound') {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    if (result === 'inuse') {
      return res.status(409).json({ error: 'No se puede eliminar: el usuario tiene moderaciones registradas. Suspéndelo en su lugar.' });
    }
    res.json({ message: 'Usuario eliminado exitosamente' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar usuario' });
  }
});

// ==========================================
// MODERATOR ENDPOINTS (INCIDENT VERIFICATION)
// ==========================================

app.get('/api/moderator/incidents', requireAuth, requireRole(ROLES.MODERATOR), async (req, res) => {
  try {
    res.json(await store.listIncidents());
  } catch (err) {
    res.status(500).json({ error: 'Error al cargar cola de moderación' });
  }
});

app.patch('/api/moderator/incidents/:id', requireAuth, requireRole(ROLES.MODERATOR), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, type, description, latitude, longitude, ubicacion, status, notes } = req.body;
    if (status !== undefined && !VALID_INCIDENT_STATUS.includes(status)) {
      return res.status(400).json({ error: 'Estado de incidente inválido' });
    }
    const lat = latitude ? parseFloat(latitude) : undefined;
    const lng = longitude ? parseFloat(longitude) : undefined;
    if ((lat !== undefined && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
        (lng !== undefined && (!Number.isFinite(lng) || lng < -180 || lng > 180))) {
      return res.status(400).json({ error: 'Coordenadas inválidas' });
    }

    const updated = await store.updateIncident(id, {
      title: title ? String(title).slice(0, 150) : undefined,
      type: type ? String(type).slice(0, 50) : undefined,
      description: description !== undefined ? String(description).slice(0, 2000) : undefined,
      latitude: lat,
      longitude: lng,
      ubicacion: ubicacion ? String(ubicacion).slice(0, 200) : undefined,
      status,
      notes: notes !== undefined ? String(notes).slice(0, 2000) : undefined
    }, req.user.id);
    if (!updated) {
      return res.status(404).json({ error: 'Incidente no encontrado' });
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Error al moderar incidente' });
  }
});

app.delete('/api/moderator/incidents/:id', requireAuth, requireRole(ROLES.MODERATOR), async (req, res) => {
  try {
    const deleted = await store.deleteIncident(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Incidente no encontrado' });
    }
    res.json({ message: 'Incidente eliminado por el moderador' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar incidente' });
  }
});

// ==========================================
// ANALYST ENDPOINTS (SECURITY INTELLIGENCE)
// ==========================================

app.get('/api/analytics/metrics', requireAuth, requireRole(ROLES.ANALYST), async (req, res) => {
  try {
    const [incidents, zones] = await Promise.all([store.listIncidents(), store.listZones()]);
    const totalIncidents = incidents.length;
    const approvedIncidents = incidents.filter(i => i.status === 'aprobado').length;
    const pendingIncidents = incidents.filter(i => i.status === 'pendiente').length;
    const rejectedIncidents = incidents.filter(i => i.status === 'rechazado').length;

    // Type distribution
    const byType = {};
    incidents.forEach(i => {
      byType[i.type] = (byType[i.type] || 0) + 1;
    });

    // Hourly distribution
    const hourly = { Mañana: 0, Tarde: 0, Noche: 0, Madrugada: 0 };
    incidents.forEach(i => {
      const h = new Date(i.date).getHours();
      if (h >= 6 && h < 12) hourly.Mañana++;
      else if (h >= 12 && h < 18) hourly.Tarde++;
      else if (h >= 18 && h < 24) hourly.Noche++;
      else hourly.Madrugada++;
    });

    // Risk Index (Scale 1-10)
    const riskIndex = (totalIncidents * 1.2 + zones.length * 0.8).toFixed(1);

    res.json({
      totalIncidents,
      approvedIncidents,
      pendingIncidents,
      rejectedIncidents,
      byType,
      hourly,
      riskIndex: Math.min(parseFloat(riskIndex), 9.5),
      peakHours: '20:00 - 23:00 hrs',
      mostFrequentType: Object.entries(byType).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Hurto',
      zonesCount: zones.length,
      calculatedAt: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al calcular métricas analíticas' });
  }
});


// ==========================================
// ROUTE CALCULATION WITH TRAFFIC ANALYSIS
// ==========================================

// Helper: Calculate traffic multiplier based on time of day and zones
function calculateTrafficMultiplier(hour, dayOfWeek) {
  // Rush hours: 7-9am, 12-1pm, 5-7pm
  const rushHours = [7, 8, 12, 17, 18];
  const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
  
  if (isWeekday && rushHours.includes(hour)) {
    return 1.5; // 50% slower
  } else if (isWeekday && ((hour >= 6 && hour <= 10) || (hour >= 11 && hour <= 13) || (hour >= 16 && hour <= 20))) {
    return 1.3; // 30% slower
  } else if (hour >= 21 || hour <= 5) {
    return 0.9; // 10% faster at night
  }
  return 1.0; // Normal traffic
}

// Helper: Calculate security risk for a coordinate based on incidents database
async function calculateSecurityRisk(latitude, longitude, incidents, zones) {
  let riskScore = 0;
  let nearbyIncidents = [];
  
  // Check proximity to incidents (within 0.01 degrees ≈ 1 km)
  incidents.forEach(incident => {
    const distance = Math.sqrt(
      Math.pow(incident.latitude - latitude, 2) + 
      Math.pow(incident.longitude - longitude, 2)
    );
    if (distance < 0.01) {
      nearbyIncidents.push(incident);
      riskScore += 2;
    }
  });
  
  // Check proximity to high-risk zones
  zones.forEach(zone => {
    const distance = Math.sqrt(
      Math.pow(zone.latitude - latitude, 2) + 
      Math.pow(zone.longitude - longitude, 2)
    );
    const radiusInDegrees = zone.radius / 111000; // Convert meters to degrees
    
    if (distance < radiusInDegrees) {
      if (zone.level === 'alto') riskScore += 3;
      if (zone.level === 'medio') riskScore += 1.5;
    }
  });
  
  return { riskScore, nearbyIncidents };
}

// Helper: Calculate route security and traffic scores
async function analyzeRoute(coordinates, incidents, zones) {
  let totalRisk = 0;
  let securityIncidents = [];
  
  for (const coord of coordinates) {
    const { riskScore, nearbyIncidents } = await calculateSecurityRisk(coord[0], coord[1], incidents, zones);
    totalRisk += riskScore;
    securityIncidents.push(...nearbyIncidents);
  }
  
  const avgRisk = totalRisk / coordinates.length;
  
  let securityLevel = 'Bajo';
  if (avgRisk > 5) securityLevel = 'Alto';
  else if (avgRisk > 2.5) securityLevel = 'Medio';
  
  return { securityLevel, avgRisk, securityIncidents };
}

// Helper: Get route from OSRM
async function getRouteFromOSRM(originCoords, destCoords) {
  try {
    // Validate coordinates are within reasonable bounds
    if (!originCoords || !destCoords || originCoords.length < 2 || destCoords.length < 2) {
      console.error('Invalid coordinates format');
      return null;
    }

    const url = `https://router.project-osrm.org/route/v1/driving/${originCoords[1]},${originCoords[0]};${destCoords[1]},${destCoords[0]}?overview=full&geometries=geojson`;
    const response = await axios.get(url, { timeout: 5000 });
    
    if (response.data && response.data.routes && response.data.routes.length > 0) {
      const route = response.data.routes[0];
      const coordinates = route.geometry.coordinates.map(coord => [coord[1], coord[0]]); // Convert to [lat, lng]
      const distance = route.distance / 1000; // Convert to km
      const duration = route.duration / 60; // Convert to minutes
      
      return { coordinates, distance, duration };
    } else if (response.data && response.data.code === 'NoRoute') {
      console.warn('OSRM: No route found between coordinates');
      return null;
    }
  } catch (error) {
    console.error('OSRM API error:', error.message);
  }
  return null;
}

// Helper: Generate fallback route (straight line with intermediate points)
function generateFallbackRoute(originCoords, destCoords, distance = 5, duration = 10) {
  const midLat1 = originCoords[0] + (destCoords[0] - originCoords[0]) * 0.33;
  const midLon1 = originCoords[1] + (destCoords[1] - originCoords[1]) * 0.33;
  const midLat2 = originCoords[0] + (destCoords[0] - originCoords[0]) * 0.66;
  const midLon2 = originCoords[1] + (destCoords[1] - originCoords[1]) * 0.66;
  
  return {
    coordinates: [
      originCoords,
      [midLat1, midLon1],
      [midLat2, midLon2],
      destCoords
    ],
    distance,
    duration
  };
}

// Helper: Address to coordinates (basic Medellin landmark mapping)
async function addressToCoordinates(address) {
  const landmarks = {
    'universidad de antioquia': [6.2629, -75.5684],
    'udea': [6.2629, -75.5684],
    'parque lleras': [6.2089, -75.5678],
    'lleras': [6.2089, -75.5678],
    'parque de las luces': [6.2453, -75.5684],
    'san antonio': [6.2453, -75.5684],
    'parque berrio': [6.2494, -75.5678],
    'berrio': [6.2494, -75.5678],
    'prado centro': [6.2570, -75.5650],
    'prado': [6.2570, -75.5650],
    'parque de la milagrosa': [6.2453, -75.5851],
    'milagrosa': [6.2453, -75.5851],
    'pedregal': [6.2104, -75.5683],
    'laureles': [6.2464, -75.5898],
    'parque arvi': [6.2659, -75.5475],
    'centro comercial': [6.2485, -75.5685],
    'centro': [6.2485, -75.5685],
    'medellín': [6.2442, -75.5812],
    'medellin': [6.2442, -75.5812],
    'envigado': [6.1835, -75.5854],
    'poblado': [6.2166, -75.5714],
    'el poblado': [6.2166, -75.5714],
    'terminal norte': [6.2709, -75.5658],
    'terminal': [6.2709, -75.5658],
    'bello': [6.3305, -75.5267],
    'itagui': [6.1738, -75.5813],
    'itagüí': [6.1738, -75.5813],
    'sabaneta': [6.1631, -75.5899]
  };
  
  const normalized = address.toLowerCase().trim();
  for (const [key, coords] of Object.entries(landmarks)) {
    if (normalized.includes(key)) {
      return coords;
    }
  }
  
  // Default to Medellín center with small random variation
  return [6.2442, -75.5812];
}

app.post('/api/routes', async (req, res) => {
  try {
    const { origin, destination } = req.body;
    
    if (!origin || !destination) {
      return res.status(400).json({ error: 'Se requiere origen y destino' });
    }

    // Get coordinates for origin and destination
    const originCoords = await addressToCoordinates(origin);
    const destCoords = await addressToCoordinates(destination);

    // Get database
    const [incidents, zones] = await Promise.all([store.listIncidents(), store.listZones()]);
    const now = new Date();
    const hour = now.getHours();
    const dayOfWeek = now.getDay();
    
    // Get routes from OSRM, with fallback
    let primaryRoute = await getRouteFromOSRM(originCoords, destCoords);
    if (!primaryRoute) {
      console.log('OSRM failed for primary route, using fallback');
      primaryRoute = generateFallbackRoute(originCoords, destCoords);
    }
    
    // Generate alternative route slightly different
    const altOrigin = [originCoords[0] + (Math.random() - 0.5) * 0.015, originCoords[1] + (Math.random() - 0.5) * 0.015];
    let altRoute = await getRouteFromOSRM(altOrigin, destCoords);
    if (!altRoute) {
      console.log('OSRM failed for alt route, using fallback');
      altRoute = generateFallbackRoute(altOrigin, destCoords, primaryRoute.distance * 1.05, primaryRoute.duration * 1.07);
    }

    // Calculate traffic impact
    const trafficMultiplier = calculateTrafficMultiplier(hour, dayOfWeek);
    
    // Analyze security for both routes
    const primarySecurity = await analyzeRoute(primaryRoute.coordinates, incidents, zones);
    const altSecurity = await analyzeRoute(altRoute.coordinates, incidents, zones);

    // Calculate final times with traffic
    const primaryTime = Math.round(primaryRoute.duration * trafficMultiplier);
    const altTime = Math.round(altRoute.duration * trafficMultiplier);

    // Determine traffic status
    const getTrafficStatus = (multiplier) => {
      if (multiplier >= 1.4) return { status: 'Alto', color: '#FF0000', icon: '🔴' };
      if (multiplier >= 1.2) return { status: 'Medio', color: '#FFA500', icon: '🟠' };
      return { status: 'Bajo', color: '#00AA00', icon: '🟢' };
    };

    const primaryTraffic = getTrafficStatus(trafficMultiplier);
    const altTraffic = getTrafficStatus(trafficMultiplier);

    // Recommend best route
    let recommendation = 'primary';
    let recommendationReason = '';
    
    if (primarySecurity.securityLevel === 'Alto' && altSecurity.securityLevel !== 'Alto') {
      recommendation = 'alternative';
      recommendationReason = 'Mejor seguridad';
    } else if (primaryTime > altTime + 5) {
      recommendation = 'alternative';
      recommendationReason = 'Más rápida';
    } else {
      recommendationReason = 'Mejor balance seguridad-tráfico';
    }

    // Format response
    const response = {
      origin,
      destination,
      calculatedAt: new Date().toISOString(),
      trafficConditions: primaryTraffic.status,
      hour,
      
      safeRoute: primaryRoute.coordinates,
      safeRouteDistance: parseFloat(primaryRoute.distance.toFixed(2)),
      safeRouteDuration: primaryTime,
      safeRouteDurationText: `${Math.floor(primaryTime / 60)}h ${primaryTime % 60}m`,
      safeRiskScore: primarySecurity.securityLevel,
      safeTrafficStatus: primaryTraffic.status,
      safeTrafficIcon: primaryTraffic.icon,
      safeTrafficColor: primaryTraffic.color,

      altRoute: altRoute.coordinates,
      altRouteDistance: parseFloat(altRoute.distance.toFixed(2)),
      altRouteDuration: altTime,
      altRouteDurationText: `${Math.floor(altTime / 60)}h ${altTime % 60}m`,
      altRiskScore: altSecurity.securityLevel,
      altTrafficStatus: altTraffic.status,
      altTrafficIcon: altTraffic.icon,
      altTrafficColor: altTraffic.color,

      recommendation: recommendation === 'primary' ? 'Ruta segura (Recomendada)' : 'Ruta alternativa (Recomendada)',
      recommendationReason,
      
      description: `${recommendation === 'primary' ? 'Ruta segura' : 'Ruta alternativa'} de ${primaryRoute.distance.toFixed(1)}km (${primaryTime}min con tráfico actual). Tráfico: ${primaryTraffic.status}. Seguridad: ${primarySecurity.securityLevel === 'Alto' ? '⚠️ Alta peligrosidad' : '✅ Zona segura'}.`
    };

    res.json(response);

  } catch (error) {
    console.error('Route calculation error:', error);
    res.status(500).json({ error: 'Error al calcular ruta' });
  }
});



// Serve static assets in production if dist exists
const clientDistPath = path.join(__dirname, '../frontend/dist');
app.use(express.static(clientDistPath));

// Handle React routing, return all non-API requests to React index.html
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(clientDistPath, 'index.html'), (err) => {
    if (err) {
      // In development or if build doesn't exist, return a descriptive error page or continue
      res.status(200).send(`
        <div style="font-family: sans-serif; text-align: center; padding: 50px;">
          <h2 style="color: #072F71;">Servidor Backend Activo</h2>
          <p>La API está funcionando. Para acceder a la interfaz gráfica en modo de desarrollo, abre: 
             <a href="http://localhost:5173" style="color: #518555; font-weight: bold;">http://localhost:5173</a>
          </p>
          <hr style="max-width: 400px; margin: 30px auto;" />
          <p style="font-size: 12px; color: #6B7280;">Para producción, ejecuta <code>npm run build</code> en la carpeta frontend.</p>
        </div>
      `);
    }
  });
});

// Server listener
app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});

