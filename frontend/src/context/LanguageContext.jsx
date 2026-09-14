import React, { createContext, useContext, useState } from 'react';

const translations = {
  es: {
    language: 'English',
    map: 'Mapa',
    moderation: 'Moderación',
    analytics: 'Analítica',
    admin: 'Admin',
    searchPlaceholder: 'Buscar incidentes por tipo, zona o descripción...',
    report: 'Reportar Inseguridad',
    reportMode: 'Haz clic en el Mapa...',
    login: 'Iniciar Sesión',
    logout: 'Cerrar Sesión',
    profile: 'Perfil',
    access: 'Acceso',
    routes: 'Rutas',
    incidents: 'Incidentes',
    safeRoute: 'Calcular Ruta Segura',
    origin: 'Origen',
    destination: 'Destino',
    searchRoute: 'Buscar Ruta',
    clear: 'Limpiar',
    suggestedSearches: 'Búsquedas sugeridas (Medellín):',
    routeAnalysis: 'Análisis de Ruta',
    reportIncident: 'Reportar Incidente de Riesgo',
    reportTitle: 'Título del Reporte *',
    incidentType: 'Tipo de Incidente *',
    description: 'Descripción / Detalles',
    reportedBy: 'Reportado Por',
    sendReport: 'Enviar Reporte',
    cancel: 'Cancelar',
    searchResults: 'Resultados de búsqueda',
    searching: 'Buscando incidentes...',
    noIncidents: 'No hay incidentes registrados',
    backToMap: 'Volver al Mapa',
    reportedIncidents: 'Incidentes Reportados',
    footer: 'Rutas Inseguras · Movilízate con información',
    switchLanguage: 'Switch to English'
  },
  en: {
    language: 'Español',
    map: 'Map',
    moderation: 'Moderation',
    analytics: 'Analytics',
    admin: 'Admin',
    searchPlaceholder: 'Search incidents by type, area, or description...',
    report: 'Report Unsafe Route',
    reportMode: 'Click on the Map...',
    login: 'Sign In',
    logout: 'Sign Out',
    profile: 'Profile',
    access: 'Access',
    routes: 'Routes',
    incidents: 'Incidents',
    safeRoute: 'Calculate Safe Route',
    origin: 'Origin',
    destination: 'Destination',
    searchRoute: 'Find Route',
    clear: 'Clear',
    suggestedSearches: 'Suggested searches (Medellin):',
    routeAnalysis: 'Route Analysis',
    reportIncident: 'Report a Risk Incident',
    reportTitle: 'Report Title *',
    incidentType: 'Incident Type *',
    description: 'Description / Details',
    reportedBy: 'Reported By',
    sendReport: 'Submit Report',
    cancel: 'Cancel',
    searchResults: 'Search Results',
    searching: 'Searching incidents...',
    noIncidents: 'No incidents registered',
    backToMap: 'Back to Map',
    reportedIncidents: 'Reported Incidents',
    footer: 'Unsafe Routes · Move with information',
    switchLanguage: 'Cambiar a español'
  }
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'es');

  const toggleLanguage = () => {
    const nextLanguage = language === 'es' ? 'en' : 'es';
    setLanguage(nextLanguage);
    localStorage.setItem('language', nextLanguage);
  };

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, t: translations[language] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}