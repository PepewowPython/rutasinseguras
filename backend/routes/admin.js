import { Router } from 'express';
import { store } from '../lib/db.js';
import { requireAuth, requireRole } from '../lib/auth.js';
import { ROLES, VALID_USER_STATUS, DEFAULT_SETTINGS } from '../lib/config.js';
import { handler } from '../lib/http.js';
import { recalcularZonas } from '../jobs.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.ADMIN));

// ---- Usuarios ----
router.get('/users', handler('Error al obtener lista de usuarios', async (req, res) => res.json(await store.listUsers())));

router.patch('/users/:id', handler('Error al actualizar usuario', async (req, res) => {
  const { id } = req.params;
  const { role, status, name, phone } = req.body;
  if (role !== undefined) {
    const validos = store.isDatabase() ? (await store.listRoles()).map(r => r.name) : Object.values(ROLES);
    if (!validos.includes(role)) return res.status(400).json({ error: 'Rol inválido' });
  }
  if (status !== undefined && !VALID_USER_STATUS.includes(status)) return res.status(400).json({ error: 'Estado inválido' });
  // Evitar que un admin se bloquee a sí mismo por accidente
  if (String(id) === String(req.user.id) && ((role && role !== ROLES.ADMIN) || status === 'suspendido')) {
    return res.status(400).json({ error: 'No puedes quitarte el rol de administrador ni suspender tu propia cuenta' });
  }
  const updated = await store.updateUser(id, { role, status, name: name ? String(name).slice(0, 100) : undefined, phone: phone !== undefined ? String(phone).slice(0, 20) : undefined });
  if (!updated) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json(updated);
}));

router.delete('/users/:id', handler('Error al eliminar usuario', async (req, res) => {
  if (String(req.params.id) === String(req.user.id)) return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta' });
  const r = await store.deleteUser(req.params.id);
  if (r === 'notfound') return res.status(404).json({ error: 'Usuario no encontrado' });
  if (r === 'inuse') return res.status(409).json({ error: 'No se puede eliminar: el usuario tiene moderaciones registradas. Suspéndelo en su lugar.' });
  res.json({ message: 'Usuario eliminado exitosamente' });
}));

// ---- Roles (RF-15) ----
router.get('/roles', handler('Error al listar roles', async (req, res) => res.json(await store.listRoles())));

router.post('/roles', handler('Error al crear rol', async (req, res) => {
  const { name, description, accessLevel } = req.body;
  const nivel = parseInt(accessLevel, 10);
  if (typeof name !== 'string' || name.trim().length < 3 || name.length > 50) return res.status(400).json({ error: 'Nombre de rol inválido' });
  if (!(nivel >= 1 && nivel <= 3)) return res.status(400).json({ error: 'El nivel de acceso debe estar entre 1 y 3' });
  res.status(201).json(await store.createRole({ name: name.trim(), description: String(description || '').slice(0, 255), accessLevel: nivel }));
}));

router.patch('/roles/:id', handler('Error al actualizar rol', async (req, res) => {
  const { description, accessLevel } = req.body;
  const nivel = accessLevel !== undefined ? parseInt(accessLevel, 10) : undefined;
  if (nivel !== undefined && !(nivel >= 1 && nivel <= 3)) return res.status(400).json({ error: 'El nivel de acceso debe estar entre 1 y 3' });
  const r = await store.updateRole(req.params.id, { description: description !== undefined ? String(description).slice(0, 255) : undefined, accessLevel: nivel });
  if (!r) return res.status(404).json({ error: 'Rol no encontrado' });
  res.json(r);
}));

router.delete('/roles/:id', handler('Error al eliminar rol', async (req, res) => {
  const r = await store.deleteRole(req.params.id);
  if (r === 'notfound') return res.status(404).json({ error: 'Rol no encontrado' });
  if (r === 'core') return res.status(400).json({ error: 'Los roles base del sistema no se pueden eliminar' });
  if (r === 'inuse') return res.status(409).json({ error: 'Hay usuarios con este rol; reasígnalos primero' });
  res.json({ message: 'Rol eliminado' });
}));

// ---- Configuraciones críticas (RN-15: solo administradores) ----
router.get('/config', handler('Error al leer la configuración', async (req, res) => res.json(await store.getConfig())));

router.put('/config/:clave', handler('Error al guardar la configuración', async (req, res) => {
  const { clave } = req.params;
  const valor = Number(req.body.value);
  if (!(clave in DEFAULT_SETTINGS)) return res.status(404).json({ error: 'Parámetro desconocido' });
  if (!Number.isInteger(valor) || valor < 1 || valor > 100000) return res.status(400).json({ error: 'El valor debe ser un entero positivo' });
  if (!(await store.setConfig(clave, valor))) return res.status(404).json({ error: 'Parámetro desconocido' });
  res.json(await store.getConfig());
}));

// Fuerza el recálculo de zonas (RF-07) sin esperar al ciclo periódico
router.post('/zones/recalculate', handler('Error al recalcular zonas', async (req, res) => res.json(await recalcularZonas())));
router.get('/zones/history', handler('Error al leer el historial de riesgo', async (req, res) => res.json(await store.listZoneHistory(100))));

// ---- Auditoría ----
router.get('/audit', handler('Error al leer la auditoría', async (req, res) => res.json(await store.listAudit(Math.min(500, parseInt(req.query.limit, 10) || 100)))));

export default router;
