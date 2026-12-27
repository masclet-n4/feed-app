<script lang="ts">
  import { onMount } from 'svelte'
  import {
    sources, addSourceWithFeed, addChannelTo, removeSource, removeChannel,
    updateSource, retrySource, previewSource,
  } from './sources.svelte'
  import type { SourceView } from '../api/types'
  import Skeleton from '../ui/Skeleton.svelte'
  import Icon from '../ui/Icon.svelte'

  type Mode = 'list' | 'add' | 'detail' | 'confirm-delete'
  let mode = $state<Mode>('list')
  let selectedId = $state<string | null>(null)

  // Alta única de canal: en una fuente existente o creando una nueva.
  let addUrl = $state('')
  let sourceId = $state('new')
  let addName = $state('')
  let channelName = $state('')
  let testing = $state(false)
  let preview = $state<{ title: string; items: { title: string; url?: string }[] } | null>(null)
  let previewUrl = $state('')
  let previewError = $state('')
  let saving = $state(false)

  // Estado de "Detalle de fuente"
  let editing = $state(false)
  let editName = $state('')
  let busy = $state(false)
  let channelToDelete = $state<string | null>(null)
  let actionError = $state('')

  const selected = $derived(sources.items.find((s) => s.id === selectedId) ?? null)

  onMount(() => {
    if (sources.openAddOnMount) {
      sources.openAddOnMount = false
      openAdd()
    }
  })

  function relTime(s: string): string {
    if (!s) return '—'
    const ms = Date.now() - new Date(s.replace(' ', 'T')).getTime()
    const min = Math.max(0, Math.floor(ms / 60_000))
    if (min < 1) return 'ahora'
    if (min < 60) return `hace ${min} min`
    const h = Math.floor(min / 60)
    if (h < 24) return `hace ${h} h`
    const d = Math.floor(h / 24)
    return d === 1 ? 'ayer' : `hace ${d} d`
  }

  function sourceStatus(s: SourceView): { label: string; kind: 'ok' | 'paused' | 'error'; errorText: string; lastChecked: string } {
    const errCh = s.channels.find((c) => c.last_error)
    const lastChecked = s.channels.map((c) => c.last_checked_at).filter(Boolean).sort().at(-1) ?? ''
    if (!s.enabled || s.archived) return { label: 'Pausada', kind: 'paused', errorText: '', lastChecked }
    if (errCh) return { label: 'Error', kind: 'error', errorText: errCh.last_error, lastChecked }
    return { label: 'Activa', kind: 'ok', errorText: '', lastChecked }
  }

  function openAdd(forSourceId = 'new') {
    sourceId = forSourceId
    addUrl = ''
    addName = ''
    channelName = ''
    preview = null
    previewUrl = ''
    previewError = ''
    actionError = ''
    mode = 'add'
  }

  function openDetail(s: SourceView) {
    selectedId = s.id
    editing = false
    editName = s.name
    actionError = ''
    mode = 'detail'
  }

  async function onTestFeed() {
    if (!addUrl.trim()) return
    testing = true
    preview = null
    previewError = ''
    try {
      const url = addUrl.trim()
      const res = await previewSource(url)
      if (addUrl.trim() !== url) return
      preview = res
      previewUrl = url
      if (!channelName.trim()) channelName = res.title || 'Portada'
    } catch (e) {
      previewError = e instanceof Error ? e.message : 'No se detectó un feed RSS válido'
    } finally {
      testing = false
    }
  }

  async function onSaveSource(e: SubmitEvent) {
    e.preventDefault()
    if (!channelName.trim() || !addUrl.trim() || previewUrl !== addUrl.trim()) return
    if (sourceId === 'new' && !addName.trim()) return
    saving = true
    actionError = ''
    try {
      if (sourceId === 'new') await addSourceWithFeed(addName.trim(), channelName.trim(), addUrl.trim())
      else await addChannelTo(sourceId, channelName.trim(), addUrl.trim())
      mode = 'list'
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Error al añadir la fuente'
    } finally {
      saving = false
    }
  }

  async function onRetry(s: SourceView) {
    busy = true
    actionError = ''
    try {
      await retrySource(s.id)
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Error al reintentar'
    } finally {
      busy = false
    }
  }

  async function onTogglePause(s: SourceView) {
    busy = true
    actionError = ''
    try {
      await updateSource(s.id, { enabled: !s.enabled })
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Error al actualizar la fuente'
    } finally {
      busy = false
    }
  }

  async function onSaveEdit(e: SubmitEvent, s: SourceView) {
    e.preventDefault()
    if (!editName.trim()) return
    busy = true
    actionError = ''
    try {
      await updateSource(s.id, { name: editName.trim() })
      editing = false
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Error al guardar cambios'
    } finally {
      busy = false
    }
  }

  async function onDeleteConfirmed(s: SourceView) {
    busy = true
    actionError = ''
    try {
      await removeSource(s.id)
      selectedId = null
      mode = 'list'
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Error al eliminar'
    } finally {
      busy = false
    }
  }

  const inputCls = 'h-11 w-full rounded-md border border-input bg-white px-3.5 text-[13px] text-ink placeholder:text-muted focus:border-ink'
</script>

{#if mode === 'add'}
  <!-- Crear un canal RSS y elegir si pertenece a una fuente nueva o existente. -->
  <section class="mx-auto max-w-[460px] px-5 py-5 md:py-8">
    <button class="inline-flex items-center gap-2 text-sm font-bold text-ink" onclick={() => (mode = 'list')}>
      <Icon name="arrow-left" class="h-4 w-4" />
      <span>Fuentes</span>
    </button>

    <h1 class="mt-6 text-2xl font-bold text-ink">Añadir canal RSS</h1>
    <p class="mt-1.5 text-[13px] text-muted">Un canal es un feed RSS. Puedes agruparlo en una fuente existente o crear una nueva.</p>

    <form onsubmit={onSaveSource} class="mt-6 space-y-4">
      <label class="block">
        <span class="mb-1.5 block text-xs font-bold text-muted">Fuente</span>
        <select bind:value={sourceId} class={inputCls}>
          <option value="new">Crear una fuente nueva</option>
          {#each sources.items as s (s.id)}
            <option value={s.id}>{s.name}</option>
          {/each}
        </select>
      </label>

      {#if sourceId === 'new'}
        <label class="block">
          <span class="mb-1.5 block text-xs font-bold text-muted">Nombre del medio</span>
          <input name="source-name" autocomplete="off" bind:value={addName} required placeholder="Ej. El País" class={inputCls} />
        </label>
      {/if}

      <label class="block">
        <span class="mb-1.5 block text-xs font-bold text-muted">URL del feed RSS</span>
        <input
          bind:value={addUrl}
          oninput={() => { preview = null; previewUrl = ''; previewError = '' }}
          type="url"
          name="feed-url"
          inputmode="url"
          autocomplete="off"
          required
          placeholder="https://ejemplo.com/feed.xml"
          class={inputCls}
        />
      </label>

      <label class="block">
        <span class="mb-1.5 block text-xs font-bold text-muted">Nombre del canal</span>
        <input name="channel-name" autocomplete="off" bind:value={channelName} required placeholder="Se sugiere al probar el feed" class={inputCls} />
      </label>

      <button
        type="button"
        disabled={testing || !addUrl.trim()}
        onclick={onTestFeed}
        class="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-surface text-[13px] font-bold text-ink transition hover:bg-line disabled:opacity-50"
      >
        {#if testing}<Icon name="spinner" class="h-4 w-4" />{/if}
        <span>{testing ? 'Probando…' : 'Probar feed'}</span>
      </button>

      {#if previewError}
        <!-- Pantalla 06: Error al añadir fuente -->
        <div class="rounded-md bg-warn-bg p-4">
          <p class="text-[13px] font-bold text-ink">No encontramos un feed</p>
          <p class="mt-1 text-xs text-ink-2">{previewError}</p>
        </div>
      {/if}

      {#if preview}
        <div class="pt-1">
          <p class="text-[13px] font-bold text-ink">Vista previa · {preview.items.length} elementos</p>
          <ul class="mt-2 divide-y divide-line">
            {#each preview.items as item (item.title)}
              <li class="py-2.5 text-xs text-ink-2">• {item.title}</li>
            {:else}
              <li class="py-2.5 text-xs text-muted">El feed responde pero no tiene elementos todavía.</li>
            {/each}
          </ul>
        </div>
      {/if}

      {#if actionError}
        <p role="alert" class="rounded-md bg-error-bg px-3.5 py-2.5 text-xs text-error-ink">{actionError}</p>
      {/if}

      <div class="pt-4">
        <button
          type="submit"
          disabled={saving || testing || !preview || previewUrl !== addUrl.trim()}
          class="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-ink text-sm font-bold text-white transition hover:bg-body disabled:opacity-50"
        >
          {#if saving}<Icon name="spinner" class="h-4 w-4" />{/if}
          <span>{saving ? 'Añadiendo…' : sourceId === 'new' ? 'Crear fuente y canal' : 'Añadir canal'}</span>
        </button>
      </div>
    </form>
  </section>

{:else if mode === 'detail' && selected}
  <!-- Pantalla 05: Detalle de fuente -->
  {@const st = sourceStatus(selected)}
  <section class="mx-auto max-w-[460px] px-5 py-5 md:py-8">
    <button class="inline-flex items-center gap-2 text-sm font-bold text-ink" onclick={() => (mode = 'list')}>
      <Icon name="arrow-left" class="h-4 w-4" />
      <span>Fuentes</span>
    </button>

    <h1 class="mt-6 text-[22px] font-bold text-ink">{selected.name}</h1>
    <p class="mt-1 text-xs text-muted">
      RSS · {selected.channels.length} {selected.channels.length === 1 ? 'canal' : 'canales'} · {st.label}
    </p>

    {#if st.kind === 'error'}
      <div class="mt-5 rounded-md bg-warn-bg p-4">
        <p class="text-[13px] font-bold text-ink">No se pudo actualizar</p>
        <pre class="mt-1 whitespace-pre-wrap break-words text-xs text-ink-2">{st.errorText}</pre>
        {#if st.lastChecked}<p class="mt-1 text-xs text-muted">Último intento {relTime(st.lastChecked)}.</p>{/if}
      </div>
    {/if}

    {#if actionError}
      <p role="alert" class="mt-4 rounded-md bg-error-bg px-3.5 py-2.5 text-xs text-error-ink">{actionError}</p>
    {/if}

    <div class="mt-6 space-y-3">
      <button
        disabled={busy}
        onclick={() => onRetry(selected)}
        class="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-ink text-[13px] font-bold text-white transition hover:bg-body disabled:opacity-50"
      >
        {#if busy}<Icon name="spinner" class="h-4 w-4" />{/if}
        <span>Reintentar ahora</span>
      </button>

      <button
        onclick={() => { editing = !editing; editName = selected.name }}
        class="flex h-12 w-full items-center justify-between rounded-md bg-surface px-4 text-[13px] text-ink transition hover:bg-line"
      >
        <span>Editar configuración</span>
        <Icon name="chevron-right" class="h-4 w-4 text-muted" />
      </button>

      {#if editing}
        <div class="space-y-4 rounded-md border border-line bg-canvas p-4">
          <form onsubmit={(e) => onSaveEdit(e, selected)} class="space-y-3">
            <label class="block">
              <span class="mb-1 block text-xs font-bold text-muted">Nombre</span>
              <input name="edit-name" autocomplete="off" bind:value={editName} required class={inputCls} />
            </label>
            <button
              type="submit"
              disabled={busy}
              class="h-10 rounded-md bg-ink px-4 text-xs font-bold text-white disabled:opacity-50"
            >Guardar nombre</button>
          </form>

          <hr class="border-line" />

          <div>
            <p class="text-xs font-bold uppercase tracking-wide text-muted">Canales RSS</p>
            <ul class="mt-2 divide-y divide-line">
              {#each selected.channels as ch (ch.id)}
                <li class="flex items-center justify-between gap-2 py-2 text-xs">
                  <div class="min-w-0">
                    <p class="truncate font-medium text-ink">{ch.name}</p>
                    <p class="truncate text-muted">{ch.config.url}</p>
                  </div>
                  {#if channelToDelete === ch.id}
                    <span class="flex shrink-0 items-center gap-1">
                      <button
                        class="min-h-11 rounded-md px-2.5 text-xs font-bold text-error-ink transition hover:bg-error-bg md:min-h-9"
                        onclick={() => { channelToDelete = null; removeChannel(ch.id) }}
                      >Confirmar</button>
                      <button
                        class="min-h-11 rounded-md px-2.5 text-xs text-ink-2 transition hover:bg-surface md:min-h-9"
                        onclick={() => (channelToDelete = null)}
                      >Cancelar</button>
                    </span>
                  {:else}
                    <button
                      class="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-error-ink transition hover:bg-error-bg md:min-h-9 md:min-w-9"
                      aria-label="Eliminar canal {ch.name}"
                      onclick={() => (channelToDelete = ch.id)}
                    >
                      <Icon name="trash" class="h-4 w-4" />
                    </button>
                  {/if}
                </li>
              {/each}
            </ul>

            <button
              onclick={() => openAdd(selected.id)}
              class="mt-3 h-10 rounded-md bg-surface px-4 text-xs font-bold text-ink hover:bg-line"
            >+ Añadir canal RSS</button>
          </div>
        </div>
      {/if}

      <button
        disabled={busy}
        onclick={() => onTogglePause(selected)}
        class="flex h-12 w-full items-center justify-between rounded-md bg-surface px-4 text-[13px] text-ink transition hover:bg-line disabled:opacity-50"
      >
        <span>{selected.enabled ? 'Pausar fuente' : 'Reanudar fuente'}</span>
        <Icon name={selected.enabled ? 'pause' : 'play'} class="h-4 w-4 text-muted" />
      </button>

      <button
        disabled={busy}
        onclick={() => (mode = 'confirm-delete')}
        class="flex h-12 w-full items-center justify-between rounded-md bg-error-bg px-4 text-[13px] font-bold text-error-ink transition hover:opacity-90 disabled:opacity-50"
      >
        <span>Eliminar fuente</span>
        <Icon name="trash" class="h-4 w-4" />
      </button>
    </div>

    <p class="mt-5 text-xs text-muted">
      Antes de eliminar, se confirma.
    </p>
  </section>

{:else if mode === 'confirm-delete' && selected}
  <!-- Pantalla 10: Confirmar eliminación -->
  <section class="mx-auto max-w-[420px] px-5 py-5 md:py-12">
    <button class="inline-flex items-center gap-2 text-sm font-bold text-ink" onclick={() => (mode = 'detail')}>
      <Icon name="arrow-left" class="h-4 w-4" />
      <span>Fuentes</span>
    </button>

    <div class="mt-16 rounded-md bg-surface p-6 text-center">
      <p class="text-3xl font-bold text-warn-ink" aria-hidden="true">!</p>
      <h2 class="mt-4 text-xl font-bold text-ink">¿Eliminar esta fuente?</h2>
      <p class="mt-2 text-[13px] text-ink-2">
        Se eliminará <strong class="font-bold text-ink">{selected.name}</strong> junto con sus canales configurados.
      </p>

      {#if actionError}
        <p role="alert" class="mt-3 rounded-md bg-error-bg px-3 py-2 text-xs text-error-ink">{actionError}</p>
      {/if}

      <div class="mt-6 space-y-2.5">
        <button
          disabled={busy}
          onclick={() => (mode = 'detail')}
          class="h-11 w-full rounded-md bg-line text-[13px] font-bold text-ink transition hover:opacity-90"
        >Cancelar</button>
        <button
          disabled={busy}
          onclick={() => onDeleteConfirmed(selected)}
          class="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-error-bg text-[13px] font-bold text-error-ink transition hover:opacity-90 disabled:opacity-50"
        >
          {#if busy}<Icon name="spinner" class="h-4 w-4" />{/if}
          <span>Eliminar fuente</span>
        </button>
      </div>
    </div>
  </section>

{:else}
  <!-- Pantallas 03 (móvil) y 06 (escritorio): Lista / Tabla de fuentes -->
  <section class="flex flex-col">
    <!-- Cabecera escritorio (80px) -->
    <header class="hidden h-20 items-center justify-between border-b border-line px-8 md:flex">
      <div>
        <h1 class="text-2xl font-bold leading-tight text-ink">Fuentes</h1>
        <p class="mt-0.5 text-[13px] text-muted">Gestiona de dónde llega tu información</p>
      </div>
      <button
        onclick={() => openAdd()}
        class="inline-flex h-[42px] items-center gap-2 rounded-md bg-ink px-5 text-sm font-bold text-white transition hover:bg-body"
      >
        <Icon name="plus" class="h-4 w-4" />
        <span>Añadir fuente</span>
      </button>
    </header>

    <!-- Cabecera móvil -->
    <header class="flex items-start justify-between px-5 pt-5 md:hidden">
      <div>
        <h1 class="text-2xl font-bold text-ink">Fuentes</h1>
        <p class="mt-0.5 text-[13px] text-muted">
          {sources.items.length} {sources.items.length === 1 ? 'fuente' : 'fuentes'}
        </p>
      </div>
      <button
        onclick={() => openAdd()}
        class="inline-flex h-11 items-center gap-1.5 rounded-md bg-ink px-4 text-xs font-bold text-white"
      >
        <Icon name="plus" class="h-3.5 w-3.5" />
        <span>Añadir</span>
      </button>
    </header>

    <div class="px-5 py-6 md:px-8">
      {#if sources.error}
        <p class="mb-4 rounded-md bg-error-bg px-3.5 py-2.5 text-xs text-error-ink">{sources.error}</p>
      {/if}

      <p class="text-xs font-bold uppercase tracking-wide text-muted">
        Tus fuentes · {sources.items.length}
      </p>

      {#if sources.loading && sources.items.length === 0}
        <div class="mt-4 space-y-3"><Skeleton lines={3} /></div>
      {:else if sources.items.length === 0}
        <div class="mt-6 rounded-md border border-dashed border-line p-8 text-center">
          <p class="text-sm font-medium text-ink">Aún no tienes fuentes</p>
          <p class="mt-1 text-xs text-muted">Añade un feed RSS para empezar a recibir artículos.</p>
          <button
            onclick={() => openAdd()}
            class="mt-4 inline-flex h-10 items-center gap-2 rounded-md bg-ink px-4 text-xs font-bold text-white"
          >
            <Icon name="plus" class="h-3.5 w-3.5" />
            <span>Añadir fuente</span>
          </button>
        </div>
      {:else}
        <!-- Tabla escritorio -->
        <div class="mt-4 hidden overflow-x-auto md:block">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="bg-surface text-[11px] font-bold uppercase tracking-wider text-muted">
                <th class="px-4 py-3">Fuente</th>
                <th class="px-4 py-3">Canales</th>
                <th class="px-4 py-3">Estado</th>
                <th class="px-4 py-3">Última comprobación</th>
                <th class="w-12 px-4 py-3 text-right"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line text-[13px]">
              {#each sources.items as s (s.id)}
                {@const st = sourceStatus(s)}
                <tr
                  class="cursor-pointer transition hover:bg-canvas"
                  onclick={() => openDetail(s)}
                >
                  <td class="px-4 py-4 font-bold text-ink">{s.name}</td>
                  <td class="px-4 py-4 text-muted">{s.channels.length}</td>
                  <td class="px-4 py-4 {st.kind === 'error' ? 'text-warn-ink' : 'text-ink-2'}">{st.label}</td>
                  <td class="px-4 py-4 text-muted">{relTime(st.lastChecked)}</td>
                  <td class="px-4 py-4 text-right text-muted">
                    <Icon name="more" class="ml-auto h-4 w-4" />
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>

        <!-- Lista móvil -->
        <ul class="mt-3 divide-y divide-line md:hidden">
          {#each sources.items as s (s.id)}
            {@const st = sourceStatus(s)}
            <li>
              <button
                class="flex w-full items-center justify-between gap-3 py-4 text-left"
                onclick={() => openDetail(s)}
              >
                <div class="min-w-0">
                  <p class="truncate text-sm font-bold text-ink">{s.name}</p>
                  <p class="mt-0.5 text-[11px] {st.kind === 'error' ? 'text-warn-ink' : 'text-muted'}">
                    {s.channels.length} {s.channels.length === 1 ? 'canal' : 'canales'} · {st.label.toLowerCase()}
                    {#if st.lastChecked} · {relTime(st.lastChecked)}{/if}
                  </p>
                </div>
                <Icon name="more" class="h-4 w-4 shrink-0 text-muted" />
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </section>
{/if}
