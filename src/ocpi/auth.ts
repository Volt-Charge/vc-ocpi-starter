// Bearer-token authentication for OCPI calls.
//
// OCPI 2.2.1 §4.1.2: the Authorization header is `Token <base64(token)>`.
// The hub sends its inbound calls authenticated with our TOKEN_B (the one
// we pre-shared during the handshake). We accept those and reject anything
// else with 4xx.
//
// Outbound calls from us to the hub use the Token C the hub minted on
// successful handshake (stored in state.tokenC). See src/hubClient.ts.

import type { FastifyRequest, FastifyReply } from 'fastify'
import { config } from '../config.js'

export function readBearerToken(req: FastifyRequest): string | null {
  const raw = req.headers['authorization']
  if (typeof raw !== 'string') return null
  // Spec lets the token be either base64-encoded or plain. Accept both
  // forms to be lenient with hubs that send either.
  const m = raw.match(/^Token\s+(.+)$/i)
  if (!m) return null
  const b64 = m[1].trim()
  try {
    return Buffer.from(b64, 'base64').toString('utf8')
  } catch {
    return b64
  }
}

/**
 * preHandler factory: rejects calls that don't present the supplied token.
 * Used to gate all `/ocpi/2.2.1/*` receiver endpoints with our Token B.
 */
export function requireToken(expected: () => string | null) {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const expectedToken = expected()
    if (!expectedToken) {
      return reply.code(401).send({
        status_code: 4001,
        status_message: 'no token configured on receiver',
        timestamp: new Date().toISOString(),
      })
    }
    const presented = readBearerToken(req)
    if (!presented || presented !== expectedToken) {
      return reply.code(401).send({
        status_code: 4001,
        status_message: 'invalid or missing token',
        timestamp: new Date().toISOString(),
      })
    }
  }
}

export const requireTokenB = requireToken(() => config.TOKEN_B)
