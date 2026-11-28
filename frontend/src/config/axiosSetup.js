/**
 * Configuración global de axios:
 * - Adjunta el JWT (Authorization: Bearer) a todas las peticiones hacia nuestra API.
 * - Si la API responde 401 (token inválido/expirado), cierra la sesión local.
 */
import axios from 'axios';
import { getApiUrl } from './apiConfig';

export const AUTH_LOGOUT_EVENT = 'auth:logout';

function isOwnApi(url = '') {
  return url.startsWith(getApiUrl()) || url.startsWith('/api');
}

axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && isOwnApi(config.url) && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isLoginRequest = url.includes('/api/auth/login') || url.includes('/api/auth/register');
    if (status === 401 && isOwnApi(url) && !isLoginRequest && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event(AUTH_LOGOUT_EVENT));
    }
    return Promise.reject(error);
  }
);
