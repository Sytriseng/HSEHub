const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1'

export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(
    message: string,
    status: number,
    code?: string,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function getCsrfToken(): string | undefined {
  return document.cookie.split('; ').find((item) => item.startsWith('hsehub_csrf='))?.split('=')[1]
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const mutating = method !== 'GET'
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(mutating ? { 'X-CSRF-Token': getCsrfToken() ?? '' } : {}),
      ...options.headers,
    },
  })
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new ApiError('The server returned an invalid response.', response.status)
  }
  const responseBody = typeof body === 'object' && body !== null
    ? body as { message?: unknown; code?: unknown }
    : undefined
  if (!response.ok) {
    const message = typeof responseBody?.message === 'string' ? responseBody.message : 'API request failed'
    const code = typeof responseBody?.code === 'string' ? responseBody.code : undefined
    throw new ApiError(message, response.status, code)
  }
  return body as T
}
