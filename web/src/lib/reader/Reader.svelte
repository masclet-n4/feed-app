<script lang="ts">
  import { reader } from './reader.svelte'
  import { markRead, markSaved } from '../inbox/inbox.svelte'
  import { api } from '../api/client'

  // PocketBase devuelve "2026-12-14 15:22:41.000Z". Date necesita "T" en vez del espacio.
  const fmt = (s: string) => (s ? new Date(s.replace(' ', 'T')).toLocaleString('es-ES') : '')

  const id = $derived(reader.item?.id)
  // HTML ya saneado por el backend (lista blanca). Se pinta con {@html}.
  let content = $state('')
  let loading = $state(false)
  let error = $state('')

  // Pide el detalle (contenido completo) cada vez que cambia el item abierto.
  $effect(() => {
    const current = id
    if (!current) return
    content = ''
    loading = true
    error = ''
    api
      .getInfo(current)
      .then((d) => { if (reader.item?.id === current) content = d.content ?? '' })
      .catch((e) => { error = e instanceof Error ? e.message : 'Error desconocido' })
      .finally(() => { loading = false })
  })

  // Actualiza la copia local con el estado que devuelve el servidor.
  async function act(action: () => Promise<{ read_at: string; saved_at: string }>) {
    error = ''
    try {
      const s = await action()
      if (reader.item) reader.item = { ...reader.item, read_at: s.read_at, saved_at: s.saved_at }
    } catch (e) {
      error = e instanceof Error ? e.message : 'Error desconocido'
    }
  }
</script>

{#if reader.item}
  {@const item = reader.item}
  {@const images = item.media.filter((m) => m.type === 'image')}
  {@const videos = item.media.filter((m) => m.type === 'video')}
  <article class="mx-auto max-w-2xl p-4 md:p-6">
    <button class="text-sm text-ink-2 hover:underline" onclick={() => reader.close()}>← Volver</button>

    <p class="mt-4 text-xs text-muted">
      {item.source.name} · {item.channel.name} · {fmt(item.published_at)}
    </p>
    <h2 class="mt-2 text-xl font-semibold text-ink">{item.title}</h2>

    {#each images.slice(0, 1) as img (img.url)}
      <img
        src={img.url}
        alt=""
        loading="lazy"
        referrerpolicy="no-referrer"
        class="mt-4 w-full rounded-lg bg-surface object-cover"
        onerror={(e) => (e.currentTarget as HTMLImageElement).remove()}
      />
    {/each}

    {#if loading}
      <p class="mt-4 text-sm text-muted">Cargando contenido…</p>
    {:else if content}
      <div class="mt-4 space-y-3 leading-relaxed text-ink-2 [&_a]:text-ink [&_a]:underline [&_img]:w-full [&_img]:rounded-lg">
        {@html content}
      </div>
    {:else if item.excerpt}
      <p class="mt-4 leading-relaxed text-ink-2">{item.excerpt}</p>
    {:else}
      <span class="mt-4 inline-block rounded-md bg-warn-bg px-2 py-0.5 text-xs text-warn-ink">
        Sin contenido completo en el feed
      </span>
    {/if}

    {#each images.slice(1) as img (img.url)}
      <img
        src={img.url}
        alt=""
        loading="lazy"
        referrerpolicy="no-referrer"
        class="mt-4 w-full rounded-lg bg-surface object-cover"
        onerror={(e) => (e.currentTarget as HTMLImageElement).remove()}
      />
    {/each}

    {#each videos as v (v.url)}
      <a href={v.url} target="_blank" rel="noopener noreferrer" class="mt-4 inline-block text-sm text-ink underline">
        Ver vídeo ↗
      </a>
    {/each}

    {#if error}
      <p class="mt-4 rounded-lg bg-error-bg px-3 py-2 text-sm text-error-ink">{error}</p>
    {/if}

    <div class="mt-6 flex flex-wrap gap-2">
      <button
        class="rounded-md border border-line px-3 py-2 text-sm text-ink-2 hover:bg-surface"
        onclick={() => act(() => markSaved(item.id, !item.saved_at))}
      >{item.saved_at ? 'Quitar de guardados' : 'Guardar'}</button>
      <button
        class="rounded-md border border-line px-3 py-2 text-sm text-ink-2 hover:bg-surface"
        onclick={() => act(() => markRead(item.id, !item.read_at))}
      >{item.read_at ? 'Marcar sin leer' : 'Marcar como leído'}</button>
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        class="rounded-md bg-ink px-3 py-2 text-sm text-white"
      >Abrir original ↗</a>
    </div>
  </article>
{/if}
