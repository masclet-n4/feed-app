import { api } from '../api/client'
import { reloadInbox } from '../inbox/inbox.svelte'
import { nav } from '../nav/nav.svelte'
import type { SourceView } from '../api/types'

export const sources = $state({
  items: [] as SourceView[],
  loading: false,
  error: '',
  // Permite abrir directamente el flujo "Añadir fuente" al navegar desde el estado vacío de Bandeja.
  openAddOnMount: false,
})

export async function loadSources() {
  sources.loading = true
  sources.error = ''
  try {
    sources.items = await api.getSources()
  } catch (e) {
    sources.error = e instanceof Error ? e.message : 'Error desconocido'
  } finally {
    sources.loading = false
  }
}

export async function addSourceWithFeed(name: string, channelName: string, url: string) {
  const source = await api.createSource({ name })
  try {
    await api.createChannel(source.id, { name: channelName, type: 'rss', config: { url } })
  } catch (error) {
    try {
      await api.deleteSource(source.id)
    } catch {
      await loadSources()
    }
    throw error
  }
  await loadSources()
}

export async function updateSource(id: string, patch: { name?: string; enabled?: boolean }) {
  await api.patchSource(id, patch)
  await loadSources()
}

export async function retrySource(id: string) {
  const res = await api.retrySource(id)
  await Promise.all([loadSources(), reloadInbox(nav.view)])
  return res
}

export async function previewSource(url: string) {
  return api.previewSource(url)
}

export async function removeSource(id: string) {
  await api.deleteSource(id)
  await Promise.all([loadSources(), reloadInbox(nav.view)])
}

export async function removeChannel(id: string) {
  await api.deleteChannel(id)
  await Promise.all([loadSources(), reloadInbox(nav.view)])
}

export async function addChannelTo(sourceId: string, name: string, url: string) {
  await api.createChannel(sourceId, { name, type: 'rss', config: { url } })
  await loadSources()
}
