<script lang="ts">
  import { inbox, markRead, markSaved } from './inbox.svelte'
  import { nav } from '../nav/nav.svelte'
  import { reader } from '../reader/reader.svelte'
  import Skeleton from '../ui/Skeleton.svelte'
  import Icon from '../ui/Icon.svelte'

  // Bandeja: todo, con los leídos atenuados (o ocultos si se pulsa el filtro). Guardados: solo los marcados.
  const visible = $derived(
    nav.view === 'guardados'
      ? inbox.items.filter((i) => i.saved_at)
      : inbox.hideRead ? inbox.items.filter((i) => !i.read_at) : inbox.items,
  )
  const readCount = $derived(inbox.items.filter((i) => i.read_at).length)

  // PocketBase devuelve "2026-12-14 15:22:41.000Z". Date necesita "T" en vez del espacio.
  const fmt = (s: string) => (s ? new Date(s.replace(' ', 'T')).toLocaleString('es-ES') : '')

  // Envuelve una acción para que un fallo llegue a la UI en vez de quedar como error sin capturar.
  async function run(action: () => Promise<unknown>) {
    try {
      await action()
    } catch (e) {
      inbox.error = e instanceof Error ? e.message : 'Error desconocido'
    }
  }

  const btnGhost = 'inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink-2 transition hover:bg-surface disabled:opacity-50'
  const btnRow = 'rounded-md border border-line px-3 py-1 text-sm text-ink-2 transition hover:bg-surface'
</script>

{#if inbox.error}
  <p class="mx-4 my-3 rounded-lg bg-error-bg px-3 py-2 text-sm text-error-ink">{inbox.error}</p>
{/if}

{#if nav.view === 'bandeja' && inbox.items.length > 0}
  <div class="flex items-center justify-between border-b border-line px-4 py-2 md:px-6">
    <p class="text-xs text-muted">{readCount} leídas</p>
    <button class={btnGhost} disabled={readCount === 0} onclick={() => (inbox.hideRead = !inbox.hideRead)}>
      <Icon name={inbox.hideRead ? 'eye' : 'eye-off'} class="h-3.5 w-3.5" />
      {inbox.hideRead ? 'Mostrar leídas' : 'Ocultar leídas'}
    </button>
  </div>
{/if}

{#if inbox.loading && inbox.items.length === 0}
  <div class="space-y-4 p-4"><Skeleton lines={4} /></div>
{/if}

<ul class="divide-y divide-line">
  {#each visible as item (item.id)}
    {@const image = item.media.find((m) => m.type === 'image')}
    <li class="flex items-start gap-3 px-4 py-3 transition md:px-6 {item.read_at ? 'bg-canvas' : ''}">
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <small class="text-xs {item.read_at ? 'text-muted/70' : 'text-muted'}">
          {item.source.name} · {item.channel.name} · {fmt(item.published_at)}
          {#if item.read_at}<span class="ml-1 rounded bg-surface px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted">Leído</span>{/if}
        </small>
        <button
          class="text-left font-medium hover:underline {item.read_at ? 'text-muted' : 'text-ink'}"
          onclick={() => reader.open(item)}
        >{item.title}</button>
        {#if item.excerpt}
          <p class="line-clamp-2 text-sm {item.read_at ? 'text-muted/70' : 'text-ink-2'}">{item.excerpt}</p>
        {/if}
        <div class="mt-1 flex gap-2">
          <button class={btnRow} onclick={() => run(() => markRead(item.id, !item.read_at))}>
            {item.read_at ? 'Sin leer' : 'Leído'}
          </button>
          <button class={btnRow} onclick={() => run(() => markSaved(item.id, !item.saved_at))}>
            {item.saved_at ? 'Quitar' : 'Guardar'}
          </button>
        </div>
      </div>
      {#if image}
        <img
          src={image.url}
          alt=""
          loading="lazy"
          referrerpolicy="no-referrer"
          class="h-20 w-28 shrink-0 rounded-md bg-surface object-cover {item.read_at ? 'opacity-60' : ''}"
          onerror={(e) => (e.currentTarget as HTMLImageElement).remove()}
        />
      {/if}
    </li>
  {:else}
    <p class="p-4 text-sm text-muted">{nav.view === 'guardados' ? 'Nada guardado.' : 'Nada por aquí.'}</p>
  {/each}
</ul>
