<script lang="ts">
  import { onMount } from 'svelte'
  import { api, ApiError } from '../api/client'
  import type { PodcastView } from '../api/types'
  import Icon from '../ui/Icon.svelte'

  let episodes = $state<PodcastView[]>([])
  let current = $state<PodcastView | undefined>(undefined)
  let generating = $state(false)
  let error = $state('')

  onMount(async () => {
    try {
      episodes = await api.listPodcasts()
      const firstDone = episodes.find((e) => e.status === 'done')
      if (firstDone) current = await api.getPodcast(firstDone.id)
    } catch {
      // Sin episodios aún o backend sin podcasts: la barra queda solo con el botón.
    }
  })

  async function generate() {
    generating = true
    error = ''
    try {
      current = await api.createPodcast()
      episodes = [current, ...episodes.filter((e) => e.id !== current?.id)]
    } catch (e) {
      error = e instanceof ApiError ? `Error ${e.status}: no se pudo generar el podcast` : 'No se pudo generar el podcast'
    } finally {
      generating = false
    }
  }

  async function select(id: string) {
    if (!id) return
    error = ''
    try {
      current = await api.getPodcast(id)
    } catch {
      error = 'No se pudo cargar ese episodio'
    }
  }

  const doneEpisodes = $derived(episodes.filter((e) => e.status === 'done'))
</script>

<div class="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-4 py-2.5 md:px-8">
  <button
    type="button"
    onclick={generate}
    disabled={generating}
    class="flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
  >
    {#if generating}
      <Icon name="spinner" class="h-4 w-4" />
      Generando podcast…
    {:else}
      <Icon name="play" class="h-4 w-4" filled />
      Generar podcast
    {/if}
  </button>

  {#if generating}
    <span class="text-[13px] text-muted">Escribiendo el guion y sintetizando el audio (noticias de las últimas 5 h)…</span>
  {:else if current?.audio_url}
    <span class="min-w-0 flex-1 truncate text-[13px] font-bold text-ink" title={current.title}>{current.title}</span>
    <audio controls preload="metadata" src={current.audio_url} class="h-9 w-full max-w-[420px]"></audio>
  {/if}

  {#if doneEpisodes.length > 1}
    <select
      aria-label="Episodios anteriores"
      class="h-9 rounded-md border border-line bg-white px-2 text-[13px] text-ink focus:border-ink focus:outline-none"
      value={current?.id ?? ''}
      onchange={(e) => select(e.currentTarget.value)}
    >
      <option value="" disabled>Episodios anteriores</option>
      {#each doneEpisodes as ep (ep.id)}
        <option value={ep.id}>{ep.title}</option>
      {/each}
    </select>
  {/if}

  {#if error}
    <span class="w-full text-[13px] text-red-600" role="alert">{error}</span>
  {/if}
</div>
