// Boot. Wires every OCPI module into a single Fastify app on PORT and
// prints a banner so you can see what URL the hub will be calling.

import Fastify from 'fastify'
import { config } from './config.js'
import { versionRoutes } from './ocpi/versions.js'
import { credentialsRoutes } from './ocpi/credentials.js'
import { locationsRoutes } from './ocpi/locations.js'
import { sessionsRoutes } from './ocpi/sessions.js'
import { cdrsRoutes } from './ocpi/cdrs.js'
import { tokensRoutes } from './ocpi/tokens.js'
import { state } from './state.js'

async function main() {
  const app = Fastify({ logger: { level: config.LOG_LEVEL } })

  app.get('/healthz', async () => ({ ok: true }))

  await app.register(versionRoutes)
  await app.register(credentialsRoutes)
  await app.register(locationsRoutes)
  await app.register(sessionsRoutes)
  await app.register(cdrsRoutes)
  await app.register(tokensRoutes)

  await app.listen({ port: config.PORT, host: '0.0.0.0' })

  // eslint-disable-next-line no-console
  console.log('')
  console.log('=================================================================')
  console.log(' vc-ocpi-starter is running')
  console.log('=================================================================')
  console.log(` party identity   : ${config.COUNTRY_CODE}/${config.PARTY_ID} (${config.ROLE})`)
  console.log(` listening on     : http://0.0.0.0:${config.PORT}`)
  console.log(` public base URL  : ${config.PUBLIC_BASE_URL}`)
  console.log(` hub base URL     : ${config.HUB_BASE_URL}`)
  console.log(` versions endpoint: ${config.PUBLIC_BASE_URL}/ocpi/versions`)
  console.log(` token C state    : ${state.tokenC ? 'present (handshake complete)' : 'not yet — run `npm run handshake`'}`)
  console.log('=================================================================')
}

main().catch((err) => {
  console.error('[server] fatal:', err)
  process.exit(1)
})
