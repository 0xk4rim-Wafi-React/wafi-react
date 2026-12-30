// wafi-console - API client

const API_BASE = '/api/v1'

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('wafi_token')
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { 'Authorization': `Bearer ${token}` }),
    ...options.headers
  }

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }))
    throw new Error(error.message || `HTTP ${response.status}`)
  }

  return response.json()
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: any) => request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: any) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' })
}

// Policy endpoints
export const policiesApi = {
  list: () => api.get<any[]>('/policies'),
  get: (id: string) => api.get<any>(`/policies/${id}`),
  create: (data: any) => api.post<any>('/policies', data),
  update: (id: string, data: any) => api.patch<any>(`/policies/${id}`, data),
  delete: (id: string) => api.delete<any>(`/policies/${id}`),
  finalize: (id: string) => api.post<any>(`/policies/${id}/finalize`, {}),
  deployCanary: (policyId: string, revisionId: string) => api.post<any>(`/policies/${policyId}/deploy-canary`, { revisionId }),
  promoteGlobal: (policyId: string, revisionId: string) => api.post<any>(`/policies/${policyId}/promote-global`, { revisionId }),
  rollback: (policyId: string, data: any) => api.post<any>(`/policies/${policyId}/rollback`, data),
  diff: (id: string) => api.get<any>(`/policies/${id}/diff`)
}

// Allowlist endpoints
export const allowlistApi = {
  list: () => api.get<any[]>('/allowlist'),
  create: (data: any) => api.post<any>('/allowlist', data),
  delete: (id: string) => api.delete<any>(`/allowlist/${id}`),
  sync: (entries: any[]) => api.post<any>('/allowlist/sync', { entries })
}

// Audit endpoints
export const auditApi = {
  list: (params?: { limit?: number; offset?: number }) => {
    const search = new URLSearchParams(params as any).toString()
    return api.get<any[]>(`/audit${search ? `?${search}` : ''}`)
  }
}

// Health
export const healthApi = {
  check: () => api.get<any>('/healthz')
}

// JWKS
export const jwksApi = {
  get: () => api.get<any>('/.well-known/jwks.json')
}