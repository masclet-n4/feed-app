import { api } from '../api/client'
import type { InfoQuery, ItemView } from '../api/types'
import type { View } from '../nav/nav.svelte'

// Estado de la bandeja. Un objeto con propiedades reactivas: los componentes leen inbox.items y se actualizan solos.
export const inbox = $state({
  // Oculta las leídas de la bandeja (solo en pantalla; no toca los datos).
  hideRead: false,
  items: [] as ItemView[],
  totalItems: 0,
  page: 1,
  loading: false,
  error: '',
})

// Guardados muestra los marcados; Bandeja, los no leídos.
// Bandeja: todo lo reciente (los leídos se quedan, atenuados). Guardados: los marcados.
const queryFor = (view: View): InfoQuery => (view === 'guardados' ? { saved: true } : {})

// Recarga la pestaña activa.
export const reloadInbox = (view: View) => loadInbox(queryFor(view))

export async function loadInbox(query: InfoQuery = { unread: true }) {
  inbox.loading = true
  inbox.error = ''
  try {
    const page = await api.listInfo(query)
    inbox.items = page.items
    inbox.totalItems = page.totalItems
    inbox.page = page.page
  } catch (e) {
    inbox.error = e instanceof Error ? e.message : 'Error desconocido'
  } finally {
    inbox.loading = false
  }
}

// Actualiza un item en la lista local con el estado que devuelve el servidor.
function applyState(id: string, state: { read_at: string; saved_at: string }) {
  inbox.items = inbox.items.map((it) =>
    it.id === id ? { ...it, read_at: state.read_at, saved_at: state.saved_at } : it,
  )
}

export async function markRead(id: string, read: boolean) {
  const state = await api.patchInfo(id, { read })
  applyState(id, state)
  return state
}

export async function markSaved(id: string, saved: boolean) {
  const state = await api.patchInfo(id, { saved })
  applyState(id, state)
  return state
}

