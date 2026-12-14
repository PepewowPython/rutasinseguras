# Práctica Final — Rutas Inseguras
> **Plataforma de Movilidad Segura y Prevención Ciudadana en Medellín**

---

## 📌 Descripción del Proyecto

**Rutas Inseguras** es una plataforma web integral diseñada para la prevención del delito, la movilidad inteligente y la gestión colaborativa de la seguridad urbana en Medellín. 

Combina un mapa interactivo geolocalizado en tiempo real, un motor de cálculo de rutas seguras basado en **OSRM** que ajusta trayectos según franjas horarias y proximidad a incidentes delictivos, un sistema de denuncias comunitarias con moderación auditada, y un centro de inteligencia analítica para autoridades y analistas de seguridad.

---

## 🛠️ Arquitectura y Tecnologías

El proyecto está estructurado en una arquitectura cliente-servidor desacoplada:

- **Frontend**: React 19, Vite 8, React Router 7, Leaflet.js (Mapas interactivos), Lucide React (Iconografía) y CSS nativo con diseño dinámico.
- **Backend**: Node.js, Express, BcryptJS (Cifrado de contraseñas), JSON Web Token (JWT para autenticación) y CORS.
- **Base de Datos**: 
  - **Entorno de desarrollo/demo**: Backend con almacenamiento en `backend/db.json`.
  - **Entorno relacional de producción**: MariaDB 10.4+ / MySQL 8.0+ en 3FN (`database/rutas_inseguras_mariadb.sql`).

---

## 📁 Estructura del Repositorio

```text
rutasinseguras/
├── README.md                                # Documentación principal del repositorio
├── package.json                             # Configuración del Monorepo (Scripts concurrentes)
├── index.js                                 # Punto de entrada / Pruebas sencillas
├── backend/                                 # API RESTful en Node.js + Express
│   ├── server.js                            # Servidor Express con endpoints auth, users, incidentes, etc.
│   ├── db.json                              # Base de datos JSON para desarrollo/demo
│   ├── package.json                         # Dependencias del servidor backend
│   └── .env.example                         # Variables de entorno de ejemplo
├── database/                                # Modelado relacional y scripts SQL
│   ├── DICCIONARIO_BASE_DE_DATOS.md         # Diccionario técnico de tablas y campos (3FN)
│   ├── Modelorelacional.png                 # Diagrama entidad-relación / modelo relacional
│   └── rutas_inseguras_mariadb.sql          # Script SQL MariaDB completo con datos semilla
├── documentacion/                           # Documentación formal y entregables del proyecto
│   ├── Matriz_Rutas_Seguras 5_09_2026.xlsx  # Matriz actualizada de requerimientos e indicadores
│   ├── INSTRUCCIONES_LANZAMIENTO.txt        # Guía detallada de despliegue y solución de problemas
│   ├── BPM_Proyecto_Rutas_Inseguras.md      # Especificación BPMN 2.0 y diagramas de procesos
│   ├── Licitacion_de_Requerimientos.md      # Pliego técnico y criterios de contratación
│   ├── Mapa_de_Navegacion.md                 # Mapa de navegación de vistas, roles y flujos
│   ├── Historias_de_Usuario_Rutas_Inseguras.md # Historias de usuario (HU) con validaciones y RN
│   ├── consultas_bd.txt                     # 500+ líneas de consultas SQL avanzadas y analíticas
│   ├── consultas_resumidas.txt              # Resumen ejecutivo de consultas MariaDB
│   ├── Estado del Arte “Rutas Inseguras”.docx
│   ├── Manual_Identidad_Visual_RutasInseguras.docx
│   └── SEMI-PRACTICA-FRONTEND.pdf
├── logos/                                   # Entregable del Manual de Identidad (10 variantes PNG + files.zip)
└── frontend/                                # Aplicación SPA en React 19 + Vite
    ├── src/
    │   ├── App.jsx                          # Componente raíz con enrutamiento, estado global y rutas protegidas por rol
    │   ├── config/
    │   │   ├── apiConfig.js                 # URL base de la API
    │   │   └── axiosSetup.js                # Interceptor: adjunta el JWT y cierra sesión ante un 401
    │   ├── context/LanguageContext.jsx      # Textos multilenguaje (ES/EN)
    │   ├── index.css                        # Tokens de diseño, estilos globales y utilidades
    │   └── components/                      # Componentes visuales y paneles por rol
    │       ├── AdminDashboard.jsx           # Panel de administración de usuarios y RBAC
    │       ├── AnalystDashboard.jsx         # Centro de analítica e inteligencia de seguridad
    │       ├── ModeratorDashboard.jsx       # Panel de moderación y auditoría de reportes
    │       ├── MapContainer.jsx             # Mapa Leaflet interactivo con trazado de rutas
    │       ├── Navbar.jsx                   # Barra de navegación con indicador de rol activo
    │       ├── SidebarPanel.jsx             # Panel lateral: rutas (origen/destino), cuenta y contactos SOS
    │       ├── IncidentForm.jsx             # Formulario emergente para reportar inseguridad
    │       └── SearchResults.jsx            # Filtro y lista de resultados de incidentes
    └── package.json                         # Dependencias del cliente web
```

---

## 👥 Esquema de Seguridad y Roles (RBAC)

La plataforma implementa control de acceso basado en roles (**RBAC**) con 4 niveles jerárquicos:

| Rol | Nivel | Descripción y Atribuciones en la Plataforma |
| :--- | :---: | :--- |
| **Administrador** | 3 | Acceso al `AdminDashboard`. Control total del sistema, gestión de usuarios, asignación/modificación de roles y suspensión de cuentas. |
| **Moderador** | 2 | Acceso al `ModeratorDashboard`. Evaluación, edición, aprobación o rechazo de reportes de incidentes comunitarios. |
| **Analista de Seguridad** | 2 | Acceso al `AnalystDashboard`. Visualización de métricas de peligrosidad, mapa de calor, análisis por horario y exportación CSV. |
| **Usuario Ciudadano** | 1 | Consulta de rutas seguras (OSRM), mapa interactivo, reporte georreferenciado de incidentes y red de contactos SOS. |

---

## 🚀 Guía de Instalación y Ejecución Local

### Requisitos Previos
- Node.js v18.0.0 o superior
- npm v9.0.0 o superior

### Paso 1: Clonar e instalar dependencias
```bash
git clone <URL_DEL_REPOSITORIO>
cd rutasinseguras
npm run install:all
```

### Paso 1.1: Variables de entorno del backend
Copia `backend/.env.example` a `backend/.env` y define un `JWT_SECRET` propio (mínimo 32 caracteres):
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
- Si no defines `JWT_SECRET`, en desarrollo el servidor genera uno temporal y **las sesiones se cierran cada vez que reinicias el backend**.
- Con `NODE_ENV=production` el servidor **no arranca** sin un `JWT_SECRET` válido.
- Si dejas vacías las variables `DB_*`, el backend usa `backend/db.json` (modo demo).

### Paso 2: Iniciar la Aplicación

#### Opción A (Recomendada - Servidores Simultáneos)
Ejecuta el siguiente comando en la raíz del proyecto para levantar Backend (puerto `5000`) y Frontend (puerto `5173`) de forma concurrente:
```bash
npm run dev
```

#### Opción B (Terminales Separadas)
- **Terminal 1 (Backend)**: `npm run server` (o `npm run dev:backend`)
- **Terminal 2 (Frontend)**: `npm run dev:frontend`

Abre tu navegador en **`http://localhost:5173/`**.

---

## 🔑 Credenciales de Prueba por Rol

> ⚠️ Cuentas solo para desarrollo/demo. No uses estas contraseñas en un despliegue real.

Para probar cada panel específico, puedes iniciar sesión con las siguientes cuentas de prueba preconfiguradas:

- 🟣 **Administrador**: `admin@rutasinseguras.com` / contraseña de cuenta admin
- 🟡 **Moderador**: `moderador@rutasinseguras.com` / contraseña de cuenta moderador
- 🔵 **Analista de Seguridad**: `analista@rutasinseguras.com` / contraseña de cuenta analista
- 🟢 **Usuario Ciudadano**: `jean@ejemplo.com` (contraseña semilla en `documentacion/CREDENCIALES_LOCALES.md`, local)

---

## 📡 Endpoints de la API REST (`backend/server.js`)

Las rutas protegidas exigen el encabezado `Authorization: Bearer <token>`. El rol se lee del usuario en la base de datos (no del cliente) y el **Administrador** tiene acceso a todo.

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Público | Registro de usuario ciudadano (devuelve JWT) |
| `POST` | `/api/auth/login` | Público | Inicio de sesión (devuelve JWT). Cuentas suspendidas reciben `403` |
| `GET` | `/api/auth/me` | Autenticado | Usuario de la sesión actual (rol real) |
| `POST` | `/api/auth/contacts` | Autenticado | Reemplaza la lista de contactos de confianza (máx. 20) |
| `GET` | `/api/incidents` | Público | Incidentes aprobados |
| `GET` | `/api/incidents?all=true` · `?status=pendiente\|rechazado` | Moderador / Analista | Todos los incidentes o filtrados por estado |
| `POST` | `/api/incidents` | Público (token opcional) | Nuevo reporte; **siempre** entra como `pendiente` |
| `GET` | `/api/zones` | Público | Zonas de riesgo |
| `POST` | `/api/routes` | Público | Ruta principal y alternativa (OSRM) con nivel de riesgo y tráfico |
| `GET` | `/api/moderator/incidents` | Moderador | Cola de moderación completa |
| `PATCH` | `/api/moderator/incidents/:id` | Moderador | Editar / aprobar / rechazar (`pendiente`, `aprobado`, `rechazado`) |
| `DELETE` | `/api/moderator/incidents/:id` | Moderador | Eliminar incidente |
| `GET` | `/api/admin/users` | Administrador | Lista de usuarios (sin contraseñas) |
| `PATCH` | `/api/admin/users/:id` | Administrador | Cambiar rol, estado (`activo`/`suspendido`), nombre o teléfono |
| `DELETE` | `/api/admin/users/:id` | Administrador | Eliminar usuario (no la propia cuenta) |
| `GET` | `/api/analytics/metrics` | Analista | Métricas consolidadas |
| `POST` | `/api/dev/test-user` | Solo desarrollo | Crea un usuario de prueba (deshabilitado en producción) |

> ℹ️ Con MariaDB configurada, el login y el registro usan MariaDB; el resto de módulos (incidentes, moderación, administración, contactos) todavía usan `db.json`.

---

## 🐳 Docker

```bash
cp .env.docker.example .env   # y define JWT_SECRET
docker compose up -d --build   # app en http://localhost:5000 + MariaDB
```
Credenciales de MariaDB, usuarios de prueba y detalles en [`documentacion/DOCKER.md`](documentacion/DOCKER.md).

---

## 📜 Documentación del Proyecto

Toda la documentación técnica se encuentra organizada en las carpetas `documentacion/` y `database/`:
- 📊 **Matriz de Requerimientos**: [`documentacion/Matriz_Rutas_Seguras 5_09_2026.xlsx`](documentacion/Matriz_Rutas_Seguras%205_09_2026.xlsx)
- 🗄️ **Diccionario de Base de Datos**: [`database/DICCIONARIO_BASE_DE_DATOS.md`](database/DICCIONARIO_BASE_DE_DATOS.md)
- 💾 **Script SQL MariaDB**: [`database/rutas_inseguras_mariadb.sql`](database/rutas_inseguras_mariadb.sql)
- 🔎 **Consultas SQL Avanzadas**: [`documentacion/consultas_bd.txt`](documentacion/consultas_bd.txt)
- 🔄 **Modelo de Procesos BPMN 2.0**: [`documentacion/BPM_Proyecto_Rutas_Inseguras.md`](documentacion/BPM_Proyecto_Rutas_Inseguras.md)
- 📋 **Historias de Usuario**: [`documentacion/Historias_de_Usuario_Rutas_Inseguras.md`](documentacion/Historias_de_Usuario_Rutas_Inseguras.md)
- 🧪 **Pruebas de funcionamiento**: [`documentacion/PRUEBAS_FUNCIONAMIENTO.md`](documentacion/PRUEBAS_FUNCIONAMIENTO.md) (script: `pruebas/pruebas_api.mjs`)
- 🐳 **Despliegue con Docker**: [`documentacion/DOCKER.md`](documentacion/DOCKER.md)
- 📋 **Guía de Lanzamiento**: [`documentacion/INSTRUCCIONES_LANZAMIENTO.txt`](documentacion/INSTRUCCIONES_LANZAMIENTO.txt)

---

## 🤝 Flujo de Trabajo y Colaboración

1. Haz `git pull` antes de comenzar a trabajar.
2. Crea una rama descriptiva para tu tarea: `git checkout -b feature/mi-nueva-funcionalidad`.
3. Haz commits frecuentes con mensajes claros.
4. Antes de subir tus cambios, verifica la compatibilidad ejecutando `npm run dev`.
