import { Router } from 'express';
import axios from 'axios';
import { store } from '../lib/db.js';
import { optionalAuth, requireAuth } from '../lib/auth.js';
import { getSettings } from '../lib/config.js';
import { geocode } from '../lib/geocoding.js';
import { esVigente, trafficMultiplier, analyzeRoute, recomendar } from '../lib/risk.js';
import { handler } from '../lib/http.js';

const router = Router();

async function getRouteFromOSRM(origin, dest) {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin[1]},${origin[0]};${dest[1]},${dest[0]}?overview=full&geometries=geojson`;
    const { data } = await axios.get(url, { timeout: 2500 });
    const route = data?.routes?.[0];
    if (!route) return null;
    return { coordinates: route.geometry.coordinates.map(c => [c[1], c[0]]), distance: route.distance / 1000, duration: route.duration / 60 };
  } catch (error) {
    console.error('OSRM:', error.message);
    return null;
  }
}

function fallbackRoute(origin, dest, distance = 5, duration = 10) {
  const p = (f) => [origin[0] + (dest[0] - origin[0]) * f, origin[1] + (dest[1] - origin[1]) * f];
  return { coordinates: [origin, p(0.33), p(0.66), dest], distance, duration };
}

router.post('/', optionalAuth, handler('Error al calcular ruta', async (req, res) => {
  const { origin, destination } = req.body;
  if (!origin || !destination) return res.status(400).json({ error: 'Se requiere origen y destino' });

  const [originCoords, destCoords] = await Promise.all([geocode(origin), geocode(destination)]);
  if (!originCoords || !destCoords) return res.status(400).json({ error: 'No se pudo ubicar el origen o el destino dentro de Medellín y el Valle de Aburrá' });

  // RN-04 / RN-09: el riesgo se calcula con incidentes validados y vigentes (los vencidos no cuentan)
  const cfg = await getSettings(store);
  const [todos, zones] = await Promise.all([store.listIncidents(), store.listZones()]);
  const incidents = todos.filter(i => esVigente(i, cfg.incidente_vigencia_dias));

  const now = new Date();
  const hour = now.getHours();
  const traffic = trafficMultiplier(hour, now.getDay());

  const altOrigin = [originCoords[0] + (Math.random() - 0.5) * 0.015, originCoords[1] + (Math.random() - 0.5) * 0.015];
  const [osrmA, osrmB] = await Promise.all([getRouteFromOSRM(originCoords, destCoords), getRouteFromOSRM(altOrigin, destCoords)]);
  const primaryRoute = osrmA || fallbackRoute(originCoords, destCoords);
  const altRoute = osrmB || fallbackRoute(altOrigin, destCoords, primaryRoute.distance * 1.05, primaryRoute.duration * 1.07);

  const primarySecurity = analyzeRoute(primaryRoute.coordinates, incidents, zones, hour);
  const altSecurity = analyzeRoute(altRoute.coordinates, incidents, zones, hour);
  const primaryTime = Math.round(primaryRoute.duration * traffic);
  const altTime = Math.round(altRoute.duration * traffic);

  const trafficInfo = traffic >= 1.4 ? { status: 'Alto', color: '#840505', icon: '🔴' }
    : traffic >= 1.2 ? { status: 'Medio', color: '#F0C862', icon: '🟠' }
    : { status: 'Bajo', color: '#518555', icon: '🟢' };

  // RN-05: la seguridad tiene prioridad sobre la rapidez
  const rec = recomendar({ avgRisk: primarySecurity.avgRisk, time: primaryTime }, { avgRisk: altSecurity.avgRisk, time: altTime });
  const chosen = rec.choice === 'primary' ? primaryRoute : altRoute;
  const chosenTime = rec.choice === 'primary' ? primaryTime : altTime;
  const fmt = (m) => `${Math.floor(m / 60)}h ${m % 60}m`;

  const response = {
    origin, destination, calculatedAt: now.toISOString(), trafficConditions: trafficInfo.status, hour,
    safeRoute: primaryRoute.coordinates, safeRouteDistance: parseFloat(primaryRoute.distance.toFixed(2)),
    safeRouteDuration: primaryTime, safeRouteDurationText: fmt(primaryTime), safeRiskScore: primarySecurity.securityLevel,
    safeTrafficStatus: trafficInfo.status, safeTrafficIcon: trafficInfo.icon, safeTrafficColor: trafficInfo.color,
    altRoute: altRoute.coordinates, altRouteDistance: parseFloat(altRoute.distance.toFixed(2)),
    altRouteDuration: altTime, altRouteDurationText: fmt(altTime), altRiskScore: altSecurity.securityLevel,
    altTrafficStatus: trafficInfo.status, altTrafficIcon: trafficInfo.icon, altTrafficColor: trafficInfo.color,
    recommendation: rec.choice === 'primary' ? 'Ruta segura (Recomendada)' : 'Ruta alternativa (Recomendada)',
    recommendationReason: rec.reason,
    description: `${rec.choice === 'primary' ? 'Ruta segura' : 'Ruta alternativa'} de ${chosen.distance.toFixed(1)}km (${chosenTime}min con tráfico ${trafficInfo.status.toLowerCase()}). ${(rec.choice === 'primary' ? primarySecurity : altSecurity).securityIncidents.length} incidente(s) validado(s) cerca del trayecto.`
  };

  // RF-04 / CU-07: historial de rutas del usuario (rutas + alternativas_ruta)
  if (req.user && store.isDatabase()) {
    await store.saveRoute(req.user.id, {
      origin, destination, distance: primaryRoute.distance, duration: primaryTime, level: primarySecurity.securityLevel,
      alt: { description: `Alternativa por ${altOrigin.map(n => n.toFixed(4)).join(', ')} (${altSecurity.securityIncidents.length} incidente(s) cerca)`, distance: altRoute.distance, duration: altTime, level: altSecurity.securityLevel }
    }).catch(e => console.warn('No se pudo guardar la ruta:', e.message));
  }
  res.json(response);
}));

router.get('/history', requireAuth, handler('Error al leer el historial de rutas', async (req, res) => res.json(await store.listRoutes(req.user.id, 20))));

export default router;
