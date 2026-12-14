<script lang="ts">
  import { onMount } from 'svelte'
  import type { RecordedRun } from './lib/data/preview/types'
  import { recordedRunById, recordedRuns } from './lib/data/preview/runs'
  import type { TranslationMode } from './lib/data/types'
  import Gallery from './lib/components/preview/Gallery.svelte'
  import PreviewTopBar from './lib/components/preview/PreviewTopBar.svelte'
  import LiteralKey from './lib/components/LiteralKey.svelte'
  import Sentence from './lib/components/Sentence.svelte'
  import SentenceMap from './lib/components/SentenceMap.svelte'
  import SentenceNote from './lib/components/SentenceNote.svelte'
  import TranslationToggle from './lib/components/TranslationToggle.svelte'

  let theme = $state<'light' | 'dark'>('light')
  let selectedRunId = $state<string | null>(null)
  let selectedChunk = $state(1)
  let translationMode = $state<TranslationMode>('natural')

  const furigana = { name: true, word: true }
  const selectedRun = $derived(recordedRunById(selectedRunId))

  $effect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme
    }
  })

  function selectRun(run: RecordedRun, push = true): void {
    selectedRunId = run.id
    selectedChunk = run.session.chunks[0]?.n ?? 1
    translationMode = 'natural'

    if (push && typeof window !== 'undefined') {
      window.history.pushState({ run: run.id }, '', `?s=${encodeURIComponent(run.id)}`)
    }
  }

  function goHome(): void {
    selectedRunId = null
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', window.location.pathname)
    }
  }

  function syncFromUrl(): void {
    const id = new URLSearchParams(window.location.search).get('s')
    const run = recordedRunById(id)
    selectedRunId = run?.id ?? null
    if (run) {
      selectedChunk = run.session.chunks[0]?.n ?? 1
      translationMode = 'natural'
    }
  }

  onMount(() => {
    syncFromUrl()
    window.addEventListener('popstate', syncFromUrl)
    return () => window.removeEventListener('popstate', syncFromUrl)
  })

  function toggleTheme(): void {
    theme = theme === 'light' ? 'dark' : 'light'
  }

  function seconds(run: RecordedRun): string {
    return `${(run.receipt.latencyMs / 1000).toFixed(1)}s`
  }

  function tokens(run: RecordedRun): string {
    return `${run.receipt.inputTokens} in / ${run.receipt.outputTokens} out`
  }

  function shortDate(value: string): string {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'unknown date'
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  }
</script>

<div class="preview" data-testid="preview-shell">
  <PreviewTopBar {theme} onToggleTheme={toggleTheme} onHome={goHome} />

  <div class="content">
    {#if selectedRun}
      <main class="reader" data-testid="preview-reading">
        <div class="reader-bar">
          <button class="back" type="button" onclick={goHome}>← All samples</button>
          <span class="reader-id">{selectedRun.id}</span>
        </div>

        <div class="reader-grid">
          <article class="reading-sheet">
            <p class="kicker">Recorded breakdown · {selectedRun.receipt.provider}</p>
            <h1 class="sr-only">{selectedRun.session.sentence}</h1>

            <Sentence
              chunks={selectedRun.session.chunks}
              {selectedChunk}
              furigana={furigana}
              onSelect={(n) => (selectedChunk = n)}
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

          <aside class="receipt" aria-label="Recorded run receipt">
            <div class="receipt-head">
              <p class="kicker">Receipt</p>
              <span class="validation">{selectedRun.receipt.validation}</span>
            </div>

            <dl class="receipt-list">
              <div>
                <dt>Provider</dt>
                <dd>{selectedRun.receipt.provider}</dd>
              </div>
              <div>
                <dt>Model</dt>
                <dd>{selectedRun.receipt.model}</dd>
              </div>
              <div>
                <dt>Recorded</dt>
                <dd>{shortDate(selectedRun.receipt.generatedAt)}</dd>
              </div>
              <div>
                <dt>Latency</dt>
                <dd>{seconds(selectedRun)}</dd>
              </div>
              <div>
                <dt>Tokens</dt>
                <dd>{tokens(selectedRun)}</dd>
              </div>
              <div>
                <dt>Prompt</dt>
                <dd class="mono">{selectedRun.receipt.promptHash.slice(0, 12)}…</dd>
              </div>
            </dl>

            <p class="receipt-note">
              The raw model output is stored with this run. The full receipt panel and raw toggle
              are the next preview checkpoint.
            </p>
          </aside>
        </div>
      </main>
    {:else}
      <Gallery runs={recordedRuns} onOpen={selectRun} />
    {/if}
  </div>
</div>

<style>
  .preview {
    display: flex;
    height: 100dvh;
    flex-direction: column;
    overflow: hidden;
    background: var(--bg);
  }

  .content {
    min-height: 0;
    flex: 1 1 auto;
    overflow-y: auto;
  }

  .reader {
    width: min(1120px, 100%);
    margin: 0 auto;
    padding: 22px 24px 72px;
  }

  .reader-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--line);
  }

  .back {
    min-height: 36px;
    color: var(--accent);
    font-size: 12px;
  }

  .back:hover {
    text-decoration: underline;
  }

  .reader-id {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 10px;
    letter-spacing: 0.06em;
  }

  .reader-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 18px;
    align-items: start;
    margin-top: 18px;
  }

  .reading-sheet {
    min-width: 0;
    padding: 28px 30px 34px;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: var(--shadow-sheet);
  }

  .kicker {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 10px;
    letter-spacing: 0.14em;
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

  .receipt {
    position: sticky;
    top: 18px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--surface-2);
    box-shadow: var(--shadow-card);
  }

  .receipt-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .validation {
    color: var(--accent);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .receipt-list {
    display: grid;
    gap: 9px;
    margin-top: 14px;
  }

  .receipt-list div {
    display: grid;
    grid-template-columns: 74px minmax(0, 1fr);
    gap: 8px;
  }

  .receipt-list dt {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.04em;
    line-height: 1.4;
    text-transform: uppercase;
  }

  .receipt-list dd {
    margin: 0;
    color: var(--ink);
    font-size: 11px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  .receipt-list .mono {
    font-family: var(--font-data);
    font-size: 10px;
  }

  .receipt-note {
    margin-top: 14px;
    padding-top: 10px;
    border-top: 1px dashed var(--line);
    color: var(--muted);
    font-size: 10px;
    line-height: 1.45;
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

  @media (max-width: 900px) {
    .reader-grid {
      grid-template-columns: 1fr;
    }

    .receipt {
      position: static;
      order: -1;
    }
  }

  @media (max-width: 600px) {
    .reader {
      padding: 16px 14px 56px;
    }

    .reading-sheet {
      padding: 20px 18px 26px;
    }
  }
</style>
