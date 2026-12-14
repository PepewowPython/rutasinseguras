// Utilidades geográficas (sin dependencias)

const R_TIERRA_M = 6371000;
const rad = (g) => (g * Math.PI) / 180;

// Distancia en metros entre dos puntos (fórmula de Haversine)
export function haversine(lat1, lng1, lat2, lng2) {
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_TIERRA_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Coordenadas dentro del rango geográfico mundial
export function esCoordenadaValida(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

// Área de cobertura del servicio: Medellín y el Valle de Aburrá (RN-08: ubicación válida)
export const COBERTURA = { minLat: 5.95, maxLat: 6.55, minLng: -75.80, maxLng: -75.25 };
export function enCobertura(lat, lng) {
  return esCoordenadaValida(lat, lng) && lat >= COBERTURA.minLat && lat <= COBERTURA.maxLat && lng >= COBERTURA.minLng && lng <= COBERTURA.maxLng;
}
