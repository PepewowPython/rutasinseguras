# 🧪 Pruebas de funcionamiento

**Fecha:** 14/12/2026 · **Entorno:** Docker Compose (app Node 22 + MariaDB 11) · **Versión probada:** commit `549795c` + corrección del login (§4) + las 8 correcciones de la sección 5.

## 1. Resumen
| Tipo de prueba | Casos | Resultado |
|---|---|---|
| API y reglas de negocio (automatizada, `pruebas/pruebas_api.mjs`) | 77 | ✅ 77 correctas, 0 fallidas (incluye límite de intentos) |
| Base de datos MariaDB (manual) | 4 | ✅ |
| Interfaz web en navegador (manual) | 10 | ✅ (tras corregir 1 error) |

Se encontró y corrigió **1 error real** (sección 4) y se corrigieron las **8 observaciones** de mejora (sección 5). La primera ronda fue de 67 casos; tras las correcciones se sustituyó el caso «contactos → 501» y se añadieron 11 casos nuevos (cabeceras, CSRF, contactos persistentes y cookie httpOnly).

## 2. Cómo ejecutarlas
```bash
docker compose up -d --build
TEST_PASSWORD='<contraseña de los usuarios semilla>' node pruebas/pruebas_api.mjs http://localhost:5000
# con la prueba de fuerza bruta (bloquea el login de tu IP 15 min; reinicia con: docker compose restart app)
TEST_PASSWORD='...' node pruebas/pruebas_api.mjs http://localhost:5000 --rate-limit
```
La contraseña de los usuarios semilla está en `documentacion/CREDENCIALES_LOCALES.md` (archivo local, no versionado).
La prueba crea usuarios `prueba_xxxx@test.local`; para borrarlos:
```bash
docker compose exec mariadb mariadb -u rutas_user -p rutas_inseguras_db \
  -e "DELETE FROM usuarios WHERE correo LIKE 'prueba\_%@test.local';"
```
Los incidentes de prueba se guardan ahora en MariaDB (la prueba los crea y los elimina). Si una ejecución se interrumpe, bórralos con `DELETE FROM incidentes WHERE reportado_por LIKE 'Prueba%';`.
Bases de datos creadas con la versión anterior del esquema: aplica antes `database/migracion_001_modulos.sql`.

## 3. Pruebas de API (automatizadas): detalle

### 1. Disponibilidad y frontend (10/10)
| # | Caso | Resultado |
|---|---|---|
| 1 | GET / devuelve el frontend (HTML) | ✅ Correcto |
| 2 | El HTML carga la tipografía Pliant | ✅ Correcto |
| 3 | El HTML usa favicon.svg | ✅ Correcto |
| 4 | GET /favicon.svg es un SVG | ✅ Correcto |
| 5 | GET /logos/icono.svg es un SVG | ✅ Correcto |
| 6 | GET /logos/icono_negativo_animado.svg es un SVG | ✅ Correcto |
| 7 | GET /logos/logo_primario.svg es un SVG | ✅ Correcto |
| 8 | Ruta del SPA (/moderador) devuelve index.html | ✅ Correcto |
| 9 | GET /api/zones devuelve un arreglo de zonas | ✅ Correcto |
| 10 | Las zonas traen nivel y color | ✅ Correcto |

### 2. Autenticación y registro (MariaDB) (15/15)
| # | Caso | Resultado |
|---|---|---|
| 1 | Registro válido responde 201 con token | ✅ Correcto |
| 2 | El usuario nuevo es Ciudadano y activo | ✅ Correcto |
| 3 | La respuesta no expone la contraseña ni su hash | ✅ Correcto |
| 4 | Registro con correo repetido → 400 | ✅ Correcto |
| 5 | Registro con correo inválido → 400 | ✅ Correcto |
| 6 | Registro con contraseña corta → 400 | ✅ Correcto |
| 7 | Registro con contraseña > 72 bytes → 400 | ✅ Correcto |
| 8 | Registro con campos faltantes → 400 | ✅ Correcto |
| 9 | Login del usuario recién registrado → 200 | ✅ Correcto |
| 10 | Login con contraseña errónea → 400 | ✅ Correcto |
| 11 | Login con usuario inexistente → 400 (mismo mensaje, sin revelar si existe) | ✅ Correcto |
| 12 | GET /api/auth/me con token válido → 200 | ✅ Correcto |
| 13 | GET /api/auth/me sin token → 401 | ✅ Correcto |
| 14 | GET /api/auth/me con token falso → 401 | ✅ Correcto |
| 15 | Token con payload alterado (suplantar al admin) → 401 | ✅ Correcto |

### 3. Control de acceso por rol (RBAC) (19/19)
| # | Caso | Resultado |
|---|---|---|
| 1 | Login del usuario semilla admin → 200 con el rol correcto | ✅ Correcto |
| 2 | Login del usuario semilla moderador → 200 con el rol correcto | ✅ Correcto |
| 3 | Login del usuario semilla analista → 200 con el rol correcto | ✅ Correcto |
| 4 | /api/admin/users sin token → 401 | ✅ Correcto |
| 5 | /api/admin/users como ciudadano → 403 | ✅ Correcto |
| 6 | /api/admin/users como admin → 200 | ✅ Correcto |
| 7 | /api/moderator/incidents sin token → 401 | ✅ Correcto |
| 8 | /api/moderator/incidents como ciudadano → 403 | ✅ Correcto |
| 9 | /api/moderator/incidents como moderador → 200 | ✅ Correcto |
| 10 | /api/analytics/metrics sin token → 401 | ✅ Correcto |
| 11 | /api/analytics/metrics como ciudadano → 403 | ✅ Correcto |
| 12 | /api/analytics/metrics como analista → 200 | ✅ Correcto |
| 13 | /api/admin/users como moderador → 403 | ✅ Correcto |
| 14 | El administrador accede a analítica → 200 | ✅ Correcto |
| 15 | Listado de usuarios no incluye hashes de contraseña | ✅ Correcto |
| 16 | Admin: rol inexistente → 400 | ✅ Correcto |
| 17 | Admin no puede quitarse su propio rol → 400 | ✅ Correcto |
| 18 | Admin no puede eliminar su propia cuenta → 400 | ✅ Correcto |
| 19 | Escalada de privilegios: ciudadano intenta volverse admin → 403 | ✅ Correcto |

### 4. Incidentes y moderación (14/14)
| # | Caso | Resultado |
|---|---|---|
| 1 | Reporte anónimo → 201 | ✅ Correcto |
| 2 | El estado enviado por el cliente se ignora (queda pendiente) | ✅ Correcto |
| 3 | Coordenadas fuera de rango → 400 | ✅ Correcto |
| 4 | Reporte sin título/coordenadas → 400 | ✅ Correcto |
| 5 | El público no ve incidentes pendientes | ✅ Correcto |
| 6 | ?all=true sin sesión → 401 | ✅ Correcto |
| 7 | ?all=true como ciudadano → 403 | ✅ Correcto |
| 8 | ?all=true como moderador incluye el pendiente | ✅ Correcto |
| 9 | Ciudadano no puede moderar → 403 | ✅ Correcto |
| 10 | Estado de moderación inválido → 400 | ✅ Correcto |
| 11 | Moderador aprueba el incidente → 200 y queda registrado quién moderó | ✅ Correcto |
| 12 | Tras aprobarse, el incidente es público | ✅ Correcto |
| 13 | Moderador elimina el incidente de prueba → 200 | ✅ Correcto |
| 14 | Eliminarlo otra vez → 404 | ✅ Correcto |

### 5. Cálculo de rutas (4/4)
| # | Caso | Resultado |
|---|---|---|
| 1 | POST /api/routes → 200 | ✅ Correcto |
| 2 | Devuelve ruta segura y alternativa con coordenadas | ✅ Correcto |
| 3 | Devuelve nivel de seguridad y recomendación | ✅ Correcto |
| 4 | Sin destino → 400 | ✅ Correcto |

### 6. Seguridad HTTP y configuración (7/7)
| # | Caso | Resultado |
|---|---|---|
| 1 | CORS: origen no autorizado no recibe Access-Control-Allow-Origin | ✅ Correcto |
| 2 | CORS: el origen propio sí está permitido | ✅ Correcto |
| 3 | Endpoint de desarrollo /api/dev/test-user deshabilitado → 404 | ✅ Correcto |
| 4 | Cabecera X-Powered-By oculta | ✅ Correcto |
| 5 | Content-Security-Policy y X-Content-Type-Options presentes | ✅ Correcto |
| 6 | Escritura desde un origen no autorizado → 403 (defensa CSRF) | ✅ Correcto |

### 6b. Contactos de confianza y sesión por cookie (8/8)
| # | Caso | Resultado |
|---|---|---|
| 1 | Guardar contactos → 200 (antes 501) | ✅ Correcto |
| 2 | Los contactos persisten en MariaDB y se devuelven en /me | ✅ Correcto |
| 3 | Contacto sin nombre/teléfono → 400 | ✅ Correcto |
| 4 | Vaciar contactos → 200 | ✅ Correcto |
| 5 | Login fallido no crea cookie de sesión | ✅ Correcto |
| 6 | Login correcto crea cookie httpOnly + SameSite=Strict | ✅ Correcto |
| 7 | La cookie autentica /api/auth/me sin cabecera Authorization | ✅ Correcto |
| 8 | Logout borra la cookie | ✅ Correcto |

### 7. Límite de intentos (fuerza bruta) (1/1)
| # | Caso | Resultado |
|---|---|---|
| 1 | Tras superar 10 intentos el login responde 429 | ✅ Correcto |

## 4. Interfaz web y base de datos (manuales)
| Prueba | Resultado |
|---|---|
| Contenedores `app` y `mariadb` en estado *healthy* | ✅ |
| La app se conecta a MariaDB (`MariaDB connected to rutas_inseguras_db@mariadb:3306`) | ✅ |
| 15 tablas creadas por el script SQL y 5 usuarios semilla con hash `$2b$10$…` (bcrypt) | ✅ |
| El usuario `rutas_user` (no administrador) puede consultar la base | ✅ |
| Carga de la página: splash, mapa Leaflet, barra de navegación Navy (`rgb(7, 47, 113)`) | ✅ |
| Tipografías Pliant y Roboto (300/400/500/700) cargadas; favicon SVG | ✅ |
| Campos de formulario con altura 48 px y radio 8 px (Manual de Identidad) | ✅ |
| Cálculo de ruta desde la interfaz (UdeA → Parque Lleras): ruta segura, alternativa, riesgo y tráfico | ✅ |
| Vista móvil 375 px: botón hamburguesa abre/cierra el menú | ✅ |
| Login desde la interfaz como Administrador: aparecen Moderación, Analítica y Admin; paneles `/admin`, `/moderador`, `/analitica` cargan con datos | ✅ (tras la corrección) |

### 🐞 Error encontrado y corregido
- **Síntoma:** al iniciar sesión o registrarse desde la interfaz aparecía «Ocurrió un error en la autenticación» y no se enviaba ninguna petición. Por API el login sí funcionaba.
- **Causa:** `frontend/src/components/SidebarPanel.jsx` usaba `getApiUrl()` sin importarlo (error presente desde el commit inicial `df37d55`). Afectaba login, registro y contactos de confianza.
- **Corrección:** `import { getApiUrl } from '../config/apiConfig';`. Verificado en el navegador tras reconstruir la imagen.

## 5. Observaciones y su corrección (8/8 resueltas)
| # | Observación | Corrección aplicada |
|---|---|---|
| 1 | `X-Powered-By: Express` y sin cabeceras de seguridad | `helmet` + `app.disable('x-powered-by')` + Content-Security-Policy (solo `self`, Leaflet/unpkg, OSM y Google Fonts) |
| 2 | El límite de intentos contaba también los logins correctos | En el login solo cuentan los intentos **fallidos**; el registro sigue contando todos. Limpieza periódica de la tabla en memoria. Con varias instancias hay que usar un almacén compartido (p. ej. Redis) |
| 3 | Botón *ghost* verde sobre Navy con contraste ≈ 3:1 | En la barra de navegación usa texto y borde blancos (contraste > 12:1) |
| 4 | Contactos con MariaDB → 501 | Implementados sobre `contactos_confianza` (nueva capa `backend/store.js`) |
| 5 | Incidentes, moderación, zonas y administración usaban `db.json` | Todo usa MariaDB cuando está disponible (`incidentes`, `moderacion_reportes`, `reportes`, `zonas_riesgo`, `usuarios`/`roles`); `db.json` queda solo como modo demo sin base de datos. Esquema ampliado y script `database/migracion_001_modulos.sql` |
| 6 | JWT en `localStorage` | Cookie `ri_token` **httpOnly + SameSite=Strict** (`Secure` con `COOKIE_SECURE=true` bajo HTTPS), endpoint `/api/auth/logout` y defensa CSRF por comprobación de origen. `localStorage` solo guarda el nombre/rol para la interfaz. Se mantiene `Authorization: Bearer` para clientes de API |
| 7 | Frontend fijo a `http://localhost:5000` | URL relativa por defecto (`VITE_API_URL` opcional) y proxy `/api` en Vite para desarrollo |
| 8 | `npm audit`: 8 vulnerabilidades altas (frontend) | `npm audit fix` en frontend y backend → **0 vulnerabilidades** en ambos |

Además: `README.md` ya no publica una contraseña de ejemplo, el mensaje de error de `/api/routes` no expone detalles internos y el grafo de conocimiento (`graphify-out/`) se regeneró.
