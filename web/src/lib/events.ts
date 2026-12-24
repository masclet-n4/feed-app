import { recordArrival, reloadInbox } from './inbox/inbox.svelte'
import { nav } from './nav/nav.svelte'

// Un ciclo de polling puede guardar muchos items seguidos. Esperamos a que pare para recargar una sola vez.
const DEBOUNCE_MS = 500

export function connectEvents() {
  const source = new EventSource('/api/events')
  let timer: ReturnType<typeof setTimeout> | undefined
  let opened = false

  const reload = () => {
    clearTimeout(timer)
    timer = setTimeout(() => reloadInbox(nav.view), DEBOUNCE_MS)
  }

  source.addEventListener('info.created', (ev) => {
    try {
      const data = JSON.parse((ev as MessageEvent).data) as { id?: string }
      recordArrival(data?.id)
    } catch {
      recordArrival()
    }
    reload()
  })

  source.addEventListener('open', () => {
    if (opened) reload()
    opened = true
  })

  return () => {
    clearTimeout(timer)
    source.close()
  }
}
