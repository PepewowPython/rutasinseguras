import { NoDatabaseError } from '../store.js';

// Envuelve un handler async: errores → JSON (503 si la función requiere MySQL y estamos en modo demo)
export const handler = (mensaje, fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) {
    if (e instanceof NoDatabaseError || e.code === 'NO_DB') return res.status(503).json({ error: 'Esta función requiere la base de datos MySQL' });
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya existe un registro con ese valor' });
    console.error(mensaje, e.message);
    res.status(500).json({ error: mensaje });
  }
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validarClave = (p) => {
  if (typeof p !== 'string' || p.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (Buffer.byteLength(p, 'utf8') > 72) return 'La contraseña no puede superar 72 bytes';
  return null;
};
export function validarRegistro({ name, email, password }) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.length > 100) return 'Nombre inválido';
  if (typeof email !== 'string' || !EMAIL_RE.test(email) || email.length > 254) return 'Correo inválido';
  return validarClave(password);
}
export const validarTelefono = (t) => (t === undefined || t === '' || /^[0-9+()\-\s]{7,20}$/.test(String(t))) ? null : 'Teléfono inválido';
