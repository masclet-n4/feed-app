import type { ItemView } from '../api/types'

// Elemento abierto en la pantalla de lectura. Copia propia: no depende de que siga en la lista (un SSE la puede recargar).
export const reader = $state({
  item: null as ItemView | null,
  open(item: ItemView) { this.item = item },
  close() { this.item = null },
})
