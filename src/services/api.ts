const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1'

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
  const body = await response.json().catch(() => ({ success: false, message: 'The server returned an invalid response.' }))
  if (!response.ok) throw new Error(body.message ?? 'API request failed')
  return body as T
}
