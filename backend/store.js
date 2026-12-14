// Capa de datos única del backend (RNF-10 / RNF-14: los endpoints nunca consultan la BD directamente,
// así se puede añadir una caché Redis en la Fase 2 decorando este módulo).
// Usa MySQL cuando está disponible; si no, el archivo db.json (modo demo, solo funciones básicas).

import { haversine } from './lib/geo.js';

const ZONE_COLORS = { alto: '#840505', medio: '#F0C862', bajo: '#518555' };
const CORE_ROLES = ['Administrador', 'Moderador', 'Analista de Seguridad', 'Usuario Ciudadano'];

export const statusFromDb = (estado) => (estado === 'activo' ? 'activo' : 'suspendido');
const statusToDb = (status) => (status === 'activo' ? 'activo' : 'bloqueado');
const toId = (id) => { const n = Number(id); return Number.isInteger(n) && n > 0 ? n : null; };
const iso = (d) => (d ? new Date(d).toISOString() : null);

export class NoDatabaseError extends Error {
  constructor() { super('Esta función requiere la base de datos MySQL'); this.code = 'NO_DB'; }
}

const mapIncident = (r) => ({
  id: String(r.id_incidente),
  title: r.titulo || r.tipo_incidente,
  type: r.tipo_incidente,
  description: r.descripcion || '',
  latitude: Number(r.latitud),
  longitude: Number(r.longitud),
  ubicacion: r.ubicacion,
  date: iso(r.fecha_reporte),
  reportedBy: r.autor || 'Anónimo',
  reporterId: r.id_usuario == null ? null : String(r.id_usuario),
  status: r.estado,
  notes: r.notas || '',
  ...(r.id_moderador != null ? { moderatedBy: String(r.id_moderador) } : {}),
  ...(r.fecha_moderacion ? { moderatedAt: iso(r.fecha_moderacion) } : {})
});

const mapZone = (r) => {
  const level = String(r.nivel_riesgo).toLowerCase();
  return {
    id: String(r.id_zona), name: r.nombre_zona, level, baseLevel: String(r.nivel_base).toLowerCase(),
    latitude: Number(r.latitud), longitude: Number(r.longitud), radius: r.radio_metros,
    description: r.descripcion || '', color: ZONE_COLORS[level] || ZONE_COLORS.alto
  };
};

const mapUser = (r) => ({
  id: String(r.id_usuario), name: r.nombre, email: r.correo, phone: r.telefono || '',
  role: r.nombre_rol || 'Usuario Ciudadano', status: statusFromDb(r.estado)
});

const USER_SELECT = `SELECT u.*, r.nombre_rol FROM usuarios u LEFT JOIN roles r ON r.id_rol = u.id_rol`;
const INCIDENT_SELECT = `SELECT i.*, u.nombre AS autor FROM incidentes i LEFT JOIN usuarios u ON u.id_usuario = i.id_usuario`;

export function createStore({ getPool, isReady, readDB, writeDB }) {
  const useDb = () => isReady() && getPool();
  const pool = () => { if (!useDb()) throw new NoDatabaseError(); return getPool(); };
  const ventanas = new Map(); // límite de intentos en modo demo (sin base de datos)

  const withTx = async (fn) => {
    const conn = await pool().getConnection();
    try { await conn.beginTransaction(); const r = await fn(conn); await conn.commit(); return r; }
    catch (e) { await conn.rollback(); throw e; }
    finally { conn.release(); }
  };

  const store = {
    isDatabase: () => !!useDb(),

    // ======================= Usuarios =======================
    async findUserByEmail(email) {
      if (useDb()) {
        const [rows] = await getPool().query(`${USER_SELECT} WHERE LOWER(u.correo) = LOWER(?) LIMIT 1`, [email]);
        return rows[0] ? { user: mapUser(rows[0]), hash: rows[0].contrasena } : null;
      }
      const u = (await readDB()).users.find(x => x.email.toLowerCase() === String(email).toLowerCase());
      if (!u) return null;
      const { password, ...safe } = u;
      return { user: { role: 'Usuario Ciudadano', status: 'activo', ...safe }, hash: password };
    },

    async findUserById(id) {
      if (useDb()) {
        const numId = toId(id); if (!numId) return null;
        const [rows] = await getPool().query(`${USER_SELECT} WHERE u.id_usuario = ? LIMIT 1`, [numId]);
        return rows[0] ? { ...mapUser(rows[0]), contacts: await store.getContacts(numId) } : null;
      }
      const u = (await readDB()).users.find(x => String(x.id) === String(id));
      if (!u) return null;
      const { password, ...safe } = u;
      return { role: 'Usuario Ciudadano', status: 'activo', contacts: [], ...safe };
    },

    async createUser({ name, email, hash, phone }) {
      if (useDb()) {
        const [rr] = await getPool().query("SELECT id_rol FROM roles WHERE nombre_rol = 'Usuario Ciudadano' LIMIT 1");
        const [res] = await getPool().query(
          'INSERT INTO usuarios (nombre, correo, contrasena, telefono, estado, id_rol) VALUES (?, ?, ?, ?, ?, ?)',
          [name, email.toLowerCase(), hash, phone || '', 'activo', rr[0]?.id_rol || 3]
        );
        return store.findUserById(res.insertId);
      }
      const db = await readDB();
      const user = { id: String(Date.now()), name, email: email.toLowerCase(), password: hash, phone: phone || '', role: 'Usuario Ciudadano', status: 'activo', contacts: [] };
      db.users.push(user); await writeDB(db);
      const { password, ...safe } = user; return safe;
    },

    async updateProfile(id, { name, phone }) {
      if (useDb()) {
        const sets = [], vals = [];
        if (name) { sets.push('nombre = ?'); vals.push(name); }
        if (phone !== undefined) { sets.push('telefono = ?'); vals.push(phone); }
        if (sets.length) await getPool().query(`UPDATE usuarios SET ${sets.join(', ')} WHERE id_usuario = ?`, [...vals, toId(id)]);
        return store.findUserById(id);
      }
      const db = await readDB(); const u = db.users.find(x => String(x.id) === String(id)); if (!u) return null;
      if (name) u.name = name; if (phone !== undefined) u.phone = phone;
      await writeDB(db); return store.findUserById(id);
    },

    async getPasswordHash(id) {
      if (useDb()) { const [r] = await getPool().query('SELECT contrasena FROM usuarios WHERE id_usuario = ?', [toId(id)]); return r[0]?.contrasena || null; }
      return (await readDB()).users.find(x => String(x.id) === String(id))?.password || null;
    },

    async setPassword(id, hash) {
      if (useDb()) { await getPool().query('UPDATE usuarios SET contrasena = ? WHERE id_usuario = ?', [hash, toId(id)]); return; }
      const db = await readDB(); const u = db.users.find(x => String(x.id) === String(id)); if (u) { u.password = hash; await writeDB(db); }
    },

    // Recuperación de contraseña: solo se guarda el hash SHA-256 del token
    async createResetToken(userId, tokenHash, minutes = 30) {
      await pool().query('UPDATE recuperacion_clave SET usado = 1 WHERE id_usuario = ? AND usado = 0', [toId(userId)]);
      await pool().query('INSERT INTO recuperacion_clave (id_usuario, token_hash, expira) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))', [toId(userId), tokenHash, minutes]);
    },
    async consumeResetToken(tokenHash) {
      return withTx(async (conn) => {
        const [rows] = await conn.query('SELECT id_recuperacion, id_usuario FROM recuperacion_clave WHERE token_hash = ? AND usado = 0 AND expira > NOW() FOR UPDATE', [tokenHash]);
        if (!rows[0]) return null;
        await conn.query('UPDATE recuperacion_clave SET usado = 1 WHERE id_recuperacion = ?', [rows[0].id_recuperacion]);
        return String(rows[0].id_usuario);
      });
    },

    // ---- Administración de usuarios ----
    async listUsers() {
      if (useDb()) { const [rows] = await getPool().query(`${USER_SELECT} ORDER BY u.id_usuario`); return rows.map(mapUser); }
      return (await readDB()).users.map(({ password, ...u }) => u);
    },

    async updateUser(id, { role, status, name, phone }) {
      if (useDb()) {
        const numId = toId(id); if (!numId) return null;
        const sets = [], vals = [];
        if (role) {
          const [rr] = await getPool().query('SELECT id_rol FROM roles WHERE nombre_rol = ? LIMIT 1', [role]);
          if (!rr[0]) return null;
          sets.push('id_rol = ?'); vals.push(rr[0].id_rol);
        }
        if (status) { sets.push('estado = ?'); vals.push(statusToDb(status)); }
        if (name) { sets.push('nombre = ?'); vals.push(name); }
        if (phone !== undefined) { sets.push('telefono = ?'); vals.push(phone); }
        if (sets.length) {
          const [r] = await getPool().query(`UPDATE usuarios SET ${sets.join(', ')} WHERE id_usuario = ?`, [...vals, numId]);
          if (r.affectedRows === 0) return null;
        }
        const [rows] = await getPool().query(`${USER_SELECT} WHERE u.id_usuario = ?`, [numId]);
        return rows[0] ? mapUser(rows[0]) : null;
      }
      const db = await readDB(); const u = db.users.find(x => x.id === String(id)); if (!u) return null;
      if (role) u.role = role; if (status) u.status = status; if (name) u.name = name; if (phone !== undefined) u.phone = phone;
      await writeDB(db); const { password, ...safe } = u; return safe;
    },

    // 'ok' | 'notfound' | 'inuse'
    async deleteUser(id) {
      if (useDb()) {
        const numId = toId(id); if (!numId) return 'notfound';
        try { const [r] = await getPool().query('DELETE FROM usuarios WHERE id_usuario = ?', [numId]); return r.affectedRows > 0 ? 'ok' : 'notfound'; }
        catch (e) { if (e.code === 'ER_ROW_IS_REFERENCED_2') return 'inuse'; throw e; }
      }
      const db = await readDB(); const before = db.users.length;
      db.users = db.users.filter(u => u.id !== String(id));
      if (db.users.length === before) return 'notfound';
      await writeDB(db); return 'ok';
    },

    // ---- Roles ----
    async listRoles() {
      const [rows] = await pool().query('SELECT id_rol, nombre_rol, descripcion, nivel_acceso FROM roles ORDER BY nivel_acceso DESC, id_rol');
      return rows.map(r => ({ id: String(r.id_rol), name: r.nombre_rol, description: r.descripcion || '', accessLevel: r.nivel_acceso, core: CORE_ROLES.includes(r.nombre_rol) }));
    },
    async createRole({ name, description, accessLevel }) {
      const [res] = await pool().query('INSERT INTO roles (nombre_rol, descripcion, nivel_acceso) VALUES (?, ?, ?)', [name, description || '', accessLevel]);
      return (await store.listRoles()).find(r => r.id === String(res.insertId));
    },
    async updateRole(id, { description, accessLevel }) {
      const sets = [], vals = [];
      if (description !== undefined) { sets.push('descripcion = ?'); vals.push(description); }
      if (accessLevel !== undefined) { sets.push('nivel_acceso = ?'); vals.push(accessLevel); }
      if (!sets.length) return (await store.listRoles()).find(r => r.id === String(id)) || null;
      const [r] = await pool().query(`UPDATE roles SET ${sets.join(', ')} WHERE id_rol = ?`, [...vals, toId(id)]);
      return r.affectedRows ? (await store.listRoles()).find(x => x.id === String(id)) : null;
    },
    async deleteRole(id) {
      const role = (await store.listRoles()).find(r => r.id === String(id));
      if (!role) return 'notfound';
      if (role.core) return 'core';
      try { await pool().query('DELETE FROM roles WHERE id_rol = ?', [toId(id)]); return 'ok'; }
      catch (e) { if (e.code === 'ER_ROW_IS_REFERENCED_2') return 'inuse'; throw e; }
    },

    // ======================= Incidentes =======================
    async listIncidents() {
      if (useDb()) { const [rows] = await getPool().query(`${INCIDENT_SELECT} ORDER BY i.fecha_reporte DESC, i.id_incidente DESC`); return rows.map(mapIncident); }
      return (await readDB()).incidents;
    },

    // Vista pública: solo incidentes aprobados Y publicados (tabla reportes); filtro opcional por cercanía
    async listPublicIncidents({ near, limit = 500, offset = 0 } = {}) {
      let list;
      if (useDb()) {
        const [rows] = await getPool().query(
          `${INCIDENT_SELECT} JOIN reportes r ON r.id_incidente = i.id_incidente AND r.estado = 'publicado'
           WHERE i.estado = 'aprobado' ORDER BY i.fecha_reporte DESC, i.id_incidente DESC`);
        list = rows.map(mapIncident);
      } else {
        list = (await readDB()).incidents.filter(i => !i.status || i.status === 'aprobado');
      }
      if (near) list = list.filter(i => haversine(near.lat, near.lng, i.latitude, i.longitude) <= near.radius);
      return list.slice(offset, offset + limit);
    },

    // Incidentes aprobados cuya antigüedad no supera `maxAgeDays` (los vencidos no cuentan para el riesgo)
    async listValidIncidents(maxAgeDays) {
      const limite = Date.now() - maxAgeDays * 86400000;
      return (await store.listIncidents()).filter(i => i.status === 'aprobado' && new Date(i.date).getTime() >= limite);
    },

    async createIncident({ title, type, description, latitude, longitude, ubicacion, reporterId }) {
      if (useDb()) {
        const [res] = await getPool().query(
          `INSERT INTO incidentes (id_usuario, titulo, tipo_incidente, descripcion, latitud, longitud, ubicacion, estado, notas)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente', 'Pendiente de moderación comunitaria')`,
          [toId(reporterId), title, type, description, latitude, longitude, ubicacion]);
        const [rows] = await getPool().query(`${INCIDENT_SELECT} WHERE i.id_incidente = ?`, [res.insertId]);
        return mapIncident(rows[0]);
      }
      const db = await readDB();
      const incident = { id: `inc-${Date.now()}`, title, type, description, latitude, longitude, ubicacion, date: new Date().toISOString(), reportedBy: reporterId ? 'Usuario' : 'Anónimo', reporterId: reporterId ?? null, status: 'pendiente', notes: 'Pendiente de moderación comunitaria' };
      db.incidents.push(incident); await writeDB(db); return incident;
    },

    async updateIncident(id, patch, moderatorId) {
      if (useDb()) {
        const numId = toId(id); if (!numId) return null;
        return withTx(async (conn) => {
          const sets = [], vals = [];
          const add = (col, v) => { sets.push(`${col} = ?`); vals.push(v); };
          if (patch.title) add('titulo', patch.title);
          if (patch.type) add('tipo_incidente', patch.type);
          if (patch.description !== undefined) add('descripcion', patch.description);
          if (patch.latitude) add('latitud', patch.latitude);
          if (patch.longitude) add('longitud', patch.longitude);
          if (patch.ubicacion) add('ubicacion', patch.ubicacion);
          if (patch.notes !== undefined) add('notas', patch.notes);
          if (patch.status) { add('estado', patch.status); add('id_moderador', toId(moderatorId)); sets.push('fecha_moderacion = NOW()'); }
          if (sets.length) {
            const [r] = await conn.query(`UPDATE incidentes SET ${sets.join(', ')} WHERE id_incidente = ?`, [...vals, numId]);
            if (r.affectedRows === 0) return null;
          }
          if (patch.status) {
            if (patch.status !== 'pendiente') {
              await conn.query('INSERT INTO moderacion_reportes (id_incidente, id_moderador, estado_revision, observaciones) VALUES (?, ?, ?, ?)', [numId, toId(moderatorId), patch.status, patch.notes ?? null]);
            }
            if (patch.status === 'aprobado') {
              await conn.query(`INSERT INTO reportes (id_incidente, estado) VALUES (?, 'publicado') ON DUPLICATE KEY UPDATE estado = 'publicado', fecha_publicacion = NOW()`, [numId]);
            } else {
              await conn.query(`UPDATE reportes SET estado = 'archivado' WHERE id_incidente = ?`, [numId]);
            }
          }
          const [rows] = await conn.query(`${INCIDENT_SELECT} WHERE i.id_incidente = ?`, [numId]);
          return rows[0] ? mapIncident(rows[0]) : null;
        });
      }
      const db = await readDB(); const inc = db.incidents.find(i => i.id === String(id)); if (!inc) return null;
      for (const k of ['title', 'type', 'latitude', 'longitude', 'ubicacion']) if (patch[k]) inc[k] = patch[k];
      if (patch.description !== undefined) inc.description = patch.description;
      if (patch.notes !== undefined) inc.notes = patch.notes;
      if (patch.status) { inc.status = patch.status; inc.moderatedBy = String(moderatorId); inc.moderatedAt = new Date().toISOString(); }
      await writeDB(db); return inc;
    },

    async deleteIncident(id) {
      if (useDb()) { const numId = toId(id); if (!numId) return false; const [r] = await getPool().query('DELETE FROM incidentes WHERE id_incidente = ?', [numId]); return r.affectedRows > 0; }
      const db = await readDB(); const before = db.incidents.length;
      db.incidents = db.incidents.filter(i => i.id !== String(id));
      if (db.incidents.length === before) return false;
      await writeDB(db); return true;
    },

    // ======================= Zonas de riesgo =======================
    async listZones() {
      if (useDb()) { const [rows] = await getPool().query('SELECT * FROM zonas_riesgo ORDER BY id_zona'); return rows.map(mapZone); }
      return (await readDB()).zones;
    },
    // Cambia el nivel vigente de una zona y deja constancia en historial_riesgo (RF-07)
    async setZoneLevel(id, nuevo, motivo) {
      const cap = nuevo.charAt(0).toUpperCase() + nuevo.slice(1);
      return withTx(async (conn) => {
        const [rows] = await conn.query('SELECT nivel_riesgo FROM zonas_riesgo WHERE id_zona = ? FOR UPDATE', [toId(id)]);
        if (!rows[0] || rows[0].nivel_riesgo === cap) return false;
        await conn.query('UPDATE zonas_riesgo SET nivel_riesgo = ? WHERE id_zona = ?', [cap, toId(id)]);
        await conn.query('INSERT INTO historial_riesgo (id_zona, nivel_riesgo_anterior, nivel_riesgo_nuevo, motivo) VALUES (?, ?, ?, ?)', [toId(id), rows[0].nivel_riesgo, cap, motivo]);
        return true;
      });
    },
    async listZoneHistory(limit = 50) {
      const [rows] = await pool().query('SELECT h.*, z.nombre_zona FROM historial_riesgo h JOIN zonas_riesgo z ON z.id_zona = h.id_zona ORDER BY h.fecha_actualizacion DESC, h.id_historial DESC LIMIT ?', [limit]);
      return rows.map(r => ({ id: String(r.id_historial), zone: r.nombre_zona, from: r.nivel_riesgo_anterior, to: r.nivel_riesgo_nuevo, reason: r.motivo, date: iso(r.fecha_actualizacion) }));
    },

    // ======================= Configuración =======================
    async getConfig() {
      if (!useDb()) return {};
      const [rows] = await getPool().query('SELECT clave, valor, descripcion FROM configuracion ORDER BY clave');
      return Object.fromEntries(rows.map(r => [r.clave, { value: r.valor, description: r.descripcion }]));
    },
    async setConfig(clave, valor) {
      const [r] = await pool().query('UPDATE configuracion SET valor = ? WHERE clave = ?', [String(valor), clave]);
      return r.affectedRows > 0;
    },

    // ======================= Contactos de confianza =======================
    async getContacts(userId) {
      if (useDb()) {
        const numId = toId(userId); if (!numId) return [];
        const [rows] = await getPool().query('SELECT id_contacto, nombre_contacto, telefono, relacion FROM contactos_confianza WHERE id_usuario = ? ORDER BY id_contacto', [numId]);
        return rows.map(r => ({ id: String(r.id_contacto), name: r.nombre_contacto, phone: r.telefono, ...(r.relacion ? { relacion: r.relacion } : {}) }));
      }
      return (await readDB()).users.find(x => String(x.id) === String(userId))?.contacts || [];
    },
    // Sincroniza la lista: conserva los contactos que no cambian (y sus enlaces de ubicación compartida)
    async setContacts(userId, contacts) {
      if (useDb()) {
        const numId = toId(userId); if (!numId) return null;
        try {
          await withTx(async (conn) => {
            const [u] = await conn.query('SELECT 1 FROM usuarios WHERE id_usuario = ?', [numId]);
            if (!u[0]) throw Object.assign(new Error('nouser'), { code: 'NOUSER' });
            const [actuales] = await conn.query('SELECT id_contacto, nombre_contacto, telefono FROM contactos_confianza WHERE id_usuario = ?', [numId]);
            const restantes = [...actuales];
            const nuevos = [];
            for (const c of contacts) {
              const i = restantes.findIndex(a => a.nombre_contacto === c.name && a.telefono === c.phone);
              if (i >= 0) restantes.splice(i, 1); else nuevos.push(c);
            }
            for (const r of restantes) await conn.query('DELETE FROM contactos_confianza WHERE id_contacto = ?', [r.id_contacto]);
            for (const c of nuevos) await conn.query('INSERT INTO contactos_confianza (id_usuario, nombre_contacto, telefono, relacion) VALUES (?, ?, ?, ?)', [numId, c.name, c.phone, c.relacion ?? null]);
          });
        } catch (e) { if (e.code === 'NOUSER') return null; throw e; }
        return store.getContacts(numId);
      }
      const db = await readDB(); const u = db.users.find(x => String(x.id) === String(userId)); if (!u) return null;
      u.contacts = contacts; await writeDB(db); return contacts;
    },

    // ======================= Ubicación, alertas y uso compartido =======================
    async saveLocation(userId, lat, lng) {
      await pool().query('INSERT INTO ubicaciones (id_usuario, latitud, longitud) VALUES (?, ?, ?)', [toId(userId), lat, lng]);
    },
    async lastLocation(userId) {
      const [r] = await pool().query('SELECT latitud, longitud, fecha_hora FROM ubicaciones WHERE id_usuario = ? ORDER BY fecha_hora DESC, id_ubicacion DESC LIMIT 1', [toId(userId)]);
      return r[0] ? { latitude: Number(r[0].latitud), longitude: Number(r[0].longitud), at: iso(r[0].fecha_hora) } : null;
    },
    async purgeLocations(days) { await pool().query('DELETE FROM ubicaciones WHERE fecha_hora < DATE_SUB(NOW(), INTERVAL ? DAY)', [days]); },

    async getPrefs(userId) {
      const [r] = await pool().query('SELECT tipo_alerta, estado FROM preferencias_alertas WHERE id_usuario = ?', [toId(userId)]);
      return r.map(x => ({ type: x.tipo_alerta, enabled: !!x.estado }));
    },
    async setPref(userId, type, enabled) {
      const [u] = await pool().query('UPDATE preferencias_alertas SET estado = ? WHERE id_usuario = ? AND tipo_alerta = ?', [enabled ? 1 : 0, toId(userId), type]);
      if (!u.affectedRows) await pool().query('INSERT INTO preferencias_alertas (id_usuario, tipo_alerta, estado) VALUES (?, ?, ?)', [toId(userId), type, enabled ? 1 : 0]);
    },
    // Crea la alerta salvo que haya una igual en los últimos `minutes` minutos
    async createAlert(userId, type, description, minutes = 30) {
      const [dup] = await pool().query('SELECT 1 FROM alertas WHERE id_usuario = ? AND tipo_alerta = ? AND descripcion = ? AND fecha_alerta > DATE_SUB(NOW(), INTERVAL ? MINUTE) LIMIT 1', [toId(userId), type, description, minutes]);
      if (dup[0]) return null;
      const [res] = await pool().query('INSERT INTO alertas (id_usuario, tipo_alerta, descripcion) VALUES (?, ?, ?)', [toId(userId), type, description]);
      return String(res.insertId);
    },
    async listAlerts(userId, limit = 50) {
      const [r] = await pool().query("SELECT id_alerta, tipo_alerta, descripcion, fecha_alerta, estado FROM alertas WHERE id_usuario = ? AND estado != 'descartada' ORDER BY fecha_alerta DESC, id_alerta DESC LIMIT ?", [toId(userId), limit]);
      return r.map(x => ({ id: String(x.id_alerta), type: x.tipo_alerta, description: x.descripcion, date: iso(x.fecha_alerta), status: x.estado }));
    },
    async setAlertStatus(id, userId, estado) {
      const [r] = await pool().query('UPDATE alertas SET estado = ? WHERE id_alerta = ? AND id_usuario = ?', [estado, toId(id), toId(userId)]);
      return r.affectedRows > 0;
    },

    async createShare(userId, contactId, token) {
      return withTx(async (conn) => {
        const [c] = await conn.query('SELECT nombre_contacto, telefono FROM contactos_confianza WHERE id_contacto = ? AND id_usuario = ?', [toId(contactId), toId(userId)]);
        if (!c[0]) return null;
        await conn.query("UPDATE ubicaciones_compartidas SET estado = 'finalizada', fecha_fin = NOW() WHERE id_usuario = ? AND id_contacto = ? AND estado = 'activa'", [toId(userId), toId(contactId)]);
        const [res] = await conn.query('INSERT INTO ubicaciones_compartidas (id_usuario, id_contacto, token_publico) VALUES (?, ?, ?)', [toId(userId), toId(contactId), token]);
        return { id: String(res.insertId), token, contact: { name: c[0].nombre_contacto, phone: c[0].telefono } };
      });
    },
    async listShares(userId) {
      const [r] = await pool().query(
        `SELECT uc.id_compartido, uc.token_publico, uc.fecha_inicio, c.id_contacto, c.nombre_contacto, c.telefono
         FROM ubicaciones_compartidas uc JOIN contactos_confianza c ON c.id_contacto = uc.id_contacto
         WHERE uc.id_usuario = ? AND uc.estado = 'activa' ORDER BY uc.fecha_inicio DESC`, [toId(userId)]);
      return r.map(x => ({ id: String(x.id_compartido), token: x.token_publico, since: iso(x.fecha_inicio), contact: { id: String(x.id_contacto), name: x.nombre_contacto, phone: x.telefono } }));
    },
    async stopShare(id, userId) {
      const [r] = await pool().query("UPDATE ubicaciones_compartidas SET estado = 'finalizada', fecha_fin = NOW() WHERE id_compartido = ? AND id_usuario = ? AND estado = 'activa'", [toId(id), toId(userId)]);
      return r.affectedRows > 0;
    },
    async hasActiveShare(userId) {
      const [r] = await pool().query("SELECT 1 FROM ubicaciones_compartidas WHERE id_usuario = ? AND estado = 'activa' LIMIT 1", [toId(userId)]);
      return !!r[0];
    },
    // Lo que ve el contacto autorizado con el enlace secreto
    async getShareByToken(token) {
      const [r] = await pool().query(
        `SELECT uc.estado, uc.id_usuario, uc.fecha_inicio, u.nombre FROM ubicaciones_compartidas uc JOIN usuarios u ON u.id_usuario = uc.id_usuario WHERE uc.token_publico = ?`, [token]);
      if (!r[0]) return null;
      const loc = r[0].estado === 'activa' ? await store.lastLocation(r[0].id_usuario) : null;
      return { active: r[0].estado === 'activa', name: r[0].nombre, since: iso(r[0].fecha_inicio), location: loc };
    },

    // ======================= Rutas, estadísticas y auditoría =======================
    async saveRoute(userId, { origin, destination, distance, duration, level, alt }) {
      return withTx(async (conn) => {
        const [res] = await conn.query('INSERT INTO rutas (id_usuario, origen, destino, distancia, duracion_estimada_min, nivel_riesgo) VALUES (?, ?, ?, ?, ?, ?)', [toId(userId), String(origin).slice(0, 255), String(destination).slice(0, 255), distance, duration, level]);
        if (alt) await conn.query('INSERT INTO alternativas_ruta (id_ruta, descripcion, distancia_alt, duracion_min, nivel_riesgo) VALUES (?, ?, ?, ?, ?)', [res.insertId, alt.description, alt.distance, alt.duration, alt.level]);
        return String(res.insertId);
      });
    },
    async listRoutes(userId, limit = 20) {
      const [r] = await pool().query(
        `SELECT r.id_ruta, r.origen, r.destino, r.distancia, r.duracion_estimada_min, r.nivel_riesgo, r.fecha_consulta,
                a.distancia_alt, a.duracion_min, a.nivel_riesgo AS riesgo_alt
         FROM rutas r LEFT JOIN alternativas_ruta a ON a.id_ruta = r.id_ruta
         WHERE r.id_usuario = ? ORDER BY r.fecha_consulta DESC, r.id_ruta DESC LIMIT ?`, [toId(userId), limit]);
      return r.map(x => ({ id: String(x.id_ruta), origin: x.origen, destination: x.destino, distance: Number(x.distancia), duration: x.duracion_estimada_min, level: x.nivel_riesgo, date: iso(x.fecha_consulta), alternative: x.distancia_alt == null ? null : { distance: Number(x.distancia_alt), duration: x.duracion_min, level: x.riesgo_alt } }));
    },
    async saveReport(tipo, resultado) {
      await pool().query('INSERT INTO estadisticas (tipo_reporte, resultado) VALUES (?, ?)', [tipo, JSON.stringify(resultado)]);
    },
    async listReports(limit = 20) {
      const [r] = await pool().query('SELECT id_estadistica, tipo_reporte, fecha_generacion, resultado FROM estadisticas ORDER BY fecha_generacion DESC, id_estadistica DESC LIMIT ?', [limit]);
      return r.map(x => ({ id: String(x.id_estadistica), type: x.tipo_reporte, date: iso(x.fecha_generacion), result: typeof x.resultado === 'string' ? JSON.parse(x.resultado) : x.resultado }));
    },
    async listAudit(limit = 100) {
      const [r] = await pool().query(`SELECT a.id_auditoria, COALESCE(u.correo, 'SISTEMA') AS ejecutado_por, a.accion, a.detalles, a.fecha_hora FROM auditoria a LEFT JOIN usuarios u ON a.id_usuario = u.id_usuario ORDER BY a.fecha_hora DESC, a.id_auditoria DESC LIMIT ?`, [limit]);
      return r.map(x => ({ id: String(x.id_auditoria), by: x.ejecutado_por, action: x.accion, details: x.detalles || '', date: iso(x.fecha_hora) }));
    },

    // ======================= Límite de intentos (compartido entre instancias) =======================
    // true si la clave ya alcanzó `max` intentos dentro de la ventana
    async rateBlocked(clave, max, windowSec) {
      if (useDb()) {
        const [r] = await getPool().query('SELECT cuenta FROM intentos_acceso WHERE clave = ? AND inicio > DATE_SUB(NOW(), INTERVAL ? SECOND)', [clave, windowSec]);
        return !!r[0] && r[0].cuenta >= max;
      }
      const v = ventanas.get(clave); return !!v && Date.now() - v.inicio < windowSec * 1000 && v.cuenta >= max;
    },
    async rateHit(clave, windowSec) {
      if (useDb()) {
        await getPool().query(
          `INSERT INTO intentos_acceso (clave, cuenta, inicio) VALUES (?, 1, NOW())
           ON DUPLICATE KEY UPDATE cuenta = IF(inicio < DATE_SUB(NOW(), INTERVAL ? SECOND), 1, cuenta + 1),
                                   inicio = IF(inicio < DATE_SUB(NOW(), INTERVAL ? SECOND), NOW(), inicio)`, [clave, windowSec, windowSec]);
        return;
      }
      const v = ventanas.get(clave);
      if (!v || Date.now() - v.inicio > windowSec * 1000) ventanas.set(clave, { inicio: Date.now(), cuenta: 1 }); else v.cuenta += 1;
    },
    async ratePurge(windowSec) {
      if (useDb()) await getPool().query('DELETE FROM intentos_acceso WHERE inicio < DATE_SUB(NOW(), INTERVAL ? SECOND)', [windowSec]);
    }
  };
  return store;
}
