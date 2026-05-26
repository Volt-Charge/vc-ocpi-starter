// OCPI 2.2.1 §10.2 — CDRs (Receiver side). Charge Detail Records are
// IMMUTABLE — once posted they don't change. So no PATCH; the only write
// path is POST, and re-POSTing the same ID is an error per spec.

import type { FastifyInstance } from 'fastify'
import { state, persist } from '../state.js'
import { ok, fail, OcpiStatus } from './envelope.js'
import { requireTokenB } from './auth.js'
import { onCdrPosted } from '../handlers/onCdrPosted.js'

export async function cdrsRoutes(app: FastifyInstance) {
  app.post<{ Body: Record<string, unknown> & { id?: string; country_code?: string; party_id?: string } }>(
    '/ocpi/2.2.1/cdrs',
    { preHandler: requireTokenB },
    async (req, reply) => {
      const body = req.body
      const id = body?.id
      const cc = body?.country_code
      const pid = body?.party_id
      if (!id || !cc || !pid) {
        return reply.code(400).send(fail(OcpiStatus.INVALID_PARAMETERS, 'id, country_code, party_id required on CDR'))
      }
      const k = `${cc}/${pid}/${id}`
      if (state.cdrs[k]) {
        return reply.code(409).send(fail(OcpiStatus.CLIENT_ERROR, 'CDR already exists — CDRs are immutable per OCPI spec'))
      }
      state.cdrs[k] = body
      persist()
      onCdrPosted(k, body).catch((e) =>
        console.error('[cdrs] onCdrPosted handler error:', e),
      )
      // CDRs response carries a Location header pointing at the GET URL.
      reply.header('Location', `/ocpi/2.2.1/cdrs/${id}`)
      return ok()
    },
  )

  app.get<{ Params: { id: string } }>(
    '/ocpi/2.2.1/cdrs/:id',
    { preHandler: requireTokenB },
    async (req, reply) => {
      // Linear scan — fine for the starter; production should index by id.
      const match = Object.entries(state.cdrs).find(([, cdr]) => (cdr as { id?: string })?.id === req.params.id)
      if (!match) return reply.code(404).send(fail(OcpiStatus.CLIENT_ERROR, 'no such CDR'))
      return ok(match[1])
    },
  )
}
