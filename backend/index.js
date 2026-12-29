require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { initDB } = require('./db/schema');
const { errors } = require('./lib/http');

if (!process.env.JWT_SECRET) { console.error('❌ JWT_SECRET is not set.'); process.exit(1); }

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(cors({ origin: true, methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'], allowedHeaders: ['Content-Type', 'Authorization', 'X-View-As'], maxAge: 600 }));
const json = express.json({ limit: '2mb' });
app.use((req, res, next) => req.path === '/api/music' || req.path === '/api/films' ? next() : json(req, res, next)); // a song arrives as it is
app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString(), build: 'v5-studio', commit: (process.env.RENDER_GIT_COMMIT || process.env.RAILWAY_GIT_COMMIT_SHA || '').slice(0, 7) }));

for (const name of ['auth', 'users', 'clients', 'projects', 'tasks', 'reports', 'messages', 'deliverables', 'dailyreports', 'teamchat', 'drive', 'sales', 'accounting', 'export', 'brands', 'board', 'posting', 'posts', 'push', 'orion', 'work', 'music', 'trail', 'films', 'pay', 'portal', 'shoots']) {
  app.use(`/api/${name}`, require(`./routes/${name}`));
}
app.use('/api', require('./routes/misc'));
app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errors);

const PORT = process.env.PORT || 5000;
initDB().then(() => { require('./lib/push').start(); return app.listen(PORT, '0.0.0.0', () => console.log(`🚀 Running on port ${PORT}`)); })
  .catch(err => { console.error('❌ Startup failed:', err.message); process.exit(1); });
