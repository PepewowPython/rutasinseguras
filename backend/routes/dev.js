import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { IS_PRODUCTION } from '../lib/config.js';
import { store } from '../lib/db.js';
import { handler } from '../lib/http.js';

// Endpoint de utilidad SOLO para desarrollo: se activa con ENABLE_DEV_ROUTES=true y nunca en producción.
// Si no se envía contraseña, se genera una aleatoria (no hay contraseña fija).
const router = Router();
router.post('/test-user', handler('Error creando usuario de prueba', async (req, res) => {
  if (IS_PRODUCTION || process.env.ENABLE_DEV_ROUTES !== 'true') return res.status(404).json({ error: 'No encontrado' });
  const email = req.body.email || 'prueba@rutasinseguras.com';
  const existing = await store.findUserByEmail(email);
  if (existing) return res.status(200).json({ message: 'El usuario de prueba ya existe', user: existing.user });
  const password = req.body.password || crypto.randomBytes(12).toString('base64url');
  const user = await store.createUser({ name: req.body.name || 'Usuario Prueba', email, hash: await bcrypt.hash(password, 10), phone: req.body.phone || '3005551234' });
  res.status(201).json({ message: 'Usuario de prueba creado', user });
}));
export default router;
