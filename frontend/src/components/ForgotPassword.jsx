import React, { useState } from 'react';
import axios from 'axios';
import { getApiUrl } from '../config/apiConfig';

// RF-01: recuperación de contraseña. Paso 1: pedir el enlace; paso 2 (con ?reset=TOKEN): crear la nueva contraseña.
export default function ForgotPassword({ resetToken, onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setMsg(''); setBusy(true);
    try {
      const res = resetToken
        ? await axios.post(`${getApiUrl()}/api/auth/reset`, { token: resetToken, password })
        : await axios.post(`${getApiUrl()}/api/auth/forgot`, { email });
      setMsg(res.data.message);
      if (resetToken) { window.history.replaceState({}, '', window.location.pathname); setTimeout(onDone, 1800); }
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo completar la solicitud');
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="bg-white p-3 rounded shadow-sm">
      <h2 className="h5 mb-3 text-center">{resetToken ? 'Crea tu nueva contraseña' : 'Recuperar contraseña'}</h2>
      {error && <div className="alert alert-danger p-2 small" role="alert">{error}</div>}
      {msg && <div className="alert alert-success p-2 small" role="status">{msg}</div>}
      {resetToken ? (
        <div className="form-group-custom">
          <label className="form-label-custom" htmlFor="reset-password">Nueva contraseña (mínimo 8 caracteres)</label>
          <input id="reset-password" type="password" className="form-input-custom" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" required />
        </div>
      ) : (
        <div className="form-group-custom">
          <label className="form-label-custom" htmlFor="forgot-email">Correo electrónico de tu cuenta</label>
          <input id="forgot-email" type="email" className="form-input-custom" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </div>
      )}
      <button type="submit" className="btn-custom btn-custom-primary w-100 mt-2" disabled={busy}>{resetToken ? 'Guardar contraseña' : 'Enviarme el enlace'}</button>
      <button type="button" className="btn btn-link btn-sm w-100 mt-2" onClick={onDone}>Volver a iniciar sesión</button>
    </form>
  );
}
