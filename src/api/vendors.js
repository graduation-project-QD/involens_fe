import { request } from './client'

/** Retrieves supplier names and IDs matching the user's supplier search. */
export function getVendors(q, signal) {
  console.debug('[Vendors] Loading supplier options')
  return request('/vendors', { query: { q }, signal })
}
