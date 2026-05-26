// Hook: fired when the hub POSTs a finalised CDR (Charge Detail Record).
// CDRs are immutable — this fires exactly once per CDR. They're the
// settlement-grade record of a charging session: kWh, duration, cost,
// tariff used. Persist these, reconcile them against your own billing
// system, and forward to your accounting.

export async function onCdrPosted(key: string, body: unknown): Promise<void> {
  // TODO: your business logic here.
  console.log(`[hook] CDR posted ${key}`)
  void body
}
