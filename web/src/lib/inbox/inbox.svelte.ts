import { api, ApiError } from '../api/client'
import type { InfoQuery, ItemView } from '../api/types'
import { nav, type View } from '../nav/nav.svelte'

const RECENT_WINDOW_MS = 5 * 60 * 1000

// Estado de la bandeja + filtros (todo via API para poder buscar más allá de la página cargada).
// Filtros iniciales desde la URL (?q=&source=&type=&unread=1).
const urlParams = new URLSearchParams(location.search)

export const inbox = $state({
  unreadOnly: urlParams.get('unread') === '1',
  sourceId: urlParams.get('source') ?? '',
  type: urlParams.get('type') ?? '',
  q: urlParams.get('q') ?? '',
  items: [] as ItemView[],
  totalItems: 0,
  page: 1,
  perPage: 50,
  loading: false,
  error: '',
  // IDs llegados por SSE en los últimos 5 minutos (id -> timestamp ms).
  recentArrivals: {} as Record<string, number>,
})

/** Registra un item llegado por SSE y purga los mayores de 5 min. */
export function recordArrival(id?: string) {
  const now = Date.now()
  const next: Record<string, number> = {}
  for (const [k, ts] of Object.entries(inbox.recentArrivals)) {
    if (now - ts < RECENT_WINDOW_MS) next[k] = ts
  }
  if (id) next[id] = now
  inbox.recentArrivals = next
}

export function isRecent(id: string): boolean {
  const ts = inbox.recentArrivals[id]
  return ts !== undefined && Date.now() - ts < RECENT_WINDOW_MS
}

export function recentCount(): number {
  const now = Date.now()
  return Object.values(inbox.recentArrivals).filter((ts) => now - ts < RECENT_WINDOW_MS).length
}

const queryFor = (view: View): InfoQuery => {
  const q: InfoQuery = {}
  if (view === 'guardados') q.saved = true
  if (view === 'bandeja' && inbox.unreadOnly) q.unread = true
  if (inbox.sourceId) q.source = inbox.sourceId
  if (inbox.type) q.type = inbox.type
  if (inbox.q.trim()) q.q = inbox.q.trim()
  return q
}

// Recarga la pestaña activa aplicando los filtros actuales.
export const reloadInbox = (view: View) => loadInbox(queryFor(view))

let loadSeq = 0

export const friendlyError = (e: unknown, fallback: string): string => {
  if (e instanceof ApiError) {
    try {
      const parsed = JSON.parse(e.message) as { error?: { message?: unknown }; message?: unknown }
      const msg = parsed.error?.message ?? parsed.message
      if (typeof msg === 'string' && msg) return msg
    } catch { /* body no-JSON: mensaje genérico */ }
    return fallback
  }
  return e instanceof Error ? e.message : fallback
}

export async function loadInbox(query: InfoQuery = {}) {
  const seq = ++loadSeq
  inbox.loading = true
  inbox.error = ''
  try {
    const page = await api.listInfo(query)
    if (seq !== loadSeq) return // una recarga más nueva ya ganó: no pisar con datos viejos
    inbox.items = page.items
    inbox.totalItems = page.totalItems
    inbox.page = page.page
    inbox.perPage = page.perPage
  } catch (e) {
    if (seq !== loadSeq) return
    inbox.error = friendlyError(e, 'No se pudieron cargar las noticias. Inténtalo de nuevo.')
  } finally {
    if (seq === loadSeq) inbox.loading = false
  }
}

export const inboxTotalPages = (): number =>
  Math.max(1, Math.ceil(inbox.totalItems / Math.max(1, inbox.perPage)))

/** Anterior/Siguiente cruzando páginas: carga la página vecina si el item está en el borde. */
export async function adjacentItem(id: string, dir: 1 | -1): Promise<ItemView | null> {
  const idx = inbox.items.findIndex((i) => i.id === id)
  if (idx < 0) return null
  const within = inbox.items[idx + dir]
  if (within) return within
  const targetPage = inbox.page + dir
  if (targetPage < 1 || targetPage > inboxTotalPages()) return null
  const res = await api.listInfo({ ...queryFor(nav.view), page: targetPage })
  inbox.items = res.items
  inbox.page = res.page
  inbox.perPage = res.perPage
  inbox.totalItems = res.totalItems
  return (dir === 1 ? res.items[0] : res.items[res.items.length - 1]) ?? null
}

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
