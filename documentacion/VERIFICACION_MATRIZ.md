# 📋 Verificación de la matriz de requerimientos

**Fuente:** `documentacion/Matriz_Rutas_Seguras 5_09_2026.xlsx` (hojas RF, RNF y Trazabilidad) · **Herramienta:** `pruebas/checker_matriz.mjs` · **Fecha:** 2026-12-14 · **Entorno:** http://localhost:5000

Criterio "al milímetro": cada requisito (RF + su regla de negocio RN + su requisito de información RI) se descompone en comprobaciones atómicas sobre el código, el esquema SQL y la API en ejecución. **CUMPLE** = todas superadas; **PARCIAL** = algunas; **NO CUMPLE** = ninguna.

## Resumen
| Tipo | Total | ✅ Cumple | 🟡 Parcial | ❌ No cumple |
|---|---|---|---|---|
| Requisitos funcionales (RF-01…16) | 16 | 16 | 0 | 0 |
| Requisitos no funcionales (RNF-01…16) | 16 | 16 | 0 | 0 |

Comprobaciones superadas: **220/220** (100.0 %).

## Tablero
| Req. | Veredicto | RF | RN | RI | Comprobaciones | Descripción |
|---|---|---|---|---|---|---|
| RF-01 | ✅ CUMPLE | ✅ 8/8 | ✅ 3/3 | ✅ 2/2 | 13/13 | Registro, inicio de sesión, recuperación de contraseña y cierre de sesión |
| RF-02 | ✅ CUMPLE | ✅ 5/5 | ✅ 3/3 | ✅ 2/2 | 10/10 | Actualizar información personal y preferencias del usuario |
| RF-03 | ✅ CUMPLE | ✅ 5/5 | ✅ 3/3 | ✅ 2/2 | 10/10 | Obtener y mostrar la ubicación actual del usuario en tiempo real |
| RF-04 | ✅ CUMPLE | ✅ 4/4 | ✅ 5/5 | ✅ 3/3 | 12/12 | Analizar las rutas disponibles y recomendar la de menor riesgo |
| RF-05 | ✅ CUMPLE | ✅ 3/3 | ✅ 2/2 | ✅ 3/3 | 8/8 | Ofrecer rutas alternativas seguras |
| RF-06 | ✅ CUMPLE | ✅ 3/3 | ✅ 2/2 | ✅ 2/2 | 7/7 | Visualizar en un mapa interactivo las zonas clasificadas por riesgo |
| RF-07 | ✅ CUMPLE | ✅ 5/5 | ✅ 2/2 | ✅ 2/2 | 9/9 | Actualizar periódicamente las zonas de riesgo con reportes validados y fuentes autorizadas |
| RF-08 | ✅ CUMPLE | ✅ 4/4 | ✅ 3/3 | ✅ 2/2 | 9/9 | Permitir reportar incidentes de inseguridad |
| RF-09 | ✅ CUMPLE | ✅ 5/5 | ✅ 2/2 | ✅ 3/3 | 10/10 | Consultar y visualizar los incidentes CERCANOS aprobados por moderadores |
| RF-10 | ✅ CUMPLE | ✅ 5/5 | ✅ 2/2 | ✅ 2/2 | 9/9 | Generar y enviar alertas preventivas al aproximarse a una zona de alto riesgo |
| RF-11 | ✅ CUMPLE | ✅ 4/4 | ✅ 1/1 | ✅ 2/2 | 7/7 | Personalizar las notificaciones |
| RF-12 | ✅ CUMPLE | ✅ 5/5 | ✅ 2/2 | ✅ 2/2 | 9/9 | Registrar contactos de confianza |
| RF-13 | ✅ CUMPLE | ✅ 5/5 | ✅ 3/3 | ✅ 2/2 | 10/10 | Compartir la ubicación en tiempo real con contactos autorizados |
| RF-14 | ✅ CUMPLE | ✅ 5/5 | ✅ 2/2 | ✅ 2/2 | 9/9 | El moderador aprueba o rechaza reportes ciudadanos |
| RF-15 | ✅ CUMPLE | ✅ 8/8 | ✅ 3/3 | ✅ 3/3 | 14/14 | El administrador gestiona usuarios, roles y configuraciones |
| RF-16 | ✅ CUMPLE | ✅ 5/5 | ✅ 1/1 | ✅ 2/2 | 8/8 | Generar estadísticas e informes de seguridad |
| RNF-01 | ✅ CUMPLE | ✅ 2/2 | — | — | 2/2 | JavaScript como lenguaje principal |
| RNF-02 | ✅ CUMPLE | ✅ 2/2 | — | — | 2/2 | Backend con Node.js y Express |
| RNF-03 | ✅ CUMPLE | ✅ 2/2 | — | — | 2/2 | Frontend con React.js |
| RNF-04 | ✅ CUMPLE | ✅ 4/4 | — | — | 4/4 | Responder en menos de 3 segundos |
| RNF-05 | ✅ CUMPLE | ✅ 2/2 | — | — | 2/2 | Base de datos PostgreSQL o MySQL |
| RNF-06 | ✅ CUMPLE | ✅ 4/4 | — | — | 4/4 | HTTPS para proteger la información |
| RNF-07 | ✅ CUMPLE | ✅ 3/3 | — | — | 3/3 | Disponibilidad del 99 % |
| RNF-08 | ✅ CUMPLE | ✅ 3/3 | — | — | 3/3 | Autenticación mediante JWT |
| RNF-09 | ✅ CUMPLE | ✅ 4/4 | — | — | 4/4 | Integración con APIs de geolocalización como Google Maps |
| RNF-10 | ✅ CUMPLE | ✅ 6/6 | — | — | 6/6 | Arquitectura escalable y mantenible |
| RNF-11 | ✅ CUMPLE | ✅ 4/4 | — | — | 4/4 | BD en 3FN y triggers automáticos de logs y auditoría |
| RNF-12 | ✅ CUMPLE | ✅ 4/4 | — | — | 4/4 | Backend empaquetable y ejecutable en cualquier entorno Node sin modificar código |
| RNF-13 | ✅ CUMPLE | ✅ 4/4 | — | — | 4/4 | Almacenamiento histórico de incidentes, rutas y reportes sin afectar el rendimiento |
| RNF-14 | ✅ CUMPLE | ✅ 4/4 | — | — | 4/4 | Arquitectura lista para integrar Redis 7.x como caché en Fase 2 |
| RNF-15 | ✅ CUMPLE | ✅ 5/5 | — | — | 5/5 | Interfaz con Bootstrap 5.3, 100 % responsive |
| RNF-16 | ✅ CUMPLE | ✅ 13/13 | — | — | 13/13 | Accesibilidad WCAG 2.1 (contrastes adecuados y navegación intuitiva) |

## Detalle por requisito

### ✅ RF-01 — Registro, inicio de sesión, recuperación de contraseña y cierre de sesión

**RF** (✅)
- ✅ Registro: POST /api/auth/register crea usuario (201) con contraseña hasheada (bcrypt)
- ✅ Inicio de sesión: POST /api/auth/login devuelve JWT
- ✅ Recuperación: POST /api/auth/forgot responde igual exista o no el correo (sin revelar cuentas)
- ✅ Recuperación: un token inválido no restablece nada (POST /api/auth/reset → 400)
- ✅ Recuperación: el token se guarda solo como hash SHA-256 y caduca
- ✅ Recuperación: existe pantalla en el frontend (¿Olvidaste tu contraseña?)
- ✅ Cierre de sesión: POST /api/auth/logout borra la cookie
- ✅ Seguro: límite de intentos, JWT con secreto obligatorio y cookie httpOnly

**RN** (✅)
- ✅ Sin sesión no hay acceso a funciones personalizadas (/api/auth/me → 401)
- ✅ El rol se aplica en el servidor (ciudadano → /api/admin/users = 403)
- ✅ Funcionalidades personalizadas por rol (paneles de administrador, moderador y analista)

**RI** (✅)
- ✅ Esquema: tabla roles con id_rol, nombre_rol, descripcion, nivel_acceso
- ✅ Uso: el backend lee/escribe roles

### ✅ RF-02 — Actualizar información personal y preferencias del usuario

**RF** (✅)
- ✅ PATCH /api/auth/me actualiza nombre y teléfono del usuario autenticado
- ✅ Datos inválidos se rechazan (nombre de 1 letra → 400)
- ✅ Cambio de contraseña exige la contraseña actual
- ✅ El frontend permite editar el perfil
- ✅ Las preferencias del usuario (notificaciones) se configuran y guardan (ver RF-11)

**RN** (✅)
- ✅ Sin sesión no se puede editar ningún perfil (401)
- ✅ El id sale siempre de la sesión: el cuerpo no puede apuntar a otra cuenta
- ✅ Un ciudadano no puede modificar a otro (PATCH /api/admin/users/:id = 403)

**RI** (✅)
- ✅ Esquema: tabla usuarios con id_usuario, nombre, correo, contrasena, telefono, estado, fecha_registro, id_rol
- ✅ Uso: el backend lee/escribe usuarios

### ✅ RF-03 — Obtener y mostrar la ubicación actual del usuario en tiempo real

**RF** (✅)
- ✅ El frontend usa la API de geolocalización del navegador (navigator.geolocation)
- ✅ Seguimiento continuo (watchPosition) para "tiempo real"
- ✅ Se muestra un marcador con la ubicación actual en el mapa
- ✅ POST /api/locations guarda la ubicación del usuario (201)
- ✅ GET /api/locations/last devuelve la última posición

**RN** (✅)
- ✅ Sin autorización expresa del usuario el servidor no guarda la ubicación (403)
- ✅ El frontend pide consentimiento antes de activar la geolocalización
- ✅ Sin sesión no se almacena ninguna ubicación (401)

**RI** (✅)
- ✅ Esquema: tabla ubicaciones con id_ubicacion, id_usuario, latitud, longitud, fecha_hora
- ✅ Uso: el backend lee/escribe ubicaciones

### ✅ RF-04 — Analizar las rutas disponibles y recomendar la de menor riesgo

**RF** (✅)
- ✅ POST /api/routes devuelve ruta segura, alternativa y recomendación
- ✅ Calcula un nivel de riesgo (Bajo/Medio/Alto) para cada ruta
- ✅ Recomienda la ruta de menor riesgo (prueba de la lógica: la más segura gana aunque sea más lenta)
- ✅ Una dirección que no se puede ubicar se rechaza (400) en lugar de usar un punto inventado

**RN** (✅)
- ✅ El cálculo considera incidentes (aprobados y vigentes) cercanos
- ✅ El cálculo considera zonas peligrosas
- ✅ El cálculo del RIESGO considera el horario (la misma zona pesa más de noche)
- ✅ Los incidentes pendientes/rechazados no cuentan en el cálculo de rutas
- ✅ El endpoint de rutas filtra por vigencia antes de calcular

**RI** (✅)
- ✅ Esquema: tabla rutas con id_ruta, origen, destino, distancia, duracion_estimada_min, nivel_riesgo, fecha_consulta, id_usuario
- ✅ Uso: el backend lee/escribe rutas
- ✅ La ruta consultada por un usuario autenticado queda en su historial (GET /api/routes/history)

### ✅ RF-05 — Ofrecer rutas alternativas seguras

**RF** (✅)
- ✅ La respuesta incluye al menos una ruta alternativa con coordenadas, distancia y duración
- ✅ La alternativa se evalúa también por seguridad (altRiskScore)
- ✅ La interfaz dibuja la ruta alternativa en el mapa

**RN** (✅)
- ✅ La seguridad tiene prioridad sobre la rapidez (una ruta más rápida pero más riesgosa nunca se recomienda)
- ✅ Solo con riesgo prácticamente igual se desempata por tiempo

**RI** (✅)
- ✅ Esquema: tabla alternativas_ruta con id_alternativa, id_ruta, descripcion, distancia_alt, duracion_min, nivel_riesgo
- ✅ Uso: el backend lee/escribe alternativas_ruta
- ✅ La alternativa queda guardada junto a la ruta (historial con alternativa)

### ✅ RF-06 — Visualizar en un mapa interactivo las zonas clasificadas por riesgo

**RF** (✅)
- ✅ Mapa interactivo (Leaflet) con zonas dibujadas (Circle/Polygon)
- ✅ Color distinto por nivel de riesgo
- ✅ GET /api/zones devuelve las zonas con nivel y coordenadas

**RN** (✅)
- ✅ Todas las zonas están clasificadas solo como bajo, medio o alto
- ✅ El esquema restringe nivel_riesgo a Bajo/Medio/Alto (ENUM)

**RI** (✅)
- ✅ Esquema: tabla zonas_riesgo con id_zona, nombre_zona, nivel_riesgo, coordenadas, latitud, longitud, radio_metros, fecha_creacion
- ✅ Uso: el backend lee/escribe zonas_riesgo

### ✅ RF-07 — Actualizar periódicamente las zonas de riesgo con reportes validados y fuentes autorizadas

**RF** (✅)
- ✅ Existe un proceso periódico que recalcula las zonas (setTimeout/setInterval en jobs.js)
- ✅ Lógica: reportes validados vigentes elevan el nivel de una zona de base baja
- ✅ Lógica: el nivel nunca baja del que fijaron las fuentes autorizadas (nivel_base)
- ✅ El administrador puede forzar el recálculo (POST /api/admin/zones/recalculate → 200)
- ✅ Cada cambio de nivel queda en historial_riesgo y se consulta (GET /api/admin/zones/history)

**RN** (✅)
- ✅ Los incidentes vencidos no afectan el nivel (3 incidentes de hace 200 días no elevan una zona baja)
- ✅ La vigencia es configurable por el administrador (incidente_vigencia_dias)

**RI** (✅)
- ✅ Esquema: tabla historial_riesgo con id_historial, id_zona, fecha_actualizacion, nivel_riesgo_anterior, nivel_riesgo_nuevo, motivo
- ✅ Uso: el backend lee/escribe historial_riesgo

### ✅ RF-08 — Permitir reportar incidentes de inseguridad

**RF** (✅)
- ✅ POST /api/incidents crea el incidente en estado pendiente (201)
- ✅ El incidente queda persistido en MySQL (tabla incidentes)
- ✅ La interfaz tiene flujo de reporte (modo reporte + formulario)
- ✅ Se permite reportar sin sesión (Anónimo) o con sesión (autor asociado)

**RN** (✅)
- ✅ Un reporte sin ubicación se rechaza (400)
- ✅ Coordenadas fuera de rango se rechazan (400)
- ✅ Una ubicación fuera del área de cobertura (Medellín/Valle de Aburrá) se rechaza (400)

**RI** (✅)
- ✅ Esquema: tabla incidentes con id_incidente, id_usuario, tipo_incidente, descripcion, ubicacion, fecha_reporte, latitud, longitud, estado
- ✅ Uso: el backend lee/escribe incidentes

### ✅ RF-09 — Consultar y visualizar los incidentes CERCANOS aprobados por moderadores

**RF** (✅)
- ✅ GET /api/incidents devuelve incidentes aprobados
- ✅ Filtro por cercanía (lat/lng/radius): un punto lejano devuelve 0
- ✅ Filtro por cercanía: junto a un incidente aprobado devuelve resultados
- ✅ La interfaz muestra los incidentes en el mapa
- ✅ La interfaz permite ver solo los incidentes cercanos a la posición del usuario

**RN** (✅)
- ✅ Un incidente pendiente no aparece en la consulta pública
- ✅ Un incidente rechazado tampoco aparece

**RI** (✅)
- ✅ Esquema: tabla reportes con id_reporte, id_incidente, estado, fecha_publicacion
- ✅ Uso: el backend lee/escribe reportes
- ✅ La consulta pública se apoya en reportes publicados (tabla reportes)

### ✅ RF-10 — Generar y enviar alertas preventivas al aproximarse a una zona de alto riesgo

**RF** (✅)
- ✅ El frontend compara la posición del usuario con las zonas de riesgo alto (geocerca)
- ✅ Se notifica al usuario (aviso en pantalla + Notification API)
- ✅ El servidor registra la alerta cuando la última ubicación está cerca de una zona alta (POST /api/alerts → 201)
- ✅ No repite la misma alerta en 30 minutos
- ✅ Las alertas se listan (GET /api/alerts)

**RN** (✅)
- ✅ Se activan automáticamente por ubicación (watchPosition + geocerca, sin acción del usuario)
- ✅ No se puede fabricar una alerta lejana: sin cercanía el servidor la rechaza (400)

**RI** (✅)
- ✅ Esquema: tabla alertas con id_alerta, id_usuario, tipo_alerta, descripcion, fecha_alerta, estado
- ✅ Uso: el backend lee/escribe alertas

### ✅ RF-11 — Personalizar las notificaciones

**RF** (✅)
- ✅ GET /api/alerts/preferences devuelve los tipos de alerta con su estado
- ✅ PUT /api/alerts/preferences guarda los cambios
- ✅ Tipos de alerta inválidos se rechazan (400)
- ✅ La interfaz tiene ajustes de notificaciones con interruptores

**RN** (✅)
- ✅ El usuario puede desactivar una alerta específica y deja de recibirla (created:false)

**RI** (✅)
- ✅ Esquema: tabla preferencias_alertas con id_preferencia, id_usuario, tipo_alerta, estado
- ✅ Uso: el backend lee/escribe preferencias_alertas

### ✅ RF-12 — Registrar contactos de confianza

**RF** (✅)
- ✅ POST /api/auth/contacts guarda contactos (200)
- ✅ Los contactos persisten (se devuelven en /api/auth/me)
- ✅ Valida nombre y teléfono obligatorios (400)
- ✅ Requiere sesión (401 sin token)
- ✅ La interfaz permite agregar y eliminar contactos

**RN** (✅)
- ✅ Un token de ubicación compartida inventado no muestra nada (404)
- ✅ Un usuario no puede compartir con un contacto ajeno (404)

**RI** (✅)
- ✅ Esquema: tabla contactos_confianza con id_contacto, id_usuario, nombre_contacto, telefono, relacion
- ✅ Uso: el backend lee/escribe contactos_confianza

### ✅ RF-13 — Compartir la ubicación en tiempo real con contactos autorizados

**RF** (✅)
- ✅ POST /api/share inicia el uso compartido con un contacto y devuelve un enlace secreto (201)
- ✅ El contacto ve la última posición con el enlace (GET /api/share/public/:token)
- ✅ Tiempo real: el servidor emite eventos (Server-Sent Events) y el cliente los recibe (EventSource)
- ✅ La interfaz tiene el botón "Compartir mi ubicación" y la página del contacto
- ✅ El propietario ve sus usos compartidos activos (GET /api/share)

**RN** (✅)
- ✅ El usuario puede cancelar cuando quiera (DELETE /api/share/:id → 200)
- ✅ Tras cancelar, el contacto ya no ve la ubicación (active:false, sin coordenadas)
- ✅ La interfaz ofrece "Detener compartir ubicación"

**RI** (✅)
- ✅ Esquema: tabla ubicaciones_compartidas con id_compartido, id_usuario, id_contacto, fecha_inicio, fecha_fin, estado
- ✅ Uso: el backend lee/escribe ubicaciones_compartidas

### ✅ RF-14 — El moderador aprueba o rechaza reportes ciudadanos

**RF** (✅)
- ✅ El moderador aprueba un reporte pendiente (PATCH → 200, estado aprobado)
- ✅ El moderador rechaza un reporte (PATCH → 200, estado rechazado)
- ✅ Un ciudadano no puede moderar (403)
- ✅ La decisión se registra en moderacion_reportes (quién y cuándo)
- ✅ La aprobación publica el reporte (tabla reportes) y queda en la auditoría

**RN** (✅)
- ✅ Ningún reporte es visible sin validación previa (pendientes ocultos al público)
- ✅ Los pendientes tampoco influyen en el cálculo de rutas (solo validados y vigentes)

**RI** (✅)
- ✅ Esquema: tabla moderacion_reportes con id_moderacion, id_incidente, id_moderador, estado_revision, observaciones, fecha_revision
- ✅ Uso: el backend lee/escribe moderacion_reportes

### ✅ RF-15 — El administrador gestiona usuarios, roles y configuraciones

**RF** (✅)
- ✅ Lista de usuarios (GET /api/admin/users → 200)
- ✅ Cambio de rol y suspensión/activación de usuarios
- ✅ Eliminación de usuarios
- ✅ Gestión de roles: crear un rol nuevo (POST /api/admin/roles → 201) y eliminarlo
- ✅ Los roles base no se pueden eliminar (400)
- ✅ Gestión de configuraciones: leer y modificar un parámetro (PUT /api/admin/config/:clave)
- ✅ La auditoría es consultable (GET /api/admin/audit)
- ✅ La interfaz administra roles, configuración y auditoría

**RN** (✅)
- ✅ Solo administradores modifican (moderador → PATCH admin = 403)
- ✅ Solo administradores cambian configuraciones críticas (analista → PUT config = 403)
- ✅ Un admin no puede quitarse a sí mismo el rol

**RI** (✅)
- ✅ Esquema: tabla auditoria con id_auditoria, id_usuario, accion, detalles, fecha_hora
- ✅ Uso: el backend lee/escribe auditoria
- ✅ La auditoría se alimenta de triggers de la base de datos (≥ 6)

### ✅ RF-16 — Generar estadísticas e informes de seguridad

**RF** (✅)
- ✅ GET /api/analytics/metrics devuelve totales, por tipo y por franja horaria (analista → 200)
- ✅ Un ciudadano no accede a las métricas (403)
- ✅ Informe descargable: GET /api/analytics/export devuelve un CSV
- ✅ Los informes generados se guardan (tabla estadisticas) y se listan
- ✅ La interfaz tiene "Exportar informe CSV"

**RN** (✅)
- ✅ Las estadísticas se basan SOLO en información validada (los incidentes pendientes no aparecen)

**RI** (✅)
- ✅ Esquema: tabla estadisticas con id_estadistica, tipo_reporte, fecha_generacion, resultado
- ✅ Uso: el backend lee/escribe estadisticas

### ✅ RNF-01 — JavaScript como lenguaje principal

**RNF** (✅)
- ✅ No hay código fuente TypeScript/Python/Java en backend ni frontend
- ✅ Todo el código de aplicación es .js/.jsx/.mjs

### ✅ RNF-02 — Backend con Node.js y Express

**RNF** (✅)
- ✅ express declarado en backend/package.json
- ✅ El servidor usa express() y Node ESM

### ✅ RNF-03 — Frontend con React.js

**RNF** (✅)
- ✅ react y react-dom declarados
- ✅ La interfaz se compone de componentes JSX

### ✅ RNF-04 — Responder en menos de 3 segundos

**RNF** (✅)
- ✅ GET /api/zones < 3 s (peor de 3)
- ✅ GET /api/incidents < 3 s
- ✅ POST /api/auth/login < 3 s
- ✅ POST /api/routes < 3 s (incluye consulta externa a OSRM)

### ✅ RNF-05 — Base de datos PostgreSQL o MySQL

**RNF** (✅)
- ✅ Driver compatible con MySQL (mysql2)
- ✅ El motor desplegado es literalmente MySQL (no MariaDB)

### ✅ RNF-06 — HTTPS para proteger la información

**RNF** (✅)
- ✅ La aplicación o su despliegue terminan TLS (https.createServer, proxy nginx/caddy/traefik)
- ✅ Cabecera Strict-Transport-Security enviada
- ✅ Cookie de sesión con atributo Secure por defecto
- ✅ La app solo acepta tráfico HTTPS en producción (redirección HTTP→HTTPS)

### ✅ RNF-07 — Disponibilidad del 99 %

**RNF** (✅)
- ✅ Healthcheck configurado en los servicios
- ✅ Política de reinicio automático (restart: unless-stopped/always)
- ✅ Endpoint /api/health para monitoreo externo (uptime)

### ✅ RNF-08 — Autenticación mediante JWT

**RNF** (✅)
- ✅ jsonwebtoken en uso (sign + verify)
- ✅ El token emitido tiene formato JWT y caducidad
- ✅ Un token manipulado es rechazado (401)

### ✅ RNF-09 — Integración con APIs de geolocalización como Google Maps

**RNF** (✅)
- ✅ Integración con una API de mapas/rutas (OSM + OSRM)
- ✅ Integración con Google Maps (Maps/Directions/Geocoding API)
- ✅ Geocodificación real de direcciones (no un diccionario fijo de lugares)
- ✅ Geolocalización del dispositivo (Geolocation API)

### ✅ RNF-10 — Arquitectura escalable y mantenible

**RNF** (✅)
- ✅ Capa de datos separada de los endpoints (store.js)
- ✅ Despliegue contenerizado y reproducible (Dockerfile + compose)
- ✅ Sesión sin estado en servidor (JWT)
- ✅ Estado compartido fuera de memoria (el límite de intentos no depende de un Map local)
- ✅ Código modular: ningún archivo de backend supera 600 líneas
- ✅ Pruebas automatizadas en el repositorio

### ✅ RNF-11 — BD en 3FN y triggers automáticos de logs y auditoría

**RNF** (✅)
- ✅ Existen triggers de auditoría
- ✅ Triggers cubren inserciones, modificaciones y borrados de las entidades críticas (≥ 6 triggers)
- ✅ Se audita la moderación y los cambios de rol/estado
- ✅ 3FN: sin datos derivados duplicados (incidentes no guarda el nombre del autor)

### ✅ RNF-12 — Backend empaquetable y ejecutable en cualquier entorno Node sin modificar código

**RNF** (✅)
- ✅ Configuración 100 % por variables de entorno (PORT, DB_*, JWT_SECRET, CORS_ORIGIN)
- ✅ Sin rutas absolutas del sistema de archivos en el código
- ✅ Dockerfile + package.json con script de arranque
- ✅ Funciona sin MariaDB (modo respaldo con db.json)

### ✅ RNF-13 — Almacenamiento histórico de incidentes, rutas y reportes sin afectar el rendimiento

**RNF** (✅)
- ✅ Existen tablas históricas (incidentes, rutas, reportes, historial_riesgo)
- ✅ El backend guarda el historial de rutas consultadas
- ✅ Índice por fecha en incidentes/rutas para consultas históricas
- ✅ Los listados históricos están paginados/limitados

### ✅ RNF-14 — Arquitectura lista para integrar Redis 7.x como caché en Fase 2

**RNF** (✅)
- ✅ Acceso a datos centralizado en una capa (store) sustituible/decorable por caché
- ✅ Los endpoints (routes/) no consultan la BD directamente: toda lectura/escritura pasa por store
- ✅ server.js tampoco consulta la BD
- ✅ Servicio Redis previsto en docker-compose (comentado o activo)

### ✅ RNF-15 — Interfaz con Bootstrap 5.3, 100 % responsive

**RNF** (✅)
- ✅ Bootstrap ≥ 5.3 instalado e importado
- ✅ Meta viewport presente
- ✅ Media queries para móvil/tableta/escritorio (≥ 3 puntos de corte)
- ✅ Menú de navegación colapsable en móvil
- ✅ Uso de la rejilla de Bootstrap (container/row/col) en el diseño

### ✅ RNF-16 — Accesibilidad WCAG 2.1 (contrastes adecuados y navegación intuitiva)

**RNF** (✅)
- ✅ Atributo lang en <html>
- ✅ Texto principal sobre fondo blanco con contraste ≥ 4.5:1
- ✅ Texto atenuado (--text-muted) sobre blanco ≥ 4.5:1
- ✅ Texto blanco sobre azul navy y sobre granate ≥ 4.5:1
- ✅ Texto blanco sobre el verde de éxito (botones) ≥ 4.5:1
- ✅ Placeholder (--placeholder) sobre blanco ≥ 4.5:1 (WCAG 1.4.3 aplica también a placeholders)
- ✅ Foco visible en elementos interactivos (:focus-visible)
- ✅ Respeta prefers-reduced-motion
- ✅ Botones solo-icono con aria-label
- ✅ Imágenes con texto alternativo
- ✅ Etiquetas <label> asociadas a los campos de formulario
- ✅ Estructura semántica (<main>, <nav>, encabezados h1-h3)
- ✅ Enlace "saltar al contenido" para navegación por teclado

## Cómo ejecutarlo
```bash
docker compose up -d --build
TEST_PASSWORD='<contraseña semilla>' node pruebas/checker_matriz.mjs http://localhost:5000 --md documentacion/VERIFICACION_MATRIZ.md
```
Opciones: `--json ruta.json`, `--strict` (código de salida 1 si algún requisito no cumple).
