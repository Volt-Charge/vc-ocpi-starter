// OCPI 2.2.1 §7.1 — Credentials handshake (Receiver side).
//
//   POST /ocpi/2.2.1/credentials   → hub posts its endpoints + their Token C
//                                     to us; we discover its modules + issue
//                                     a new Token B back. (NB: this is the
//                                     hub-initiated path; many hubs do the
//                                     reverse — we POST to them instead.
//                                     See scripts/handshake.ts.)
//   PUT  /ocpi/2.2.1/credentials   → hub rotates the token it gave us
//   DELETE /ocpi/2.2.1/credentials → hub deregisters us
//
// The most common pattern (and the one evchargerhub.lk uses) is:
//
//   1. We hold a Token A from the hub's approval email.
//   2. WE call POST <hub>/ocpi/2.2.1/credentials with Token A + our endpoints
//      and a Token B we generate (which the hub will use to call us).
//   3. Hub responds with a Token C (its long-lived API key for us).
//   4. We use Token C for every subsequent hub-bound call.
//
// That outbound flow lives in scripts/handshake.ts. The handlers here cover
// the symmetric case where the *hub* initiates the registration to us — same
// shape, opposite direction.

import type { FastifyInstance } from 'fastify'
import { randomBytes } from 'node:crypto'
import { config } from '../config.js'
import { state, persist, type HubEndpoint } from '../state.js'
import { ok, fail, OcpiStatus } from './envelope.js'
import { readBearerToken, requireToken } from './auth.js'

interface CredentialsBody {
  token: string
  url: string
  roles: Array<{
    role: string
    business_details: { name: string; website?: string }
    party_id: string
    country_code: string
  }>
}

export async function credentialsRoutes(app: FastifyInstance) {
  // ── POST: hub registers itself with us, we mint a Token B back ─────
  // Authenticated with the Token A that THIS server pre-shared with the
  // hub out of band. (Common practice when WE'RE the hub. As a peer
  // connecting to evchargerhub.lk, you'll mostly use this in the opposite
  // direction — see scripts/handshake.ts.)
  app.post('/ocpi/2.2.1/credentials', {
    preHandler: requireToken(() => state.tokenC ? config.TOKEN_B : null),
    // `state.tokenC` guard: once we've completed a handshake we no longer
    // accept fresh registrations on this token. PUT is the rotation path.
  }, async (req, reply) => {
    const body = req.body as Partial<CredentialsBody>
    if (!body?.token || !body?.url || !Array.isArray(body?.roles)) {
      return reply.code(400).send(fail(OcpiStatus.INVALID_PARAMETERS, 'token, url, roles required'))
    }

    // Fetch the caller's versions list to discover its module endpoints.
    const ep = await discoverEndpoints(body.url, body.token)
    if (ep === null) {
      return reply.code(400).send(fail(OcpiStatus.VERSIONS_FETCH_FAILED, `couldn't fetch ${body.url}`))
    }

    // Mint a Token C for the caller to use against us.
    const newTokenC = randomBytes(32).toString('hex')
    state.tokenC = newTokenC
    state.hubVersion = '2.2.1'
    state.hubEndpoints = ep
    persist()

    return ok({
      token: newTokenC,
      url: `${config.PUBLIC_BASE_URL}/ocpi/versions`,
      roles: [
        {
          role: config.ROLE,
          business_details: { name: config.BUSINESS_NAME },
          party_id: config.PARTY_ID,
          country_code: config.COUNTRY_CODE,
        },
      ],
    })
  })

  app.put('/ocpi/2.2.1/credentials', { preHandler: requireToken(() => state.tokenC) }, async (req, reply) => {
    const body = req.body as Partial<CredentialsBody>
    if (!body?.token) return reply.code(400).send(fail(OcpiStatus.INVALID_PARAMETERS, 'token required'))
    // Rotate Token C with whatever the hub sent.
    state.tokenC = body.token
    persist()
    return ok({
      token: state.tokenC,
      url: `${config.PUBLIC_BASE_URL}/ocpi/versions`,
      roles: [
        {
          role: config.ROLE,
          business_details: { name: config.BUSINESS_NAME },
          party_id: config.PARTY_ID,
          country_code: config.COUNTRY_CODE,
        },
      ],
    })
  })

  app.delete('/ocpi/2.2.1/credentials', { preHandler: requireToken(() => state.tokenC) }, async () => {
    state.tokenC = null
    state.hubEndpoints = []
    persist()
    return ok()
  })
}

async function discoverEndpoints(versionsUrl: string, token: string): Promise<HubEndpoint[] | null> {
  try {
    const verRes = await fetch(versionsUrl, {
      headers: { Authorization: `Token ${Buffer.from(token, 'utf8').toString('base64')}` },
    })
    if (!verRes.ok) return null
    const verBody = await verRes.json() as { data?: Array<{ version: string; url: string }> }
    const v221 = (verBody.data ?? []).find((v) => v.version === '2.2.1')
    if (!v221) return null

    const detailsRes = await fetch(v221.url, {
      headers: { Authorization: `Token ${Buffer.from(token, 'utf8').toString('base64')}` },
    })
    if (!detailsRes.ok) return null
    const detailsBody = await detailsRes.json() as { data?: { endpoints?: HubEndpoint[] } }
    return detailsBody.data?.endpoints ?? []
  } catch {
    return null
  }
}
