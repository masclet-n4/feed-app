import { reloadInbox } from './inbox/inbox.svelte'
import { nav } from './nav/nav.svelte'

// Un ciclo de polling puede guardar muchos items seguidos. Esperamos a que pare para recargar una sola vez.
const DEBOUNCE_MS = 500

export function connectEvents() {
  const source = new EventSource('/api/events')
  let timer: ReturnType<typeof setTimeout> | undefined

  const reload = () => {
    clearTimeout(timer)
    timer = setTimeout(() => reloadInbox(nav.view), DEBOUNCE_MS)
  }

  // El servidor manda "event: info.created". onmessage no lo recibe: hay que escucharlo por su nombre.
  source.addEventListener('info.created', reload)

  // Si la conexión se cae, EventSource reconecta solo y dispara "open". Recargamos por si se perdió algún aviso.
  source.addEventListener('open', reload)

  // Función de limpieza: cierra la conexión y cancela un recargo pendiente.
  return () => {
    clearTimeout(timer)
    source.close()
  }
}
