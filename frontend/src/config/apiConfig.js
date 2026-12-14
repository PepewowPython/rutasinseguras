/**
 * API Configuration - Rutas Inseguras Medellín
 */

const API_SERVER = {
  name: 'Medellín, Colombia',
  // Vacío = misma origen (el backend sirve el frontend; en desarrollo Vite redirige /api al backend).
  // Para una API en otro dominio, define VITE_API_URL al compilar.
  url: (import.meta.env.VITE_API_URL || '').replace(/\/$/, ''),
  region: 'CO',
  flag: '🇨🇴'
};

/**
 * Obtener la URL base del API actual
 */
export function getApiUrl() {
  return API_SERVER.url;
}

/**
 * Obtener la configuración del servidor actual
 */
export function getCurrentServer() {
  return API_SERVER;
}

