import { request } from './client'

/** Retrieves invoice counts and preview rows matching the supplier, date and status filters. */
export function previewExport(query) {
  console.debug('[Export] Preview requested')
  return request('/export-jobs/preview', { method: 'POST', query })
}

/** Resolves the server's download name, using the requested format's fallback when unavailable or invalid. */
function getExportFilename(contentDisposition = '', fallbackFilename) {
  console.debug('[Export] Resolving download filename')
  const encodedFilename = contentDisposition.match(
    /\bfilename\*\s*=\s*UTF-8''([^;]+)/i,
  )
  if (encodedFilename) {
    try {
      const filename = decodeURIComponent(encodedFilename[1].trim())
      if (filename) return filename
    } catch {
      console.warn(
        '[Export] Invalid encoded filename; checking the standard filename',
      )
    }
  }
  const filename = contentDisposition.match(
    /\bfilename\s*=\s*(?:"([^"]+)"|([^;]+))/i,
  )
  return filename?.[1] || filename?.[2]?.trim() || fallbackFilename
}

/** Downloads the requested invoice format for the exact previewed filters and resolves its filename. */
async function exportFile(format, query, signal) {
  console.info('[Export] Requesting invoice file', { format, query })
  const { blob, contentDisposition } = await request('/export-jobs/' + format, {
    method: 'POST',
    query,
    signal,
    responseType: 'blob',
  })
  const filename = getExportFilename(
    contentDisposition,
    format === 'excel' ? 'invoices.xlsx' : 'invoices.csv',
  )
  console.info('[Export] Invoice file received', {
    format,
    filename,
    bytes: blob.size,
  })
  return { blob, filename }
}

/** Requests an Excel download for the previewed invoice selection using the authenticated session. */
export function exportExcel(query, signal) {
  console.debug('[Export] Excel download requested')
  return exportFile('excel', query, signal)
}

/** Requests a CSV download for the previewed invoice selection using the authenticated session. */
export function exportCsv(query, signal) {
  console.debug('[Export] CSV download requested')
  return exportFile('csv', query, signal)
}
