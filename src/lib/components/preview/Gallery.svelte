<script lang="ts">
  import type { RecordedRun } from '../../data/preview/types'

  let {
    runs,
    onOpen,
  }: {
    runs: RecordedRun[]
    onOpen: (run: RecordedRun) => void
  } = $props()

  function seconds(run: RecordedRun): string {
    return `${(run.receipt.latencyMs / 1000).toFixed(1)}s`
  }

  function tokens(run: RecordedRun): string {
    return `${run.receipt.inputTokens} in · ${run.receipt.outputTokens} out`
  }
</script>

<main class="gallery" data-testid="preview-gallery">
  <section class="intro">
    <p class="kicker">Bunkai preview · recorded runs</p>
    <h1>Japanese, broken down honestly.</h1>
    <p class="intro-copy">
      Ten real model runs, recorded through the OpenCode bridge. Every sample is stored with its
      raw output and receipt. No key input, no AI call, no history write.
    </p>
    <div class="intro-meta">
      <span>10 samples</span>
      <span>OpenCode</span>
      <span>No install</span>
    </div>
  </section>

  <section class="runs" aria-label="Recorded samples">
    <div class="runs-head">
      <p class="kicker">Samples</p>
      <p class="runs-note">Open one to inspect its chunks, map and grammar note.</p>
    </div>

    <div class="run-grid">
      {#each runs as run, index (run.id)}
        <button class="run-card" type="button" onclick={() => onOpen(run)}>
          <span class="run-top">
            <span class="run-index">{String(index + 1).padStart(2, '0')}</span>
            <span class="run-state">{run.receipt.validation}</span>
          </span>
          <span class="run-sentence" lang="ja">{run.session.sentence}</span>
          <span class="run-natural">{run.session.natural}</span>
          <span class="run-foot">
            <span>{run.session.chunks.length} chunks</span>
            <span>{seconds(run)}</span>
            <span>{tokens(run)}</span>
          </span>
        </button>
      {/each}
    </div>
  </section>
</main>

<style>
  .gallery {
    width: min(1120px, 100%);
    margin: 0 auto;
    padding: 42px 24px 80px;
  }

  .intro {
    max-width: 700px;
  }

  .kicker {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 10px;
    letter-spacing: 0.15em;
    line-height: 1.3;
    text-transform: uppercase;
  }

  h1 {
    max-width: 18ch;
    margin-top: 12px;
    color: var(--ink);
    font-family: var(--font-reading);
    font-size: clamp(32px, 5vw, 48px);
    font-weight: 500;
    letter-spacing: -0.025em;
    line-height: 1.04;
    text-wrap: balance;
  }

  .intro-copy {
    max-width: 58ch;
    margin-top: 14px;
    color: var(--muted);
    font-size: 14px;
    line-height: 1.6;
    text-wrap: pretty;
  }

  .intro-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
    margin-top: 18px;
  }

  .intro-meta span {
    padding: 4px 8px;
    border: 1px solid var(--line);
    border-radius: 999px;
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .runs {
    margin-top: 38px;
  }

  .runs-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px 18px;
    padding-bottom: 12px;
    border-bottom: 1px solid var(--line);
  }

  .runs-note {
    color: var(--muted);
    font-size: 11px;
  }

  .run-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 12px;
    margin-top: 14px;
  }

  .run-card {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 9px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--surface);
    box-shadow: var(--shadow-card);
    text-align: left;
    transition:
      border-color 160ms ease,
      transform 160ms var(--ease-out);
  }

  .run-card:hover {
    border-color: var(--control-line);
    transform: translateY(-2px);
  }

  .run-card:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .run-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .run-index,
  .run-state {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.08em;
    line-height: 1.2;
    text-transform: uppercase;
  }

  .run-state {
    color: var(--accent);
  }

  .run-sentence {
    display: block;
    color: var(--ink);
    font-family: var(--font-jp);
    font-size: 19px;
    line-height: 1.7;
    overflow-wrap: anywhere;
  }

  .run-natural {
    display: block;
    color: var(--muted);
    font-size: 12.5px;
    line-height: 1.5;
    text-wrap: pretty;
  }

  .run-foot {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px dashed var(--line);
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9.5px;
    line-height: 1.4;
  }

  @media (max-width: 600px) {
    .gallery {
      padding: 28px 16px 56px;
    }

    .run-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .run-card {
      transition: none;
    }

    .run-card:hover {
      transform: none;
    }
  }
</style>
