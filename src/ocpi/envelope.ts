// OCPI 2.2.1 §4.1.6: every response is wrapped in a JSON envelope with
// status_code, status_message, timestamp and (when applicable) data.

export interface OcpiResponse<T = unknown> {
  status_code: number
  status_message?: string
  timestamp: string
  data?: T
}

// Numeric status codes per spec §4.1.7. Only the ones we actually return.
export const OcpiStatus = {
  SUCCESS: 1000,
  CLIENT_ERROR: 2000,
  INVALID_PARAMETERS: 2001,
  NOT_ENOUGH_INFORMATION: 2002,
  UNKNOWN_LOCATION: 2003,
  UNKNOWN_TOKEN: 2004,
  SERVER_ERROR: 3000,
  VERSIONS_FETCH_FAILED: 3001,
  UNSUPPORTED_VERSION: 3002,
  NO_MATCHING_ENDPOINTS: 3003,
} as const

export function ok<T>(data?: T): OcpiResponse<T> {
  return {
    status_code: OcpiStatus.SUCCESS,
    status_message: 'OK',
    timestamp: new Date().toISOString(),
    ...(data !== undefined ? { data } : {}),
  }
}

export function fail(code: number, message: string): OcpiResponse {
  return {
    status_code: code,
    status_message: message,
    timestamp: new Date().toISOString(),
  }
}
