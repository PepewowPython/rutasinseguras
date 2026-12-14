import { Router } from 'express';
import { store } from '../lib/db.js';
import { requireAuth, requireRole } from '../lib/auth.js';
import { ROLES } from '../lib/config.js';
import { handler } from '../lib/http.js';
import { franja } from '../lib/risk.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.ANALYST));

// RN-16: las estadísticas se calculan SOLO con incidentes validados (aprobados)
async function calcular() {
  const [todos, zonas] = await Promise.all([store.listIncidents(), store.listZones()]);
  const validos = todos.filter(i => i.status === 'aprobado');

  const byType = {};
  validos.forEach(i => { byType[i.type] = (byType[i.type] || 0) + 1; });
  const hourly = { Mañana: 0, Tarde: 0, Noche: 0, Madrugada: 0 };
  validos.forEach(i => { const f = franja(new Date(i.date).getHours()); hourly[f.charAt(0).toUpperCase() + f.slice(1)]++; });

  const riskIndex = Math.min(9.5, parseFloat((validos.length * 1.2 + zonas.length * 0.8).toFixed(1)));
  return {
    totalIncidents: validos.length,
    approvedIncidents: validos.length,
    // Contadores de la cola de moderación (no son estadísticas de seguridad)
    pendingIncidents: todos.filter(i => i.status === 'pendiente').length,
    rejectedIncidents: todos.filter(i => i.status === 'rechazado').length,
    byType, hourly, riskIndex,
    peakHours: '20:00 - 23:00 hrs',
    mostFrequentType: Object.entries(byType).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Hurto',
    zonesCount: zonas.length,
    zonesByLevel: zonas.reduce((acc, z) => { acc[z.level] = (acc[z.level] || 0) + 1; return acc; }, {}),
    calculatedAt: new Date().toISOString()
  };
}

router.get('/metrics', handler('Error al calcular métricas analíticas', async (req, res) => res.json(await calcular())));

const csv = (v) => `"${String(v).replace(/"/g, '""')}"`;
// RF-16: informe descargable. Se guarda en la tabla estadisticas (RI-16) cuando hay base de datos.
router.get('/export', handler('Error al generar el informe', async (req, res) => {
  const m = await calcular();
  if (store.isDatabase()) await store.saveReport('Informe de seguridad (CSV)', m);
  const filas = [
    ['Informe de seguridad - Rutas Inseguras'], ['Generado', m.calculatedAt], ['Solo incidentes aprobados'], [],
    ['Total de incidentes validados', m.totalIncidents], ['Índice de riesgo', m.riskIndex], ['Zonas monitoreadas', m.zonesCount], [],
    ['Tipo de incidente', 'Total'], ...Object.entries(m.byType), [],
    ['Franja horaria', 'Total'], ...Object.entries(m.hourly)
  ];
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="informe_seguridad.csv"' });
  res.send('﻿' + filas.map(f => f.map(csv).join(',')).join('\r\n'));
}));

router.get('/reports', handler('Error al listar informes', async (req, res) => res.json(await store.listReports(20))));

export default router;
