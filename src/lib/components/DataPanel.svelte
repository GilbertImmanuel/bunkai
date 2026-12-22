<script lang="ts">
  import { tick } from 'svelte'
  import type { Session } from '../data/types'
  import {
    BackupError,
    MAX_BACKUP_BYTES,
    backupFilename,
    createBackup,
    parseBackup,
    serializeBackup,
    type BackupFile,
  } from '../data/backup'
  import { closeAiSettings } from '../stores/ai.svelte'
  import { goHome } from '../stores/app.svelte'
  import { historyState, importSessions, type ImportMode } from '../stores/history.svelte'
  import { showToast } from '../stores/toast.svelte'

  let fileInput: HTMLInputElement | undefined = $state()
  let dropzoneEl: HTMLButtonElement | undefined = $state()
  let selectedFileName = $state('')
  let parsed = $state<BackupFile | null>(null)
  let error = $state('')
  let exportStatus = $state('')
  let importing = $state(false)
  let mode = $state<ImportMode>('merge')
  let replaceConfirmed = $state(false)
  let draggingFile = $state(false)

  const sessionCount = $derived(historyState.sessions.length)
  const importCount = $derived(parsed?.sessions.length ?? 0)
  const canImport = $derived(
    Boolean(parsed) && !importing && (mode === 'merge' || replaceConfirmed),
  )

  function plural(count: number, singular: string): string {
    return count === 1 ? singular : `${singular}s`
  }

  function exportSessions(): void {
    const sessions = $state.snapshot(historyState.sessions) as Session[]
    if (sessions.length === 0) return

    const blob = new Blob([serializeBackup(createBackup(sessions))], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = backupFilename()
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    setTimeout(() => URL.revokeObjectURL(url), 0)
    exportStatus = `Exported ${sessions.length} ${plural(sessions.length, 'session')}`
  }

  function chooseFile(): void {
    fileInput?.click()
  }

  async function loadFile(file: File | undefined): Promise<void> {
    if (!file) return

    selectedFileName = file.name
    parsed = null
    error = ''
    mode = 'merge'
    replaceConfirmed = false
    draggingFile = false

    if (file.size > MAX_BACKUP_BYTES) {
      error = 'This backup is too large to import.'
      return
    }

    try {
      parsed = parseBackup(await file.text())
    } catch (cause) {
      error = cause instanceof BackupError ? cause.message : 'Could not read this backup.'
    }
  }

  async function handleFile(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    await loadFile(file)
  }

  function handleDragOver(event: DragEvent): void {
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    draggingFile = true
  }

  function handleDragLeave(event: DragEvent): void {
    event.preventDefault()
    const next = event.relatedTarget
    if (
      next instanceof Node &&
      event.currentTarget instanceof Node &&
      event.currentTarget.contains(next)
    ) {
      return
    }
    draggingFile = false
  }

  function handleDrop(event: DragEvent): void {
    event.preventDefault()
    draggingFile = false
    void loadFile(event.dataTransfer?.files?.[0])
  }

  async function removeFile(): Promise<void> {
    clearFile()
    await tick()
    dropzoneEl?.focus()
  }

  async function setMode(next: ImportMode, focus = false): Promise<void> {
    mode = next
    replaceConfirmed = false
    error = ''

    if (!focus) return
    await tick()
    document.querySelector<HTMLElement>(`[data-testid="data-mode-${next}"]`)?.focus()
  }

  function handleModeKeydown(event: KeyboardEvent): void {
    if (
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight' &&
      event.key !== 'ArrowUp' &&
      event.key !== 'ArrowDown' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return
    }

    event.preventDefault()
    const next =
      event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'Home'
        ? 'merge'
        : 'replace'
    void setMode(next, true)
  }

  function clearFile(): void {
    parsed = null
    selectedFileName = ''
    error = ''
    mode = 'merge'
    replaceConfirmed = false
    draggingFile = false
  }

  async function importNow(): Promise<void> {
    if (!parsed || !canImport) return

    importing = true
    error = ''

    try {
      const result = await importSessions(parsed.sessions, mode)
      let message: string

      if (result.imported === 0) {
        message = 'No new sessions imported'
      } else if (result.mode === 'replace') {
        message = `Replaced history with ${result.imported} ${plural(result.imported, 'session')}`
      } else {
        message = `Imported ${result.imported} ${plural(result.imported, 'session')}`
        if (result.skipped > 0) message += `, skipped ${result.skipped}`
      }

      if (!result.persisted) message += ' (this tab only)'
      showToast(message)
      closeAiSettings()
      if (result.mode === 'replace') goHome()
      clearFile()
    } catch {
      error = 'Could not import this backup. The current history was not changed.'
    } finally {
      importing = false
    }
  }

  function formatExportedAt(value: string): string {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'unknown date'
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }
</script>

<div class="data-panel" data-testid="data-panel">
  <section class="data-card export-card">
    <header class="card-head">
      <span class="card-icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
        </svg>
      </span>
      <div class="card-heading">
        <p class="card-kicker">Export</p>
        <h3 class="card-title">Export your history</h3>
      </div>
      <span class="card-count">
        {sessionCount}
        {plural(sessionCount, 'session')}
      </span>
    </header>

    <p class="card-help">
      A readable JSON file, saved to your device. It contains session text only.
    </p>

    <div class="meta-chips" aria-hidden="true">
      <span>JSON</span>
      <span>No keys</span>
      <span>No cache</span>
    </div>

    <button
      class="button button-secondary export-button"
      type="button"
      data-testid="data-export"
      disabled={sessionCount === 0}
      onclick={exportSessions}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
      </svg>
      Export sessions
    </button>
    {#if exportStatus}
      <p class="export-status" role="status" aria-live="polite" data-testid="export-status">
        {exportStatus}
      </p>
    {/if}
  </section>

  <section class="data-card import-card">
    <header class="card-head">
      <span class="card-icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 21V9M7 14l5-5 5 5M5 3h14" />
        </svg>
      </span>
      <div class="card-heading">
        <p class="card-kicker">Import</p>
        <h3 class="card-title">Restore a backup</h3>
      </div>
      {#if selectedFileName && !parsed && error}
        <span class="card-count is-error">Needs attention</span>
      {/if}
    </header>

    <input
      class="file-input"
      type="file"
      accept="application/json,.json"
      tabindex="-1"
      aria-hidden="true"
      bind:this={fileInput}
      onchange={handleFile}
      data-testid="backup-file-input"
    />

    {#if !selectedFileName}
      <p class="card-help">
        Choose a Bunkai JSON file. Merge adds new sessions; Replace restores it exactly.
      </p>

      <button
        class="dropzone"
        class:is-dragging={draggingFile}
        type="button"
        bind:this={dropzoneEl}
        data-testid="data-dropzone"
        onclick={chooseFile}
        ondragover={handleDragOver}
        ondragenter={handleDragOver}
        ondragleave={handleDragLeave}
        ondrop={handleDrop}
      >
        <span class="drop-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 21V9M7 14l5-5 5 5M5 3h14" />
          </svg>
        </span>
        <span class="drop-title">Drop a backup here</span>
        <span class="drop-note">or choose a JSON file · up to 10 MB</span>
      </button>
    {:else}
      <div class="file-card" data-testid="data-file">
        <span class="file-icon" aria-hidden="true">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M7 3h7l4 4v14H7z" />
            <path d="M14 3v5h4" />
          </svg>
        </span>
        <span class="file-body">
          <span class="file-name">{selectedFileName}</span>
          {#if parsed}
            <span class="file-meta" data-testid="data-import-preview" aria-live="polite">
              {parsed.sessions.length}
              {plural(parsed.sessions.length, 'session')}, exported
              {formatExportedAt(parsed.exportedAt)}
            </span>
          {:else}
            <span class="file-meta">Could not read this backup.</span>
          {/if}
        </span>
        <button
          class="file-remove"
          type="button"
          aria-label="Remove backup file"
          onclick={removeFile}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      {#if parsed}
        <div
          class="mode"
          role="radiogroup"
          aria-label="Import mode"
          tabindex="-1"
          onkeydown={handleModeKeydown}
        >
          <span class="mode-thumb" data-mode={mode} aria-hidden="true"></span>
          <button
            class="mode-btn"
            type="button"
            role="radio"
            aria-checked={mode === 'merge'}
            tabindex={mode === 'merge' ? 0 : -1}
            data-testid="data-mode-merge"
            onclick={() => void setMode('merge')}
          >
            Merge
          </button>
          <button
            class="mode-btn"
            type="button"
            role="radio"
            aria-checked={mode === 'replace'}
            tabindex={mode === 'replace' ? 0 : -1}
            data-testid="data-mode-replace"
            onclick={() => void setMode('replace')}
          >
            Replace
          </button>
        </div>

        {#if mode === 'replace'}
          <label class="confirm">
            <input
              type="checkbox"
              bind:checked={replaceConfirmed}
              data-testid="data-replace-confirm"
            />
            <span>This replaces the current history. I understand.</span>
          </label>
        {/if}

        <button
          class="button button-primary import-button"
          type="button"
          disabled={!canImport}
          data-testid="data-import-submit"
          onclick={importNow}
        >
          {importing
            ? 'Importing…'
            : mode === 'replace'
              ? `Replace with ${importCount} ${plural(importCount, 'session')}`
              : `Import ${importCount} ${plural(importCount, 'session')}`}
        </button>
      {/if}
    {/if}

    {#if error}
      <div class="data-error" role="alert" data-testid="data-error">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 4l9 16H3z" />
          <path d="M12 9v4M12 16.5v.5" />
        </svg>
        <span>{error}</span>
      </div>
    {/if}
  </section>

  <p class="data-note">
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V8a4 4 0 018 0v2" />
    </svg>
    Local files only. No server, no account.
  </p>
</div>

<style>
  .data-panel {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding-top: 2px;
  }

  .data-card {
    padding: 16px;
    border: 1px solid color-mix(in srgb, var(--line) 55%, transparent);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: var(--shadow-card);
  }

  .card-head {
    display: flex;
    align-items: flex-start;
    gap: 11px;
  }

  .card-icon {
    display: grid;
    width: 36px;
    height: 36px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 10px;
    background: color-mix(in srgb, var(--accent) 10%, var(--surface));
    color: var(--accent);
    box-shadow: 0 2px 6px color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .card-icon svg {
    width: 17px;
    height: 17px;
  }

  .card-heading {
    min-width: 0;
    flex: 1 1 auto;
  }

  .card-kicker {
    margin: 0;
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.13em;
    line-height: 1.3;
    text-transform: uppercase;
  }

  .card-title {
    margin: 2px 0 0;
    color: var(--ink);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.35;
  }

  .card-count {
    flex: 0 0 auto;
    margin-top: 2px;
    color: var(--accent);
    font-family: var(--font-data);
    font-size: 10px;
    line-height: 1.3;
    white-space: nowrap;
  }

  .card-count.is-error {
    color: var(--danger);
  }

  .card-help {
    margin: 9px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.45;
    text-wrap: pretty;
  }

  .meta-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 11px;
  }

  .meta-chips span {
    padding: 4px 7px;
    border: 1px solid var(--line);
    border-radius: 999px;
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.04em;
    line-height: 1.2;
    text-transform: uppercase;
  }

  .file-input {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    opacity: 0;
    pointer-events: none;
  }

  .button {
    display: inline-flex;
    min-height: 34px;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 0 14px;
    border: 1px solid transparent;
    border-radius: var(--r-btn);
    font-size: 13px;
    font-weight: 500;
  }

  .button svg {
    width: 15px;
    height: 15px;
  }

  .button-primary {
    background: var(--accent);
    color: var(--accent-fg);
    box-shadow: 0 6px 16px color-mix(in srgb, var(--accent) 24%, transparent);
  }

  .button-primary:hover:not(:disabled) {
    background: color-mix(in srgb, var(--accent) 88%, var(--ink));
  }

  .button-secondary {
    border-color: var(--control-line);
    background: color-mix(in srgb, var(--surface) 70%, transparent);
    color: var(--ink);
  }

  .button-secondary:hover:not(:disabled) {
    border-color: var(--accent);
  }

  .button:disabled {
    cursor: default;
    opacity: 0.45;
  }

  .export-button {
    width: 100%;
    min-height: 44px;
    margin-top: 14px;
    border-radius: 10px;
  }

  .export-status {
    margin: 9px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.45;
  }

  .dropzone {
    display: flex;
    width: 100%;
    min-height: 116px;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    margin-top: 12px;
    padding: 16px 14px;
    border: 1px dashed color-mix(in srgb, var(--accent) 32%, var(--line));
    border-radius: 11px;
    background: color-mix(in srgb, var(--accent) 3%, var(--surface));
    text-align: center;
    transition:
      background 160ms ease,
      border-color 160ms ease,
      transform 160ms var(--ease-out);
  }

  .dropzone:hover {
    border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
    background: color-mix(in srgb, var(--accent) 6%, var(--surface));
  }

  .dropzone.is-dragging {
    border-color: var(--accent);
    border-style: solid;
    background: color-mix(in srgb, var(--accent) 10%, var(--surface));
    transform: scale(1.01);
  }

  .dropzone:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .drop-icon {
    display: grid;
    width: 34px;
    height: 34px;
    place-items: center;
    margin-bottom: 2px;
    border-radius: 9px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .drop-icon svg {
    width: 16px;
    height: 16px;
  }

  .drop-title {
    color: var(--ink);
    font-size: 12px;
    font-weight: 500;
    line-height: 1.35;
  }

  .drop-note {
    color: var(--muted);
    font-size: 10.5px;
    line-height: 1.35;
  }

  .file-card {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 12px;
    padding: 10px 10px 10px 11px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface-2);
  }

  .file-icon {
    display: grid;
    width: 30px;
    height: 34px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent) 12%, var(--surface));
    color: var(--accent);
  }

  .file-icon svg {
    width: 15px;
    height: 17px;
  }

  .file-body {
    display: flex;
    min-width: 0;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 2px;
  }

  .file-name {
    overflow: hidden;
    color: var(--ink);
    font-family: var(--font-data);
    font-size: 10px;
    line-height: 1.35;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .file-meta {
    color: var(--muted);
    font-size: 10px;
    line-height: 1.35;
  }

  .file-remove {
    display: grid;
    width: 36px;
    height: 36px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 7px;
    color: var(--muted);
  }

  .file-remove:hover {
    background: color-mix(in srgb, var(--danger) 10%, transparent);
    color: var(--danger);
  }

  .file-remove svg {
    width: 14px;
    height: 14px;
  }

  .mode {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3px;
    margin-top: 12px;
    padding: 3px;
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--surface-2);
  }

  .mode-thumb {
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
    will-change: transform;
    pointer-events: none;
  }

  .mode-thumb[data-mode='replace'] {
    transform: translateX(calc(100% + 2px));
  }

  .mode-btn {
    position: relative;
    z-index: 1;
    min-height: 34px;
    border-radius: 7px;
    color: var(--muted);
    font-size: 12px;
    transition: color 160ms ease;
  }

  .mode-btn[aria-checked='true'] {
    color: var(--ink);
  }

  .confirm {
    display: flex;
    min-height: 36px;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    color: var(--muted);
    font-size: 11px;
    line-height: 1.4;
  }

  .confirm input {
    width: 15px;
    height: 15px;
    flex: 0 0 auto;
    margin: 0;
    accent-color: var(--danger);
  }

  .import-button {
    width: 100%;
    min-height: 44px;
    margin-top: 12px;
    border-radius: 10px;
  }

  .data-error {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-top: 10px;
    padding: 10px 12px;
    border: 1px solid var(--danger-line);
    border-radius: var(--r-note);
    background: var(--danger-soft);
    color: var(--ink);
    font-size: 12px;
    line-height: 1.45;
    text-wrap: pretty;
  }

  .data-error svg {
    width: 15px;
    height: 15px;
    flex: 0 0 auto;
    margin-top: 1px;
    color: var(--danger);
  }

  .data-note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    padding: 0 2px;
    color: var(--muted);
    font-size: 10px;
    line-height: 1.4;
  }

  .data-note svg {
    width: 12px;
    height: 12px;
    flex: 0 0 auto;
  }

  @media (prefers-reduced-motion: reduce) {
    .dropzone,
    .mode-thumb,
    .mode-btn {
      transition: none;
    }
  }

  :global(:root[data-layout='phone']) .button {
    min-height: 44px;
    padding: 0 16px;
  }

  :global(:root[data-layout='phone']) .mode-btn {
    min-height: 44px;
    padding: 0 8px;
  }

  :global(:root[data-layout='phone']) .confirm {
    min-height: 36px;
  }
</style>
