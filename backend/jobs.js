// Tareas periódicas del servidor (RF-07: actualización periódica de las zonas de riesgo)
import { store } from './lib/db.js';
import { getSettings } from './lib/config.js';
import { haversine } from './lib/geo.js';
import { esVigente } from './lib/risk.js';
import { purgarIntentos } from './lib/auth.js';

const RANGO = { bajo: 0, medio: 1, alto: 2 };
const NIVEL = ['bajo', 'medio', 'alto'];

// Función pura: nivel vigente de una zona = máximo entre su nivel base (fuentes autorizadas)
// y el que resulta de los incidentes validados y vigentes dentro de su radio.
export function nivelDeZona(zone, incidentesVigentes, cfg) {
  const n = incidentesVigentes.filter(i => haversine(zone.latitude, zone.longitude, i.latitude, i.longitude) <= zone.radius).length;
  const porReportes = n >= cfg.umbral_zona_alto ? 'alto' : n >= cfg.umbral_zona_medio ? 'medio' : 'bajo';
  const nivel = NIVEL[Math.max(RANGO[zone.baseLevel ?? zone.level], RANGO[porReportes])];
  return { nivel, incidentes: n };
}

export async function recalcularZonas() {
  if (!store.isDatabase()) return { cambios: 0 };
  const cfg = await getSettings(store);
  const [zonas, incidentes] = await Promise.all([store.listZones(), store.listIncidents()]);
  const vigentes = incidentes.filter(i => esVigente(i, cfg.incidente_vigencia_dias));
  let cambios = 0;
  for (const z of zonas) {
    const { nivel, incidentes: n } = nivelDeZona(z, vigentes, cfg);
    if (nivel !== z.level && await store.setZoneLevel(z.id, nivel, `Recalculo automático: ${n} incidente(s) validado(s) vigente(s) en la zona (base ${z.baseLevel})`)) cambios++;
  }
  return { cambios };
}

export function iniciarTareas() {
  const ciclo = async () => {
    let minutos = 60;
    try {
      const r = await recalcularZonas();
      if (r.cambios) console.log(`Zonas de riesgo actualizadas: ${r.cambios}`);
      minutos = (await getSettings(store)).recalculo_zonas_minutos;
    } catch (e) { console.warn('Recalculo de zonas falló:', e.message); }
    setTimeout(ciclo, minutos * 60 * 1000).unref();
  };
  setTimeout(ciclo, 5000).unref();
  setInterval(() => { purgarIntentos().catch(() => {}); if (store.isDatabase()) store.purgeLocations(7).catch(() => {}); }, 10 * 60 * 1000).unref();
}
