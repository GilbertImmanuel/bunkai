<script lang="ts">
  import { onMount } from 'svelte'
  import type { RecordedRun } from './lib/data/preview/types'
  import { recordedRunById, recordedRuns } from './lib/data/preview/runs'
  import type { TranslationMode } from './lib/data/types'
  import PreviewAside from './lib/components/preview/PreviewAside.svelte'
  import PreviewTopBar from './lib/components/preview/PreviewTopBar.svelte'
  import SampleRail from './lib/components/preview/SampleRail.svelte'
  import LiteralKey from './lib/components/LiteralKey.svelte'
  import Sentence from './lib/components/Sentence.svelte'
  import SentenceMap from './lib/components/SentenceMap.svelte'
  import SentenceNote from './lib/components/SentenceNote.svelte'
  import TranslationToggle from './lib/components/TranslationToggle.svelte'

  let theme = $state<'light' | 'dark'>('light')
  let selectedRunId = $state<string | null>(recordedRuns[0]?.id ?? null)
  let selectedChunk = $state(recordedRuns[0]?.session.chunks[0]?.n ?? 1)
  let translationMode = $state<TranslationMode>('natural')
  let samplesOpen = $state(false)
  let asideOpen = $state(false)
  let centerScrollEl: HTMLElement | undefined = $state()

  const furigana = { name: true, word: true }
  const selectedRun = $derived(recordedRunById(selectedRunId) ?? recordedRuns[0])

  $effect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme
    }
  })

  function pad(value: number): string {
    return String(value).padStart(2, '0')
  }

  function setRun(run: RecordedRun, push: boolean): void {
    selectedRunId = run.id
    selectedChunk = run.session.chunks[0]?.n ?? 1
    translationMode = 'natural'
    samplesOpen = false
    asideOpen = false

    if (push && typeof window !== 'undefined') {
      window.history.pushState({ run: run.id }, '', `?s=${encodeURIComponent(run.id)}`)
    }

    centerScrollEl?.scrollTo({ top: 0 })
  }

  function selectRun(run: RecordedRun): void {
    setRun(run, true)
  }

  function selectChunk(n: number): void {
    selectedChunk = n
    if (typeof window !== 'undefined' && window.innerWidth < 1100) {
      asideOpen = true
      samplesOpen = false
    }
  }

  function goHome(): void {
    const first = recordedRuns[0]
    if (first) setRun(first, true)
    else closeOverlays()
  }

  function closeOverlays(): void {
    samplesOpen = false
    asideOpen = false
  }

  function toggleSamples(): void {
    samplesOpen = !samplesOpen
    asideOpen = false
  }

  function toggleAside(): void {
    asideOpen = !asideOpen
    samplesOpen = false
  }

  function syncFromUrl(): void {
    if (typeof window === 'undefined') return
    const id = new URLSearchParams(window.location.search).get('s')
    const run = recordedRunById(id) ?? recordedRuns[0]
    if (!run) return

    selectedRunId = run.id
    selectedChunk = run.session.chunks[0]?.n ?? 1
    translationMode = 'natural'
    samplesOpen = false
    asideOpen = false

    if (!id) {
      window.history.replaceState({ run: run.id }, '', `?s=${encodeURIComponent(run.id)}`)
    }
  }

  function handleResize(): void {
    if (window.innerWidth >= 900) samplesOpen = false
    if (window.innerWidth >= 1100) asideOpen = false
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return
    if (samplesOpen || asideOpen) {
      event.preventDefault()
      closeOverlays()
    }
  }

  onMount(() => {
    syncFromUrl()
    window.addEventListener('popstate', syncFromUrl)
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('popstate', syncFromUrl)
      window.removeEventListener('resize', handleResize)
    }
  })

  function toggleTheme(): void {
    theme = theme === 'light' ? 'dark' : 'light'
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="preview">
  <PreviewTopBar
    {theme}
    onToggleTheme={toggleTheme}
    onHome={goHome}
    onToggleSamples={toggleSamples}
    onToggleAside={toggleAside}
    {samplesOpen}
    {asideOpen}
  />

  <div class="shell">
    <SampleRail
      runs={recordedRuns}
      activeId={selectedRun?.id ?? null}
      open={samplesOpen}
      onSelect={selectRun}
      onClose={() => (samplesOpen = false)}
    />

    {#if selectedRun}
      <main class="center" data-testid="preview-reading">
        <div class="center-head">
          <span>READING</span>
          <span>
            {selectedRun.session.chunks.length} chunks · {pad(selectedChunk)} selected
          </span>
        </div>

        <div class="center-scroll" bind:this={centerScrollEl}>
          <article class="reading-paper">
            <p class="kicker">Recorded breakdown · {selectedRun.receipt.provider}</p>
            <h1 class="sr-only">{selectedRun.session.sentence}</h1>

            <Sentence
              chunks={selectedRun.session.chunks}
              {selectedChunk}
              furigana={furigana}
              onSelect={selectChunk}
            />

            {#if selectedRun.session.reading}
              <p class="reading" lang="ja">{selectedRun.session.reading}</p>
            {/if}

            <TranslationToggle
              session={selectedRun.session}
              mode={translationMode}
              onModeChange={(mode) => (translationMode = mode)}
            />

            <SentenceMap session={selectedRun.session} />
            <LiteralKey chunks={selectedRun.session.chunks} />
            <SentenceNote notes={selectedRun.session.sentenceNote} />
          </article>
        </div>
      </main>

      <PreviewAside
        run={selectedRun}
        {selectedChunk}
        open={asideOpen}
        onSelectChunk={selectChunk}
        onClose={() => (asideOpen = false)}
      />
    {/if}
  </div>

  {#if samplesOpen || asideOpen}
    <button
      class="scrim"
      type="button"
      aria-label="Close panel"
      data-testid="preview-scrim"
      onclick={closeOverlays}
    ></button>
  {/if}
</div>

<style>
  .preview {
    display: flex;
    height: 100dvh;
    flex-direction: column;
    overflow: hidden;
    background: var(--bg);
  }

  .shell {
    display: grid;
    min-height: 0;
    flex: 1 1 auto;
    grid-template-columns: 240px minmax(0, 1fr) 300px;
    overflow: hidden;
  }

  .center {
    display: flex;
    min-width: 0;
    min-height: 0;
    flex-direction: column;
    overflow: hidden;
    background: var(--bg);
  }

  .center-head {
    display: flex;
    min-height: 36px;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 7px 18px;
    border-bottom: 1px solid var(--line);
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .center-scroll {
    min-height: 0;
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 18px 18px 56px;
    scrollbar-width: thin;
  }

  .reading-paper {
    width: min(860px, 100%);
    margin: 0 auto;
    padding: 28px 38px 34px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface);
    box-shadow: var(--shadow-sheet);
  }

  .kicker {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.13em;
    line-height: 1.3;
    text-transform: uppercase;
  }

  .reading {
    margin-top: 4px;
    color: var(--muted);
    font-family: var(--font-jp);
    font-size: 14px;
    line-height: 1.7;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    border: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .scrim {
    position: fixed;
    inset: 0;
    z-index: 30;
    background: color-mix(in srgb, var(--bg) 58%, transparent);
    cursor: pointer;
  }

  @media (max-width: 1099px) {
    .shell {
      grid-template-columns: 220px minmax(0, 1fr);
    }
  }

  @media (max-width: 899px) {
    .shell {
      grid-template-columns: minmax(0, 1fr);
    }

    .center-head {
      padding: 7px 14px;
    }

    .center-scroll {
      padding: 12px 14px 44px;
    }

    .reading-paper {
      padding: 20px 18px 26px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .scrim {
      transition: none;
    }
  }
</style>
