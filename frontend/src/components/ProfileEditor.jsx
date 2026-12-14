import React, { useState } from 'react';
import axios from 'axios';
import { getApiUrl } from '../config/apiConfig';

// RF-02 / RN-02: el usuario edita solo su propia cuenta (el servidor usa el id de la sesión)
export default function ProfileEditor({ user, onUpdated }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setMsg(''); setError('');
    try {
      const body = { name, phone };
      if (newPassword) { body.currentPassword = currentPassword; body.newPassword = newPassword; }
      const res = await axios.patch(`${getApiUrl()}/api/auth/me`, body);
      onUpdated(res.data.user);
      setCurrentPassword(''); setNewPassword('');
      setMsg('Datos actualizados');
    } catch (err) { setError(err.response?.data?.error || 'No se pudieron guardar los cambios'); }
  };

  if (!open) return <button type="button" className="btn-custom btn-custom-ghost-dark btn-custom-sm w-100 mt-2" onClick={() => setOpen(true)}>Editar perfil</button>;

  return (
    <form onSubmit={handleUpdateProfile} className="mt-3 border-top pt-3">
      <h2 className="h6">Editar mis datos</h2>
      {error && <div className="alert alert-danger p-2 small" role="alert">{error}</div>}
      {msg && <div className="alert alert-success p-2 small" role="status">{msg}</div>}
      <div className="form-group-custom">
        <label className="form-label-custom" htmlFor="perfil-nombre">Nombre</label>
        <input id="perfil-nombre" className="form-input-custom" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={100} required />
      </div>
      <div className="form-group-custom">
        <label className="form-label-custom" htmlFor="perfil-telefono">Teléfono</label>
        <input id="perfil-telefono" type="tel" className="form-input-custom" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="form-group-custom">
        <label className="form-label-custom" htmlFor="perfil-clave-actual">Contraseña actual (solo si la cambias)</label>
        <input id="perfil-clave-actual" type="password" className="form-input-custom" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
      </div>
      <div className="form-group-custom">
        <label className="form-label-custom" htmlFor="perfil-clave-nueva">Nueva contraseña (mínimo 8)</label>
        <input id="perfil-clave-nueva" type="password" className="form-input-custom" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={8} autoComplete="new-password" />
      </div>
      <div className="d-flex gap-2">
        <button type="submit" className="btn-custom btn-custom-primary btn-custom-sm flex-grow-1">Guardar cambios</button>
        <button type="button" className="btn-custom btn-custom-secondary btn-custom-sm" onClick={() => setOpen(false)}>Cerrar</button>
      </div>
    </form>
  );
}
