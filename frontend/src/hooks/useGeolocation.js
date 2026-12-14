import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { getApiUrl } from '../config/apiConfig';
import { dentroDeZona, haversine } from '../utils/geo';

const CONSENT_KEY = 'geo_consent';
const ALERT_MARGIN_M = 300;       // se avisa al acercarse a 300 m de una zona de riesgo alto
const INCIDENT_RADIUS_M = 200;    // incidentes recientes (24 h) a menos de 200 m
const REPEAT_MS = 30 * 60 * 1000; // no repetir la misma alerta antes de 30 minutos
const SYNC_MS = 15000;            // envío de la posición al servidor (5 s si se está compartiendo)

/**
 * Ubicación en tiempo real (RF-03) con autorización expresa del usuario (RN-03) y
 * alertas preventivas por geocerca (RF-10 / RN-10).
 */
export function useGeolocation({ user, zones, incidents, toast }) {
  const [consent, setConsent] = useState(() => localStorage.getItem(CONSENT_KEY) === '1');
  const [userLocation, setUserLocation] = useState(null);
  const [error, setError] = useState('');
  const [sharing, setSharing] = useState(false);
  const watchId = useRef(null);
  const lastSync = useRef(0);
  const alerted = useRef(new Map());
  const latest = useRef({});
  latest.current = { user, zones, incidents, toast, sharing };

  const sendToServer = useCallback(async (pos) => {
    const { user: u, sharing: sh } = latest.current;
    if (!u) return false;
    if (Date.now() - lastSync.current < (sh ? 5000 : SYNC_MS)) return false;
    lastSync.current = Date.now();
    try {
      const res = await axios.post(`${getApiUrl()}/api/locations`, { latitude: pos.latitude, longitude: pos.longitude, consent: true });
      setSharing(!!res.data.sharing);
      return true;
    } catch { return false; }
  }, []);

  const notify = useCallback(async (type, refId, texto) => {
    const clave = `${type}:${refId}`;
    if (Date.now() - (alerted.current.get(clave) || 0) < REPEAT_MS) return;
    alerted.current.set(clave, Date.now());
    const { user: u, toast: tt } = latest.current;
    let mensaje = texto;
    if (u) {
      // El servidor valida la ubicación y respeta las preferencias del usuario
      try {
        const res = await axios.post(`${getApiUrl()}/api/alerts`, { type, refId });
        if (!res.data.created) return;
        mensaje = res.data.description || texto;
      } catch { return; }
    }
    tt?.(mensaje, 'warning');
    if ('Notification' in window && Notification.permission === 'granted') new Notification('Rutas Inseguras', { body: mensaje });
  }, []);

  // Geocerca: zonas de riesgo alto e incidentes recientes cercanos
  const evaluarGeocerca = useCallback((pos) => {
    const { zones: zs, incidents: incs } = latest.current;
    (zs || []).filter(z => z.level === 'alto' && dentroDeZona(pos, z, ALERT_MARGIN_M)).forEach(z =>
      notify('Zonas de Alto Riesgo', z.id, `Te estás acercando a ${z.name}, zona de riesgo alto. Mantente atento a tu entorno.`));
    (incs || []).filter(i => Date.now() - new Date(i.date).getTime() < 24 * 3600 * 1000 && haversine(pos.latitude, pos.longitude, i.latitude, i.longitude) <= INCIDENT_RADIUS_M)
      .forEach(i => notify('Incidentes Recientes', i.id, `Incidente reciente cerca de ti: ${i.title}.`));
  }, [notify]);

  const onPosition = useCallback(async (p) => {
    const pos = { latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy };
    setUserLocation(pos);
    setError('');
    const sent = await sendToServer(pos);
    if (sent || !latest.current.user) evaluarGeocerca(pos);
  }, [sendToServer, evaluarGeocerca]);

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    localStorage.removeItem(CONSENT_KEY);
    setConsent(false);
    setUserLocation(null);
    setSharing(false);
  }, []);

  const begin = useCallback(() => {
    if (!('geolocation' in navigator)) { setError('Tu navegador no admite geolocalización.'); return; }
    if (watchId.current !== null) return;
    watchId.current = navigator.geolocation.watchPosition(
      onPosition,
      (e) => {
        setError(e.code === 1 ? 'Permiso de ubicación denegado. Actívalo en el navegador para usar esta función.' : 'No se pudo obtener tu ubicación actual.');
        if (e.code === 1) stop();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
  }, [onPosition, stop]);

  // Activación explícita (el usuario pulsa el botón y acepta el consentimiento)
  const start = useCallback(() => {
    localStorage.setItem(CONSENT_KEY, '1');
    setConsent(true);
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    begin();
  }, [begin]);

  // Si ya había autorizado antes, se retoma el seguimiento al abrir la app
  useEffect(() => {
    if (consent) begin();
    return () => { if (watchId.current !== null) { navigator.geolocation.clearWatch(watchId.current); watchId.current = null; } };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { consent, userLocation, error, sharing, setSharing, start, stop };
}
