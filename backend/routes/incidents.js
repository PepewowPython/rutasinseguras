import { Router } from 'express';
import { store } from '../lib/db.js';
import { optionalAuth } from '../lib/auth.js';
import { ROLES } from '../lib/config.js';
import { enCobertura, esCoordenadaValida } from '../lib/geo.js';
import { handler } from '../lib/http.js';

const router = Router();
const STAFF = [ROLES.ADMIN, ROLES.MODERATOR, ROLES.ANALYST];
const entero = (v, def, min, max) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };

// RF-09: incidentes aprobados y publicados; con lat/lng/radius solo los cercanos
router.get('/incidents', optionalAuth, handler('Error al obtener incidentes', async (req, res) => {
  const { status, all, lat, lng, radius } = req.query;
  const limit = entero(req.query.limit, 500, 1, 1000);
  const offset = entero(req.query.offset, 0, 0, 1e6);

  // Ver incidentes no aprobados (pendientes/rechazados) requiere rol de staff
  if (all === 'true' || (status && status !== 'aprobado')) {
    if (!req.user) return res.status(401).json({ error: 'No autorizado' });
    if (!STAFF.includes(req.user.role)) return res.status(403).json({ error: 'No tienes permisos para esta acción' });
    let list = await store.listIncidents();
    if (all !== 'true') list = list.filter(i => i.status === status);
    return res.json(list.slice(offset, offset + limit));
  }

  let near;
  if (lat !== undefined || lng !== undefined) {
    const la = parseFloat(lat), ln = parseFloat(lng);
    if (!esCoordenadaValida(la, ln)) return res.status(400).json({ error: 'Coordenadas inválidas' });
    near = { lat: la, lng: ln, radius: entero(radius, 1000, 50, 20000) };
  }
  res.json(await store.listPublicIncidents({ near, limit, offset }));
}));

// RF-08: todo reporte entra a moderación (el "status" que envíe el cliente se ignora)
router.post('/incidents', optionalAuth, handler('Error al guardar incidente', async (req, res) => {
  const { title, type, description, latitude, longitude, reportedBy, ubicacion } = req.body;
  const lat = parseFloat(latitude), lng = parseFloat(longitude);
  if (!title || !type || !Number.isFinite(lat) || !Number.isFinite(lng)) return res.status(400).json({ error: 'Faltan campos del incidente' });
  if (!esCoordenadaValida(lat, lng)) return res.status(400).json({ error: 'Coordenadas inválidas' });
  // RN-08: ubicación válida = dentro del área de cobertura del servicio
  if (!enCobertura(lat, lng)) return res.status(400).json({ error: 'La ubicación está fuera de la zona de cobertura (Medellín y Valle de Aburrá)' });

  // Con sesión, el autor es el usuario autenticado salvo que pida reportar como Anónimo
  const reporterId = req.user && reportedBy !== 'Anónimo' ? req.user.id : null;
  const incident = await store.createIncident({
    title: String(title).slice(0, 150),
    type: String(type).slice(0, 50),
    description: String(description || '').slice(0, 2000),
    latitude: lat, longitude: lng,
    ubicacion: ubicacion ? String(ubicacion).slice(0, 200) : `Lat ${lat.toFixed(4)}, Lng ${lng.toFixed(4)}`,
    reporterId
  });
  res.status(201).json(incident);
}));

router.get('/zones', handler('Error al obtener zonas de riesgo', async (req, res) => res.json(await store.listZones())));

export default router;
