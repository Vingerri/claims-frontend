import type { Claim, ClaimStatus, CreateClaimInput, NotificationItem, UpdateClaimInput } from '../types/claim'

const apiBase = import.meta.env.VITE_API_BASE_URL

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!apiBase) throw new Error('Не задан адрес API (VITE_API_BASE_URL)')
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok) {
    const detail = await response.text()
    throw new Error(detail || `Ошибка API: ${response.status}`)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function queryString(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => value !== undefined && value !== '' && query.set(key, String(value)))
  const value = query.toString()
  return value ? `?${value}` : ''
}

export const claimsApi = {
  list(filters: { q?: string; category?: string; status?: string; page?: number; size?: number } = {}) {
    return request<Claim[]>(`/api/requests${queryString(filters)}`)
  },
  get(id: string) {
    return request<Claim>(`/api/requests/${id}`)
  },
  create(input: CreateClaimInput) {
    return request<Claim>('/api/requests', { method: 'POST', body: JSON.stringify(input) })
  },
  update(id: string, input: UpdateClaimInput) {
    return request<Claim>(`/api/requests/${id}`, { method: 'PUT', body: JSON.stringify(input) })
  },
  updateStatus(id: string, status: ClaimStatus) {
    return request<Claim>(`/api/requests/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
  },
  assign(id: string, assignedTo: string) {
    return request<Claim>(`/api/requests/${id}/assignment`, { method: 'PATCH', body: JSON.stringify({ assignedTo }) })
  },
  remove(id: string) {
    return request<void>(`/api/requests/${id}`, { method: 'DELETE' })
  },
  notifications() {
    return request<NotificationItem[]>('/api/notifications')
  },
  markNotificationRead(id: string) {
    return request<NotificationItem>(`/api/notifications/${id}/read`, { method: 'PATCH' })
  },
  markAllNotificationsRead() {
    return request<void>('/api/notifications/read-all', { method: 'PATCH' })
  },
}

export type { Claim, NotificationItem }
