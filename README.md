# MiniMart

A responsive sample storefront built with plain HTML, CSS, and JavaScript. It has eight sample products, search, category filters, a shopping bag, working sign-up/login, account order history, and a marketplace price-search panel. Product photography loads from Unsplash; locally stored illustrations in `images/` are used if an online image is unavailable. The API hashes account passwords and signs short-lived sessions.

## Run locally

Requirements: Node.js 20.6 or newer (recommended: Node.js 22 or newer).

1. Copy `.env.example` to `.env` if you want to change the port.
2. In this project folder, run `npm start` or `node server.js`.
3. Open <http://localhost:4000> in your browser. If you changed `PORT` in `.env`, use that port instead.

For Windows PowerShell, you can create the environment file with `Copy-Item .env.example .env`. Then run `npm start` or `node server.js` from the MiniMart folder. The web server uses Node's built-in libraries, so there are no third-party dependencies.

## Deploy on Render

Create a **Web Service** for this repository, leave Root Directory blank, set Build Command to `npm install`, and set Start Command to `npm start`. Render provides `PORT` automatically. Vercel forwards `/api` requests to this Render service using `vercel.json`. A `JWT_SECRET` can be set to a private random value in Render's Environment settings; never publish a real secret in GitHub. No database is required for the demo; accounts, orders, and newsletter signups are written to local JSON storage, which is temporary on Render unless a persistent disk is configured. Use a persistent database before relying on accounts or order history.

## Notes

Checkout collects delivery details and saves a cash-on-delivery order. It does not charge online or send an email confirmation. Orders and newsletter signups are stored in local JSON storage; add a persistent database before relying on customer or order data. The price-search panel opens marketplace listings; it does not retrieve exact competitor prices because no marketplace product-feed credentials are configured. Product photos and web fonts load from external image and font services, so those need an internet connection. Local product illustrations are used if an online photo fails to load.
