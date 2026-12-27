import type { ChannelView, InfoDetail, InfoPage, InfoPatch, InfoQuery, InfoState, PodcastView, SourceView } from './types'

// Mantiene intacto el body que devolvió el backend/PocketBase para mostrarlo tal cual.
export class ApiError extends Error {
  constructor(public status: number, rawBody: string) {
    super(rawBody || `HTTP ${status}`)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })

  if (!res.ok) throw new ApiError(res.status, await res.text().catch(() => ''))

  // 204 (borrado) no trae cuerpo.
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const api = {
  listInfo(query: InfoQuery = {}) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === false) continue
      // Los flags viajan como "1"; el resto como texto.
      params.set(key, value === true ? '1' : String(value))
    }
    return request<InfoPage>(`/api/info?${params}`)
  },

  deleteSource(id: string) {
    return request<void>(`/api/sources/${id}`, { method: 'DELETE' })
  },

  deleteChannel(id: string) {
    return request<void>(`/api/channels/${id}`, { method: 'DELETE' })
  },

  getInfo(id: string) {
    return request<InfoDetail>(`/api/info/${id}`)
  },

  patchInfo(id: string, patch: InfoPatch) {
    return request<InfoState>(`/api/info/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })
  },

  getSources() {
    return request<SourceView[]>('/api/sources')
  },

  createSource(body: { name: string; website_url?: string }) {
    return request<{ id: string; name: string }>('/api/sources', { method: 'POST', body: JSON.stringify(body) })
  },

  patchSource(id: string, patch: { name?: string; website_url?: string; enabled?: boolean; archived?: boolean }) {
    return request<SourceView>(`/api/sources/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
  },

  previewSource(url: string) {
    return request<{ title: string; items: { title: string; url?: string }[] }>('/api/sources/preview', {
      method: 'POST',
      body: JSON.stringify({ url }),
    })
  },

  retrySource(id: string) {
    return request<{ checked: number; newItems: number }>(`/api/sources/${id}/retry`, { method: 'POST' })
  },

  createChannel(sourceId: string, body: { name: string; type: 'rss'; config: { url: string } }) {
    return request<ChannelView>(`/api/sources/${sourceId}/channels`, { method: 'POST', body: JSON.stringify(body) })
  },

  patchChannel(id: string, patch: { name?: string; enabled?: boolean; archived?: boolean; config?: { url: string } }) {
    return request<ChannelView>(`/api/channels/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
  },

  listPodcasts() {
    return request<PodcastView[]>('/api/podcasts')
  },

  getPodcast(id: string) {
    return request<PodcastView>(`/api/podcasts/${id}`)
  },

  deletePodcast(id: string) {
    return request<void>(`/api/podcasts/${id}`, { method: 'DELETE' })
  },

  // Síncrono: genera guion y audio en la misma petición (tarda ~15-30 s).
  createPodcast() {
    return request<PodcastView>('/api/podcasts', { method: 'POST', body: JSON.stringify({}) })
  },
}
