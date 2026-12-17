const express = require('express');
const client = require('prom-client');

const app = express();
const PORT = 4000;

app.use(express.json());

// Siapkan registry Prometheus dan aktifkan metrik bawaan container/proses Node.js
const register = new client.Registry();
client.collectDefaultMetrics({ register });

// Metrik custom: total HTTP request dan durasi respons
const httpRequestsTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP request yang diterima aplikasi',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Durasi pemrosesan HTTP request dalam detik',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.3, 0.5, 1],
  registers: [register],
});

// Middleware untuk mencatat jumlah request dan latensi
app.use((req, res, next) => {
  if (req.path === '/metrics' || req.path === '/health') {
    return next();
  }

  const end = httpRequestDuration.startTimer();
  res.on('finish', () => {
    const route = req.route ? req.route.path : 'unmatched';
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };
    httpRequestsTotal.inc(labels);
    end(labels);
  });

  next();
});

// Data sementara di memori
const notes = [
  { id: 1, text: 'Belajar Prometheus' },
  { id: 2, text: 'Menampilkan dashboard di Grafana' },
];

app.get('/', (req, res) => {
  res.json({
    service: 'simple-notes-api',
    endpoints: ['/notes', '/slow', '/error', '/health', '/metrics'],
  });
});

app.get('/notes', (req, res) => {
  res.json({ total: notes.length, data: notes });
});

app.post('/notes', (req, res) => {
  const text = req.body && req.body.text ? String(req.body.text) : 'Catatan baru';
  const note = { id: notes.length + 1, text };
  notes.push(note);
  res.status(201).json(note);
});

app.get('/slow', (req, res) => {
  setTimeout(() => {
    res.json({ status: 'ok', message: 'Simulasi respons lambat (300ms)' });
  }, 300);
});

app.get('/error', (req, res) => {
  res.status(500).json({ error: 'Simulasi error 500 untuk demo monitoring' });
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime_seconds: Math.floor(process.uptime()) });
});

app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (err) {
    res.status(500).end(err.message);
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Notes API berjalan di port ${PORT}`);
});