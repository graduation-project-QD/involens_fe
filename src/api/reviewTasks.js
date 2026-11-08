import { request } from './client'
/** Retrieves the backend review queue using the requested filters and pagination. */
export function getReviewTasks(query, signal) {
  console.debug('[Review] Queue requested')
  const { q = '', vendor_ids = [], ...params } = query
  return request('/review-tasks', {
    method: 'POST',
    query: params,
    body: { q, vendor_ids },
    signal,
  })
}
