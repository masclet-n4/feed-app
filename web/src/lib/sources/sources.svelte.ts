import { api } from '../api/client'
import { reloadInbox } from '../inbox/inbox.svelte'
import { nav } from '../nav/nav.svelte'
import type { SourceView } from '../api/types'

export const sources = $state({ items: [] as SourceView[], loading: false, error: '' })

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

// Medio + canal RSS en dos peticiones: el medio no lleva URL (plan: la URL va en el canal).
export async function addSourceWithFeed(name: string, url: string) {
  const source = await api.createSource({ name })
  await api.createChannel(source.id, { name: 'Portada', type: 'rss', config: { url } })
  await loadSources()
}

// Borrar un medio o canal también borra sus noticias: recargamos la bandeja.
export async function removeSource(id: string) {
  await api.deleteSource(id)
  await Promise.all([loadSources(), reloadInbox(nav.view)])
}

export async function removeChannel(id: string) {
  await api.deleteChannel(id)
  await Promise.all([loadSources(), reloadInbox(nav.view)])
}

// Alta de un canal RSS dentro de un medio existente.
export async function addChannelTo(sourceId: string, name: string, url: string) {
  await api.createChannel(sourceId, { name, type: 'rss', config: { url } })
  await loadSources()
}
