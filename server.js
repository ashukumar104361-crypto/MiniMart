const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Node 24 supports loading .env directly. On older Node versions, start with
// the PORT environment variable or use the documented default port instead.
try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const root = __dirname;
const port = Number(process.env.PORT) || 4000;
const dataDirectory = path.join(root, 'data');
const dataFile = path.join(dataDirectory, 'store.json');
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
const allowedClientUrls = [...new Set([
  ...(process.env.CLIENT_URL || '').split(',').map(origin => origin.trim()).filter(Boolean),
  'http://localhost:5173',
  'https://minimart-pi.vercel.app'
])];
function loadJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET !== 'your-secret-key-here') return process.env.JWT_SECRET;
  fs.mkdirSync(dataDirectory, { recursive: true });
  const secretFile = path.join(dataDirectory, 'session-secret');
  try {
    const savedSecret = fs.readFileSync(secretFile, 'utf8').trim();
    if (savedSecret.length >= 32) return savedSecret;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const generatedSecret = crypto.randomBytes(48).toString('base64url');
  fs.writeFileSync(secretFile, generatedSecret, { encoding: 'utf8', mode: 0o600 });
  return generatedSecret;
}
const jwtSecret = loadJwtSecret();
const authAttempts = new Map();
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
    const store = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    store.orders ||= [];
    store.subscribers ||= [];
    store.users ||= [];
    return store;
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    return { orders: [], subscribers: [], users: [] };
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

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createSessionToken(user) {
  const now = Math.floor(Date.now() / 1000);
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({ sub: user.id, iat: now, exp: now + 60 * 60 * 24 * 7 });
  const signature = crypto.createHmac('sha256', jwtSecret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

function getSessionUser(request, store) {
  if (!jwtSecret) return null;
  const authorization = request.headers.authorization || '';
  const match = authorization.match(/^Bearer ([\w.-]+)$/);
  if (!match) return null;
  const [header, payload, signature] = match[1].split('.');
  if (!header || !payload || !signature) return null;
  const expected = crypto.createHmac('sha256', jwtSecret).update(`${header}.${payload}`).digest();
  let actual;
  try { actual = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!claims.sub || !Number.isInteger(claims.exp) || claims.exp <= Date.now() / 1000) return null;
    const user = store.users.find(entry => entry.id === claims.sub);
    return user ? { id: user.id, name: user.name, email: user.email } : null;
  } catch { return null; }
}

function checkAuthRateLimit(request) {
  const address = request.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const current = authAttempts.get(address);
  if (!current || now - current.startedAt > windowMs) {
    authAttempts.set(address, { startedAt: now, count: 1 });
    return true;
  }
  current.count += 1;
  return current.count <= 15;
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

async function handleApi(request, response, pathname) {
  const origin = request.headers.origin;
  const corsHeaders = origin && allowedClientUrls.includes(origin) ? {
    'Access-Control-Allow-Origin': origin,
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
  if (request.method === 'GET' && pathname === '/api/orders/mine') {
    const store = readStore();
    const user = getSessionUser(request, store);
    if (!user) { sendJson(response, 401, { error: 'Log in to see your orders.' }, corsHeaders); return; }
    const orders = store.orders.filter(order => order.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    sendJson(response, 200, { orders }, corsHeaders);
    return;
  }
  const cancelOrderMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9-]+)\/cancel$/);
  if (request.method === 'POST' && cancelOrderMatch) {
    const store = readStore();
    const user = getSessionUser(request, store);
    if (!user) { sendJson(response, 401, { error: 'Log in to manage your orders.' }, corsHeaders); return; }
    const order = store.orders.find(entry => entry.id === cancelOrderMatch[1] && entry.userId === user.id);
    if (!order) { sendJson(response, 404, { error: 'Order not found.' }, corsHeaders); return; }
    if (order.status !== 'received') { sendJson(response, 409, { error: 'This order can no longer be cancelled.' }, corsHeaders); return; }
    order.status = 'cancelled';
    order.cancelledAt = new Date().toISOString();
    writeStore(store);
    sendJson(response, 200, { message: 'Order cancelled.', order }, corsHeaders);
    return;
  }
  if (pathname.startsWith('/api/auth/')) {
    if (!jwtSecret) {
      sendJson(response, 503, { error: 'Account sign-in is not configured yet. The shop owner must set a secure JWT_SECRET on the backend.' }, corsHeaders);
      return;
    }
    if (request.method === 'GET' && pathname === '/api/auth/me') {
      const user = getSessionUser(request, readStore());
      if (!user) { sendJson(response, 401, { error: 'Please log in again.' }, corsHeaders); return; }
      sendJson(response, 200, { user }, corsHeaders);
      return;
    }
    if (request.method === 'POST' && ['/api/auth/signup', '/api/auth/login'].includes(pathname)) {
      if (!checkAuthRateLimit(request)) { sendJson(response, 429, { error: 'Too many attempts. Please wait a little and try again.' }, corsHeaders); return; }
      try {
        const body = await readJsonBody(request);
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        if (!isValidEmail(email)) { sendJson(response, 400, { error: 'Enter a valid email address.' }, corsHeaders); return; }
        if (password.length < 8 || password.length > 128) { sendJson(response, 400, { error: 'Password must be between 8 and 128 characters.' }, corsHeaders); return; }
        const store = readStore();
        let user = store.users.find(entry => entry.email === email);
        if (pathname === '/api/auth/signup') {
          if (user) { sendJson(response, 409, { error: 'An account with this email already exists. Try logging in.' }, corsHeaders); return; }
          const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
          if (!name) { sendJson(response, 400, { error: 'Enter your name to create an account.' }, corsHeaders); return; }
          const salt = crypto.randomBytes(16);
          const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
          user = { id: crypto.randomUUID(), name, email, salt: salt.toString('hex'), passwordHash, createdAt: new Date().toISOString() };
          store.users.push(user);
          writeStore(store);
        } else {
          const salt = user ? Buffer.from(user.salt, 'hex') : Buffer.alloc(16);
          const storedHash = user ? Buffer.from(user.passwordHash, 'hex') : Buffer.alloc(64);
          const suppliedHash = crypto.scryptSync(password, salt, 64);
          if (!user || storedHash.length !== suppliedHash.length || !crypto.timingSafeEqual(storedHash, suppliedHash)) {
            sendJson(response, 401, { error: 'Email or password is incorrect.' }, corsHeaders);
            return;
          }
        }
        sendJson(response, 200, { user: publicUser(user), token: createSessionToken(user) }, corsHeaders);
      } catch (error) {
        sendJson(response, error.status || 400, { error: error.message || 'Could not complete account request.' }, corsHeaders);
      }
      return;
    }
  }
  if (request.method === 'POST' && pathname === '/api/orders') {
    try {
      const store = readStore();
      const account = getSessionUser(request, store);
      if (!account) { sendJson(response, 401, { error: 'Log in to place and track your order.' }, corsHeaders); return; }
      const body = await readJsonBody(request);
      const customer = body.customer && typeof body.customer === 'object' ? body.customer : {};
      const name = typeof customer.name === 'string' ? customer.name.trim().slice(0, 60) : '';
      const email = typeof customer.email === 'string' ? customer.email.trim().toLowerCase() : '';
      const phone = typeof customer.phone === 'string' ? customer.phone.trim() : '';
      const address = typeof customer.address === 'string' ? customer.address.trim().slice(0, 300) : '';
      const city = typeof customer.city === 'string' ? customer.city.trim().slice(0, 80) : '';
      const postalCode = typeof customer.postalCode === 'string' ? customer.postalCode.trim() : '';
      if (!name || !isValidEmail(email) || !/^\+?[0-9\s()-]{10,18}$/.test(phone) || address.length < 5 || !city || !/^[a-zA-Z0-9\s-]{4,10}$/.test(postalCode)) {
        sendJson(response, 400, { error: 'Enter a valid name, email, phone, delivery address, city, and postal code.' }, corsHeaders);
        return;
      }
      if (email !== account.email) {
        sendJson(response, 400, { error: 'Use the email address on your signed-in account.' }, corsHeaders);
        return;
      }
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
      const order = {
        id: `MM-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        userId: account.id,
        items,
        customer: { name, email, phone, address, city, postalCode },
        total,
        paymentMethod: 'cash_on_delivery',
        paymentStatus: 'due_on_delivery',
        status: 'received',
        createdAt: new Date().toISOString()
      };
      store.orders.push(order);
      writeStore(store);
      sendJson(response, 201, { message: 'Your order was received.', order }, corsHeaders);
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
    response.writeHead(200, headers);
    response.end(contents);
  });
}).listen(port, () => {
  console.log(`MiniMart is running at http://localhost:${port}`);
});
