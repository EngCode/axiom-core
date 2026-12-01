/**======> Reference By Comment <======
 * ===> 01 - JSON Responses and Request Errors
 */

//=====> JSON Responses and Request Errors <=====//

export class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export async function readBody(request, maxBytes = 4096) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Expected JSON')
  }
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > maxBytes) throw new RequestError(413, 'Request is too large')
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error()
    return value
  } catch {
    throw new RequestError(400, 'Invalid JSON')
  }
}

export function json(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(data))
}

export function dateField(value, label) {
  if (value === null) return value
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(value + 'T00:00:00Z')
    if (!Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value) return value
  }
  throw new RequestError(400, label + ' must be a valid date')
}
