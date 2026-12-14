# 🐳 Despliegue con Docker

Levanta la aplicación (API Express + frontend compilado) y **MariaDB 11** con un solo comando.

## Requisitos
- Docker y Docker Compose v2 (`docker compose version`)

## Puesta en marcha
```bash
cp .env.docker.example .env
# Edita .env: define DB_PASSWORD, DB_ROOT_PASSWORD (p. ej. `openssl rand -base64 18`) y un JWT_SECRET propio:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
docker compose up -d --build
```
- Aplicación: <http://localhost:5000> (el backend sirve el frontend compilado)
- La primera vez, MariaDB ejecuta `database/rutas_inseguras_mariadb.sql` (esquema 3FN + datos semilla).
- Detener: `docker compose down` · Reiniciar la base desde cero: `docker compose down -v`

## 🔑 Credenciales de MariaDB (uso local / pruebas)
> Este repositorio es **público**, por eso las contraseñas reales no se publican aquí: viven en tu `.env` y en
> `documentacion/CREDENCIALES_LOCALES.md` (ambos ignorados por git).

| Dato | Valor |
|---|---|
| Host (desde tu máquina) | `127.0.0.1` |
| Puerto (desde tu máquina) | `3307` |
| Host (desde el contenedor `app`) | `mariadb:3306` |
| Base de datos | `rutas_inseguras_db` |
| Usuario de la aplicación | `rutas_user` |
| Contraseña de `rutas_user` | `DB_PASSWORD` de tu `.env` |
| Usuario administrador | `root` |
| Contraseña de `root` | `DB_ROOT_PASSWORD` de tu `.env` |

Conectarse desde la terminal:
```bash
docker compose exec mariadb mariadb -u rutas_user -p rutas_inseguras_db
# o desde tu máquina:  mariadb -h 127.0.0.1 -P 3307 -u rutas_user -p rutas_inseguras_db
```
La aplicación se conecta con `rutas_user` (sin privilegios de administrador). Estas credenciales son
**de uso local**: el puerto de MariaDB solo escucha en `127.0.0.1`. Si despliegas en un
servidor, cámbialas en `.env` y reinicia con `docker compose down -v && docker compose up -d`.

## 👤 Usuarios de prueba de la aplicación (datos semilla en MariaDB)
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
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD` | Credenciales de MariaDB |
| `JWT_SECRET` | Secreto para firmar tokens (≥ 32 caracteres, **obligatorio**, no lo publiques) |
| `CORS_ORIGIN` | Orígenes permitidos separados por coma (por defecto `http://localhost:5000`) |

`.env` está en `.gitignore`: nunca se sube a GitHub.

## ⚠️ Notas
- Con MariaDB activa, **login y registro** usan la base; incidentes, moderación, administración y
  contactos siguen usando `backend/db.json` (se monta como volumen para conservarlo).
- El frontend apunta a `http://localhost:5000` (`frontend/src/config/apiConfig.js`): úsalo desde
  la misma máquina, o ajusta esa URL si publicas la app en otro dominio.
- Si el puerto 3307 o 5000 está ocupado, cambia el puerto de la izquierda en `docker-compose.yml`.
- `/api/dev/test-user` está desactivado (`NODE_ENV=production`).

## Variables de seguridad adicionales
| Variable | Uso |
|---|---|
| `COOKIE_SECURE=true` | Marca la cookie de sesión como `Secure`; activar cuando se sirva por HTTPS |
| `TRUST_PROXY=true` | Si hay un proxy inverso delante, para que el límite de intentos vea la IP real |
| `CORS_ORIGIN` | Orígenes permitidos (coma). También se usa como defensa CSRF |
| `VITE_API_URL` | (build del frontend) URL de la API si no se sirve desde el mismo origen |

## Actualizar una base ya creada
Si la base se creó con una versión anterior del esquema, aplica una sola vez:
```bash
set -a && . ./.env && set +a
docker compose exec -T -e MYSQL_PWD="$DB_ROOT_PASSWORD" mariadb mariadb -u root < database/migracion_001_modulos.sql
```
