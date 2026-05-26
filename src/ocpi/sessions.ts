// OCPI 2.2.1 §9.2 — Sessions (Receiver side). Same shape as Locations.

import type { FastifyInstance } from 'fastify'
import { state, persist } from '../state.js'
import { ok, fail, OcpiStatus } from './envelope.js'
import { requireTokenB } from './auth.js'
import { onSessionsUpdated } from '../handlers/onSessionsUpdated.js'

interface SessionParams {
  country_code: string
  party_id: string
  session_id: string
}

const key = (p: SessionParams) =>
  `${p.country_code.toUpperCase()}/${p.party_id.toUpperCase()}/${p.session_id}`

export async function sessionsRoutes(app: FastifyInstance) {
  app.put<{ Params: SessionParams; Body: Record<string, unknown> }>(
    '/ocpi/2.2.1/sessions/:country_code/:party_id/:session_id',
    { preHandler: requireTokenB },
    async (req) => {
      const k = key(req.params)
      state.sessions[k] = req.body
      persist()
      onSessionsUpdated('replace', k, req.body).catch((e) =>
        console.error('[sessions] onSessionsUpdated handler error:', e),
      )
      return ok()
    },
  )

  app.patch<{ Params: SessionParams; Body: Record<string, unknown> }>(
    '/ocpi/2.2.1/sessions/:country_code/:party_id/:session_id',
    { preHandler: requireTokenB },
    async (req) => {
      const k = key(req.params)
      const existing = (state.sessions[k] as Record<string, unknown> | undefined) ?? {}
      state.sessions[k] = { ...existing, ...req.body }
      persist()
      onSessionsUpdated('patch', k, req.body).catch((e) =>
        console.error('[sessions] onSessionsUpdated handler error:', e),
      )
      return ok()
    },
  )

  app.get<{ Params: SessionParams }>(
    '/ocpi/2.2.1/sessions/:country_code/:party_id/:session_id',
    { preHandler: requireTokenB },
    async (req, reply) => {
      const k = key(req.params)
      const row = state.sessions[k]
      if (!row) return reply.code(404).send(fail(OcpiStatus.CLIENT_ERROR, 'no such session'))
      return ok(row)
    },
  )
}
