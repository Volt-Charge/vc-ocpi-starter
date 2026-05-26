// OCPI 2.2.1 §8.2 — Locations (Receiver side).
//
//   PUT   /ocpi/2.2.1/locations/{cc}/{pid}/{location_id}              — full replace
//   PATCH /ocpi/2.2.1/locations/{cc}/{pid}/{location_id}              — partial update
//   GET   /ocpi/2.2.1/locations/{cc}/{pid}/{location_id}              — read back
//   PATCH /ocpi/2.2.1/locations/{cc}/{pid}/{location_id}/{evse_uid}   — per-EVSE update
//   PATCH /ocpi/2.2.1/locations/{cc}/{pid}/{location_id}/{evse_uid}/{connector_id}
//
// For this starter we implement Location-level only. EVSE and Connector
// level updates are reachable through full PATCH on the Location.

import type { FastifyInstance } from 'fastify'
import { state, persist } from '../state.js'
import { ok, fail, OcpiStatus } from './envelope.js'
import { requireTokenB } from './auth.js'
import { onLocationsUpdated } from '../handlers/onLocationsUpdated.js'

interface LocationParams {
  country_code: string
  party_id: string
  location_id: string
}

function key(p: LocationParams) {
  return `${p.country_code.toUpperCase()}/${p.party_id.toUpperCase()}/${p.location_id}`
}

export async function locationsRoutes(app: FastifyInstance) {
  app.put<{ Params: LocationParams; Body: Record<string, unknown> }>(
    '/ocpi/2.2.1/locations/:country_code/:party_id/:location_id',
    { preHandler: requireTokenB },
    async (req) => {
      const k = key(req.params)
      state.locations[k] = req.body
      persist()
      onLocationsUpdated('replace', k, req.body).catch((e) =>
        console.error('[locations] onLocationsUpdated handler error:', e),
      )
      return ok()
    },
  )

  app.patch<{ Params: LocationParams; Body: Record<string, unknown> }>(
    '/ocpi/2.2.1/locations/:country_code/:party_id/:location_id',
    { preHandler: requireTokenB },
    async (req) => {
      const k = key(req.params)
      const existing = (state.locations[k] as Record<string, unknown> | undefined) ?? {}
      // Shallow merge — OCPI PATCH per spec replaces fields present in the
      // body and leaves untouched fields alone. EVSE-level partials are
      // wrapped under `evses` (array) and are not deeply merged here; for
      // a production setup you'd merge per-EVSE by uid.
      state.locations[k] = { ...existing, ...req.body }
      persist()
      onLocationsUpdated('patch', k, req.body).catch((e) =>
        console.error('[locations] onLocationsUpdated handler error:', e),
      )
      return ok()
    },
  )

  app.get<{ Params: LocationParams }>(
    '/ocpi/2.2.1/locations/:country_code/:party_id/:location_id',
    { preHandler: requireTokenB },
    async (req, reply) => {
      const k = key(req.params)
      const row = state.locations[k]
      if (!row) return reply.code(404).send(fail(OcpiStatus.UNKNOWN_LOCATION, 'no such location'))
      return ok(row)
    },
  )
}
