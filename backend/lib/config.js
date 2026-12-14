import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';
export const PORT = process.env.PORT || 5000;

// JWT secret: obligatorio en producción. En desarrollo, si no está definido,
// se genera uno aleatorio por arranque (las sesiones se invalidan al reiniciar).
export const JWT_SECRET = (() => {
  const secret = process.env.JWT_SECRET;
  if (secret && secret !== 'rutas-inseguras-super-secret-key' && secret.length >= 32) return secret;
  if (IS_PRODUCTION) {
    console.error('FATAL: define JWT_SECRET (mínimo 32 caracteres, distinto al de .env.example).');
    process.exit(1);
  }
  console.warn('⚠️  JWT_SECRET no definido o inseguro. Usando un secreto aleatorio temporal (solo desarrollo).');
  return crypto.randomBytes(48).toString('hex');
})();

export const ROLES = {
  ADMIN: 'Administrador',
  MODERATOR: 'Moderador',
  ANALYST: 'Analista de Seguridad',
  CITIZEN: 'Usuario Ciudadano'
};
export const VALID_USER_STATUS = ['activo', 'suspendido'];
export const VALID_INCIDENT_STATUS = ['pendiente', 'aprobado', 'rechazado'];
export const ALERT_TYPES = { ZONE: 'Zonas de Alto Riesgo', INCIDENT: 'Incidentes Recientes' };

export const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'rutas_inseguras_db',
  waitForConnections: true,
  connectionLimit: 10
};

export const ORIGENES_PERMITIDOS = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5000')
  .split(',').map(o => o.trim()).filter(Boolean);

// Parámetros de negocio editables por el administrador (tabla configuracion); estos son los valores por defecto
export const DEFAULT_SETTINGS = {
  incidente_vigencia_dias: 90,
  alerta_radio_metros: 300,
  recalculo_zonas_minutos: 60,
  umbral_zona_alto: 3,
  umbral_zona_medio: 1
};
export async function getSettings(store) {
  const cfg = await store.getConfig().catch(() => ({}));
  const out = { ...DEFAULT_SETTINGS };
  for (const k of Object.keys(out)) {
    const n = Number(cfg[k]?.value);
    if (Number.isFinite(n) && n > 0) out[k] = n;
  }
  return out;
}
