// Configuration is read from environment variables. Required vars are
// validated on boot; the process exits early with a clear message rather
// than booting half-configured.

const required = (name: string): string => {
  const v = process.env[name]
  if (!v || !v.trim()) {
    console.error(`[config] missing required env var: ${name}`)
    process.exit(1)
  }
  return v.trim()
}

const optional = (name: string, fallback: string): string => process.env[name]?.trim() || fallback

export const config = {
  // ── Your OCPI identity ──────────────────────────────────────────────
  // country_code is ISO 3166-1 alpha-2 (LK, IN, GB, DE, …)
  // party_id is the 3-letter OCPI party identifier the hub issued you.
  COUNTRY_CODE: required('COUNTRY_CODE'),
  PARTY_ID: required('PARTY_ID'),
  // 'CPO' / 'EMSP' / 'HUB' / 'NSP' / 'NAP' / 'SCSP' / 'OTHER'.
  ROLE: optional('ROLE', 'CPO'),
  BUSINESS_NAME: optional('BUSINESS_NAME', 'My OCPI Party'),

  // ── Hub you're connecting to ────────────────────────────────────────
  // The OCPI hub's base URL (no trailing slash). Default is evchargerhub.lk.
  HUB_BASE_URL: optional('HUB_BASE_URL', 'https://evchargerhub.lk'),
  // Token A — the one-shot bootstrap token the hub emailed you on approval.
  // Base64-encoded; you can either paste the base64 directly into this var
  // OR paste the plain token. The handshake script picks whichever works.
  HUB_TOKEN_A: optional('HUB_TOKEN_A', ''),

  // ── Your own credentials ────────────────────────────────────────────
  // Generate Token B once and keep it secret — the hub will use it for
  // every call it makes to you. After the handshake we receive Token C
  // (stored in state.json) and use that for hub-bound calls.
  TOKEN_B: required('TOKEN_B'),

  // ── How the hub reaches you ─────────────────────────────────────────
  // The public HTTPS URL where THIS service is reachable. The hub will
  // call your /ocpi/versions endpoint at this base. During development
  // you can expose localhost via Cloudflare Tunnel / ngrok and paste the
  // public URL here. See README.md.
  PUBLIC_BASE_URL: required('PUBLIC_BASE_URL'),

  // ── Local server ────────────────────────────────────────────────────
  PORT: Number(optional('PORT', '8090')),
  LOG_LEVEL: optional('LOG_LEVEL', 'info'),

  // ── State persistence ───────────────────────────────────────────────
  // Where the in-memory state (Token C + received Locations + Sessions)
  // is mirrored to disk. Set to '' to disable persistence (in-memory only).
  STATE_FILE: optional('STATE_FILE', './state.json'),
}

// Normalise base URLs — strip trailing slash so concatenation is predictable.
config.HUB_BASE_URL = config.HUB_BASE_URL.replace(/\/+$/, '')
config.PUBLIC_BASE_URL = config.PUBLIC_BASE_URL.replace(/\/+$/, '')
