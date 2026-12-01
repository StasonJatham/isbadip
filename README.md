# isbadip.com

Static IP reputation lookup for honeypot-observed addresses.

- Data: [StasonJatham/home-threat-intel](https://github.com/StasonJatham/home-threat-intel)
- UI: React + Vite, no backend, no API, no tracking.
- Lookup runs entirely in the browser against the public JSON dataset, served through a Cloudflare Pages Function that caches the GitHub raw file at the edge.

## Development

```bash
npm install
npm run dev
npm run lint
npm run build
```

Deploy is a Cloudflare Pages direct upload of `dist` plus the `functions/` proxy.

## Data

Raw blocklist, enriched JSON, MISP CSV and the schema are published directly in the data repository. This site does not provide an API.
