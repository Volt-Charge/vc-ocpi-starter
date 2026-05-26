// One-shot OCPI 2.2.1 §7.1.1 registration handshake.
//
//   1. POST <hub>/ocpi/2.2.1/credentials  with `Authorization: Token <base64(TOKEN_A)>`
//      and a body containing { token=TOKEN_B, url=<our versions URL>, roles=[...] }.
//   2. The hub fetches our /ocpi/versions + /ocpi/2.2.1 using TOKEN_B,
//      mints a Token C, and returns it.
//   3. We save Token C to state.json. Now `npm start` can do real calls.
//
// Usage: configure .env, ensure the server is running and reachable at
// PUBLIC_BASE_URL, then `npm run handshake`. Token A becomes inert
// immediately after — if you need to redo the handshake, ask the hub admin
// for a fresh Token A.

import { readFileSync, writeFileSync } from 'node:fs'
import { config } from '../src/config.js'

if (!config.HUB_TOKEN_A) {
  console.error('[handshake] HUB_TOKEN_A is not set in .env')
  process.exit(1)
}

// Some hubs (evchargerhub.lk included) email a base64-encoded Token A
// ready to drop into the Authorization header. Others give the plain
// token. Detect: if it decodes to valid printable ASCII and doesn't
// itself look base64-y, assume the input is plain and base64 it here.
function toAuthHeader(raw: string): string {
  // crude heuristic: a base64 token is in the [A-Za-z0-9+/=_-] set.
  // If decoding produces non-printable bytes we treat the raw input as
  // already-plain and base64 it.
  try {
    const decoded = Buffer.from(raw, 'base64').toString('utf8')
    const printable = /^[\x20-\x7E]+$/.test(decoded)
    if (printable) return `Token ${raw}`
  } catch {
    // fall through
  }
  return `Token ${Buffer.from(raw, 'utf8').toString('base64')}`
}

async function main() {
  const url = `${config.HUB_BASE_URL}/ocpi/2.2.1/credentials`
  const body = {
    token: config.TOKEN_B,
    url: `${config.PUBLIC_BASE_URL}/ocpi/versions`,
    roles: [
      {
        role: config.ROLE,
        business_details: { name: config.BUSINESS_NAME },
        party_id: config.PARTY_ID,
        country_code: config.COUNTRY_CODE,
      },
    ],
  }

  console.log(`[handshake] POST ${url}`)
  console.log(`[handshake] body:`, JSON.stringify(body, null, 2))

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': toAuthHeader(config.HUB_TOKEN_A),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  const text = await res.text()
  let parsed: { status_code?: number; status_message?: string; data?: { token?: string; url?: string } }
  try { parsed = JSON.parse(text) } catch { parsed = {} }

  console.log(`[handshake] HTTP ${res.status}`)
  console.log(`[handshake] response:`, text)

  if (!res.ok || parsed.status_code !== 1000 || !parsed.data?.token) {
    console.error('[handshake] failed — Token C not received. See response above.')
    console.error('[handshake] common causes:')
    console.error('  - PUBLIC_BASE_URL is unreachable from the hub (run cloudflared / ngrok)')
    console.error('  - TOKEN_B is wrong or unset')
    console.error('  - HUB_TOKEN_A is expired / already used / wrong')
    process.exit(2)
  }

  // Persist Token C alongside the hub's versions URL.
  const tokenC = parsed.data.token
  let state: Record<string, unknown> = {}
  try { state = JSON.parse(readFileSync(config.STATE_FILE, 'utf8')) } catch { /* empty */ }
  state.tokenC = tokenC
  state.hubVersion = '2.2.1'
  state.hubVersionsUrl = parsed.data.url ?? null
  writeFileSync(config.STATE_FILE, JSON.stringify(state, null, 2))

  console.log('')
  console.log('=================================================================')
  console.log(' handshake complete')
  console.log('=================================================================')
  console.log(` Token C   : ${tokenC.slice(0, 8)}…  (stored in ${config.STATE_FILE})`)
  console.log(` hub URL   : ${parsed.data.url ?? '(none reported)'}`)
  console.log('')
  console.log(' From here on this starter uses Token C for outbound calls.')
  console.log(' The hub uses your Token B for callbacks. Token A is now inert.')
  console.log('=================================================================')
}

main().catch((err) => {
  console.error('[handshake] fatal:', err)
  process.exit(99)
})
