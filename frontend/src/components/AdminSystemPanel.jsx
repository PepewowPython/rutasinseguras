import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { getApiUrl } from '../config/apiConfig';

// RF-15: gestión de roles, configuraciones críticas y auditoría (solo administradores, RN-15)
export default function AdminSystemPanel() {
  const [roles, setRoles] = useState([]);
  const [config, setConfig] = useState({});
  const [audit, setAudit] = useState([]);
  const [history, setHistory] = useState([]);
  const [newRole, setNewRole] = useState({ name: '', description: '', accessLevel: 1 });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const api = getApiUrl();

  const cargar = async () => {
    try {
      const [r, c, a, h] = await Promise.all([
        axios.get(`${api}/api/admin/roles`), axios.get(`${api}/api/admin/config`),
        axios.get(`${api}/api/admin/audit?limit=15`), axios.get(`${api}/api/admin/zones/history`)
      ]);
      setRoles(r.data); setConfig(c.data); setAudit(a.data); setHistory(h.data);
    } catch (e) { setError(e.response?.data?.error || 'No se pudo cargar la administración del sistema'); }
  };
  useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn, ok) => {
    setMsg(''); setError('');
    try { await fn(); setMsg(ok); await cargar(); } catch (e) { setError(e.response?.data?.error || 'La operación falló'); }
  };

  return (
    <section className="container py-4" aria-labelledby="sistema-titulo">
      <h2 id="sistema-titulo" className="h4 mb-3">Roles, configuraciones y auditoría</h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {msg && <div className="alert alert-success" role="status">{msg}</div>}

      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <div className="card-custom p-3 h-100">
            <h3 className="h6">Roles</h3>
            <table className="table table-sm">
              <caption className="visually-hidden">Roles del sistema</caption>
              <thead><tr><th scope="col">Rol</th><th scope="col">Nivel</th><th scope="col"><span className="visually-hidden">Acciones</span></th></tr></thead>
              <tbody>
                {roles.map(r => (
                  <tr key={r.id}>
                    <td>{r.name}<br /><small className="text-muted">{r.description}</small></td>
                    <td>
                      <label className="visually-hidden" htmlFor={`nivel-${r.id}`}>Nivel de acceso de {r.name}</label>
                      <select id={`nivel-${r.id}`} className="form-select form-select-sm" value={r.accessLevel}
                        onChange={(e) => run(() => axios.patch(`${api}/api/admin/roles/${r.id}`, { accessLevel: Number(e.target.value) }), 'Rol actualizado')}>
                        {[1, 2, 3].map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </td>
                    <td>{!r.core && <button type="button" className="btn btn-link btn-sm text-danger p-0" onClick={() => run(() => axios.delete(`${api}/api/admin/roles/${r.id}`), 'Rol eliminado')}>Eliminar</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <form className="row g-2" onSubmit={(e) => { e.preventDefault(); run(() => axios.post(`${api}/api/admin/roles`, newRole), 'Rol creado').then(() => setNewRole({ name: '', description: '', accessLevel: 1 })); }}>
              <div className="col-12 col-md-5"><label className="visually-hidden" htmlFor="rol-nombre">Nombre del rol</label><input id="rol-nombre" className="form-control form-control-sm" placeholder="Nuevo rol" value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} required minLength={3} /></div>
              <div className="col-8 col-md-4"><label className="visually-hidden" htmlFor="rol-desc">Descripción</label><input id="rol-desc" className="form-control form-control-sm" placeholder="Descripción" value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} /></div>
              <div className="col-4 col-md-3"><button type="submit" className="btn-custom btn-custom-primary btn-custom-sm w-100">Crear</button></div>
            </form>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card-custom p-3 h-100">
            <h3 className="h6">Configuraciones del sistema</h3>
            {Object.entries(config).map(([clave, c]) => (
              <form key={clave} className="mb-2" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.target).get('valor'); run(() => axios.put(`${api}/api/admin/config/${clave}`, { value: Number(v) }), 'Configuración guardada'); }}>
                <label className="form-label-custom" htmlFor={`cfg-${clave}`}>{c.description || clave}</label>
                <div className="d-flex gap-2">
                  <input id={`cfg-${clave}`} name="valor" type="number" min="1" className="form-control form-control-sm" defaultValue={c.value} key={c.value} />
                  <button type="submit" className="btn-custom btn-custom-ghost-dark btn-custom-sm">Guardar</button>
                </div>
              </form>
            ))}
            <button type="button" className="btn-custom btn-custom-secondary btn-custom-sm mt-2" onClick={() => run(() => axios.post(`${api}/api/admin/zones/recalculate`), 'Zonas recalculadas')}>Recalcular zonas de riesgo ahora</button>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card-custom p-3">
            <h3 className="h6">Auditoría reciente</h3>
            <ul className="list-unstyled small mb-0">{audit.map(a => <li key={a.id} className="border-bottom py-1"><strong>{a.action}</strong> — {a.details} <span className="text-muted">({a.by}, {new Date(a.date).toLocaleString('es-CO')})</span></li>)}</ul>
          </div>
        </div>
        <div className="col-12 col-lg-6">
          <div className="card-custom p-3">
            <h3 className="h6">Historial de riesgo de zonas</h3>
            {history.length === 0 ? <p className="small text-muted mb-0">Sin cambios de nivel todavía.</p> :
              <ul className="list-unstyled small mb-0">{history.slice(0, 10).map(h => <li key={h.id} className="border-bottom py-1"><strong>{h.zone}</strong>: {h.from} → {h.to} <span className="text-muted">({new Date(h.date).toLocaleString('es-CO')})</span></li>)}</ul>}
          </div>
        </div>
      </div>
    </section>
  );
}
