const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Node 24 supports loading .env directly. On older Node versions, start with
// the PORT environment variable or use the documented default port instead.
try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const root = __dirname;
const port = Number(process.env.PORT) || 4000;
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

// Allow local Vite development origins; the standalone storefront itself uses
// same-origin requests and does not need CORS.
const allowedClientUrl = process.env.CLIENT_URL;
const dataDirectory = path.join(root, 'data');
const dataFile = path.join(dataDirectory, 'store.json');
const products = [
  { id: 'glass-bottle', name: 'Sunday Glass Bottle', category: 'Accessories', price: 449 },
  { id: 'clay-candle', name: 'Soft Morning Candle', category: 'Home', price: 549 },
  { id: 'canvas-tote', name: 'The Everyday Tote', category: 'Accessories', price: 699 },
  { id: 'ceramic-mug', name: 'Little Ritual Mug', category: 'Home', price: 399 },
  { id: 'face-oil', name: 'A Good Day Face Oil', category: 'Wellness', price: 799 },
  { id: 'notebook', name: 'Small Thoughts Notebook', category: 'Accessories', price: 299 },
  { id: 'soap-set', name: 'Nice Day Soap Duo', category: 'Wellness', price: 349 },
  { id: 'desk-planter', name: 'Desktop Daydream Planter', category: 'Home', price: 499 }
];

function readStore() {
  fs.mkdirSync(dataDirectory, { recursive: true });
  try {
    return JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    return { orders: [], subscribers: [] };
  }
}

function writeStore(store) {
  fs.mkdirSync(dataDirectory, { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(store, null, 2) + '\n', 'utf8');
}

function sendJson(response, status, body, extraHeaders = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  response.end(JSON.stringify(body));
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let raw = '';
    request.on('data', chunk => {
      raw += chunk;
      if (raw.length > 16_384) {
        reject(Object.assign(new Error('Request body is too large.'), { status: 413 }));
        request.destroy();
      }
    });
    request.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); }
      catch { reject(Object.assign(new Error('Request body must be valid JSON.'), { status: 400 })); }
    });
    request.on('error', reject);
  });
}

async function handleApi(request, response, pathname) {
  const corsHeaders = allowedClientUrl ? {
    'Access-Control-Allow-Origin': allowedClientUrl,
    Vary: 'Origin'
  } : {};
  if (request.method === 'OPTIONS') {
    response.writeHead(204, { ...corsHeaders, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    response.end();
    return;
  }
  if (request.method === 'GET' && pathname === '/api/health') {
    sendJson(response, 200, { status: 'ok', service: 'MiniMart API' }, corsHeaders);
    return;
  }
  if (request.method === 'GET' && pathname === '/api/products') {
    sendJson(response, 200, { products }, corsHeaders);
    return;
  }
  if (request.method === 'POST' && pathname === '/api/orders') {
    try {
      const body = await readJsonBody(request);
      if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > products.length) {
        sendJson(response, 400, { error: 'Add at least one valid product to your bag.' }, corsHeaders);
        return;
      }
      const items = [];
      for (const item of body.items) {
        const product = products.find(entry => entry.id === item.id);
        if (!product || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
          sendJson(response, 400, { error: 'One or more products or quantities are invalid.' }, corsHeaders);
          return;
        }
        items.push({ id: product.id, name: product.name, quantity: item.quantity, unitPrice: product.price });
      }
      const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const order = { id: `MM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, items, total, status: 'received', createdAt: new Date().toISOString() };
      const store = readStore();
      store.orders.push(order);
      writeStore(store);
      sendJson(response, 201, { message: 'Your demo order was saved.', order }, corsHeaders);
    } catch (error) {
      sendJson(response, error.status || 400, { error: error.message || 'Could not save the order.' }, corsHeaders);
    }
    return;
  }
  if (request.method === 'POST' && pathname === '/api/newsletter') {
    try {
      const body = await readJsonBody(request);
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(response, 400, { error: 'Enter a valid email address.' }, corsHeaders);
        return;
      }
      const store = readStore();
      const alreadySubscribed = store.subscribers.some(entry => entry.email === email);
      if (!alreadySubscribed) store.subscribers.push({ email, createdAt: new Date().toISOString() });
      if (!alreadySubscribed) writeStore(store);
      sendJson(response, 201, { message: 'You are on the list.' }, corsHeaders);
    } catch (error) {
      sendJson(response, error.status || 400, { error: error.message || 'Could not save your signup.' }, corsHeaders);
    }
    return;
  }
  sendJson(response, 404, { error: 'API route not found.' }, corsHeaders);
}

http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    handleApi(request, response, pathname).catch(error => {
      if (!response.headersSent) sendJson(response, 500, { error: 'Internal server error.' });
      else response.destroy(error);
    });
    return;
  }

  if (pathname.split('/').some(part => part.startsWith('.'))) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }

  const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.resolve(root, relativePath);
  if (pathname.startsWith('/data/') || (!filePath.startsWith(root + path.sep) && filePath !== path.join(root, 'index.html'))) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, contents) => {
    if (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(error.code === 'ENOENT' ? 'Not found' : 'Server error');
      return;
    }
    const headers = {
      'Content-Type': contentTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    };
    if (allowedClientUrl) {
      headers['Access-Control-Allow-Origin'] = allowedClientUrl;
      headers.Vary = 'Origin';
    }
    response.writeHead(200, headers);
    response.end(contents);
  });
}).listen(port, () => {
  console.log(`MiniMart is running at http://localhost:${port}`);
});
