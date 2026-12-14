import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { getApiUrl } from '../config/apiConfig';

// Vista del contacto autorizado: ubicación en tiempo real mediante Server-Sent Events (RF-13 / RN-12)
export default function SharedLocation() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const mapEl = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);

  useEffect(() => {
    let es;
    axios.get(`${getApiUrl()}/api/share/public/${token}`)
      .then(r => {
        setInfo(r.data);
        if (!r.data.active) return;
        es = new EventSource(`${getApiUrl()}/api/share/public/${token}/stream`);
        es.onmessage = (ev) => { const d = JSON.parse(ev.data); setInfo(d); if (!d || !d.active) es.close(); };
        es.onerror = () => es.close();
      })
      .catch(() => setError('Este enlace no es válido o ya no está disponible.'));
    return () => es?.close();
  }, [token]);

  useEffect(() => {
    if (!info?.location || !mapEl.current) return;
    const { latitude, longitude } = info.location;
    if (!map.current) {
      map.current = L.map(mapEl.current).setView([latitude, longitude], 16);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map.current);
      marker.current = L.circleMarker([latitude, longitude], { radius: 10, color: '#FFFFFF', weight: 3, fillColor: '#072F71', fillOpacity: 1 }).addTo(map.current);
    } else {
      marker.current.setLatLng([latitude, longitude]);
      map.current.panTo([latitude, longitude]);
    }
  }, [info]);
  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  return (
    <main className="container py-4" id="contenido">
      <h1 className="h4">Ubicación compartida</h1>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {info && !info.active && <div className="alert alert-secondary" role="status">{info.name} dejó de compartir su ubicación.</div>}
      {info?.active && (
        <>
          <p role="status">{info.name} está compartiendo su ubicación en tiempo real contigo.
            {info.location ? ` Última actualización: ${new Date(info.location.at).toLocaleTimeString('es-CO')}.` : ' Esperando su primera posición…'}</p>
          <div ref={mapEl} className="shared-map" aria-label={`Mapa con la ubicación de ${info.name}`} />
        </>
      )}
    </main>
  );
}
