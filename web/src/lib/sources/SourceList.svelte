<script lang="ts">
  import { onMount } from 'svelte'
  import {
    sources, loadSources, addSourceWithFeed, addChannelTo, removeSource, removeChannel,
  } from './sources.svelte'
  import Skeleton from '../ui/Skeleton.svelte'
  import Icon from '../ui/Icon.svelte'

  // Alta de medio (formulario principal).
  let name = $state('')
  let url = $state('')
  let saving = $state(false)

  // Alta de canal dentro de un medio: id del medio con el formulario abierto.
  let addingTo = $state<string | null>(null)
  let chName = $state('')
  let chUrl = $state('')

  // Acción en curso (id del medio o canal): deshabilita su botón y muestra el spinner.
  let busy = $state<string | null>(null)
  let error = $state('')

  onMount(loadSources)

  const msg = (e: unknown) => (e instanceof Error ? e.message : 'Error desconocido')

  async function run(id: string, action: () => Promise<void>) {
    busy = id
    error = ''
    try {
      await action()
    } catch (e) {
      error = msg(e)
    } finally {
      busy = null
    }
  }

  async function add(e: SubmitEvent) {
    e.preventDefault()
    saving = true
    await run('new', async () => {
      await addSourceWithFeed(name.trim(), url.trim())
      name = ''
      url = ''
    })
    saving = false
  }

  async function addChannel(sourceId: string) {
    await run(sourceId, async () => {
      await addChannelTo(sourceId, chName.trim(), chUrl.trim())
      addingTo = null
      chName = ''
      chUrl = ''
    })
  }

  const input = 'rounded-md border border-line bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/15'
  const btnPrimary = 'inline-flex items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-medium text-white transition hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-50'
  const btnIcon = 'inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 transition hover:bg-surface disabled:opacity-50'
  const btnIconDanger = 'inline-flex h-8 w-8 items-center justify-center rounded-md text-error-ink transition hover:bg-error-bg disabled:opacity-50'
</script>

<section class="mx-auto max-w-3xl p-4 md:p-6">
  <form onsubmit={add} class="rounded-xl border border-line bg-canvas p-4">
    <h2 class="text-sm font-semibold text-ink">Añadir fuente</h2>
    <p class="mt-0.5 text-xs text-muted">Un medio con un primer canal RSS. Puedes añadir más canales después.</p>
    <div class="mt-3 flex flex-col gap-2 md:flex-row md:items-end">
      <label class="flex flex-1 flex-col gap-1 text-xs text-ink-2">
        Medio
        <input bind:value={name} required placeholder="El País" class={input} />
      </label>
      <label class="flex flex-[2] flex-col gap-1 text-xs text-ink-2">
        URL RSS
        <input bind:value={url} type="url" required placeholder="https://…/feed.xml" class={input} />
      </label>
      <button disabled={saving} class={btnPrimary}>
        <Icon name={saving ? 'spinner' : 'plus'} />
        {saving ? 'Añadiendo…' : 'Añadir fuente'}
      </button>
    </div>
  </form>

  {#if error}
    <p class="mt-4 rounded-lg bg-error-bg px-3 py-2 text-sm text-error-ink">{error}</p>
  {/if}
  {#if sources.error}
    <p class="mt-4 rounded-lg bg-error-bg px-3 py-2 text-sm text-error-ink">{sources.error}</p>
  {/if}

  <h2 class="mt-8 text-xs font-semibold uppercase tracking-wide text-muted">
    Tus fuentes · {sources.items.length}
  </h2>

  {#if sources.loading && sources.items.length === 0}
    <div class="mt-3 space-y-3">
      <Skeleton lines={2} class="rounded-xl border border-line p-4" />
      <Skeleton lines={2} class="rounded-xl border border-line p-4" />
    </div>
  {:else}
    <ul class="mt-3 space-y-3">
      {#each sources.items as source (source.id)}
        <li class="rounded-xl border border-line p-4">
          <div class="flex items-center justify-between gap-2">
            <p class="font-medium text-ink">{source.name}</p>
            <div class="flex gap-1">
              <button
                class={btnIcon}
                title="Añadir canal"
                aria-label="Añadir canal a {source.name}"
                onclick={() => (addingTo = addingTo === source.id ? null : source.id)}
              ><Icon name="plus" /></button>
              <button
                class={btnIconDanger}
                title="Borrar medio"
                aria-label="Borrar medio {source.name}"
                disabled={busy === source.id}
                onclick={() => confirm(`¿Borrar "${source.name}" con todos sus canales y noticias?`) &&
                  run(source.id, () => removeSource(source.id))}
              ><Icon name={busy === source.id ? 'spinner' : 'trash'} /></button>
            </div>
          </div>

          <ul class="mt-2 divide-y divide-line">
            {#each source.channels as ch (ch.id)}
              <li class="flex items-center justify-between gap-2 py-2">
                <div class="min-w-0">
                  <p class="truncate text-sm text-ink-2">
                    {ch.name}
                    <span class="ml-1 rounded bg-surface px-1.5 py-0.5 text-xs text-muted">
                      {ch.enabled && !ch.archived ? 'activo' : 'pausado'}
                    </span>
                  </p>
                  {#if ch.last_error}
                    <p class="truncate text-xs text-error-ink">{ch.last_error}</p>
                  {/if}
                </div>
                <button
                  class={btnIconDanger}
                  title="Borrar canal"
                  aria-label="Borrar canal {ch.name}"
                  disabled={busy === ch.id}
                  onclick={() => confirm(`¿Borrar el canal "${ch.name}" y sus noticias?`) &&
                    run(ch.id, () => removeChannel(ch.id))}
                ><Icon name={busy === ch.id ? 'spinner' : 'trash'} /></button>
              </li>
            {:else}
              <li class="py-2 text-sm text-muted">Sin canales</li>
            {/each}
          </ul>

          {#if addingTo === source.id}
            <form
              onsubmit={(e) => { e.preventDefault(); addChannel(source.id) }}
              class="mt-3 flex flex-col gap-2 rounded-lg bg-canvas p-3 md:flex-row md:items-end"
            >
              <label class="flex flex-1 flex-col gap-1 text-xs text-ink-2">
                Nombre del canal
                <input bind:value={chName} required placeholder="Portada" class={input} />
              </label>
              <label class="flex flex-[2] flex-col gap-1 text-xs text-ink-2">
                URL RSS
                <input bind:value={chUrl} type="url" required placeholder="https://…/feed.xml" class={input} />
              </label>
              <button disabled={busy === source.id} class={btnPrimary}>
                <Icon name={busy === source.id ? 'spinner' : 'plus'} />
                {busy === source.id ? 'Añadiendo…' : 'Añadir canal'}
              </button>
            </form>
          {/if}
        </li>
      {:else}
        <li class="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
          Aún no tienes fuentes.
        </li>
      {/each}
    </ul>
  {/if}
</section>
