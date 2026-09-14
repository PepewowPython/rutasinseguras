import React from 'react';
import { Languages } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function LanguageFooter() {
  const { language, toggleLanguage, t } = useLanguage();

  return (
    <footer className="language-footer">
      <span>{t.footer}</span>
      <button type="button" onClick={toggleLanguage} className="language-toggle" aria-label={t.switchLanguage}>
        <Languages size={15} />
        {t.language}
      </button>
      <span className="language-code">{language.toUpperCase()}</span>
    </footer>
  );
}