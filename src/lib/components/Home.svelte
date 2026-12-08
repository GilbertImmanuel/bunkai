<script lang="ts">
  import { AiRequestError, aiErrorMessage } from '../ai/breakdown'
  import { sampleSession } from '../data/sample'
  import { createManualSession } from '../data/sessions'
  import { MAX_LONG_TEXT_LENGTH } from '../data/sessionValidation'
  import { validateJapaneseSentence } from '../utils/japanese'
  import {
    activeAiMissingProxy,
    activeAiReady,
    activeModel,
    activeProvider,
    generateWithAi,
    openAiSettings,
  } from '../stores/ai.svelte'
  import { openSession } from '../stores/app.svelte'
  import { saveSession, undoLastSave } from '../stores/history.svelte'
  import { showToast } from '../stores/toast.svelte'

  let value = $state('')
  let submitting = $state(false)
  let aiError = $state('')

  const provider = $derived(activeProvider())
  const model = $derived(activeModel())
  const aiReady = $derived(activeAiReady())
  const missingProxy = $derived(activeAiMissingProxy())
  const canSend = $derived(
    value.trim().length > 0 && value.trim().length <= MAX_LONG_TEXT_LENGTH && !submitting,
  )

  function openSample(): void {
    if (submitting) return
    openSession(sampleSession, 5)
  }

  function showInputError(message: string): void {
    aiError = ''
    showToast(message, '', null, 5000)
    document.getElementById('paste-input')?.focus()
  }

  function openManualPlaceholder(): void {
    const sentence = value.trim()
    if (!sentence || sentence.length > MAX_LONG_TEXT_LENGTH) return

    const check = validateJapaneseSentence(sentence)
    if (!check.ok) {
      showInputError(check.message)
      return
    }

    openSession(createManualSession(sentence), 1)
    value = ''
    aiError = ''
  }

  async function submitSentence(event: SubmitEvent): Promise<void> {
    event.preventDefault()
    const sentence = value.trim()
    if (!sentence || sentence.length > MAX_LONG_TEXT_LENGTH || submitting) return

    const check = validateJapaneseSentence(sentence)
    if (!check.ok) {
      showInputError(check.message)
      return
    }

    submitting = true
    aiError = ''

    try {
      if (!aiReady) {
        await new Promise((resolve) => setTimeout(resolve, 320))
        openSession(createManualSession(sentence), 1)
        value = ''
        return
      }

      const session = await generateWithAi(sentence)
      const result = await saveSession(session)
      openSession(session, 1)
      value = ''

      if (result.added) {
        showToast(
          result.persisted
            ? 'AI breakdown saved to history'
            : 'AI breakdown saved for this tab only',
          'Undo',
          undoLastSave,
        )
      }
    } catch (error) {
      const message = aiErrorMessage(error)
      aiError = message
      if (error instanceof AiRequestError && error.kind === 'content') {
        showToast(message, '', null, 5000)
      }
    } finally {
      submitting = false
    }
  }
</script>

<section class="home" aria-labelledby="home-title" data-testid="home-view">
  <div class="home-col">
    <div class="home-head">
      <h1 class="home-title" id="home-title">Read a Japanese sentence, chunk by chunk.</h1>
      <p class="home-sub">
        Paste one sentence. Each chunk shows its role, literal gloss, and grammar note.
      </p>

      {#if !aiError && !submitting && !aiReady && !missingProxy}
        <p class="ai-meta home-status" data-testid="ai-status">
          Sample mode.
          <button class="text-link" type="button" onclick={openAiSettings}>Add an AI key</button>
        </p>
      {/if}
    </div>

    <form class="combo-input" aria-busy={submitting} onsubmit={submitSentence}>
      <input
        class="combo-field"
        id="paste-input"
        type="text"
        maxlength={MAX_LONG_TEXT_LENGTH}
        placeholder="Paste a Japanese sentence…"
        aria-label="Japanese sentence"
        autocomplete="off"
        lang="ja"
        disabled={submitting}
        oninput={() => {
          if (aiError) aiError = ''
        }}
        bind:value
      />
      <button
        class="combo-send"
        class:is-loading={submitting}
        type="submit"
        aria-label={submitting ? 'Building breakdown' : 'Break down sentence'}
        disabled={!canSend}
      >
        {#if submitting}
          <span class="spinner" aria-hidden="true"></span>
        {:else}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        {/if}
      </button>
    </form>

    {#if aiError}
      <div class="ai-error" role="alert" data-testid="ai-error">
        <p class="ai-error-label">AI request failed</p>
        <p class="ai-error-message">{aiError}</p>
        <div class="ai-error-actions">
          <button class="text-link" type="button" onclick={openAiSettings}> AI settings </button>
          <button class="text-link" type="button" onclick={openManualPlaceholder}>
            Open manual placeholder
          </button>
        </div>
      </div>
    {:else if submitting}
      <p class="ai-meta" role="status" aria-live="polite" data-testid="ai-loading">
        {aiReady ? `Building breakdown with ${provider.label}…` : 'Preparing workspace…'}
      </p>
    {:else if aiReady}
      <p class="ai-meta" data-testid="ai-status">
        AI breakdown via {provider.label}, <span class="ai-model">{model}</span>
        <button class="text-link" type="button" onclick={openAiSettings}>Settings</button>
      </p>
    {:else if missingProxy}
      <p class="ai-meta" data-testid="ai-status">
        OpenCode proxy required for AI.
        <button class="text-link" type="button" onclick={openAiSettings}>AI settings</button>
      </p>
    {/if}

    <button
      class="sample-card"
      type="button"
      data-testid="sample-card"
      disabled={submitting}
      onclick={openSample}
    >
      <span class="sample-card-top">
        <span class="sample-label">Sample</span>
        <span class="sample-link">
          <span class="sample-link-text">Open sample</span>
          <svg
            class="sample-arrow"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 7l5 5-5 5" />
          </svg>
        </span>
      </span>
      <span class="sample-sentence" lang="ja"
        >{#each sampleSession.chunks as chunk (chunk.n)}<span class="chunk is-static c{chunk.color}"
            >{chunk.jp}</span
          >{/each}</span
      >
    </button>
  </div>
</section>

<style>
  .home {
    display: flex;
    min-height: 0;
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 32px 24px;
  }

  .home-col {
    width: 100%;
    max-width: 720px;
    margin: auto;
  }

  .home-head {
    max-width: 720px;
    margin: 0 auto;
    text-align: center;
  }

  .home-status {
    justify-content: center;
    margin-top: 14px;
  }

  .home-title {
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 28px;
    font-weight: 500;
    line-height: 1.2;
    text-wrap: balance;
  }

  .home-sub {
    margin-top: 12px;
    color: var(--muted);
    font-size: 15px;
    line-height: 1.55;
  }

  .sample-card {
    display: flex;
    width: 100%;
    flex-direction: column;
    gap: 16px;
    margin-top: 18px;
    padding: 20px;
    border: 0;
    border-radius: 12px;
    background: var(--surface-2);
    text-align: left;
    transition: background 0.15s ease;
  }

  .sample-card:hover {
    background: color-mix(in srgb, var(--surface-2) 84%, var(--accent-soft));
  }

  .sample-card:disabled {
    cursor: default;
    opacity: 0.62;
  }

  .sample-card:disabled:hover {
    background: var(--surface-2);
  }

  .sample-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .sample-label {
    color: var(--ink);
    font-size: 13px;
    font-weight: 500;
    line-height: 1.4;
  }

  .sample-link {
    position: relative;
    display: grid;
    width: 34px;
    height: 34px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 9px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .sample-link-text {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .sample-arrow {
    width: 16px;
    height: 16px;
  }

  .sample-sentence {
    overflow-wrap: break-word;
    color: var(--ink);
    font-family: var(--font-jp);
    font-size: var(--fs-jp);
    line-height: 1.9;
    word-break: keep-all;
  }

  .combo-input {
    display: flex;
    height: 56px;
    align-items: center;
    gap: 10px;
    margin-top: 20px;
    padding: 0 8px 0 18px;
    border: 1px solid var(--control-line);
    border-radius: 12px;
    background: var(--surface);
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }

  .combo-input:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
  }

  .combo-field {
    min-width: 0;
    height: 100%;
    flex: 1 1 auto;
    border: 0;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-jp);
    font-size: 16px;
  }

  .combo-field:focus {
    outline: none;
  }

  .combo-field:disabled {
    cursor: wait;
  }

  .combo-field::placeholder {
    color: var(--muted);
    font-family: var(--font-ui);
  }

  .combo-send {
    display: grid;
    width: 40px;
    height: 40px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: var(--r-btn);
    background: var(--accent);
    color: var(--accent-fg);
    transition:
      background 0.15s ease,
      opacity 0.15s ease;
  }

  .combo-send:disabled {
    cursor: default;
    opacity: 0.32;
  }

  .combo-send.is-loading {
    cursor: wait;
    opacity: 1;
  }

  .combo-send:not(:disabled):hover {
    background: color-mix(in srgb, var(--accent) 88%, var(--ink));
  }

  .combo-send svg {
    width: 18px;
    height: 18px;
  }

  .spinner {
    width: 16px;
    height: 16px;
    border: 2px solid color-mix(in srgb, var(--accent-fg) 38%, transparent);
    border-top-color: var(--accent-fg);
    border-radius: 50%;
    animation: spin 700ms linear infinite;
  }

  .ai-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px;
    margin-top: 10px;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.5;
    text-wrap: pretty;
  }

  .ai-model {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 11px;
  }

  .text-link {
    padding: 0;
    color: var(--accent);
    font-size: 12px;
    text-align: left;
  }

  .text-link:hover {
    text-decoration: underline;
  }

  .ai-error {
    margin-top: 10px;
    padding: 10px 12px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r-note);
    background: var(--surface);
  }

  .ai-error-label {
    color: var(--muted);
    font-size: var(--fs-data);
    font-weight: 500;
    letter-spacing: 0.05em;
    line-height: var(--lh-data);
    text-transform: uppercase;
  }

  .ai-error-message {
    margin-top: 4px;
    color: var(--ink);
    font-size: 13px;
    line-height: 1.5;
    text-wrap: pretty;
  }

  .ai-error-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 8px;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (max-width: 899px) {
    .home {
      overflow-y: auto;
      padding: 28px 16px;
    }

    .home-title {
      font-size: 24px;
    }
  }
</style>
