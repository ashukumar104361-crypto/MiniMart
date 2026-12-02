# MiniMart

A responsive sample storefront built with plain HTML, CSS, and JavaScript. It has eight sample products, search, category filters, and a shopping bag saved in your browser. Product illustrations live locally in `images/`, so they do not need an image download or external image service. No package installation is required.

## Run locally

Requirements: Node.js 20.6 or newer (recommended: Node.js 22 or newer).

1. Copy `.env.example` to `.env` if you want to change the port.
2. In this project folder, run `node server.js`.
3. Open <http://localhost:3000> in your browser. If you changed `PORT` in `.env`, use that port instead.

For Windows PowerShell, you can create the environment file with `Copy-Item .env.example .env`. Then run `node server.js` from the MiniMart folder. The web server uses Node's built-in libraries, so there is no `npm install` step.

## Notes

The checkout and newsletter forms are demo interactions; they do not send data or process payments. Product photos and web fonts are loaded from external image and font services, so those need an internet connection.
