import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import { IS_PRODUCTION, PORT, ORIGENES_PERMITIDOS } from './lib/config.js';
import { initDatabase, store } from './lib/db.js';
import { iniciarTareas } from './jobs.js';
import authRoutes from './routes/auth.js';
import devRoutes from './routes/dev.js';
import incidentRoutes from './routes/incidents.js';
import adminRoutes from './routes/admin.js';
import moderatorRoutes from './routes/moderator.js';
import analyticsRoutes from './routes/analytics.js';
import routingRoutes from './routes/routing.js';
import locationRoutes from './routes/locations.js';
import alertRoutes from './routes/alerts.js';
import shareRoutes from './routes/share.js';

await initDatabase();

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const startedAt = Date.now();

app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : process.env.TRUST_PROXY);

// RNF-06: en producción detrás del proxy HTTPS, cualquier petición HTTP se redirige a HTTPS
app.use((req, res, next) => {
  if (IS_PRODUCTION && req.headers['x-forwarded-proto'] === 'http') return res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
  next();
});

// Cabeceras de seguridad + Content-Security-Policy (Leaflet, OSM y Google Fonts son los únicos orígenes externos)
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", 'https://unpkg.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://unpkg.com', 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org', 'https://unpkg.com'],
      'connect-src': ["'self'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
      'upgrade-insecure-requests': null
    }
  },
  crossOriginEmbedderPolicy: false
}));

app.use(cors({ origin: (origin, cb) => cb(null, !origin || ORIGENES_PERMITIDOS.includes(origin)), credentials: true }));
// Defensa CSRF adicional (la cookie ya es SameSite=Strict): las escrituras desde un navegador deben venir de un origen permitido
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !ORIGENES_PERMITIDOS.includes(origin)) return res.status(403).json({ error: 'Origen no permitido' });
  next();
});
app.use(express.json({ limit: '100kb' }));
app.use(morgan('dev'));

// Monitoreo (RNF-07): disponibilidad del proceso y de la base de datos
app.get('/api/health', (req, res) => res.json({ status: 'ok', database: store.isDatabase() ? 'mysql' : 'demo', uptimeSeconds: Math.round((Date.now() - startedAt) / 1000) }));

app.use('/api/auth', authRoutes);
app.use('/api/dev', devRoutes);
app.use('/api', incidentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/moderator', moderatorRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/routes', routingRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/share', shareRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Recurso no encontrado' }));

// Frontend compilado (React) y enrutamiento del lado del cliente
const clientDistPath = path.join(__dirname, '../frontend/dist');
app.use(express.static(clientDistPath));
app.get('*', (req, res) => {
  res.sendFile(path.join(clientDistPath, 'index.html'), (err) => {
    if (err) res.status(200).send('<h2>Servidor Backend Activo</h2><p>Compila el frontend (<code>npm run build</code> en frontend/) o abre http://localhost:5173 en desarrollo.</p>');
  });
});

app.listen(PORT, () => {
  console.log(`Backend en http://localhost:${PORT}`);
  iniciarTareas();
});
