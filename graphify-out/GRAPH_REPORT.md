# Graph Report - rutasinseguras  (2026-12-14)

## Corpus Check
- 71 files · ~66,599 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 12 file(s) not represented in the graph (top: (none) 6, .example 2, .zip 2)

## Summary
- 629 nodes · 1048 edges · 28 communities (24 shown, 4 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `48621b5e`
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
- db
- Práctica Final — Rutas Inseguras
- environment
- package.json
- .oxlintrc.json
- React + Vite
- pruebas_api.mjs
- 3. Pruebas de API (automatizadas): detalle
- store.js
- checker_matriz.mjs
- Detalle por requisito
- Documentación de Modelado de Procesos de Negocio (BPM / BPMN 2.0)
- colsRI
- read
- http
- contraste
- hace
- walk

## God Nodes (most connected - your core abstractions)
1. `Detalle por requisito` - 33 edges
2. `getApiUrl()` - 30 edges
3. `react` - 25 edges
4. `App()` - 18 edges
5. `Detalle Técnico de Tablas` - 17 edges
6. `Licitación de Requerimientos` - 17 edges
7. `environment` - 15 edges
8. `lucide-react` - 15 edges
9. `store` - 14 edges
10. `express` - 13 edges

## Surprising Connections (you probably didn't know these)
- `🐞 Error encontrado y corregido` --references--> `getApiUrl()`  [INFERRED]
  documentacion/PRUEBAS_FUNCIONAMIENTO.md → frontend/src/config/apiConfig.js
- `createStore()` --calls--> `haversine()`  [EXTRACTED]
  backend/store.js → backend/lib/geo.js
- `isOwnApi()` --calls--> `getApiUrl()`  [EXTRACTED]
  frontend/src/config/axiosSetup.js → frontend/src/config/apiConfig.js
- `nivelDeZona()` --calls--> `haversine()`  [EXTRACTED]
  backend/jobs.js → backend/lib/geo.js
- `recalcularZonas()` --calls--> `getSettings()`  [EXTRACTED]
  backend/jobs.js → backend/lib/config.js

## Import Cycles
- None detected.

## Communities (28 total, 4 thin omitted)

### Community 0 - "App.jsx"
Cohesion: 0.11
Nodes (38): App(), RequireRole(), ROLE_ACCESS, AdminDashboard(), AdminSystemPanel(), AlertSettings(), AnalystDashboard(), ForgotPassword() (+30 more)

### Community 1 - "Documento de Historias de Usuario - Proyecto "Rutas Inseguras""
Cohesion: 0.05
Nodes (43): 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, ⚠️ Casos Borde:, ⚠️ Casos Borde: (+35 more)

### Community 2 - "server.js"
Cohesion: 0.05
Nodes (72): iniciarTareas(), NIVEL, nivelDeZona(), RANGO, recalcularZonas(), clearAuthCookie(), COOKIE_NAME, COOKIE_OPTS() (+64 more)

### Community 3 - "frontend/package.json"
Cohesion: 0.08
Nodes (30): dependencies, axios@^1.18.1, bootstrap@^5.3.8, lucide-react@^1.21.0, react@^19.2.7, react-dom@^19.2.7, react-router-dom@^7.18.0, devDependencies (+22 more)

### Community 4 - "algoritmo_rutas_inseguras.py"
Cohesion: 0.12
Nodes (11): analizar_seguridad_trayecto(), calcular_distancia_haversine(), calcular_ruta_optima(), compartir_ubicacion_emergencia(), ContactoConfianza, evaluar_riesgo_punto(), Incidente, obtener_multiplicador_trafico() (+3 more)

### Community 5 - "backend/package.json"
Cohesion: 0.09
Nodes (27): enviarCorreo(), dependencies, axios@^1.7.9, bcryptjs@^2.4.3, cors@^2.8.5, dotenv@^16.4.5, helmet@^9.0.0, jsonwebtoken@^9.0.2 (+19 more)

### Community 6 - "Licitación de Requerimientos"
Cohesion: 0.09
Nodes (22): 10. Pruebas mínimas requeridas, 11. Criterios de evaluación de propuestas, 12. Contenido obligatorio de la propuesta, 13. Condiciones de garantía y soporte, 14. Trazabilidad documental, 15. Exclusiones iniciales, 1. Antecedentes y necesidad, 2. Objetivos de la contratación (+14 more)

### Community 7 - "Detalle Técnico de Tablas"
Cohesion: 0.10
Nodes (20): 10. Tabla: `alertas` (RI-10), 11. Tabla: `preferencias_alertas` (RI-11), 12. Tabla: `contactos_confianza` (RI-12), 13. Tabla: `ubicaciones_compartidas` (RI-13), 14. Tabla: `moderacion_reportes` (RI-14), 15. Tabla: `auditoria` (RI-15 / RNF-11), 16. Tabla: `estadisticas` (RI-16), 1. Tabla: `roles` (RI-01) (+12 more)

### Community 8 - "4. Detalle Técnico y Diagramas BPMN por Módulo"
Cohesion: 0.12
Nodes (17): 4.1 BPM-01: Gestión de Usuarios, Autenticación y Red de Confianza, 4.2 BPM-02: Cálculo y Recomendación de Rutas Seguras con Tráfico Dinámico, 4.3 BPM-03: Reporte Ciudadano de Incidentes de Inseguridad, 4.4 BPM-04: Moderación, Verificación y Catalogación de Zonas de Riesgo, 4.5 BPM-05: Monitoreo GPS y Motor de Alertas Preventivas en Tiempo Real, 4.6 BPM-06: Transmisión de Ubicación de Emergencia / SOS a Contactos de Confianza, 4. Detalle Técnico y Diagramas BPMN por Módulo, Descripción del Flujo (+9 more)

### Community 9 - "db"
Cohesion: 0.07
Nodes (31): command, environment, healthcheck, image, ports, restart, volumes, MYSQL_DATABASE (+23 more)

### Community 10 - "Práctica Final — Rutas Inseguras"
Cohesion: 0.12
Nodes (17): 🛠️ Arquitectura y Tecnologías, 🔑 Credenciales de Prueba por Rol, 📌 Descripción del Proyecto, 🐳 Docker, 📜 Documentación del Proyecto, 📡 Endpoints de la API REST (`backend/server.js`), 👥 Esquema de Seguridad y Roles (RBAC), 📁 Estructura del Repositorio (+9 more)

### Community 11 - "environment"
Cohesion: 0.09
Nodes (22): build, depends_on, environment, ports, restart, condition, db, COOKIE_SECURE (+14 more)

### Community 12 - "package.json"
Cohesion: 0.17
Nodes (12): dependencies, concurrently@^8.2.2, name, private, scripts, dev, dev:backend, dev:frontend (+4 more)

### Community 13 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 14 - "React + Vite"
Cohesion: 0.50
Nodes (3): Expanding the Oxlint configuration, React Compiler, React + Vite

### Community 16 - "pruebas_api.mjs"
Cohesion: 0.14
Nodes (10): args, BASE, http(), login(), partes, payloadFalso, RATE, resultados (+2 more)

### Community 17 - "3. Pruebas de API (automatizadas): detalle"
Cohesion: 0.12
Nodes (16): 1. Disponibilidad y frontend (10/10), 1. Resumen, 2. Autenticación y registro (MariaDB) (15/15), 2. Cómo ejecutarlas, 3. Control de acceso por rol (RBAC) (19/19), 3. Pruebas de API (automatizadas): detalle, 4. Incidentes y moderación (14/14), 4. Interfaz web y base de datos (manuales) (+8 more)

### Community 18 - "store.js"
Cohesion: 0.19
Nodes (8): CORE_ROLES, createStore(), iso(), mapIncident(), mapUser(), NoDatabaseError, statusFromDb(), ZONE_COLORS

### Community 19 - "checker_matriz.mjs"
Cohesion: 0.05
Nodes (27): args, BACKEND_FILES, BASE, cf, CFG, checksOk, checksTot, cn (+19 more)

### Community 20 - "Detalle por requisito"
Cohesion: 0.05
Nodes (37): Cómo ejecutarlo, Detalle por requisito, Resumen, ✅ RF-01 — Registro, inicio de sesión, recuperación de contraseña y cierre de sesión, ✅ RF-02 — Actualizar información personal y preferencias del usuario, ✅ RF-03 — Obtener y mostrar la ubicación actual del usuario en tiempo real, ✅ RF-04 — Analizar las rutas disponibles y recomendar la de menor riesgo, ✅ RF-05 — Ofrecer rutas alternativas seguras (+29 more)

### Community 21 - "Documentación de Modelado de Procesos de Negocio (BPM / BPMN 2.0)"
Cohesion: 0.06
Nodes (27): 1.1 Objetivo del Documento, 1.2 Contexto del Proyecto, 1. Introducción y Alcance, 1. KPI-01: Tiempo Promedio de Respuesta en Cálculo de Rutas ($KPI_1$), 2. KPI-02: Tasa de Adopción de Rutas Alternativas Preventivas ($KPI_2$), 2. Matriz de Actores y Roles (Swimlanes), 3.5 DIAGRAMA BPMN GLOBAL DEL SISTEMA (MACROPROCESO END-TO-END CON SWIMLANES), 3. Catálogo General de Procesos de Negocio (+19 more)

### Community 22 - "colsRI"
Cohesion: 0.40
Nodes (5): C(), colsRI(), has(), ok(), usaTabla()

### Community 23 - "read"
Cohesion: 0.67
Nodes (3): BACKEND, FRONT, read()

### Community 24 - "http"
Cohesion: 0.67
Nodes (3): crearIncidente(), http(), prepararSesiones()

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `🧪 Pruebas de funcionamiento` connect `3. Pruebas de API (automatizadas): detalle` to `Documentación de Modelado de Procesos de Negocio (BPM / BPMN 2.0)`?**
  _High betweenness centrality (0.219) - this node is a cross-community bridge._
- **Should `App.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10583446404341927 - nodes in this community are weakly interconnected._
- **Why does `getApiUrl()` connect `App.jsx` to `3. Pruebas de API (automatizadas): detalle`?**
  _High betweenness centrality (0.212) - this node is a cross-community bridge._
- **Should `Documento de Historias de Usuario - Proyecto "Rutas Inseguras"` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._
- **Why does `🐞 Error encontrado y corregido` connect `3. Pruebas de API (automatizadas): detalle` to `App.jsx`?**
  _High betweenness centrality (0.209) - this node is a cross-community bridge._
- **Should `server.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05387397677517609 - nodes in this community are weakly interconnected._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08064516129032258 - nodes in this community are weakly interconnected._