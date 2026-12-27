export type View = 'bandeja' | 'podcasts' | 'guardados' | 'fuentes'

// Pestaña activa. Compartida por la barra móvil y la sidebar de escritorio.
export const nav = $state({ view: 'bandeja' as View })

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
