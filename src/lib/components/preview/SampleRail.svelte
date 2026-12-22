<script lang="ts">
  import type { RecordedRunSummary } from '../../data/preview/types'

  let {
    runs,
    activeId,
    open = false,
    ready = false,
    onSelect,
    onClose,
  }: {
    runs: RecordedRunSummary[]
    activeId: string | null
    open?: boolean
    ready?: boolean
    onSelect: (run: RecordedRunSummary) => void
    onClose: () => void
  } = $props()

  let query = $state('')
  let filterEl: HTMLInputElement | undefined = $state()

  const filtered = $derived.by(() => {
    const value = query.trim().toLowerCase()
    if (!value) return runs
    return runs.filter((run) => {
      return (
        run.sentence.toLowerCase().includes(value) ||
        run.natural.toLowerCase().includes(value) ||
        run.id.includes(value)
      )
    })
  })

  $effect(() => {
    if (!open || window.innerWidth >= 900) return
    void Promise.resolve().then(() => filterEl?.focus())
  })

  function seconds(run: RecordedRunSummary): string {
    return `${(run.latencyMs / 1000).toFixed(0)}s`
  }
</script>

<aside class="samples" data-open={open} data-ready={ready} aria-label="Recorded samples">
  <header class="samples-head">
    <div>
      <p class="kicker">Recorded preview</p>
      <h2>Samples</h2>
    </div>
    <button class="close-btn" type="button" aria-label="Close samples" onclick={onClose}>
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
  </header>

  <label class="filter">
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4 4" />
    </svg>
    <input
      bind:this={filterEl}
      bind:value={query}
      type="search"
      placeholder="Filter samples…"
      aria-label="Filter samples"
      autocomplete="off"
    />
  </label>

  <div class="samples-scroll">
    {#each filtered as run, index (run.id)}
      <button
        class="sample-item"
        class:is-active={run.id === activeId}
        type="button"
        onclick={() => onSelect(run)}
      >
        <span class="sample-top">
          <span class="sample-index">{String(index + 1).padStart(2, '0')}</span>
          <span class="sample-state">{run.validation}</span>
        </span>
        <span class="sample-sentence" lang="ja">{run.sentence}</span>
        <span class="sample-bottom">
          <span class="sample-dots" aria-hidden="true">
            {#each run.colors.slice(0, 5) as color, chunkIndex (chunkIndex)}
              <i class={`c${color}`}></i>
            {/each}
          </span>
          <span class="sample-meta">{run.chunkCount} chunks · {seconds(run)}</span>
        </span>
      </button>
    {:else}
      <p class="empty">No matching samples.</p>
    {/each}
  </div>

  <footer class="samples-foot">
    <span class="foot-mark" aria-hidden="true">文</span>
    <span>
      <strong>Bunkai Preview</strong>
      <small>{runs.length} recorded runs · no AI calls</small>
    </span>
  </footer>
</aside>

<style>
  .samples {
    display: flex;
    height: 100%;
    min-width: 0;
    flex-direction: column;
    overflow: hidden;
    border-right: 1px solid var(--line);
    background: var(--surface-2);
    box-shadow: var(--shadow-panel);
  }

  .samples-head {
    display: flex;
    flex: 0 0 auto;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    padding: 16px 14px 10px;
  }

  .kicker {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.13em;
    line-height: 1.3;
    text-transform: uppercase;
  }

  h2 {
    margin: 3px 0 0;
    color: var(--ink);
    font-family: var(--font-reading);
    font-size: 22px;
    font-weight: 500;
    letter-spacing: -0.01em;
    line-height: 1.15;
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

  .filter {
    display: flex;
    height: 40px;
    flex: 0 0 auto;
    align-items: center;
    gap: 8px;
    margin: 0 14px 12px;
    padding: 0 10px;
    border: 1px solid var(--control-line);
    border-radius: var(--r-btn);
    background: var(--bg);
    color: var(--muted);
  }

  .filter:focus-within {
    border-color: var(--focus);
    box-shadow: 0 0 0 2px var(--focus-soft);
  }

  .filter svg {
    width: 14px;
    height: 14px;
    flex: 0 0 auto;
  }

  .filter input {
    min-width: 0;
    flex: 1 1 auto;
    border: 0;
    outline: none;
    background: transparent;
    color: var(--ink);
    font-size: 12px;
  }

  .filter input::placeholder {
    color: var(--muted);
  }

  .samples-scroll {
    min-height: 0;
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 0 8px 12px;
    scrollbar-width: thin;
  }

  .sample-item {
    display: flex;
    width: 100%;
    flex-direction: column;
    gap: 6px;
    padding: 10px 10px 11px;
    border-left: 3px solid transparent;
    border-radius: 7px;
    color: var(--ink);
    text-align: left;
  }

  .sample-item + .sample-item {
    margin-top: 2px;
  }

  .sample-item:hover {
    background: color-mix(in srgb, var(--surface) 60%, transparent);
  }

  .sample-item.is-active {
    border-left-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 9%, var(--surface));
  }

  .sample-item:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  .sample-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .sample-index,
  .sample-state {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.07em;
    line-height: 1.2;
    text-transform: uppercase;
  }

  .sample-state {
    color: var(--accent);
  }

  .sample-sentence {
    display: -webkit-box;
    overflow: hidden;
    font-family: var(--font-jp);
    font-size: 13.5px;
    line-height: 1.65;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .sample-bottom {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .sample-dots {
    display: flex;
    gap: 2px;
  }

  .sample-dots i {
    width: 6px;
    height: 6px;
    border-radius: 2px;
    background: var(--cc);
  }

  .sample-meta {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 8.5px;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  .empty {
    padding: 18px 10px;
    color: var(--muted);
    font-size: 12px;
  }

  .samples-foot {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 8px;
    padding: 11px 14px calc(11px + env(safe-area-inset-bottom));
    border-top: 1px solid var(--line);
    color: var(--muted);
  }

  .foot-mark {
    display: grid;
    width: 24px;
    height: 24px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 5px;
    background: var(--desk);
    color: #fbf8f1;
    font-family: var(--font-jp);
    font-size: 15px;
    line-height: 1;
  }

  .samples-foot strong,
  .samples-foot small {
    display: block;
    line-height: 1.25;
  }

  .samples-foot strong {
    color: var(--ink);
    font-size: 11px;
    font-weight: 500;
  }

  .samples-foot small {
    margin-top: 1px;
    font-family: var(--font-data);
    font-size: 8.5px;
    letter-spacing: 0.02em;
  }

  @media (max-width: 899px) {
    .samples {
      position: fixed;
      inset: 0 auto 0 0;
      z-index: 40;
      width: min(320px, 86vw);
      transform: translateX(-100%);
      visibility: hidden;
      transition:
        transform 220ms var(--ease-out),
        visibility 0s linear 220ms;
      pointer-events: none;
    }

    /* Closed, never-opened drawer skips interior layout on phones. */
    .samples[data-ready='false'] {
      content-visibility: hidden;
    }

    .samples[data-open='true'] {
      transform: translateX(0);
      visibility: visible;
      transition:
        transform 220ms var(--ease-out),
        visibility 0s;
      pointer-events: auto;
    }

    .samples-head {
      padding-top: calc(14px + env(safe-area-inset-top));
    }

    .filter {
      height: 44px;
    }

    .close-btn {
      display: grid;
      width: 44px;
      height: 44px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .samples {
      transition: none;
    }
  }
</style>
