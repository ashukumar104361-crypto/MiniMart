// The Vercel site uses the API hosted on Render. Local Node development is same-origin.
window.MINIMART_API_BASE_URL = ['localhost', '127.0.0.1'].includes(window.location.hostname)
  ? ''
  : 'https://minimart-2fth.onrender.com';
