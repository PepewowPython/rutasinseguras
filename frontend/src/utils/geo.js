// Distancia en metros entre dos puntos (Haversine)
export function haversine(lat1, lng1, lat2, lng2) {
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Distancia a la zona (positiva = fuera del círculo) para detectar la aproximación
export const dentroDeZona = (pos, zone, margen = 0) =>
  haversine(pos.latitude, pos.longitude, zone.latitude, zone.longitude) <= zone.radius + margen;
