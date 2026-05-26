// Hook: fired every time the hub PUT/PATCHes a Location to us.
//
// REPLACE THE BODY OF THIS FUNCTION with your real business logic — push
// to a queue, write to your own DB, update a map UI over WebSocket, etc.
// The starter just logs and persists to state.json.
//
// `mode` is 'replace' for PUT, 'patch' for PATCH.
// `key` is "<COUNTRY_CODE>/<PARTY_ID>/<LOCATION_ID>" — the natural primary key.
// `body` is the full OCPI Location JSON (or partial for patch).

export async function onLocationsUpdated(
  mode: 'replace' | 'patch',
  key: string,
  body: unknown,
): Promise<void> {
  // TODO: your business logic here.
  console.log(`[hook] location ${mode} ${key}`)
  void body
}
