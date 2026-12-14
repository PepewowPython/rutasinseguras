# Graph Report - rutasinseguras  (2026-12-14)

## Corpus Check
- 40 files · ~45,830 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 5, .example 2, .zip 2)

## Summary
- 427 nodes · 573 edges · 21 communities (19 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0e908b43`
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
- mariadb
- Práctica Final — Rutas Inseguras
- environment
- package.json
- .oxlintrc.json
- React + Vite
- pruebas_api.mjs
- 3. Pruebas de API (automatizadas): detalle
- store.js
- loadUserFromToken
- analyzeRoute

## God Nodes (most connected - your core abstractions)
1. `Detalle Técnico de Tablas` - 17 edges
2. `Licitación de Requerimientos` - 17 edges
3. `react` - 15 edges
4. `App()` - 15 edges
5. `getApiUrl()` - 14 edges
6. `useLanguage()` - 13 edges
7. `Práctica Final — Rutas Inseguras` - 11 edges
8. `environment` - 10 edges
9. `lucide-react` - 10 edges
10. `react-router-dom` - 8 edges

## Surprising Connections (you probably didn't know these)
- `🐞 Error encontrado y corregido` --references--> `getApiUrl()`  [INFERRED]
  documentacion/PRUEBAS_FUNCIONAMIENTO.md → frontend/src/config/apiConfig.js
- `isOwnApi()` --calls--> `getApiUrl()`  [EXTRACTED]
  frontend/src/config/axiosSetup.js → frontend/src/config/apiConfig.js
- `mapUserRow()` --calls--> `statusFromDb()`  [EXTRACTED]
  backend/server.js → backend/store.js
- `App()` --calls--> `AdminDashboard()`  [EXTRACTED]
  frontend/src/App.jsx → frontend/src/components/AdminDashboard.jsx
- `App()` --calls--> `AnalystDashboard()`  [EXTRACTED]
  frontend/src/App.jsx → frontend/src/components/AnalystDashboard.jsx

## Import Cycles
- None detected.

## Communities (21 total, 2 thin omitted)

### Community 0 - "App.jsx"
Cohesion: 0.14
Nodes (26): App(), RequireRole(), ROLE_ACCESS, AdminDashboard(), AnalystDashboard(), IncidentForm(), LanguageFooter(), escapeHtml() (+18 more)

### Community 1 - "Documento de Historias de Usuario - Proyecto "Rutas Inseguras""
Cohesion: 0.05
Nodes (43): 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, 🔔 Alertas y Notificaciones del Sistema:, ⚠️ Casos Borde:, ⚠️ Casos Borde: (+35 more)

### Community 2 - "server.js"
Cohesion: 0.06
Nodes (15): app, AUTHOR, clientDistPath, DB_CONFIG, DB_PATH, __dirname, __filename, intentos (+7 more)

### Community 3 - "frontend/package.json"
Cohesion: 0.08
Nodes (30): dependencies, axios@^1.18.1, bootstrap@^5.3.8, lucide-react@^1.21.0, react@^19.2.7, react-dom@^19.2.7, react-router-dom@^7.18.0, devDependencies (+22 more)

### Community 4 - "algoritmo_rutas_inseguras.py"
Cohesion: 0.12
Nodes (11): analizar_seguridad_trayecto(), calcular_distancia_haversine(), calcular_ruta_optima(), compartir_ubicacion_emergencia(), ContactoConfianza, evaluar_riesgo_punto(), Incidente, obtener_multiplicador_trafico() (+3 more)

### Community 5 - "backend/package.json"
Cohesion: 0.10
Nodes (26): dependencies, axios@^1.7.9, bcryptjs@^2.4.3, cors@^2.8.5, dotenv@^16.4.5, express@^4.19.2, helmet@^9.0.0, jsonwebtoken@^9.0.2 (+18 more)

### Community 6 - "Licitación de Requerimientos"
Cohesion: 0.05
Nodes (33): 🔑 Credenciales de MariaDB (uso local / pruebas), 🐳 Despliegue con Docker, ⚠️ Notas, Puesta en marcha, Requisitos, 👤 Usuarios de prueba de la aplicación (datos semilla en MariaDB), ⚙️ Variables de entorno (`.env`), 10. Pruebas mínimas requeridas (+25 more)

### Community 7 - "Detalle Técnico de Tablas"
Cohesion: 0.10
Nodes (20): 10. Tabla: `alertas` (RI-10), 11. Tabla: `preferencias_alertas` (RI-11), 12. Tabla: `contactos_confianza` (RI-12), 13. Tabla: `ubicaciones_compartidas` (RI-13), 14. Tabla: `moderacion_reportes` (RI-14), 15. Tabla: `auditoria` (RI-15 / RNF-11), 16. Tabla: `estadisticas` (RI-16), 1. Tabla: `roles` (RI-01) (+12 more)

### Community 8 - "4. Detalle Técnico y Diagramas BPMN por Módulo"
Cohesion: 0.06
Nodes (33): 1.1 Objetivo del Documento, 1.2 Contexto del Proyecto, 1. Introducción y Alcance, 1. KPI-01: Tiempo Promedio de Respuesta en Cálculo de Rutas ($KPI_1$), 2. KPI-02: Tasa de Adopción de Rutas Alternativas Preventivas ($KPI_2$), 2. Matriz de Actores y Roles (Swimlanes), 3.5 DIAGRAMA BPMN GLOBAL DEL SISTEMA (MACROPROCESO END-TO-END CON SWIMLANES), 3. Catálogo General de Procesos de Negocio (+25 more)

### Community 9 - "mariadb"
Cohesion: 0.11
Nodes (18): MARIADB_DATABASE, MARIADB_PASSWORD, MARIADB_ROOT_PASSWORD, MARIADB_USER, interval, retries, test, timeout (+10 more)

### Community 10 - "Práctica Final — Rutas Inseguras"
Cohesion: 0.12
Nodes (17): 🛠️ Arquitectura y Tecnologías, 🔑 Credenciales de Prueba por Rol, 📌 Descripción del Proyecto, 🐳 Docker, 📜 Documentación del Proyecto, 📡 Endpoints de la API REST (`backend/server.js`), 👥 Esquema de Seguridad y Roles (RBAC), 📁 Estructura del Repositorio (+9 more)

### Community 11 - "environment"
Cohesion: 0.11
Nodes (18): build, depends_on, environment, ports, restart, volumes, mariadb, CORS_ORIGIN (+10 more)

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
Cohesion: 0.14
Nodes (14): 1. Disponibilidad y frontend (10/10), 1. Resumen, 2. Autenticación y registro (MariaDB) (15/15), 2. Cómo ejecutarlas, 3. Control de acceso por rol (RBAC) (19/19), 3. Pruebas de API (automatizadas): detalle, 4. Incidentes y moderación (14/14), 4. Interfaz web y base de datos (manuales) (+6 more)

### Community 18 - "store.js"
Cohesion: 0.20
Nodes (6): mapUserRow(), createStore(), mapUser(), ROLE_NAMES, statusFromDb(), ZONE_COLORS

### Community 19 - "loadUserFromToken"
Cohesion: 0.29
Nodes (7): findUserByIdMaria(), loadUserFromToken(), optionalAuth(), readCookie(), readDB(), requireAuth(), resolveUser()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `🧪 Pruebas de funcionamiento` connect `3. Pruebas de API (automatizadas): detalle` to `Licitación de Requerimientos`?**
  _High betweenness centrality (0.307) - this node is a cross-community bridge._
- **Should `App.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1427061310782241 - nodes in this community are weakly interconnected._
- **Why does `getApiUrl()` connect `App.jsx` to `3. Pruebas de API (automatizadas): detalle`?**
  _High betweenness centrality (0.288) - this node is a cross-community bridge._
- **Should `Documento de Historias de Usuario - Proyecto "Rutas Inseguras"` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._
- **Should `server.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06060606060606061 - nodes in this community are weakly interconnected._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08064516129032258 - nodes in this community are weakly interconnected._
- **Should `algoritmo_rutas_inseguras.py` be split into smaller, more focused modules?**
  _Cohesion score 0.1168091168091168 - nodes in this community are weakly interconnected._