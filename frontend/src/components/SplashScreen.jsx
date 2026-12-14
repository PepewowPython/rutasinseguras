import React, { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

export default function SplashScreen() {
  const [visible, setVisible] = useState(true);
  const { language } = useLanguage();

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
    }, 2400); // sendero 1.2s + eslogan

    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="splash-container">
      <img 
        src="/logos/icono_negativo_animado.svg"
        alt="Rutas Inseguras Logo" 
        className="splash-logo"
      />
      <div className="splash-slogan">
        {language === 'en' ? 'Move with information' : 'Movilízate con información'}
      </div>
    </div>
  );
}
