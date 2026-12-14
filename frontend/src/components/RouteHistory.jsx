import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { History } from 'lucide-react';
import { getApiUrl } from '../config/apiConfig';

// CU-07: historial de rutas consultadas
export default function RouteHistory({ onRepeat }) {
  const [routes, setRoutes] = useState([]);
  useEffect(() => { axios.get(`${getApiUrl()}/api/routes/history`).then(r => setRoutes(r.data)).catch(() => {}); }, []);
  if (!routes.length) return null;
  return (
    <section className="bg-white p-3 rounded shadow-sm mt-4" aria-labelledby="historial-titulo">
      <h2 id="historial-titulo" className="h6 d-flex align-items-center gap-2 mb-2"><History size={16} aria-hidden="true" /> Historial de rutas</h2>
      <ul className="list-unstyled mb-0">
        {routes.slice(0, 6).map(r => (
          <li key={r.id} className="border-bottom py-2 small d-flex justify-content-between align-items-center gap-2">
            <span>{r.origin} → {r.destination}<br /><span className="text-muted">{r.distance} km · riesgo {r.level} · {new Date(r.date).toLocaleDateString('es-CO')}</span></span>
            <button type="button" className="btn btn-link btn-sm p-0" onClick={() => onRepeat(r.origin, r.destination)} aria-label={`Repetir ruta de ${r.origin} a ${r.destination}`}>Repetir</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
