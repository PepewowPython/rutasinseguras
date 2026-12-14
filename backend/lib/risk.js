// Cálculo de riesgo de rutas. Funciones puras (sin acceso a datos) para poder probarlas.
import { haversine } from './geo.js';

export const franja = (h) => (h >= 6 && h < 12 ? 'mañana' : h >= 12 && h < 18 ? 'tarde' : h >= 18 && h < 24 ? 'noche' : 'madrugada');
export const esNoche = (h) => h >= 21 || h <= 5;

// Un incidente aprobado influye solo mientras esté vigente (RN-07: los vencidos no afectan el riesgo)
export function esVigente(incident, maxAgeDays, now = Date.now()) {
  return incident.status === 'aprobado' && now - new Date(incident.date).getTime() <= maxAgeDays * 86400000;
}

export function trafficMultiplier(hour, dayOfWeek) {
  const rushHours = [7, 8, 12, 17, 18];
  const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
  if (isWeekday && rushHours.includes(hour)) return 1.5;
  if (isWeekday && ((hour >= 6 && hour <= 10) || (hour >= 11 && hour <= 13) || (hour >= 16 && hour <= 20))) return 1.3;
  if (hour >= 21 || hour <= 5) return 0.9;
  return 1.0;
}

// Riesgo de un punto. Considera incidentes (más peso si ocurrieron en la misma franja horaria que la consulta),
// zonas peligrosas y el horario (de noche las zonas pesan más).
export function calculateSecurityRisk(latitude, longitude, incidents, zones, hour) {
  let riskScore = 0;
  const nearbyIncidents = [];

  incidents.forEach(incident => {
    if (haversine(latitude, longitude, incident.latitude, incident.longitude) < 1000) {
      nearbyIncidents.push(incident);
      const mismaFranja = franja(new Date(incident.date).getHours()) === franja(hour);
      riskScore += mismaFranja ? 3 : 2;
    }
  });

  const factorNoche = esNoche(hour) ? 1.25 : 1;
  zones.forEach(zone => {
    if (haversine(latitude, longitude, zone.latitude, zone.longitude) < zone.radius) {
      if (zone.level === 'alto') riskScore += 3 * factorNoche;
      if (zone.level === 'medio') riskScore += 1.5 * factorNoche;
    }
  });

  return { riskScore, nearbyIncidents };
}

export const nivelDeRiesgo = (avg) => (avg > 5 ? 'Alto' : avg > 2.5 ? 'Medio' : 'Bajo');

export function analyzeRoute(coordinates, incidents, zones, hour) {
  let totalRisk = 0;
  const seen = new Map();
  for (const coord of coordinates) {
    const { riskScore, nearbyIncidents } = calculateSecurityRisk(coord[0], coord[1], incidents, zones, hour);
    totalRisk += riskScore;
    nearbyIncidents.forEach(i => seen.set(i.id, i));
  }
  const avgRisk = coordinates.length ? totalRisk / coordinates.length : 0;
  return { securityLevel: nivelDeRiesgo(avgRisk), avgRisk, securityIncidents: [...seen.values()] };
}

// Elige entre dos rutas {avgRisk, time}. La seguridad manda: solo si el riesgo es prácticamente igual
// se desempata por tiempo. Una ruta más rápida pero más riesgosa nunca se recomienda.
export function recomendar(primary, alt) {
  const diff = primary.avgRisk - alt.avgRisk;
  if (Math.abs(diff) > 0.25) {
    return diff < 0
      ? { choice: 'primary', reason: 'Menor riesgo' }
      : { choice: 'alternative', reason: 'Mejor seguridad' };
  }
  return primary.time <= alt.time + 5
    ? { choice: 'primary', reason: 'Mejor balance seguridad-tráfico' }
    : { choice: 'alternative', reason: 'Igual de segura y más rápida' };
}
