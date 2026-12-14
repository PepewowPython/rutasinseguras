import { Router } from 'express';
import crypto from 'crypto';
import { store } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { handler } from '../lib/http.js';

const router = Router();
const TOKEN_RE = /^[A-Za-z0-9_-]{30,64}$/;

// ---- Contacto autorizado: solo con el enlace secreto (RN-12) ----
router.get('/public/:token', handler('Error al leer la ubicación compartida', async (req, res) => {
  if (!TOKEN_RE.test(req.params.token)) return res.status(404).json({ error: 'Enlace no válido' });
  const s = await store.getShareByToken(req.params.token);
  if (!s) return res.status(404).json({ error: 'Enlace no válido' });
  res.json(s);
}));

// Tiempo real mediante Server-Sent Events: se envía la última posición cada 3 s mientras la sesión esté activa
router.get('/public/:token/stream', async (req, res) => {
  const { token } = req.params;
  if (!TOKEN_RE.test(token)) return res.status(404).end();
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  let cerrado = false;
  const enviar = async () => {
    try {
      const s = await store.getShareByToken(token);
      if (cerrado) return;
      res.write(`data: ${JSON.stringify(s)}\n\n`);
      if (!s || !s.active) { clearInterval(timer); res.end(); }
    } catch { clearInterval(timer); res.end(); }
  };
  const timer = setInterval(enviar, 3000);
  req.on('close', () => { cerrado = true; clearInterval(timer); });
  enviar();
});

// ---- Propietario: iniciar, listar y cancelar (RN-13) ----
router.post('/', requireAuth, handler('Error al compartir la ubicación', async (req, res) => {
  const token = crypto.randomBytes(32).toString('base64url');
  const share = await store.createShare(req.user.id, req.body.contactId, token);
  if (!share) return res.status(404).json({ error: 'Contacto no encontrado' });
  res.status(201).json({ ...share, path: `/compartido/${token}` });
}));

router.get('/', requireAuth, handler('Error al listar los usos compartidos', async (req, res) => res.json(await store.listShares(req.user.id))));

router.delete('/:id', requireAuth, handler('Error al cancelar el uso compartido', async (req, res) => {
  if (!(await store.stopShare(req.params.id, req.user.id))) return res.status(404).json({ error: 'No hay una sesión activa con ese id' });
  res.json({ message: 'Dejaste de compartir tu ubicación' });
}));

export default router;
