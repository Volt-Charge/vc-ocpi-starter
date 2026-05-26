// Hook: fired every time the hub PUT/PATCHes a charging Session to us.
// See onLocationsUpdated.ts for the pattern.

export async function onSessionsUpdated(
  mode: 'replace' | 'patch',
  key: string,
  body: unknown,
): Promise<void> {
  // TODO: your business logic here. Common things to do here:
  //   - bill the session to the eMSP
  //   - update the charger's UI ("charging in progress")
  //   - kick off any partner notifications
  console.log(`[hook] session ${mode} ${key}`)
  void body
}
