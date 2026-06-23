const express = require('express');
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, '..')));

/* ---- Healthcheck ---- */
app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', ts: new Date().toISOString() });
});

/* ---- SPA fallback ---- */
app.use((_, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// Solo escucha en un puerto cuando se ejecuta directamente (no cuando es importado por tests)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`✨  Servidor corriendo en http://localhost:${PORT}`);
  });
}

module.exports = app;
