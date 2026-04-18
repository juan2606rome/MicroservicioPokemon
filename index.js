const http = require('http');
const url = require('url');
const { Client } = require('pg');

const isProduction = process.env.NODE_ENV === 'production';

// ─── CONEXIÓN DB ─────────────────────────────
const client = new Client(
  isProduction
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
      }
    : {
        host: 'localhost',
        port: 5432,
        database: 'pokemon_db',
        user: 'postgres',
        password: '1234' // 👈 tu password real
      }
);

client.connect()
  .then(() => console.log('✅ Conectado a PostgreSQL'))
  .catch(err => {
    console.error('❌ Error DB:', err.message);
    process.exit(1);
  });

// ─── HEADERS CORS ────────────────────────────
const setCorsHeaders = (res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
};

// ─── RESPUESTA JSON ──────────────────────────
const sendJSON = (res, status, data) => {
  setCorsHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
};

// ─── SERVIDOR ────────────────────────────────
const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);

  // 👉 manejar preflight (CORS)
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    return res.end();
  }

  const parsedUrl = url.parse(req.url, true);
  const path = parsedUrl.pathname;

  // ─── ROOT ─────────────────
  if (path === '/' && req.method === 'GET') {
    return sendJSON(res, 200, {
      servicio: 'Pokemon Microservice',
      version: '1.0.0',
      endpoints: {
        todos: '/pokemon',
        porNombre: '/pokemon/ditto',
        porId: '/pokemon/132'
      }
    });
  }

  // ─── GET TODOS ────────────
  if (path === '/pokemon' && req.method === 'GET') {
    try {
      const result = await client.query('SELECT * FROM pokemon ORDER BY id');
      return sendJSON(res, 200, result.rows);
    } catch (err) {
      return sendJSON(res, 500, { error: err.message });
    }
  }

  // ─── GET POR ID O NOMBRE ──
  if (path.startsWith('/pokemon/')) {
    const param = path.split('/')[2]?.toLowerCase();
    const esNumero = !isNaN(param);

    try {
      const query = esNumero
        ? 'SELECT * FROM pokemon WHERE id = $1'
        : 'SELECT * FROM pokemon WHERE name = $1';

      const valor = esNumero ? parseInt(param) : param;
      const result = await client.query(query, [valor]);

      if (!result.rows[0]) {
        return sendJSON(res, 404, { error: `Pokemon "${param}" no encontrado` });
      }

      return sendJSON(res, 200, result.rows[0]);

    } catch (err) {
      return sendJSON(res, 500, { error: err.message });
    }
  }

  // ─── DOCS ─────────────────
  if (path === '/docs') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    return res.end(`
      <h1>Pokemon API Docs</h1>
      <ul>
        <li>GET /pokemon → lista todos</li>
        <li>GET /pokemon/:id → buscar por id</li>
        <li>GET /pokemon/:name → buscar por nombre</li>
      </ul>
    `);
  }

  // ─── 404 ─────────────────
  return sendJSON(res, 404, {
    error: 'Ruta no existe. Ve a /docs'
  });
});

// ─── SERVIDOR ────────────────────────────────
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🚀 Servidor en http://localhost:${PORT}`);
});