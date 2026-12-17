<script lang="ts">
  import { latestDiagnostic } from '../stores/diagnostics.svelte'

  let copyState = $state<'idle' | 'copied' | 'failed'>('idle')
  const record = $derived(latestDiagnostic())

  $effect(() => {
    if (record) copyState = 'idle'
  })

  async function copyDiagnostics(): Promise<void> {
    if (!record) return
    try {
      await navigator.clipboard.writeText(JSON.stringify(record, null, 2))
      copyState = 'copied'
    } catch {
      copyState = 'failed'
    }
  }
</script>

<button class="copy-diagnostics" type="button" disabled={!record} onclick={copyDiagnostics}>
  {copyState === 'copied' ? 'Copied' : 'Copy diagnostics'}
</button>
<span class="diagnostics-status" role="status" aria-live="polite">
  {copyState === 'copied'
    ? 'Diagnostics copied.'
    : copyState === 'failed'
      ? 'Could not copy diagnostics.'
      : ''}
</span>

<style>
  .copy-diagnostics {
    display: inline-flex;
    min-height: 36px;
    align-items: center;
    padding: 0 10px;
    border: 1px solid var(--control-line);
    border-radius: var(--r-btn);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 12px;
    cursor: pointer;
  }

  .copy-diagnostics:hover:not(:disabled) {
    border-color: var(--focus);
  }

  .copy-diagnostics:disabled {
    cursor: default;
    opacity: 0.42;
  }

  .diagnostics-status {
    color: var(--muted);
    font-family: var(--font-ui);
    font-size: 11px;
  }
</style>
