// Capa de datos: incidentes, zonas, usuarios (administración) y contactos de confianza.
// Usa MariaDB cuando está disponible y, si no, el archivo db.json (modo demo).

const ZONE_COLORS = { alto: '#840505', medio: '#F0C862', bajo: '#518555' };
const ROLE_NAMES = ['Administrador', 'Moderador', 'Analista de Seguridad', 'Usuario Ciudadano'];

// El esquema usa 'bloqueado'/'inactivo'; la API expone 'suspendido'
export const statusFromDb = (estado) => (estado === 'activo' ? 'activo' : 'suspendido');
const statusToDb = (status) => (status === 'activo' ? 'activo' : 'bloqueado');

const toId = (id) => {
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const mapIncident = (r) => ({
  id: String(r.id_incidente),
  title: r.titulo || r.tipo_incidente,
  type: r.tipo_incidente,
  description: r.descripcion || '',
  latitude: Number(r.latitud),
  longitude: Number(r.longitud),
  ubicacion: r.ubicacion,
  date: new Date(r.fecha_reporte).toISOString(),
  reportedBy: r.reportado_por || 'Anónimo',
  reporterId: r.id_usuario == null ? null : String(r.id_usuario),
  status: r.estado,
  notes: r.notas || '',
  ...(r.id_moderador != null ? { moderatedBy: String(r.id_moderador) } : {}),
  ...(r.fecha_moderacion ? { moderatedAt: new Date(r.fecha_moderacion).toISOString() } : {})
});

const mapZone = (r) => {
  const level = String(r.nivel_riesgo).toLowerCase();
  return {
    id: String(r.id_zona),
    name: r.nombre_zona,
    level,
    latitude: Number(r.latitud),
    longitude: Number(r.longitud),
    radius: r.radio_metros,
    description: r.descripcion || '',
    color: ZONE_COLORS[level] || ZONE_COLORS.alto
  };
};

const mapUser = (r) => ({
  id: String(r.id_usuario),
  name: r.nombre,
  email: r.correo,
  phone: r.telefono || '',
  role: r.nombre_rol,
  status: statusFromDb(r.estado)
});

export function createStore({ getPool, isReady, readDB, writeDB }) {
  const useMaria = () => isReady() && getPool();

  return {
    // ---------------- Incidentes ----------------
    async listIncidents() {
      if (useMaria()) {
        const [rows] = await getPool().query('SELECT * FROM incidentes ORDER BY fecha_reporte DESC, id_incidente DESC');
        return rows.map(mapIncident);
      }
      return (await readDB()).incidents;
    },

    async createIncident({ title, type, description, latitude, longitude, ubicacion, reportedBy, reporterId }) {
      if (useMaria()) {
        const [res] = await getPool().query(
          `INSERT INTO incidentes (id_usuario, titulo, reportado_por, tipo_incidente, descripcion, latitud, longitud, ubicacion, estado, notas)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', 'Pendiente de moderación comunitaria')`,
          [toId(reporterId), title, reportedBy, type, description, latitude, longitude, ubicacion]
        );
        const [rows] = await getPool().query('SELECT * FROM incidentes WHERE id_incidente = ?', [res.insertId]);
        return mapIncident(rows[0]);
      }
      const db = await readDB();
      const incident = {
        id: `inc-${Date.now()}`, title, type, description, latitude, longitude, ubicacion,
        date: new Date().toISOString(), reportedBy, reporterId: reporterId ?? null,
        status: 'pendiente', notes: 'Pendiente de moderación comunitaria'
      };
      db.incidents.push(incident);
      await writeDB(db);
      return incident;
    },

    // patch: { title, type, description, latitude, longitude, ubicacion, status, notes }
    async updateIncident(id, patch, moderatorId) {
      if (useMaria()) {
        const numId = toId(id);
        if (!numId) return null;
        const conn = await getPool().getConnection();
        try {
          await conn.beginTransaction();
          const sets = []; const vals = [];
          const add = (col, v) => { sets.push(`${col} = ?`); vals.push(v); };
          if (patch.title) add('titulo', patch.title);
          if (patch.type) add('tipo_incidente', patch.type);
          if (patch.description !== undefined) add('descripcion', patch.description);
          if (patch.latitude) add('latitud', patch.latitude);
          if (patch.longitude) add('longitud', patch.longitude);
          if (patch.ubicacion) add('ubicacion', patch.ubicacion);
          if (patch.notes !== undefined) add('notas', patch.notes);
          if (patch.status) {
            add('estado', patch.status);
            add('id_moderador', toId(moderatorId));
            sets.push('fecha_moderacion = NOW()');
          }
          if (sets.length) {
            const [r] = await conn.query(`UPDATE incidentes SET ${sets.join(', ')} WHERE id_incidente = ?`, [...vals, numId]);
            if (r.affectedRows === 0) { await conn.rollback(); return null; }
          }
          if (patch.status && patch.status !== 'pendiente') {
            await conn.query(
              'INSERT INTO moderacion_reportes (id_incidente, id_moderador, estado_revision, observaciones) VALUES (?, ?, ?, ?)',
              [numId, toId(moderatorId), patch.status, patch.notes ?? null]
            );
            await conn.query(
              `INSERT INTO reportes (id_incidente, estado) VALUES (?, ?)
               ON DUPLICATE KEY UPDATE estado = VALUES(estado), fecha_publicacion = NOW()`,
              [numId, patch.status === 'aprobado' ? 'publicado' : 'archivado']
            );
          }
          const [rows] = await conn.query('SELECT * FROM incidentes WHERE id_incidente = ?', [numId]);
          await conn.commit();
          return rows[0] ? mapIncident(rows[0]) : null;
        } catch (e) {
          await conn.rollback();
          throw e;
        } finally {
          conn.release();
        }
      }
      const db = await readDB();
      const idx = db.incidents.findIndex(i => i.id === String(id));
      if (idx === -1) return null;
      const inc = db.incidents[idx];
      if (patch.title) inc.title = patch.title;
      if (patch.type) inc.type = patch.type;
      if (patch.description !== undefined) inc.description = patch.description;
      if (patch.latitude) inc.latitude = patch.latitude;
      if (patch.longitude) inc.longitude = patch.longitude;
      if (patch.ubicacion) inc.ubicacion = patch.ubicacion;
      if (patch.notes !== undefined) inc.notes = patch.notes;
      if (patch.status) {
        inc.status = patch.status;
        inc.moderatedBy = String(moderatorId);
        inc.moderatedAt = new Date().toISOString();
      }
      await writeDB(db);
      return inc;
    },

    async deleteIncident(id) {
      if (useMaria()) {
        const numId = toId(id);
        if (!numId) return false;
        const [r] = await getPool().query('DELETE FROM incidentes WHERE id_incidente = ?', [numId]);
        return r.affectedRows > 0;
      }
      const db = await readDB();
      const before = db.incidents.length;
      db.incidents = db.incidents.filter(i => i.id !== String(id));
      if (db.incidents.length === before) return false;
      await writeDB(db);
      return true;
    },

    // ---------------- Zonas ----------------
    async listZones() {
      if (useMaria()) {
        const [rows] = await getPool().query('SELECT * FROM zonas_riesgo ORDER BY id_zona');
        return rows.map(mapZone);
      }
      return (await readDB()).zones;
    },

    // ---------------- Usuarios (administración) ----------------
    async listUsers() {
      if (useMaria()) {
        const [rows] = await getPool().query(
          `SELECT u.*, r.nombre_rol FROM usuarios u LEFT JOIN roles r ON r.id_rol = u.id_rol ORDER BY u.id_usuario`
        );
        return rows.map(mapUser);
      }
      return (await readDB()).users.map(({ password, ...u }) => u);
    },

    async updateUser(id, { role, status, name, phone }) {
      if (useMaria()) {
        const numId = toId(id);
        if (!numId) return null;
        const sets = []; const vals = [];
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
        const [rows] = await getPool().query(
          `SELECT u.*, r.nombre_rol FROM usuarios u LEFT JOIN roles r ON r.id_rol = u.id_rol WHERE u.id_usuario = ?`, [numId]
        );
        return rows[0] ? mapUser(rows[0]) : null;
      }
      const db = await readDB();
      const idx = db.users.findIndex(u => u.id === String(id));
      if (idx === -1) return null;
      const u = db.users[idx];
      if (role) u.role = role;
      if (status) u.status = status;
      if (name) u.name = name;
      if (phone !== undefined) u.phone = phone;
      await writeDB(db);
      const { password, ...safe } = u;
      return safe;
    },

    // Devuelve 'ok' | 'notfound' | 'inuse' (tiene moderaciones registradas)
    async deleteUser(id) {
      if (useMaria()) {
        const numId = toId(id);
        if (!numId) return 'notfound';
        try {
          const [r] = await getPool().query('DELETE FROM usuarios WHERE id_usuario = ?', [numId]);
          return r.affectedRows > 0 ? 'ok' : 'notfound';
        } catch (e) {
          if (e.code === 'ER_ROW_IS_REFERENCED_2') return 'inuse';
          throw e;
        }
      }
      const db = await readDB();
      const before = db.users.length;
      db.users = db.users.filter(u => u.id !== String(id));
      if (db.users.length === before) return 'notfound';
      await writeDB(db);
      return 'ok';
    },

    // ---------------- Contactos de confianza ----------------
    async getContacts(userId) {
      if (useMaria()) {
        const numId = toId(userId);
        if (!numId) return [];
        const [rows] = await getPool().query(
          'SELECT nombre_contacto, telefono, relacion FROM contactos_confianza WHERE id_usuario = ? ORDER BY id_contacto', [numId]
        );
        return rows.map(r => ({ name: r.nombre_contacto, phone: r.telefono, ...(r.relacion ? { relacion: r.relacion } : {}) }));
      }
      const u = (await readDB()).users.find(x => String(x.id) === String(userId));
      return u?.contacts || [];
    },

    // Reemplaza la lista completa. Devuelve null si el usuario no existe.
    async setContacts(userId, contacts) {
      if (useMaria()) {
        const numId = toId(userId);
        if (!numId) return null;
        const conn = await getPool().getConnection();
        try {
          await conn.beginTransaction();
          const [u] = await conn.query('SELECT 1 FROM usuarios WHERE id_usuario = ?', [numId]);
          if (!u[0]) { await conn.rollback(); return null; }
          await conn.query('DELETE FROM contactos_confianza WHERE id_usuario = ?', [numId]);
          for (const c of contacts) {
            await conn.query(
              'INSERT INTO contactos_confianza (id_usuario, nombre_contacto, telefono, relacion) VALUES (?, ?, ?, ?)',
              [numId, c.name, c.phone, c.relacion ?? null]
            );
          }
          await conn.commit();
        } catch (e) {
          await conn.rollback();
          throw e;
        } finally {
          conn.release();
        }
        return contacts;
      }
      const db = await readDB();
      const idx = db.users.findIndex(u => String(u.id) === String(userId));
      if (idx === -1) return null;
      db.users[idx].contacts = contacts;
      await writeDB(db);
      return contacts;
    }
  };
}

export { ROLE_NAMES };
