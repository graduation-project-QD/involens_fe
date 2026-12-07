import { request } from './client'

/** Loads authorized spending statistics; omits month for the annual period. */
export function getSpending(year, month, signal) {
  console.debug('[Dashboard] Spending requested', { year, month })
  return request('/dashboard/spending', {
    query: { year, month: month || undefined },
    signal,
  })
}
