// wafi-ctl - API request helper

import { config } from '../config.js'

export async function apiRequest(method: string, path: string, body?: any): Promise<any> {
  const url = `${config.API_URL}${path}`
  const headers: Record<string, string> = {}

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (config.TOKEN) {
    headers['Authorization'] = `Bearer ${config.TOKEN}`
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }))
    throw new Error(error.error || error.message || `HTTP ${response.status}`)
  }

  return response.json()
}