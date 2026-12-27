export type View = 'bandeja' | 'podcasts' | 'guardados' | 'fuentes'

// Vista inicial desde la URL (?view=podcasts): recargar o compartir enlace la conserva.
const initialView = (): View => {
  const v = new URLSearchParams(location.search).get('view')
  return v === 'podcasts' || v === 'guardados' || v === 'fuentes' ? v : 'bandeja'
}

// Pestaña activa. Compartida por la barra móvil y la sidebar de escritorio.
export const nav = $state({ view: initialView() })

import { reader } from '../reader/reader.svelte'

// Cambiar de pestaña cierra la lectura abierta.
export const go = (view: View) => {
  nav.view = view
  reader.close()
}

export const VIEWS: { id: View; label: string }[] = [
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'podcasts', label: 'Podcasts' },
  { id: 'guardados', label: 'Guardados' },
  { id: 'fuentes', label: 'Fuentes' },
]
