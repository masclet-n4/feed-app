// Una línea JSON por evento: fácil de leer en `docker logs` y de filtrar con jq.
export const log = (level: 'info' | 'error', msg: string, data: Record<string, unknown> = {}) => {
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...data })
  if (level === 'error') console.error(line)
  else console.log(line)
}
