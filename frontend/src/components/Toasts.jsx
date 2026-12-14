import React from 'react';
import { X } from 'lucide-react';

// Avisos no intrusivos; aria-live para que los lectores de pantalla los anuncien
export default function Toasts({ items, onClose }) {
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {items.map(t => (
        <div key={t.id} className={`toast-item toast-${t.kind}`}>
          <span>{t.text}</span>
          <button type="button" className="toast-close" aria-label="Cerrar aviso" onClick={() => onClose(t.id)}><X size={16} /></button>
        </div>
      ))}
    </div>
  );
}
