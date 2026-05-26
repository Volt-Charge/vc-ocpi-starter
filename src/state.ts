// State the starter holds in memory + mirrors to a JSON file on disk:
//
//   - tokenC       — long-lived API token the hub minted for us. Used as
//                    `Authorization: Token <base64(tokenC)>` on every
//                    outbound call to the hub.
//   - hubEndpoints — per-OCPI-module URLs the hub exposed during the
//                    handshake. Indexed by `${module}:${interface_role}`.
//   - locations    — OCPI Location objects pushed to us by the hub.
//
// Replace this with a real DB (Postgres, SQLite, whatever) for production.
// The JSON-file pattern is just a starting point that lets the starter
// survive a restart without external infrastructure.

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { config } from './config.js'

export interface HubEndpoint {
  identifier: string  // 'locations', 'sessions', 'cdrs', 'tariffs', etc.
  role: 'SENDER' | 'RECEIVER'
  url: string
}

export interface AppState {
  tokenC: string | null
  hubVersion: string | null  // '2.2.1'
  hubEndpoints: HubEndpoint[]
  locations: Record<string, unknown>  // key = `${country_code}/${party_id}/${id}`
  sessions: Record<string, unknown>
  cdrs: Record<string, unknown>
  tokens: Record<string, unknown>
}

const empty: AppState = {
  tokenC: null,
  hubVersion: null,
  hubEndpoints: [],
  locations: {},
  sessions: {},
  cdrs: {},
  tokens: {},
}

function load(): AppState {
  if (!config.STATE_FILE || !existsSync(config.STATE_FILE)) return { ...empty }
  try {
    const raw = readFileSync(config.STATE_FILE, 'utf8')
    return { ...empty, ...(JSON.parse(raw) as Partial<AppState>) }
  } catch (err) {
    console.warn(`[state] could not read ${config.STATE_FILE}, starting empty:`, (err as Error).message)
    return { ...empty }
  }
}

export const state: AppState = load()

export function persist(): void {
  if (!config.STATE_FILE) return
  try {
    writeFileSync(config.STATE_FILE, JSON.stringify(state, null, 2))
  } catch (err) {
    console.error(`[state] could not write ${config.STATE_FILE}:`, (err as Error).message)
  }
}

export function findHubEndpoint(identifier: string, role: 'SENDER' | 'RECEIVER'): HubEndpoint | undefined {
  return state.hubEndpoints.find((e) => e.identifier === identifier && e.role === role)
}
