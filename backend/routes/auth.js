import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { store } from '../lib/db.js';
import { requireAuth, limitarIntentos, signToken, sourceName, setAuthCookie, clearAuthCookie } from '../lib/auth.js';
import { handler, validarRegistro, validarClave, validarTelefono } from '../lib/http.js';
import { enviarCorreo } from '../lib/mailer.js';

const router = Router();
const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');

router.post('/register', limitarIntentos('register'), handler('Error del servidor al registrar usuario', async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Faltan campos obligatorios' });
  const err = validarRegistro({ name, email, password }) || validarTelefono(phone);
  if (err) return res.status(400).json({ error: err });
  if (await store.findUserByEmail(email)) return res.status(400).json({ error: 'El correo ya está registrado' });

  const user = await store.createUser({ name: name.trim(), email, hash: await bcrypt.hash(password, 10), phone });
  const token = signToken(user.id, sourceName());
  setAuthCookie(res, token);
  res.status(201).json({ token, user });
}));

router.post('/login', limitarIntentos('login', { soloFallidos: true }), handler('Error del servidor al iniciar sesión', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Faltan campos obligatorios' });
  const found = await store.findUserByEmail(email);
  if (!found || !(await bcrypt.compare(password, found.hash))) return res.status(400).json({ error: 'Credenciales inválidas' });
  if (found.user.status === 'suspendido') return res.status(403).json({ error: 'Tu cuenta está suspendida. Contacta al administrador.' });

  const user = await store.findUserById(found.user.id);
  const token = signToken(user.id, sourceName());
  setAuthCookie(res, token);
  res.json({ token, user });
}));

router.post('/logout', (req, res) => { clearAuthCookie(res); res.json({ success: true }); });

// Sesión actual: el frontend la usa para validar el token y obtener el rol real
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

// RF-02 / RN-02: cada usuario solo modifica SU cuenta (el id sale de la sesión, nunca del cuerpo)
router.patch('/me', requireAuth, handler('Error al actualizar el perfil', async (req, res) => {
  const { name, phone, currentPassword, newPassword } = req.body;
  if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2 || name.length > 100)) return res.status(400).json({ error: 'Nombre inválido' });
  const errTel = validarTelefono(phone);
  if (errTel) return res.status(400).json({ error: errTel });

  if (newPassword !== undefined) {
    const errClave = validarClave(newPassword);
    if (errClave) return res.status(400).json({ error: errClave });
    const hash = await store.getPasswordHash(req.user.id);
    if (!currentPassword || !(await bcrypt.compare(currentPassword, hash))) return res.status(400).json({ error: 'La contraseña actual no es correcta' });
    await store.setPassword(req.user.id, await bcrypt.hash(newPassword, 10));
  }
  const user = await store.updateProfile(req.user.id, { name: name?.trim(), phone: phone !== undefined ? String(phone) : undefined });
  res.json({ user });
}));

// RF-01: recuperación de contraseña. Siempre responde igual para no revelar qué correos existen.
router.post('/forgot', limitarIntentos('forgot', { max: 5 }), handler('Error al solicitar la recuperación', async (req, res) => {
  const { email } = req.body;
  const generico = { message: 'Si el correo está registrado, recibirás instrucciones para restablecer tu contraseña.' };
  if (typeof email !== 'string' || !email.includes('@')) return res.status(400).json({ error: 'Correo inválido' });
  const found = await store.findUserByEmail(email);
  if (found && found.user.status === 'activo') {
    const token = crypto.randomBytes(32).toString('base64url');
    await store.createResetToken(found.user.id, sha256(token), 30);
    const base = process.env.PUBLIC_URL || req.headers.origin || `${req.protocol}://${req.get('host')}`;
    await enviarCorreo({
      to: found.user.email,
      subject: 'Restablece tu contraseña — Rutas Inseguras',
      text: `Hola ${found.user.name},\n\nPara crear una nueva contraseña abre este enlace (vence en 30 minutos):\n${base}/?reset=${token}\n\nSi no fuiste tú, ignora este mensaje.`
    });
  }
  res.json(generico);
}));

router.post('/reset', limitarIntentos('reset', { max: 10 }), handler('Error al restablecer la contraseña', async (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== 'string' || token.length < 20) return res.status(400).json({ error: 'Enlace inválido o vencido' });
  const err = validarClave(password);
  if (err) return res.status(400).json({ error: err });
  const userId = await store.consumeResetToken(sha256(token));
  if (!userId) return res.status(400).json({ error: 'Enlace inválido o vencido' });
  await store.setPassword(userId, await bcrypt.hash(password, 10));
  res.json({ message: 'Contraseña actualizada. Ya puedes iniciar sesión.' });
}));

// Contactos de confianza (RF-12)
router.post('/contacts', requireAuth, handler('Error al guardar contactos', async (req, res) => {
  const { contacts } = req.body;
  if (!Array.isArray(contacts) || contacts.length > 20) return res.status(400).json({ error: 'El formato de contactos debe ser un array (máximo 20)' });
  const clean = contacts.map(c => ({
    name: String(c?.name ?? '').slice(0, 100),
    phone: String(c?.phone ?? '').slice(0, 20),
    ...(c?.relacion ? { relacion: String(c.relacion).slice(0, 50) } : {})
  }));
  if (clean.some(c => !c.name || !c.phone)) return res.status(400).json({ error: 'Cada contacto requiere nombre y teléfono' });
  const saved = await store.setContacts(req.user.id, clean);
  if (saved === null) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json({ success: true, contacts: saved });
}));

export default router;
