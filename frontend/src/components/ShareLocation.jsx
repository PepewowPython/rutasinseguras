import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Share2 } from 'lucide-react';
import { getApiUrl } from '../config/apiConfig';

// RF-13: compartir la ubicación en tiempo real con un contacto autorizado, y cancelarlo cuando se desee (RN-13).
// El contacto recibe un enlace secreto (RN-12): solo quien lo tiene puede ver la ubicación.
export default function ShareLocation({ contacts, geo, toast }) {
  const [shares, setShares] = useState([]);
  const [error, setError] = useState('');

  const cargar = async () => {
    try { const r = await axios.get(`${getApiUrl()}/api/share`); setShares(r.data); geo.setSharing(r.data.length > 0); }
    catch { /* sin base de datos: la función no está disponible */ }
  };
  useEffect(() => { cargar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shareLocation = async (contact) => {
    setError('');
    if (!geo.consent) { setError('Primero autoriza el uso de tu ubicación actual (pestaña Rutas).'); return; }
    try {
      await axios.post(`${getApiUrl()}/api/share`, { contactId: contact.id });
      toast('Ubicación compartida. Envía el enlace a tu contacto.', 'success');
      cargar();
    } catch (e) { setError(e.response?.data?.error || 'No se pudo compartir la ubicación'); }
  };
  const detener = async (id) => {
    await axios.delete(`${getApiUrl()}/api/share/${id}`).catch(() => {});
    toast('Dejaste de compartir tu ubicación', 'success');
    cargar();
  };
  const enlace = (s) => `${window.location.origin}/compartido/${s.token}`;
  const copiar = async (s) => { await navigator.clipboard?.writeText(enlace(s)); toast('Enlace copiado', 'success'); };
  const whatsapp = (s) => `https://wa.me/57${String(s.contact.phone).replace(/\D/g, '')}?text=${encodeURIComponent(`Sigue mi ubicación en tiempo real: ${enlace(s)}`)}`;

  if (!contacts?.length || contacts.some(c => !c.id)) return null;
  return (
    <section className="bg-white p-3 rounded shadow-sm mt-4" aria-labelledby="compartir-titulo">
      <h2 id="compartir-titulo" className="h6 d-flex align-items-center gap-2 mb-2"><Share2 size={16} aria-hidden="true" /> Compartir mi ubicación</h2>
      <p className="text-muted small">Solo el contacto que reciba el enlace podrá ver tu posición mientras lo permitas.</p>
      {error && <div className="alert alert-danger p-2 small" role="alert">{error}</div>}
      {contacts.map(c => {
        const s = shares.find(x => x.contact.id === c.id);
        return (
          <div key={c.id} className="border-bottom py-2 small">
            <div className="d-flex justify-content-between align-items-center gap-2">
              <strong>{c.name}</strong>
              {s ? <button type="button" className="btn-custom btn-custom-secondary btn-custom-sm" onClick={() => detener(s.id)}>Detener compartir ubicación</button>
                 : <button type="button" className="btn-custom btn-custom-ghost-dark btn-custom-sm" onClick={() => shareLocation(c)}>Compartir mi ubicación</button>}
            </div>
            {s && (
              <div className="mt-2 d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => copiar(s)}>Copiar enlace</button>
                <a className="btn btn-outline-secondary btn-sm" href={whatsapp(s)} target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
