import { Router } from 'express';
import { store } from '../lib/db.js';
import { requireAuth, requireRole } from '../lib/auth.js';
import { ROLES, VALID_INCIDENT_STATUS } from '../lib/config.js';
import { esCoordenadaValida } from '../lib/geo.js';
import { handler } from '../lib/http.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.MODERATOR));

router.get('/incidents', handler('Error al cargar cola de moderación', async (req, res) => res.json(await store.listIncidents())));

router.patch('/incidents/:id', handler('Error al moderar incidente', async (req, res) => {
  const { title, type, description, latitude, longitude, ubicacion, status, notes } = req.body;
  if (status !== undefined && !VALID_INCIDENT_STATUS.includes(status)) return res.status(400).json({ error: 'Estado de incidente inválido' });
  const lat = latitude ? parseFloat(latitude) : undefined;
  const lng = longitude ? parseFloat(longitude) : undefined;
  if ((lat !== undefined || lng !== undefined) && !esCoordenadaValida(lat ?? 0, lng ?? 0)) return res.status(400).json({ error: 'Coordenadas inválidas' });

  const updated = await store.updateIncident(req.params.id, {
    title: title ? String(title).slice(0, 150) : undefined,
    type: type ? String(type).slice(0, 50) : undefined,
    description: description !== undefined ? String(description).slice(0, 2000) : undefined,
    latitude: lat, longitude: lng,
    ubicacion: ubicacion ? String(ubicacion).slice(0, 200) : undefined,
    status,
    notes: notes !== undefined ? String(notes).slice(0, 2000) : undefined
  }, req.user.id);
  if (!updated) return res.status(404).json({ error: 'Incidente no encontrado' });
  res.json(updated);
}));

router.delete('/incidents/:id', handler('Error al eliminar incidente', async (req, res) => {
  if (!(await store.deleteIncident(req.params.id))) return res.status(404).json({ error: 'Incidente no encontrado' });
  res.json({ message: 'Incidente eliminado por el moderador' });
}));

export default router;
