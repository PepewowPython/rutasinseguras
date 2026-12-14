import { Router } from 'express';
import { store } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { enCobertura } from '../lib/geo.js';
import { handler } from '../lib/http.js';

const router = Router();

// RF-03: el cliente envía su posición solo después de que el usuario autoriza la geolocalización (RN-03)
router.post('/', requireAuth, handler('Error al guardar la ubicación', async (req, res) => {
  const lat = parseFloat(req.body.latitude), lng = parseFloat(req.body.longitude);
  if (!enCobertura(lat, lng)) return res.status(400).json({ error: 'Ubicación fuera de la zona de cobertura' });
  if (req.body.consent !== true) return res.status(403).json({ error: 'Se requiere la autorización expresa del usuario para usar su ubicación' });
  await store.saveLocation(req.user.id, lat, lng);
  res.status(201).json({ saved: true, sharing: await store.hasActiveShare(req.user.id) });
}));

router.get('/last', requireAuth, handler('Error al leer la ubicación', async (req, res) => res.json(await store.lastLocation(req.user.id))));

export default router;
