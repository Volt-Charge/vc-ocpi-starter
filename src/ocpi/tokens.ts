// OCPI 2.2.1 §11.2 — Tokens (Receiver side).
//
// Only relevant if you're a CPO accepting tokens issued by eMSPs.
// eMSPs PUT/PATCH their issued tokens here and you authorise charging
// sessions against them. If you're an eMSP this surface goes the other
// way around (you push your tokens to the hub).

import type { FastifyInstance } from 'fastify'
import { state, persist } from '../state.js'
import { ok, fail, OcpiStatus } from './envelope.js'
import { requireTokenB } from './auth.js'

interface TokenParams {
  country_code: string
  party_id: string
  token_uid: string
}

const key = (p: TokenParams) =>
  `${p.country_code.toUpperCase()}/${p.party_id.toUpperCase()}/${p.token_uid}`

export async function tokensRoutes(app: FastifyInstance) {
  app.put<{ Params: TokenParams; Body: Record<string, unknown> }>(
    '/ocpi/2.2.1/tokens/:country_code/:party_id/:token_uid',
    { preHandler: requireTokenB },
    async (req) => {
      const k = key(req.params)
      state.tokens[k] = req.body
      persist()
      return ok()
    },
  )

  app.patch<{ Params: TokenParams; Body: Record<string, unknown> }>(
    '/ocpi/2.2.1/tokens/:country_code/:party_id/:token_uid',
    { preHandler: requireTokenB },
    async (req) => {
      const k = key(req.params)
      const existing = (state.tokens[k] as Record<string, unknown> | undefined) ?? {}
      state.tokens[k] = { ...existing, ...req.body }
      persist()
      return ok()
    },
  )

  app.get<{ Params: TokenParams }>(
    '/ocpi/2.2.1/tokens/:country_code/:party_id/:token_uid',
    { preHandler: requireTokenB },
    async (req, reply) => {
      const k = key(req.params)
      const row = state.tokens[k]
      if (!row) return reply.code(404).send(fail(OcpiStatus.UNKNOWN_TOKEN, 'no such token'))
      return ok(row)
    },
  )
}
