// Geocodificación de direcciones: puntos conocidos → Google Geocoding (si hay clave) → OpenStreetMap Nominatim.
import axios from 'axios';
import { enCobertura } from './geo.js';

const LUGARES = {
  'universidad de antioquia': [6.2629, -75.5684], 'udea': [6.2629, -75.5684],
  'parque lleras': [6.2089, -75.5678], 'lleras': [6.2089, -75.5678],
  'parque de las luces': [6.2453, -75.5684], 'san antonio': [6.2453, -75.5684],
  'parque berrio': [6.2494, -75.5678], 'berrio': [6.2494, -75.5678],
  'prado centro': [6.2570, -75.5650], 'prado': [6.2570, -75.5650],
  'parque de la milagrosa': [6.2453, -75.5851], 'milagrosa': [6.2453, -75.5851],
  'pedregal': [6.2104, -75.5683], 'laureles': [6.2464, -75.5898], 'parque arvi': [6.2659, -75.5475],
  'centro comercial': [6.2485, -75.5685], 'centro': [6.2485, -75.5685],
  'medellín': [6.2442, -75.5812], 'medellin': [6.2442, -75.5812],
  'envigado': [6.1835, -75.5854], 'poblado': [6.2166, -75.5714], 'el poblado': [6.2166, -75.5714],
  'terminal norte': [6.2709, -75.5658], 'terminal del norte': [6.2709, -75.5658], 'terminal': [6.2709, -75.5658],
  'bello': [6.3305, -75.5267], 'itagui': [6.1738, -75.5813], 'itagüí': [6.1738, -75.5813], 'sabaneta': [6.1631, -75.5899]
};

const PAR = /^\s*(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)\s*$/;

async function conGoogle(texto) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return null;
  const { data } = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
    params: { address: texto, key, region: 'co', components: 'country:CO' }, timeout: 1500
  });
  const loc = data?.results?.[0]?.geometry?.location;
  return loc ? [loc.lat, loc.lng] : null;
}

async function conNominatim(texto) {
  const { data } = await axios.get('https://nominatim.openstreetmap.org/search', {
    params: { q: `${texto}, Medellín, Colombia`, format: 'json', limit: 1, countrycodes: 'co' },
    headers: { 'User-Agent': 'RutasInseguras/2.0' }, timeout: 1500
  });
  return data?.[0] ? [Number(data[0].lat), Number(data[0].lon)] : null;
}

// Devuelve [lat, lng] dentro de la zona de cobertura, o null si no se puede ubicar
export async function geocode(texto) {
  const t = String(texto || '').trim();
  if (!t) return null;
  const par = t.match(PAR);
  if (par) return enCobertura(Number(par[1]), Number(par[2])) ? [Number(par[1]), Number(par[2])] : null;

  const norm = t.toLowerCase();
  for (const [clave, coords] of Object.entries(LUGARES)) if (norm.includes(clave)) return coords;

  for (const proveedor of [conGoogle, conNominatim]) {
    try {
      const c = await proveedor(t);
      if (c && enCobertura(c[0], c[1])) return c;
    } catch { /* proveedor no disponible: se prueba el siguiente */ }
  }
  return null;
}
