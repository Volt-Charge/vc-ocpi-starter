// OCPI 2.2.1 §6 — Version discovery.
//
//   GET /ocpi/versions          → list of supported OCPI versions
//   GET /ocpi/2.2.1             → per-module endpoint URLs for OCPI 2.2.1
//
// The hub calls these (authenticated with our Token B) during the
// /credentials handshake to find out which modules we support and where
// our receiver endpoints live.

import type { FastifyInstance } from 'fastify'
import { config } from '../config.js'
import { ok } from './envelope.js'
import { requireTokenB } from './auth.js'

export async function versionRoutes(app: FastifyInstance) {
  app.get('/ocpi/versions', { preHandler: requireTokenB }, async () => {
    return ok([
      { version: '2.2.1', url: `${config.PUBLIC_BASE_URL}/ocpi/2.2.1` },
    ])
  })

  app.get('/ocpi/2.2.1', { preHandler: requireTokenB }, async () => {
    return ok({
      version: '2.2.1',
      endpoints: [
        // Spec §6.2: the hub will pick whichever endpoints match its scopes.
        // Add or remove rows based on what modules your business needs.
        {
          identifier: 'credentials',
          role: 'SENDER',
          url: `${config.PUBLIC_BASE_URL}/ocpi/2.2.1/credentials`,
        },
        {
          identifier: 'credentials',
          role: 'RECEIVER',
          url: `${config.PUBLIC_BASE_URL}/ocpi/2.2.1/credentials`,
        },
        {
          identifier: 'locations',
          role: 'RECEIVER',
          url: `${config.PUBLIC_BASE_URL}/ocpi/2.2.1/locations`,
        },
        {
          identifier: 'sessions',
          role: 'RECEIVER',
          url: `${config.PUBLIC_BASE_URL}/ocpi/2.2.1/sessions`,
        },
        {
          identifier: 'cdrs',
          role: 'RECEIVER',
          url: `${config.PUBLIC_BASE_URL}/ocpi/2.2.1/cdrs`,
        },
        {
          identifier: 'tokens',
          role: 'RECEIVER',
          url: `${config.PUBLIC_BASE_URL}/ocpi/2.2.1/tokens`,
        },
      ],
    })
  })
}
