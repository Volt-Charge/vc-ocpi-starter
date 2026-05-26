# vc-ocpi-starter

A minimal OCPI 2.2.1 peer server in Node.js + Fastify. Stand it up, run the
handshake, start receiving Locations from any OCPI 2.2.1 hub — under an hour.

It defaults to connecting to **[evchargerhub.lk](https://evchargerhub.lk)** but
the `HUB_BASE_URL` env var lets you point it at any compliant hub.

## What you get

- `GET  /ocpi/versions` + `GET /ocpi/2.2.1` — the two endpoints the hub calls
  during the registration handshake. Already wired up.
- `POST /ocpi/2.2.1/credentials` — hub-initiated handshake handler.
- `npm run handshake` — peer-initiated handshake (the common case).
- **Locations** receiver — PUT/PATCH/GET, with a `onLocationsUpdated()` hook
  for your business logic.
- **Sessions** receiver — same shape, `onSessionsUpdated()` hook.
- **CDRs** receiver — POST/GET, immutable per spec, `onCdrPosted()` hook.
- **Tokens** receiver — PUT/PATCH/GET (relevant if you're a CPO).
- In-memory state mirrored to `state.json`. Replace with a real DB for prod.

## Quickstart

You'll need: Node 20+, an approval email from the hub with your Token A,
country_code + party_id, and **a way to expose your machine to the public
internet** (Cloudflare Tunnel is the easiest).

```bash
# 1) Clone + install
git clone https://github.com/Volt-Charge/vc-ocpi-starter.git
cd vc-ocpi-starter
npm install

# 2) Configure
cp .env.example .env
# Edit .env — fill in COUNTRY_CODE, PARTY_ID, BUSINESS_NAME, HUB_TOKEN_A
# Generate TOKEN_B:
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
# Paste it into TOKEN_B in .env

# 3) Expose your machine to the public internet
# (Pick one of the following — Cloudflare Tunnel is the friction-free option.)

# Option A: Cloudflare Tunnel
brew install cloudflared            # macOS; on Linux: see cloudflared docs
cloudflared tunnel --url http://localhost:8090
# Paste the printed *.trycloudflare.com URL into PUBLIC_BASE_URL in .env

# Option B: ngrok
ngrok http 8090
# Paste the *.ngrok-free.app URL into PUBLIC_BASE_URL in .env

# 4) Boot
npm run dev          # watches src/ for changes
# In another terminal:
npm run handshake    # POSTs /credentials, receives Token C, saves to state.json

# Done. The hub will now push Locations/Sessions/CDRs to you. Watch the logs.
```

## What just happened in the handshake

1. `npm run handshake` posted `{ token: TOKEN_B, url: <your versions URL>, roles: [...] }`
   to `${HUB_BASE_URL}/ocpi/2.2.1/credentials` with `Authorization: Token <base64(HUB_TOKEN_A)>`.
2. The hub called your `${PUBLIC_BASE_URL}/ocpi/versions` (using TOKEN_B) to discover
   you support OCPI 2.2.1, then fetched `${PUBLIC_BASE_URL}/ocpi/2.2.1` for your
   per-module endpoint URLs.
3. The hub minted Token C and returned it in the response. The starter saved it
   to `state.json` under `tokenC`.
4. From here, you use Token C for any call you make TO the hub; the hub uses
   TOKEN_B for any call it makes TO you.

If the handshake fails:
- `3001 versions fetch failed` — the hub can't reach `${PUBLIC_BASE_URL}/ocpi/versions`.
  Check the tunnel is up and the URL matches `.env`.
- `2004 / 401` — Token A is wrong, expired, or already used.
- Anything else — check the hub's logs; the response body usually says what.

## Where to add YOUR business logic

The handlers in [src/handlers/](src/handlers/) are stubs. Edit them — they're
the only files you'll touch for first-pass integration:

- `onLocationsUpdated(mode, key, body)` — every time the hub pushes a Location.
- `onSessionsUpdated(mode, key, body)` — every time a charging Session updates.
- `onCdrPosted(key, body)` — every time a finalised CDR (charge detail record)
  arrives. Settlement-grade. Persist these.

The starter persists raw OCPI objects to `state.json`. For production:

- Drop in a real database (Postgres + Prisma works well; the [hub itself uses
  this stack](https://github.com/Volt-Charge/vc-ocpi)).
- Replace the in-memory `state` import in each handler with a DB write.
- Add a job queue (BullMQ, Inngest, your call) if your business logic is heavy.

## Pushing data TO the hub (Sender side)

This starter is wired primarily as a Receiver. Once `state.tokenC` exists,
making outbound calls is one fetch:

```typescript
import { config } from './config.js'
import { state } from './state.js'

const res = await fetch(
  `${config.HUB_BASE_URL}/ocpi/2.2.1/locations/${config.COUNTRY_CODE}/${config.PARTY_ID}/loc-1`,
  {
    method: 'PUT',
    headers: {
      'Authorization': `Token ${Buffer.from(state.tokenC!, 'utf8').toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(yourLocationObject),
  },
)
```

The OCPI 2.2.1 spec ([locations.asciidoc](https://github.com/ocpi/ocpi/blob/master/locations.asciidoc))
defines the full Location/EVSE/Connector shape. The hub's sandbox at
`/portal/sandbox/<applicationId>` has a JSON skeleton you can copy.

## Deployment beyond localhost

- Drop the starter on any HTTPS-terminating host (a VM with caddy, a managed
  app platform like Fly.io or Render, your own k8s cluster).
- Set `PUBLIC_BASE_URL` to the public HTTPS URL — that's what the hub uses
  to call you back.
- `npm run build && npm start` runs the compiled output (or use the included
  `Dockerfile` / `docker-compose.yml`).
- Lock down access: the only public endpoints that need to be reachable from
  the hub are `/ocpi/*` and `/healthz`. Block direct access to your state
  file path.

## Production readiness checklist

This starter is "minimum viable". Before you take it past the first vendor:

- [ ] Replace `state.json` with a proper database.
- [ ] Add observability — logs (already wired via Fastify), metrics, alerts.
- [ ] Rotate Token B on a schedule via PUT `/ocpi/2.2.1/credentials`.
- [ ] Add reconciliation: periodically GET locations the hub thinks you have
      vs. your DB; alert on drift.
- [ ] Sign / verify webhooks if you forward events to other systems.
- [ ] Lock the OCPI receiver behind WAF rules — the spec doesn't define rate
      limits; the hub assumes a well-behaved peer.

## Spec references

- [OCPI 2.2.1 — full spec on GitHub](https://github.com/ocpi/ocpi/blob/master/version_information.asciidoc)
- [§6 Versions](https://github.com/ocpi/ocpi/blob/master/version_information.asciidoc)
- [§7 Credentials handshake](https://github.com/ocpi/ocpi/blob/master/credentials.asciidoc)
- [§8 Locations](https://github.com/ocpi/ocpi/blob/master/locations.asciidoc)
- [§9 Sessions](https://github.com/ocpi/ocpi/blob/master/sessions.asciidoc)
- [§10 CDRs](https://github.com/ocpi/ocpi/blob/master/cdrs.asciidoc)
- [§11 Tokens](https://github.com/ocpi/ocpi/blob/master/tokens.asciidoc)

## License

MIT. See [LICENSE](LICENSE).
