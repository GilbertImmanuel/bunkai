<script lang="ts">
  import { onMount } from 'svelte'
  import type { RecordedRun, RecordedRunSummary } from './lib/data/preview/types'
  import { getLoadedRun, loadRecordedRun, recordedSummaries } from './lib/data/preview/runs'
  import type { TranslationMode } from './lib/data/types'
  import PreviewAside from './lib/components/preview/PreviewAside.svelte'
  import PreviewTopBar from './lib/components/preview/PreviewTopBar.svelte'
  import SampleRail from './lib/components/preview/SampleRail.svelte'
  import LiteralKey from './lib/components/LiteralKey.svelte'
  import Sentence from './lib/components/Sentence.svelte'
  import SentenceMap from './lib/components/SentenceMap.svelte'
  import SentenceNote from './lib/components/SentenceNote.svelte'
  import TranslationToggle from './lib/components/TranslationToggle.svelte'

  const initialRun = getLoadedRun(recordedSummaries[0]?.id ?? '')
  if (!initialRun) throw new Error('Preview requires the first summary to be preloaded')
  let theme = $state<'light' | 'dark'>('light')
  let selectedRun = $state<RecordedRun>(initialRun)
  let selectedRunId = $state<string>(initialRun.id)
  let selectedChunk = $state<number>(initialRun.session.chunks[0]?.n ?? 1)
  let translationMode = $state<TranslationMode>('natural')
  let samplesOpen = $state(false)
  let asideOpen = $state(false)
  let samplesReady = $state(false)
  let asideReady = $state(false)
  let centerScrollEl: HTMLElement | undefined = $state()

  const furigana = { name: true, word: true }

  $effect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme
    }
  })

  function pad(value: number): string {
    return String(value).padStart(2, '0')
  }

  let loadSequence = 0

  function applyRun(run: RecordedRun): void {
    selectedRun = run
    selectedRunId = run.id
    selectedChunk = run.session.chunks[0]?.n ?? 1
    translationMode = 'natural'
    centerScrollEl?.scrollTo({ top: 0 })
  }

  async function showRun(id: string | null | undefined, push: boolean): Promise<void> {
    const summary = recordedSummaries.find((item) => item.id === id) ?? recordedSummaries[0]
    if (!summary) return

    const sequence = ++loadSequence
    samplesOpen = false
    asideOpen = false

    let run: RecordedRun | undefined
    try {
      run = getLoadedRun(summary.id) ?? (await loadRecordedRun(summary.id))
    } catch {
      run = undefined
    }
    if (sequence !== loadSequence) return

    if (!run) {
      if (
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('s') !== selectedRun.id
      ) {
        window.history.replaceState(
          { run: selectedRun.id },
          '',
          `?s=${encodeURIComponent(selectedRun.id)}`,
        )
      }
      return
    }

    applyRun(run)
    if (push && typeof window !== 'undefined') {
      window.history.pushState({ run: run.id }, '', `?s=${encodeURIComponent(run.id)}`)
    }
  }

  function selectRun(summary: RecordedRunSummary): void {
    void showRun(summary.id, true)
  }

  function selectChunk(n: number): void {
    selectedChunk = n
    if (typeof window !== 'undefined' && window.innerWidth < 1100) {
      asideOpen = true
      asideReady = true
      samplesOpen = false
    }
  }

  function goHome(): void {
    const first = recordedSummaries[0]
    if (first) void showRun(first.id, true)
    else closeOverlays()
  }

  function closeOverlays(): void {
    samplesOpen = false
    asideOpen = false
  }

  function toggleSamples(): void {
    samplesOpen = !samplesOpen
    if (samplesOpen) samplesReady = true
    asideOpen = false
  }

  function toggleAside(): void {
    asideOpen = !asideOpen
    if (asideOpen) asideReady = true
    samplesOpen = false
  }

  function syncFromUrl(): void {
    if (typeof window === 'undefined') return
    const requestedId = new URLSearchParams(window.location.search).get('s')
    const runId = recordedSummaries.some((summary) => summary.id === requestedId)
      ? requestedId
      : recordedSummaries[0]?.id
    if (!runId) return

    if (requestedId !== runId) {
      window.history.replaceState({ run: runId }, '', `?s=${encodeURIComponent(runId)}`)
    }

    if (runId !== selectedRunId) {
      void showRun(runId, false)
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
      runs={recordedSummaries}
      activeId={selectedRunId}
      open={samplesOpen}
      ready={samplesReady}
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
              {furigana}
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
        ready={asideReady}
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
