import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Bell } from 'lucide-react';
import { getApiUrl } from '../config/apiConfig';

// RF-11: configurar notificaciones (activar/desactivar cada tipo) y ver las alertas recibidas (RF-10)
export default function AlertSettings() {
  const [prefs, setPrefs] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState('');

  const cargar = async () => {
    try {
      const [p, a] = await Promise.all([axios.get(`${getApiUrl()}/api/alerts/preferences`), axios.get(`${getApiUrl()}/api/alerts`)]);
      setPrefs(p.data); setAlerts(a.data);
    } catch { setError('No se pudieron cargar las notificaciones'); }
  };
  useEffect(() => { cargar(); }, []);

  const toggle = async (type, enabled) => {
    const next = prefs.map(p => (p.type === type ? { ...p, enabled } : p));
    setPrefs(next);
    try { await axios.put(`${getApiUrl()}/api/alerts/preferences`, { preferences: next }); }
    catch { setError('No se pudo guardar la preferencia'); cargar(); }
  };
  const descartar = async (id) => {
    await axios.patch(`${getApiUrl()}/api/alerts/${id}`, { status: 'descartada' }).catch(() => {});
    setAlerts(alerts.filter(a => a.id !== id));
  };

  return (
    <section className="bg-white p-3 rounded shadow-sm mt-4" aria-labelledby="notificaciones-titulo">
      <h2 id="notificaciones-titulo" className="h6 d-flex align-items-center gap-2 mb-3"><Bell size={16} aria-hidden="true" /> Notificaciones</h2>
      {error && <div className="alert alert-danger p-2 small" role="alert">{error}</div>}
      {prefs.map(p => (
        <div key={p.type} className="form-check form-switch mb-2">
          <input className="form-check-input" type="checkbox" role="switch" id={`pref-${p.type}`} checked={p.enabled} onChange={(e) => toggle(p.type, e.target.checked)} />
          <label className="form-check-label small" htmlFor={`pref-${p.type}`}>{p.type}</label>
        </div>
      ))}
      <h3 className="h6 mt-3">Alertas recientes</h3>
      {alerts.length === 0 ? <p className="text-muted small mb-0">Aún no has recibido alertas.</p> : (
        <ul className="list-unstyled mb-0">
          {alerts.slice(0, 5).map(a => (
            <li key={a.id} className="border-bottom py-2 small d-flex justify-content-between gap-2">
              <span><strong>{a.type}</strong><br />{a.description}<br /><span className="text-muted">{new Date(a.date).toLocaleString('es-CO')}</span></span>
              <button type="button" className="btn btn-link btn-sm p-0" onClick={() => descartar(a.id)} aria-label={`Descartar alerta: ${a.type}`}>Descartar</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
