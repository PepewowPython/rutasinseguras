# 🐳 Despliegue con Docker

Levanta tres servicios con un solo comando:

| Servicio | Imagen | Función |
|---|---|---|
| `db` | `mysql:8.4` | Base de datos (esquema 3FN + 9 triggers + datos semilla) |
| `app` | build local | API Express modular + frontend React compilado |
| `proxy` | `caddy` | Termina **HTTPS** (certificado interno) y redirige HTTP → HTTPS |

## Requisitos
- Docker y Docker Compose v2 (`docker compose version`)

## Puesta en marcha
```bash
cp .env.docker.example .env
# Edita .env: define DB_PASSWORD, DB_ROOT_PASSWORD (p. ej. `openssl rand -base64 18`) y un JWT_SECRET propio:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
docker compose up -d --build
```
- **HTTPS (recomendado):** <https://localhost:8443> (Caddy genera un certificado local; el navegador pedirá confiar en él). <http://localhost:8080> redirige a HTTPS.
- Acceso directo a la app sin proxy (solo desde tu máquina): <http://localhost:5000>. Allí la cookie `Secure` no viaja por HTTP: para probar así pon `COOKIE_SECURE=false` en `.env` o usa el token Bearer.
- La primera vez, MySQL ejecuta `database/rutas_inseguras_mariadb.sql`.
- Estado: `curl http://localhost:5000/api/health`
- Detener: `docker compose down` · Reiniciar la base desde cero: `docker compose down -v`

> ⚠️ **Actualización desde la versión con MariaDB:** el volumen de datos de MariaDB no es compatible con MySQL 8.4.
> No hay script de migración (los datos eran de prueba): ejecuta `docker compose down -v` y vuelve a levantar.

## 🔑 Credenciales de MySQL (uso local / pruebas)
> Este repositorio es **público**: las contraseñas reales no se publican; viven en tu `.env` y en
> `documentacion/CREDENCIALES_LOCALES.md` (ambos ignorados por git).

| Dato | Valor |
|---|---|
| Host (desde tu máquina) | `127.0.0.1` |
| Puerto (desde tu máquina) | `3307` |
| Host (desde el contenedor `app`) | `db:3306` |
| Base de datos | `rutas_inseguras_db` |
| Usuario de la aplicación | `rutas_user` (contraseña: `DB_PASSWORD`) |
| Administrador | `root` (contraseña: `DB_ROOT_PASSWORD`) |

```bash
docker compose exec db mysql -u rutas_user -p rutas_inseguras_db
```
El puerto de MySQL solo escucha en `127.0.0.1`.

## 👤 Usuarios de prueba de la aplicación (datos semilla en MySQL)
Todos comparten la misma contraseña de prueba: `definida al generar los datos semilla; ver `documentacion/CREDENCIALES_LOCALES.md` (archivo local, no versionado)`

| Rol | Correo |
|---|---|
| Administrador | `admin@rutasinseguras.com` |
| Moderador | `moderador@rutasinseguras.com` |
| Analista de Seguridad | `analista@rutasinseguras.com` |
| Usuario Ciudadano | `jean@ejemplo.com`, `samuel@ejemplo.com` |

Las contraseñas se guardan cifradas con **bcrypt** (hash en la columna `contrasena`). En producción,
cambia estas contraseñas desde el panel de administración o directamente en la base.

## ⚙️ Variables de entorno (`.env`)
| Variable | Descripción |
|---|---|
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD` | Credenciales de MySQL |
| `JWT_SECRET` | Secreto para firmar tokens (≥ 32 caracteres, **obligatorio**) |
| `CORS_ORIGIN` | Orígenes permitidos (coma). También es la defensa CSRF por origen. Por defecto incluye `https://localhost:8443` |
| `COOKIE_SECURE` | `true` por defecto (cookie solo por HTTPS); `false` solo para pruebas por HTTP |
| `TRUST_PROXY` | `true` tras el proxy, para que el límite de intentos vea la IP real |
| `SITE_ADDRESS` | Dominio público que Caddy sirve (por defecto `localhost`; con dominio real obtiene Let's Encrypt) |
| `PUBLIC_PORT_SUFFIX` | Sufijo de puerto en la redirección HTTP→HTTPS (`:8443` en local; vacío en producción) |
| `GOOGLE_MAPS_API_KEY` | Opcional: geocodificación con Google Geocoding API (si falta se usa OpenStreetMap Nominatim) |
| `SMTP_URL` | Opcional: envío real del correo de recuperación de contraseña (`smtp://usuario:clave@host:587`). Sin él, el enlace se registra en el log del servidor |
| `VITE_API_URL` | (build del frontend) URL de la API si no se sirve desde el mismo origen |

`.env` está en `.gitignore`: nunca se sube a GitHub.

## ⚠️ Notas
- Todo (usuarios, incidentes, moderación, administración, ubicaciones, alertas, rutas) usa MySQL.
  Si MySQL no está disponible, el backend cae a `backend/db.json` (modo demostración) y las
  funciones nuevas (ubicación compartida, alertas, auditoría, roles, recuperación de clave) responden 503.
- Redis 7.x (caché, Fase 2) está previsto como bloque comentado en `docker-compose.yml`.
- Si el puerto 3307, 5000, 8080 u 8443 está ocupado, cambia el de la izquierda en `docker-compose.yml`.
- `/api/dev/test-user` está desactivado (`NODE_ENV=production`).
