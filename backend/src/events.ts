type Listener = (event: string, data: unknown) => void

const listeners = new Set<Listener>()

// Suscribe una función; devuelve otra que la quita.
export const onEvent = (fn: Listener) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

// Llama a todos los suscriptores. Uno roto no debe impedir que reciban los demás.
export const emitEvent = (event: string, data: unknown) => {
  for (const fn of listeners) {
    try {
      fn(event, data)
    } catch (e) {
      console.error('Listener de evento falló', event, e)
    }
  }
}
