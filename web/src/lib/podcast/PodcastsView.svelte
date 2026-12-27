<script lang="ts">
  import { onMount } from 'svelte'
  import { api, ApiError } from '../api/client'
  import type { PodcastView } from '../api/types'
  import Icon from '../ui/Icon.svelte'

  let episodes = $state<PodcastView[]>([])
  let current = $state<PodcastView | undefined>(undefined)
  let generating = $state(false)
  let loadingDetail = $state(false)
  let error = $state('')
  let confirmDeleteId = $state<string | null>(null)
  let deletingId = $state<string | null>(null)
  let nowTick = $state(Date.now())
  let audioEl = $state<HTMLAudioElement | undefined>(undefined)
  let transcriptEl = $state<HTMLDivElement | undefined>(undefined)
  let activeLine = $state(-1)

  // Al reproducir, el diálogo baja solo hasta la intervención actual.
  function syncTranscript() {
    if (!audioEl || !audioEl.duration || !current?.script) return
    const idx = Math.min(current.script.lines.length - 1, Math.floor((audioEl.currentTime / audioEl.duration) * current.script.lines.length))
    if (idx === activeLine) return
    activeLine = idx
    const el = transcriptEl?.querySelector<HTMLElement>(`[data-line="${idx}"]`)
    if (el && transcriptEl) transcriptEl.scrollTop = Math.max(0, el.offsetTop - 8)
  }

  const stampOf = (e: PodcastView) => e.generated_at ?? e.created ?? ''
  const byDate = (items: PodcastView[]) =>
    [...items].sort((a, b) => stampOf(b).localeCompare(stampOf(a)))

  onMount(() => {
    const timer = setInterval(() => (nowTick = Date.now()), 30_000)
    return () => clearInterval(timer)
  })

  onMount(async () => {
    try {
      episodes = byDate(await api.listPodcasts())
      const firstDone = episodes.find((e) => e.status === 'done')
      if (firstDone) current = await api.getPodcast(firstDone.id)
    } catch {
      error = 'No se pudieron cargar los podcasts'
    }
  })

  // Cooldown de 5 h tras el episodio más reciente (espejo del 429 del backend).
  const COOLDOWN_MS = 5 * 60 * 60 * 1000
  const latestCreatedMs = $derived(
    episodes.reduce((max, e) => {
      const stamp = e.generated_at ?? e.created
      const t = stamp ? new Date(stamp.replace(' ', 'T')).getTime() : NaN
      return Number.isNaN(t) ? max : Math.max(max, t)
    }, 0),
  )
  const cooldownUntilMs = $derived(latestCreatedMs ? latestCreatedMs + COOLDOWN_MS : 0)
  const retrySeconds = $derived(Math.max(0, Math.ceil((cooldownUntilMs - nowTick) / 1000)))
  const canGenerate = $derived(!generating && retrySeconds <= 0)
  const cooldownLabel = $derived(
    cooldownUntilMs
      ? new Date(cooldownUntilMs).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
      : '',
  )

  async function remove(ep: PodcastView) {
    deletingId = ep.id
    error = ''
    try {
      await api.deletePodcast(ep.id)
      episodes = episodes.filter((e) => e.id !== ep.id)
      if (current?.id === ep.id) {
        current = undefined
        activeLine = -1
      }
    } catch {
      error = 'No se pudo borrar ese episodio'
    } finally {
      deletingId = null
      confirmDeleteId = null
    }
  }

  async function generate() {
    generating = true
    error = ''
    try {
      activeLine = -1
      current = await api.createPodcast()
      episodes = byDate([current, ...episodes.filter((e) => e.id !== current?.id)])
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        nowTick = Date.now()
        try {
          const body = JSON.parse(e.message) as { error?: { details?: { available_at?: string } } }
          const at = body.error?.details?.available_at
          error = at
            ? `Ya hay un podcast reciente. El siguiente estará disponible a las ${new Date(at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}.`
            : 'Ya hay un podcast reciente (límite: uno cada 5 h).'
        } catch {
          error = 'Ya hay un podcast reciente (límite: uno cada 5 h).'
        }
      } else {
        error = e instanceof ApiError ? `Error ${e.status}: no se pudo generar el podcast` : 'No se pudo generar el podcast'
      }
    } finally {
      generating = false
    }
  }

  async function select(ep: PodcastView) {
    loadingDetail = true
    error = ''
    try {
      activeLine = -1
      current = await api.getPodcast(ep.id)
    } catch {
      error = 'No se pudo cargar ese episodio'
    } finally {
      loadingDetail = false
    }
  }

  const fmtDate = (s?: string) =>
    s ? new Date(s.replace(' ', 'T')).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

  const speakerLabel = (speaker: 'A' | 'B') => (speaker === 'A' ? 'Presentador' : 'Presentadora')
</script>

<div class="mx-auto w-full max-w-6xl px-4 py-6 md:px-8">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div>
      <h1 class="text-balance text-2xl font-bold leading-tight text-ink">Podcasts</h1>
      <p class="mt-0.5 text-[13px] text-muted tabular-nums">
        {episodes.length} {episodes.length === 1 ? 'episodio' : 'episodios'} · resumen hablado de las últimas 5 h de noticias
      </p>
    </div>
    <button
      type="button"
      onclick={generate}
      disabled={!canGenerate}
      title={retrySeconds > 0 ? `Disponible a las ${cooldownLabel}` : 'Generar un podcast con las noticias de las últimas 5 horas'}
      class="flex min-h-11 items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
    >
      {#if generating}
        <Icon name="spinner" class="h-4 w-4" />
        Generando podcast…
      {:else if retrySeconds > 0}
        <Icon name="play" class="h-4 w-4" filled />
        Disponible a las {cooldownLabel}
      {:else}
        <Icon name="play" class="h-4 w-4" filled />
        Generar podcast
      {/if}
    </button>
  </div>

  {#if generating}
    <p class="mt-3 text-[13px] text-muted" role="status">Escribiendo el guion con ai-interpreter y sintetizando el audio con Piper… puede tardar ~30 s.</p>
  {/if}
  {#if error}
    <p class="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700" role="alert">{error}</p>
  {/if}

  {#if episodes.length === 0 && !generating}
    <div class="mt-10 flex flex-col items-center gap-3 text-center text-muted">
      <Icon name="podcast" class="h-10 w-10" />
      <p class="max-w-sm text-sm">Todavía no hay ningún podcast generado. Pulsa «Generar podcast» y se creará un episodio con las noticias de las últimas 5 horas.</p>
    </div>
  {:else}
    <div class="mt-6 flex flex-col gap-6 lg:flex-row">
      <!-- Lista de episodios -->
      <ul class="flex w-full shrink-0 flex-col gap-2 lg:w-[340px]">
        {#each episodes as ep (ep.id)}
          <li class="flex items-stretch gap-1.5">
            <button
              type="button"
              onclick={() => select(ep)}
              class="min-w-0 flex-1 rounded-md border px-3 py-2.5 text-left transition {current?.id === ep.id ? 'border-ink bg-surface' : 'border-line bg-white hover:border-ink'}"
            >
              <span class="block truncate text-sm font-bold text-ink">{ep.title}</span>
              <span class="mt-0.5 block text-xs text-muted tabular-nums">
                {fmtDate(ep.generated_at ?? ep.created)} · {ep.news_count} noticias
                {#if ep.status === 'error'}· <span class="font-bold text-red-600">error</span>{/if}
              </span>
            </button>
            {#if confirmDeleteId === ep.id}
              <span class="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={deletingId === ep.id}
                  onclick={() => remove(ep)}
                  class="min-h-11 rounded-md px-2.5 text-xs font-bold text-error-ink transition hover:bg-error-bg disabled:opacity-50"
                >Confirmar</button>
                <button
                  type="button"
                  onclick={() => (confirmDeleteId = null)}
                  class="min-h-11 rounded-md px-2.5 text-xs text-ink-2 transition hover:bg-surface"
                >Cancelar</button>
              </span>
            {:else}
              <button
                type="button"
                aria-label="Eliminar {ep.title}"
                onclick={() => (confirmDeleteId = ep.id)}
                class="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center self-center rounded-md text-error-ink transition hover:bg-error-bg"
              >
                <Icon name="trash" class="h-4 w-4" />
              </button>
            {/if}
          </li>
        {/each}
      </ul>

      <!-- Detalle: reproductor + diálogo -->
      <section class="min-w-0 flex-1">
        {#if loadingDetail}
          <p class="flex items-center gap-2 text-sm text-muted"><Icon name="spinner" class="h-4 w-4" /> Cargando episodio…</p>
        {:else if current}
          <h2 class="text-lg font-bold text-ink">{current.title}</h2>
          {#if current.audio_url}
            <div class="mt-3 flex flex-wrap items-center gap-3">
              <audio bind:this={audioEl} ontimeupdate={syncTranscript} controls preload="metadata" src={current.audio_url} class="w-full max-w-[560px]"></audio>
              <a href={current.audio_url} download class="min-h-11 inline-flex items-center rounded-md border border-line bg-white px-3 text-sm font-bold text-ink transition hover:border-ink">Descargar MP3</a>
            </div>
          {:else if current.status !== 'done'}
            <p class="mt-3 text-sm text-muted">Este episodio no tiene audio ({current.status}).</p>
          {/if}

          {#if current.script?.lines?.length}
            <h3 class="mt-6 text-sm font-bold uppercase tracking-wide text-muted">Diálogo</h3>
            <!-- Scroll propio: la página no crece; bajas tú al leer. -->
            <div bind:this={transcriptEl} class="relative mt-3 flex max-h-[58dvh] flex-col gap-3 overflow-y-auto scroll-smooth border-t border-line px-2 pt-3 pr-5">
              {#each current.script.lines as line, i (i)}
                <div data-line={i} class="flex gap-2.5 {line.speaker === 'B' ? 'flex-row-reverse' : ''}">
                  <span
                    class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white {line.speaker === 'A' ? 'bg-ink' : 'bg-muted'}"
                    aria-hidden="true"
                  >{line.speaker}</span>
                  <div class="max-w-[80%] rounded-md border bg-white px-3 py-2 {activeLine === i ? 'border-ink' : 'border-line'}">
                    <p class="text-[11px] font-bold text-muted">{speakerLabel(line.speaker)}</p>
                    <p class="mt-0.5 text-sm text-ink">{line.text}</p>
                  </div>
                </div>
              {/each}
            </div>
          {/if}

          {#if current.credits?.length}
            <p class="mt-6 text-xs text-muted">Voces: {current.credits.join(' · ')}</p>
          {/if}
        {:else}
          <p class="text-sm text-muted">Selecciona un episodio de la lista para escucharlo y leer el diálogo.</p>
        {/if}
      </section>
    </div>
  {/if}
</div>
