# Graph Report - rutasinseguras  (2026-12-13)

## Corpus Check
- 34 files · ~39,274 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .zip 2, .example 1)

## Summary
- 336 nodes · 472 edges · 16 communities (15 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 2 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e8eb6fca`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.jsx
- Documento de Historias de Usuario - Proyecto "Rutas Inseguras"
- server.js
- frontend/package.json
- algoritmo_rutas_inseguras.py
- backend/package.json
- Licitación de Requerimientos
- Detalle Técnico de Tablas
- 4. Detalle Técnico y Diagramas BPMN por Módulo
- Documentación de Modelado de Procesos de Negocio (BPM / BPMN 2.0)
- Práctica Final — Rutas Inseguras
- Diccionario de Base de Datos — Proyecto "Rutas Inseguras"
- package.json
- .oxlintrc.json
- React + Vite

## God Nodes (most connected - your core abstractions)
1. `Detalle Técnico de Tablas` - 17 edges
2. `Licitación de Requerimientos` - 17 edges
3. `react` - 15 edges
4. `App()` - 15 edges
5. `useLanguage()` - 13 edges
6. `getApiUrl()` - 11 edges
7. `lucide-react` - 10 edges
8. `Práctica Final — Rutas Inseguras` - 10 edges
9. `react-router-dom` - 8 edges
10. `Documentación de Modelado de Procesos de Negocio (BPM / BPMN 2.0)` - 8 edges

## Surprising Connections (you probably didn't know these)
- `isOwnApi()` --calls--> `getApiUrl()`  [EXTRACTED]
  frontend/src/config/axiosSetup.js → frontend/src/config/apiConfig.js
- `App()` --calls--> `AdminDashboard()`  [EXTRACTED]
  frontend/src/App.jsx → frontend/src/components/AdminDashboard.jsx
- `App()` --calls--> `AnalystDashboard()`  [EXTRACTED]
  frontend/src/App.jsx → frontend/src/components/AnalystDashboard.jsx
- `App()` --calls--> `IncidentForm()`  [EXTRACTED]
  frontend/src/App.jsx → frontend/src/components/IncidentForm.jsx
- `App()` --calls--> `LanguageFooter()`  [EXTRACTED]
  frontend/src/App.jsx → frontend/src/components/LanguageFooter.jsx

## Import Cycles
- None detected.

## Communities (16 total, 1 thin omitted)

### Community 0 - "App.jsx"
Cohesion: 0.14
Nodes (26): App(), RequireRole(), ROLE_ACCESS, AdminDashboard(), AnalystDashboard(), IncidentForm(), LanguageFooter(), escapeHtml() (+18 more)

### Community 1 - "Documento de Historias de Usuario - Proyecto "Rutas Inseguras""
Cohesion: 0.05
Nodes (43): 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, ⚠️ Casos Borde:, ⚠️ Casos Borde: (+35 more)

### Community 2 - "server.js"
Cohesion: 0.06
Nodes (23): analyzeRoute(), app, AUTHOR, calculateSecurityRisk(), clientDistPath, DB_CONFIG, DB_PATH, __dirname (+15 more)

### Community 3 - "frontend/package.json"
Cohesion: 0.08
Nodes (30): dependencies, axios@^1.18.1, bootstrap@^5.3.8, lucide-react@^1.21.0, react@^19.2.7, react-dom@^19.2.7, react-router-dom@^7.18.0, devDependencies (+22 more)

### Community 4 - "algoritmo_rutas_inseguras.py"
Cohesion: 0.12
Nodes (11): analizar_seguridad_trayecto(), calcular_distancia_haversine(), calcular_ruta_optima(), compartir_ubicacion_emergencia(), ContactoConfianza, evaluar_riesgo_punto(), Incidente, obtener_multiplicador_trafico() (+3 more)

### Community 5 - "backend/package.json"
Cohesion: 0.11
Nodes (24): dependencies, axios@^1.7.9, bcryptjs@^2.4.3, cors@^2.8.5, dotenv@^16.4.5, express@^4.19.2, jsonwebtoken@^9.0.2, morgan@^1.10.0 (+16 more)

### Community 6 - "Licitación de Requerimientos"
Cohesion: 0.09
Nodes (22): 10. Pruebas mínimas requeridas, 11. Criterios de evaluación de propuestas, 12. Contenido obligatorio de la propuesta, 13. Condiciones de garantía y soporte, 14. Trazabilidad documental, 15. Exclusiones iniciales, 1. Antecedentes y necesidad, 2. Objetivos de la contratación (+14 more)

### Community 7 - "Detalle Técnico de Tablas"
Cohesion: 0.12
Nodes (17): 10. Tabla: `alertas` (RI-10), 11. Tabla: `preferencias_alertas` (RI-11), 12. Tabla: `contactos_confianza` (RI-12), 13. Tabla: `ubicaciones_compartidas` (RI-13), 14. Tabla: `moderacion_reportes` (RI-14), 15. Tabla: `auditoria` (RI-15 / RNF-11), 16. Tabla: `estadisticas` (RI-16), 1. Tabla: `roles` (RI-01) (+9 more)

### Community 8 - "4. Detalle Técnico y Diagramas BPMN por Módulo"
Cohesion: 0.12
Nodes (17): 4.1 BPM-01: Gestión de Usuarios, Autenticación y Red de Confianza, 4.2 BPM-02: Cálculo y Recomendación de Rutas Seguras con Tráfico Dinámico, 4.3 BPM-03: Reporte Ciudadano de Incidentes de Inseguridad, 4.4 BPM-04: Moderación, Verificación y Catalogación de Zonas de Riesgo, 4.5 BPM-05: Monitoreo GPS y Motor de Alertas Preventivas en Tiempo Real, 4.6 BPM-06: Transmisión de Ubicación de Emergencia / SOS a Contactos de Confianza, 4. Detalle Técnico y Diagramas BPMN por Módulo, Descripción del Flujo (+9 more)

### Community 9 - "Documentación de Modelado de Procesos de Negocio (BPM / BPMN 2.0)"
Cohesion: 0.12
Nodes (16): 1.1 Objetivo del Documento, 1.2 Contexto del Proyecto, 1. Introducción y Alcance, 1. KPI-01: Tiempo Promedio de Respuesta en Cálculo de Rutas ($KPI_1$), 2. KPI-02: Tasa de Adopción de Rutas Alternativas Preventivas ($KPI_2$), 2. Matriz de Actores y Roles (Swimlanes), 3.5 DIAGRAMA BPMN GLOBAL DEL SISTEMA (MACROPROCESO END-TO-END CON SWIMLANES), 3. Catálogo General de Procesos de Negocio (+8 more)

### Community 10 - "Práctica Final — Rutas Inseguras"
Cohesion: 0.12
Nodes (16): 🛠️ Arquitectura y Tecnologías, 🔑 Credenciales de Prueba por Rol, 📌 Descripción del Proyecto, 📜 Documentación del Proyecto, 📡 Endpoints de la API REST (`backend/server.js`), 👥 Esquema de Seguridad y Roles (RBAC), 📁 Estructura del Repositorio, 🤝 Flujo de Trabajo y Colaboración (+8 more)

### Community 11 - "Diccionario de Base de Datos — Proyecto "Rutas Inseguras""
Cohesion: 0.17
Nodes (7): Diagrama de Relaciones Entidad-Relación (Visión General), Diccionario de Base de Datos — Proyecto "Rutas Inseguras", Índice de Tablas, Mapa de Navegacion, Navegacion interna del mapa, Plataforma "Rutas Inseguras", Rutas de la aplicacion

### Community 12 - "package.json"
Cohesion: 0.17
Nodes (12): dependencies, concurrently@^8.2.2, name, private, scripts, dev, dev:backend, dev:frontend (+4 more)

### Community 13 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 14 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the Oxlint configuration, React Compiler, React + Vite

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Documento de Historias de Usuario - Proyecto "Rutas Inseguras"` connect `Documento de Historias de Usuario - Proyecto "Rutas Inseguras"` to `Diccionario de Base de Datos — Proyecto "Rutas Inseguras"`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **Should `App.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13953488372093023 - nodes in this community are weakly interconnected._
- **Why does `Documentación de Modelado de Procesos de Negocio (BPM / BPMN 2.0)` connect `Documentación de Modelado de Procesos de Negocio (BPM / BPMN 2.0)` to `4. Detalle Técnico y Diagramas BPMN por Módulo`, `Diccionario de Base de Datos — Proyecto "Rutas Inseguras"`?**
  _High betweenness centrality (0.069) - this node is a cross-community bridge._
- **Should `Documento de Historias de Usuario - Proyecto "Rutas Inseguras"` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._
- **Why does `Licitación de Requerimientos` connect `Licitación de Requerimientos` to `Diccionario de Base de Datos — Proyecto "Rutas Inseguras"`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `server.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05897435897435897 - nodes in this community are weakly interconnected._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08064516129032258 - nodes in this community are weakly interconnected._