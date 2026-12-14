import React, { useState } from 'react';
import { LocateFixed, LocateOff } from 'lucide-react';

// Consentimiento expreso antes de usar la ubicación (RN-03)
export default function GeoControl({ geo }) {
  const [asking, setAsking] = useState(false);

  if (geo.consent) {
    return (
      <div className="bg-white p-3 rounded shadow-sm mb-3 geo-card">
        <div className="d-flex align-items-center justify-content-between gap-2">
          <span className="small"><LocateFixed size={16} className="me-1" aria-hidden="true" />
            {geo.userLocation ? 'Tu ubicación actual se muestra en el mapa' : 'Buscando tu ubicación actual…'}
          </span>
          <button type="button" className="btn-custom btn-custom-secondary btn-custom-sm" onClick={geo.stop}>
            <LocateOff size={14} aria-hidden="true" /> Desactivar
          </button>
        </div>
        {geo.error && <p className="text-danger small mt-2 mb-0" role="alert">{geo.error}</p>}
      </div>
    );
  }

  return (
    <div className="bg-white p-3 rounded shadow-sm mb-3 geo-card">
      {!asking ? (
        <button type="button" className="btn-custom btn-custom-ghost-dark w-100" onClick={() => setAsking(true)}>
          <LocateFixed size={16} aria-hidden="true" /> Usar mi ubicación actual
        </button>
      ) : (
        <div role="group" aria-labelledby="geo-consent-title">
          <h2 id="geo-consent-title" className="h6">Autorización de ubicación</h2>
          <p className="small text-muted">
            Al continuar autorizas que Rutas Inseguras use tu ubicación actual, en tiempo real, para mostrarla en el mapa,
            avisarte cuando te acerques a una zona de riesgo alto y, si lo decides, compartirla con tus contactos de confianza.
            Puedes desactivarla cuando quieras. Si tienes sesión iniciada, se guarda tu última posición por 7 días.
          </p>
          <div className="d-flex gap-2">
            <button type="button" className="btn-custom btn-custom-primary btn-custom-sm flex-grow-1" onClick={() => { setAsking(false); geo.start(); }}>Autorizo</button>
            <button type="button" className="btn-custom btn-custom-secondary btn-custom-sm" onClick={() => setAsking(false)}>Ahora no</button>
          </div>
        </div>
      )}
      {geo.error && <p className="text-danger small mt-2 mb-0" role="alert">{geo.error}</p>}
    </div>
  );
}
