<script lang="ts">
  import type { DiagnosticRecord } from '../ai/diagnostics'
  import { latestDiagnostic } from '../stores/diagnostics.svelte'

  let { record: fixedRecord }: { record?: DiagnosticRecord } = $props()

  const record = $derived(fixedRecord ?? latestDiagnostic())
  let copyToken = 0
  let copyResult = $state<{
    record: DiagnosticRecord | undefined
    state: 'idle' | 'copied' | 'failed'
  }>({
    record: undefined,
    state: 'idle',
  })
  const copyState = $derived(copyResult.record === record ? copyResult.state : 'idle')

  async function copyDiagnostics(): Promise<void> {
    if (!record) return
    const token = ++copyToken
    const target = record
    copyResult = { record: target, state: 'idle' }
    try {
      await navigator.clipboard.writeText(JSON.stringify(target, null, 2))
      if (copyToken === token && record === target) {
        copyResult = { record: target, state: 'copied' }
      }
    } catch {
      if (copyToken === token && record === target) {
        copyResult = { record: target, state: 'failed' }
      }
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
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 12px;
  }
</style>
