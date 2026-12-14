import { Router } from 'express';
import { store } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { ALERT_TYPES, getSettings } from '../lib/config.js';
import { haversine } from '../lib/geo.js';
import { esVigente } from '../lib/risk.js';
import { handler } from '../lib/http.js';

const router = Router();
router.use(requireAuth);
const TIPOS = Object.values(ALERT_TYPES);

// RF-11: preferencias (todas activas por defecto)
async function preferencias(userId) {
  const guardadas = await store.getPrefs(userId);
  return TIPOS.map(t => ({ type: t, enabled: guardadas.find(p => p.type === t)?.enabled ?? true }));
}
router.get('/preferences', handler('Error al leer preferencias', async (req, res) => res.json(await preferencias(req.user.id))));

router.put('/preferences', handler('Error al guardar preferencias', async (req, res) => {
  const prefs = req.body.preferences;
  if (!Array.isArray(prefs) || prefs.some(p => !TIPOS.includes(p?.type) || typeof p.enabled !== 'boolean')) return res.status(400).json({ error: 'Preferencias inválidas' });
  for (const p of prefs) await store.setPref(req.user.id, p.type, p.enabled);
  res.json(await preferencias(req.user.id));
}));

router.get('/', handler('Error al listar alertas', async (req, res) => res.json(await store.listAlerts(req.user.id))));

// RF-10 / RN-10: el cliente detecta la proximidad; el servidor valida contra la última ubicación guardada
// y las preferencias del usuario antes de registrar la alerta (no se puede fabricar una alerta lejana).
router.post('/', handler('Error al registrar la alerta', async (req, res) => {
  const { type, refId } = req.body;
  if (!TIPOS.includes(type)) return res.status(400).json({ error: 'Tipo de alerta inválido' });
  const pref = (await preferencias(req.user.id)).find(p => p.type === type);
  if (!pref.enabled) return res.json({ created: false, reason: 'desactivada por el usuario' });

  const last = await store.lastLocation(req.user.id);
  if (!last) return res.status(400).json({ error: 'No hay una ubicación registrada' });
  const cfg = await getSettings(store);

  let descripcion = null;
  if (type === ALERT_TYPES.ZONE) {
    const z = (await store.listZones()).find(x => x.id === String(refId) && x.level === 'alto');
    if (z && haversine(last.latitude, last.longitude, z.latitude, z.longitude) <= z.radius + cfg.alerta_radio_metros) {
      descripcion = `Te estás acercando a ${z.name}, zona de riesgo alto. Mantente atento a tu entorno.`;
    }
  } else {
    const i = (await store.listIncidents()).find(x => x.id === String(refId) && esVigente(x, 1));
    if (i && haversine(last.latitude, last.longitude, i.latitude, i.longitude) <= cfg.alerta_radio_metros) {
      descripcion = `Incidente reciente cerca de ti: ${i.title}.`;
    }
  }
  if (!descripcion) return res.status(400).json({ error: 'No hay motivo para la alerta en tu ubicación actual' });
  const id = await store.createAlert(req.user.id, type, descripcion);
  res.status(id ? 201 : 200).json({ created: !!id, id, description: descripcion });
}));

router.patch('/:id', handler('Error al actualizar la alerta', async (req, res) => {
  const { status } = req.body;
  if (!['leida', 'descartada'].includes(status)) return res.status(400).json({ error: 'Estado inválido' });
  if (!(await store.setAlertStatus(req.params.id, req.user.id, status))) return res.status(404).json({ error: 'Alerta no encontrada' });
  res.json({ success: true });
}));

export default router;
