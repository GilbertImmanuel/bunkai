<script lang="ts">
  import type { RecordedRun } from '../../data/preview/types'
  import ConstructionTrace from '../ConstructionTrace.svelte'
  import Examples from '../Examples.svelte'
  import GrammarNote from '../GrammarNote.svelte'

  let {
    run,
    selectedChunk,
    open = false,
    ready = false,
    onSelectChunk,
    onClose,
  }: {
    run: RecordedRun
    selectedChunk: number
    open?: boolean
    ready?: boolean
    onSelectChunk: (n: number) => void
    onClose: () => void
  } = $props()

  let tab = $state<'breakdown' | 'receipt'>('breakdown')
  let showRaw = $state(false)

  const chunk = $derived(
    run.session.chunks.find((item) => item.n === selectedChunk) ?? run.session.chunks[0],
  )
  const index = $derived(run.session.chunks.findIndex((item) => item.n === chunk.n))
  const first = $derived(index <= 0)
  const last = $derived(index >= run.session.chunks.length - 1)

  function pad(value: number): string {
    return String(value).padStart(2, '0')
  }

  function seconds(): string {
    return `${(run.receipt.latencyMs / 1000).toFixed(1)}s`
  }

  function shortDate(value: string): string {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'unknown date'
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  }

  function selectTab(next: 'breakdown' | 'receipt', focus = false): void {
    tab = next
    if (focus) {
      document.getElementById(`preview-aside-tab-${next}`)?.focus()
    }
  }

  function handleTabKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    selectTab(tab === 'breakdown' ? 'receipt' : 'breakdown', true)
  }

  function previous(): void {
    if (first) return
    onSelectChunk(run.session.chunks[index - 1].n)
  }

  function next(): void {
    if (last) return
    onSelectChunk(run.session.chunks[index + 1].n)
  }
</script>

<aside class="aside" data-open={open} data-ready={ready} aria-label="Breakdown and receipt">
  <div class="aside-top">
    <span class="grip" aria-hidden="true"></span>
    <div
      class="tabs"
      role="tablist"
      aria-label="Preview panel"
      tabindex="-1"
      onkeydown={handleTabKey}
    >
      <span class="tab-thumb" data-tab={tab} aria-hidden="true"></span>
      <button
        class="tab"
        id="preview-aside-tab-breakdown"
        type="button"
        role="tab"
        aria-selected={tab === 'breakdown'}
        aria-controls="preview-aside-panel"
        tabindex={tab === 'breakdown' ? 0 : -1}
        data-testid="preview-tab-breakdown"
        onclick={() => selectTab('breakdown')}
      >
        Breakdown
      </button>
      <button
        class="tab"
        id="preview-aside-tab-receipt"
        type="button"
        role="tab"
        aria-selected={tab === 'receipt'}
        aria-controls="preview-aside-panel"
        tabindex={tab === 'receipt' ? 0 : -1}
        data-testid="preview-tab-receipt"
        onclick={() => selectTab('receipt')}
      >
        Receipt
      </button>
    </div>
    <button class="close-btn" type="button" aria-label="Close details" onclick={onClose}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  </div>

  {#if tab === 'breakdown'}
    <div
      class="aside-scroll"
      id="preview-aside-panel"
      role="tabpanel"
      aria-labelledby="preview-aside-tab-breakdown"
    >
      <section class="chunk-head">
        <div class="chunk-title">
          <span class="swatch c{chunk.color}" aria-hidden="true"></span>
          <p class="panel-label">Chunk {pad(chunk.n)}</p>
          <span class="chunk-role">{chunk.role}</span>
        </div>
        <p class="chunk-jp" lang="ja">{chunk.jp}</p>
        {#if chunk.kana}
          <p class="chunk-kana" lang="ja">{chunk.kana}</p>
        {/if}
        <p class="chunk-gloss">{chunk.gloss}</p>
      </section>

      {#if chunk.note}
        <section class="panel-section">
          <h3>Reading note</h3>
          <GrammarNote note={chunk.note} />
        </section>
      {/if}

      {#if chunk.construction?.length}
        <section class="panel-section">
          <h3>Construction</h3>
          <ConstructionTrace steps={chunk.construction} color={chunk.color} />
        </section>
      {/if}

      {#if chunk.examples?.length}
        <section class="panel-section">
          <h3>Examples</h3>
          <Examples examples={chunk.examples} />
        </section>
      {/if}
    </div>

    <footer class="pager">
      <button type="button" aria-label="Previous chunk" disabled={first} onclick={previous}>
        Previous
      </button>
      <span>{pad(chunk.n)} / {pad(run.session.chunks.length)}</span>
      <button type="button" aria-label="Next chunk" disabled={last} onclick={next}> Next </button>
    </footer>
  {:else}
    <div
      class="aside-scroll receipt-body"
      id="preview-aside-panel"
      role="tabpanel"
      aria-labelledby="preview-aside-tab-receipt"
    >
      <div class="receipt-head">
        <div>
          <p class="panel-label">Recorded run</p>
          <p class="receipt-id">{run.id}</p>
        </div>
        <span class="validation">{run.receipt.validation}</span>
      </div>

      <dl class="receipt-list">
        <div>
          <dt>Provider</dt>
          <dd>{run.receipt.provider}</dd>
        </div>
        <div>
          <dt>Model</dt>
          <dd>{run.receipt.model}</dd>
        </div>
        <div>
          <dt>Recorded</dt>
          <dd>{shortDate(run.receipt.generatedAt)}</dd>
        </div>
        <div>
          <dt>Latency</dt>
          <dd>{seconds()}</dd>
        </div>
        <div>
          <dt>Tokens</dt>
          <dd>{run.receipt.inputTokens} in / {run.receipt.outputTokens} out</dd>
        </div>
        <div>
          <dt>Prompt</dt>
          <dd class="mono">{run.receipt.promptHash.slice(0, 16)}…</dd>
        </div>
        <div>
          <dt>Validation</dt>
          <dd>{run.receipt.validation}</dd>
        </div>
        <div>
          <dt>Repairs</dt>
          <dd>{run.receipt.repairs.length > 0 ? run.receipt.repairs.join('; ') : 'none'}</dd>
        </div>
      </dl>

      <div class="output-block">
        <div class="output-head">
          <p class="panel-label">Model output</p>
          <div class="output-toggle" role="group" aria-label="Model output">
            <button
              type="button"
              class:is-on={!showRaw}
              aria-pressed={!showRaw}
              data-testid="preview-output-rendered"
              onclick={() => (showRaw = false)}
            >
              Rendered
            </button>
            <button
              type="button"
              class:is-on={showRaw}
              aria-pressed={showRaw}
              data-testid="preview-output-raw"
              onclick={() => (showRaw = true)}
            >
              Raw
            </button>
          </div>
        </div>

        {#if showRaw}
          <pre class="raw-output" data-testid="preview-raw-output">{run.raw}</pre>
        {:else}
          <ul class="rendered-output" data-testid="preview-rendered-output">
            {#each run.session.chunks as chunk (chunk.n)}
              <li class="rendered-row c{chunk.color}">
                <span class="swatch" aria-hidden="true"></span>
                <span class="rendered-jp" lang="ja">{chunk.jp}</span>
                <span class="rendered-gloss">{chunk.gloss}</span>
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      <p class="receipt-note">
        Stored model run. No provider call. The prompt hash verifies the recorded prompt.
      </p>
    </div>
  {/if}
</aside>

<style>
  .aside {
    display: flex;
    height: 100%;
    min-width: 0;
    flex-direction: column;
    overflow: hidden;
    border-left: 1px solid var(--line);
    background: var(--surface-2);
    box-shadow: var(--shadow-panel);
  }

  .aside-top {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 8px;
    padding: 12px 12px 10px;
    border-bottom: 1px solid var(--line);
  }

  .grip {
    display: none;
    width: 36px;
    height: 3px;
    flex: 0 0 auto;
    border-radius: 2px;
    background: var(--line-strong);
  }

  .tabs {
    position: relative;
    display: grid;
    min-width: 0;
    flex: 1 1 auto;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3px;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--bg);
  }

  .tab-thumb {
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 3px;
    width: calc(50% - 4px);
    border: 1px solid var(--line);
    border-radius: 7px;
    background: var(--surface);
    box-shadow: 0 1px 3px color-mix(in srgb, var(--accent) 14%, transparent);
    transition: transform 320ms cubic-bezier(0.3, 1.14, 0.42, 1);
    pointer-events: none;
  }

  .tab-thumb[data-tab='receipt'] {
    transform: translateX(calc(100% + 2px));
  }

  .tab {
    position: relative;
    z-index: 1;
    min-height: 34px;
    border-radius: 7px;
    color: var(--muted);
    font-size: 11.5px;
    transition: color 160ms ease;
  }

  .tab[aria-selected='true'] {
    color: var(--ink);
  }

  .close-btn {
    display: none;
    width: 36px;
    height: 36px;
    flex: 0 0 auto;
    place-items: center;
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--surface);
    color: var(--ink);
  }

  .close-btn svg {
    width: 16px;
    height: 16px;
  }

  .aside-scroll {
    min-height: 0;
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 16px 16px 24px;
    scrollbar-width: thin;
  }

  .chunk-head {
    padding-bottom: 14px;
    border-bottom: 1px solid var(--line);
  }

  .chunk-title {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .swatch {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--cc);
  }

  .panel-label {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.1em;
    line-height: 1.3;
    text-transform: uppercase;
  }

  .chunk-role {
    margin-left: auto;
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.03em;
    text-transform: lowercase;
  }

  .chunk-jp {
    margin-top: 10px;
    color: var(--ink);
    font-family: var(--font-jp);
    font-size: 22px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  .chunk-kana {
    margin-top: 3px;
    color: var(--muted);
    font-family: var(--font-jp);
    font-size: 12.5px;
    line-height: 1.5;
  }

  .chunk-gloss {
    margin-top: 7px;
    color: var(--ink);
    font-family: var(--font-reading);
    font-size: 15px;
    font-style: italic;
    line-height: 1.4;
    text-wrap: pretty;
  }

  .panel-section {
    margin-top: 16px;
  }

  .panel-section h3 {
    margin-bottom: 7px;
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    font-weight: 500;
    letter-spacing: 0.1em;
    line-height: 1.3;
    text-transform: uppercase;
  }

  .pager {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 9px 12px calc(9px + env(safe-area-inset-bottom));
    border-top: 1px solid var(--line);
    background: var(--surface-2);
  }

  .pager button {
    min-height: 36px;
    padding: 0 9px;
    border: 1px solid var(--line);
    border-radius: 7px;
    color: var(--ink);
    font-size: 11px;
  }

  .pager button:disabled {
    opacity: 0.35;
  }

  .pager span {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9.5px;
    letter-spacing: 0.04em;
  }

  .receipt-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--line);
  }

  .receipt-id {
    margin-top: 4px;
    color: var(--ink);
    font-family: var(--font-data);
    font-size: 11px;
  }

  .validation {
    padding: 3px 6px;
    border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line));
    border-radius: 999px;
    color: var(--accent);
    font-family: var(--font-data);
    font-size: 8px;
    letter-spacing: 0.07em;
    line-height: 1.2;
    text-transform: uppercase;
  }

  .receipt-list {
    display: grid;
    gap: 10px;
    margin-top: 14px;
  }

  .receipt-list div {
    display: grid;
    grid-template-columns: 72px minmax(0, 1fr);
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
    font-size: 9.5px;
  }

  .output-block {
    margin-top: 18px;
    padding-top: 14px;
    border-top: 1px dashed var(--line);
  }

  .output-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .output-toggle {
    display: flex;
    gap: 2px;
    padding: 2px;
    border: 1px solid var(--line);
    border-radius: 7px;
    background: var(--bg);
  }

  .output-toggle button {
    min-height: 30px;
    padding: 0 8px;
    border-radius: 5px;
    color: var(--muted);
    font-size: 10px;
  }

  .output-toggle button.is-on {
    background: var(--surface);
    color: var(--ink);
    box-shadow: 0 1px 2px color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .rendered-output {
    display: grid;
    gap: 6px;
    margin-top: 10px;
  }

  .rendered-row {
    display: grid;
    grid-template-columns: 8px minmax(0, 1fr);
    gap: 1px 8px;
    padding: 7px 9px;
    border: 1px solid var(--line);
    border-radius: 7px;
    background: var(--surface);
  }

  .rendered-row .swatch {
    grid-row: 1 / span 2;
    margin-top: 4px;
  }

  .rendered-jp {
    font-family: var(--font-jp);
    font-size: 14px;
    line-height: 1.5;
  }

  .rendered-gloss {
    color: var(--muted);
    font-size: 10.5px;
    line-height: 1.35;
  }

  .raw-output {
    max-height: 380px;
    margin-top: 10px;
    padding: 10px;
    overflow: auto;
    border: 1px solid var(--line);
    border-radius: 7px;
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-data);
    font-size: 10px;
    line-height: 1.5;
    tab-size: 2;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .receipt-note {
    margin-top: 14px;
    color: var(--muted);
    font-size: 10px;
    line-height: 1.45;
    text-wrap: pretty;
  }

  @media (max-width: 1099px) {
    .aside {
      position: fixed;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 45;
      width: auto;
      height: min(78dvh, 620px);
      max-height: 78dvh;
      border-top: 1px solid var(--line);
      border-left: 0;
      border-radius: 16px 16px 0 0;
      box-shadow: var(--shadow-overlay);
      transform: translateY(100%);
      visibility: hidden;
      transition:
        transform 260ms var(--ease-out),
        visibility 0s linear 260ms;
      pointer-events: none;
    }

    /* Closed, never-opened sheet skips interior layout on phone/tablet. */
    .aside[data-ready='false'] {
      content-visibility: hidden;
    }

    .aside[data-open='true'] {
      transform: translateY(0);
      visibility: visible;
      transition:
        transform 260ms var(--ease-out),
        visibility 0s;
      pointer-events: auto;
    }

    .aside-top {
      padding-top: 8px;
    }

    .grip {
      display: block;
      position: absolute;
      top: 6px;
      left: 50%;
      transform: translateX(-50%);
    }

    .tabs {
      margin-top: 5px;
    }

    .close-btn {
      display: grid;
      width: 44px;
      height: 44px;
    }

    .tab {
      min-height: 40px;
    }

    .pager button {
      min-height: 40px;
    }
  }

  @media (max-width: 899px) {
    .tabs {
      margin-left: 0;
    }

    .aside {
      height: min(82dvh, 680px);
    }

    .tab,
    .pager button {
      min-height: 44px;
    }

    .output-toggle button {
      min-height: 36px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .aside,
    .tab-thumb,
    .tab {
      transition: none;
    }
  }
</style>
