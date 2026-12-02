# MiniMart

A responsive sample storefront built with plain HTML, CSS, and JavaScript. It has eight sample products, search, category filters, a shopping bag, and working sign-up/login. Product photography loads from Unsplash; locally stored illustrations in `images/` are used if an online image is unavailable. The API hashes account passwords and signs short-lived sessions.

## Run locally

Requirements: Node.js 20.6 or newer (recommended: Node.js 22 or newer).

1. Copy `.env.example` to `.env` if you want to change the port.
2. In this project folder, run `npm start` or `node server.js`.
3. Open <http://localhost:4000> in your browser. If you changed `PORT` in `.env`, use that port instead.

For Windows PowerShell, you can create the environment file with `Copy-Item .env.example .env`. Then run `npm start` or `node server.js` from the MiniMart folder. The web server uses Node's built-in libraries, so there are no third-party dependencies.

## Deploy on Render

Create a **Web Service** for this repository, leave Root Directory blank, set Build Command to `npm install`, and set Start Command to `npm start`. Render provides `PORT` automatically. Vercel forwards `/api` requests to this Render service using `vercel.json`. A `JWT_SECRET` can be set to a private random value in Render's Environment settings; never publish a real secret in GitHub. No database is required for the demo; accounts, orders, and newsletter signups are written to local JSON storage, which is temporary on Render unless a persistent disk is configured. Use a persistent database before relying on accounts or order history.

## Notes

The checkout and newsletter forms are demo interactions; they do not send data or process payments. Product photos and web fonts are loaded from external image and font services, so those need an internet connection.
