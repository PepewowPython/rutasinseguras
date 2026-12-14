/**
 * Configuración global de axios:
 * - La sesión viaja en una cookie httpOnly (el JWT no es accesible desde JavaScript ni se guarda en localStorage).
 * - Si la API responde 401 con una sesión activa (token inválido/expirado), cierra la sesión local.
 */
import axios from 'axios';
import { getApiUrl } from './apiConfig';

export const AUTH_LOGOUT_EVENT = 'auth:logout';

// Envía la cookie de sesión en las peticiones a nuestra API
axios.defaults.withCredentials = true;

function isOwnApi(url = '') {
  const base = getApiUrl();
  return url.startsWith('/api') || (base !== '' && url.startsWith(base));
}

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isLoginRequest = url.includes('/api/auth/login') || url.includes('/api/auth/register');
    // 'user' solo es una pista de interfaz (nombre/rol visibles); la autoridad es la cookie validada por el backend
    if (status === 401 && isOwnApi(url) && !isLoginRequest && localStorage.getItem('user')) {
      localStorage.removeItem('user');
      window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT));
    }
    return Promise.reject(error);
  }
);
