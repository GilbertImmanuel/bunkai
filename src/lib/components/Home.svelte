<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import { AiRequestError, aiErrorMessage } from '../ui/errorCopy'
  import { buildDiagnosticRecord, type DiagnosticRecord } from '../ai/diagnostics'
  import DiagnosticsButton from '../ui/DiagnosticsButton.svelte'
  import { recordDiagnostic } from '../stores/diagnostics.svelte'
  import { sampleSession } from '../data/sample'
  import { createManualSession } from '../data/sessions'
  import { MAX_LONG_TEXT_LENGTH } from '../data/sessionValidation'
  import type { Session } from '../data/types'
  import { validateJapaneseSentence } from '../utils/japanese'
  import {
    activeAiProxyRequired,
    activeAiReady,
    activeModel,
    activeProvider,
    aiState,
    generateWithAi,
    openAiSettings,
  } from '../stores/ai.svelte'
  import { appState, openSession } from '../stores/app.svelte'
  import { saveSession, undoLastSave } from '../stores/history.svelte'
  import { showToast } from '../stores/toast.svelte'

  let value = $state('')
  let submitting = $state(false)
  let phase = $state<'loading' | 'success'>('loading')
  let aiError = $state('')
  let aiDiagnostic = $state<DiagnosticRecord | undefined>(undefined)
  let formError = $state('')
  let submitToken = 0
  let loaderEl: HTMLElement | undefined = $state()
  let formEl: HTMLFormElement | undefined = $state()

  onDestroy(() => {
    submitToken += 1
  })

  const SUCCESS_MS = 520

  const provider = $derived(activeProvider())
  const model = $derived(activeModel())
  const aiReady = $derived(activeAiReady())
  const proxyRequired = $derived(activeAiProxyRequired())
  let lastSettings = aiState.settings
  $effect(() => {
    const current = aiState.settings
    if (current === lastSettings) return
    lastSettings = current
    submitToken += 1
    submitting = false
    phase = 'loading'
    aiError = ''
    aiDiagnostic = undefined
    formError = ''
  })
  const canSend = $derived(
    value.trim().length > 0 && value.trim().length <= MAX_LONG_TEXT_LENGTH && !submitting,
  )
  const loaderVerb = $derived(aiReady ? 'Analyzing' : 'Preparing')
  const loaderSub = $derived(
    phase === 'success'
      ? aiReady
        ? 'Your breakdown is ready.'
        : 'Your workspace is ready.'
      : aiReady
        ? `Bunkai is reading the sentence with ${provider.label}. This usually takes a few seconds.`
        : 'Preparing the manual workspace. Full chunking arrives later.',
  )

  function wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  async function openReady(session: Session): Promise<void> {
    openSession(session, 1)
    value = ''
    await tick()
    document.getElementById('main-content')?.focus()
  }

  $effect(() => {
    if (!submitting) return
    void tick().then(() => loaderEl?.focus())
  })

  function openSample(): void {
    if (submitting) return
    openSession(sampleSession, 5)
  }

  function shakeForm(): void {
    if (!formEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    formEl.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(3px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 280, easing: 'cubic-bezier(0.36, 0.07, 0.19, 0.97)' },
    )
  }

  function showInputError(message: string): void {
    aiError = ''
    aiDiagnostic = undefined
    formError = message
    shakeForm()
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

    const requestProvider = provider.id
    const requestModel = model
    const token = ++submitToken
    submitting = true
    phase = 'loading'
    aiError = ''
    aiDiagnostic = undefined

    try {
      if (!aiReady && !proxyRequired) {
        await wait(320)
        if (token !== submitToken || appState.view !== 'home') return
        phase = 'success'
        await wait(SUCCESS_MS)
        if (token !== submitToken || appState.view !== 'home') return
        await openReady(createManualSession(sentence))
        return
      }

      const session = await generateWithAi(sentence)
      if (token !== submitToken || appState.view !== 'home') return
      const result = await saveSession(session)
      if (token !== submitToken || appState.view !== 'home') return
      phase = 'success'
      await wait(SUCCESS_MS)
      if (token !== submitToken || appState.view !== 'home') return
      await openReady(session)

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
      if (token !== submitToken) return
      const diagnostic = buildDiagnosticRecord({
        error,
        provider: requestProvider,
        model: requestModel,
      })
      recordDiagnostic(diagnostic)
      aiDiagnostic = diagnostic
      const message = aiErrorMessage(error)
      aiError = message
      formError = ''
      phase = 'loading'
      if (error instanceof AiRequestError && error.kind === 'content') {
        shakeForm()
      }
    } finally {
      if (token === submitToken) submitting = false
    }

    if (aiError) {
      await tick()
      if (token === submitToken) document.getElementById('paste-input')?.focus()
    }
  }
</script>

<section class="home" aria-labelledby="home-title" data-testid="home-view">
  <div class="home-col">
    {#if submitting}
      <h1 class="sr-only" id="home-title">Bunkai sentence analysis</h1>
      <div
        class="analysis"
        class:is-success={phase === 'success'}
        data-testid="ai-loader"
        data-phase={phase}
        bind:this={loaderEl}
        tabindex="-1"
        aria-busy={phase === 'loading'}
      >
        <div class="analysis-stage" aria-hidden="true">
          <span class="analysis-halo"></span>
          <span class="analysis-ring"></span>
          <span class="analysis-token" lang="ja">文</span>
          <svg class="analysis-lens" viewBox="0 0 84 84" fill="none" aria-hidden="true">
            <circle cx="40" cy="40" r="22" stroke="currentColor" stroke-width="2" />
            <path d="M56 56l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
        </div>
        <p class="analysis-title" role="status" aria-live="polite">
          {phase === 'success' ? 'Ready' : loaderVerb}
          {#if phase === 'loading'}
            <span class="analysis-dots" aria-hidden="true">...</span>
          {/if}
        </p>
        <p class="analysis-sub">{loaderSub}</p>
      </div>
    {:else}
      <div class="home-head">
        <h1 class="home-title" id="home-title">Read a Japanese sentence, chunk by chunk.</h1>
        <p class="home-sub">
          Paste one sentence. Each chunk shows its role, literal gloss, and grammar note.
        </p>

        {#if !aiError && !submitting && !aiReady && !proxyRequired}
          <p class="ai-meta home-status" data-testid="ai-status">
            Sample mode.
            <button class="text-link" type="button" onclick={openAiSettings}>Add an AI key</button>
          </p>
        {/if}
      </div>

      <form
        class="combo-input"
        class:is-error={Boolean(formError)}
        bind:this={formEl}
        onsubmit={submitSentence}
      >
        <input
          class="combo-field"
          id="paste-input"
          type="text"
          maxlength={MAX_LONG_TEXT_LENGTH}
          placeholder="Paste a Japanese sentence…"
          aria-label="Japanese sentence"
          aria-invalid={formError || aiError ? 'true' : undefined}
          aria-describedby={formError ? 'sentence-error' : undefined}
          autocomplete="off"
          lang="ja"
          oninput={() => {
            if (formError) formError = ''
          }}
          bind:value
        />
        <button
          class="combo-send"
          type="submit"
          aria-label="Break down sentence"
          disabled={!canSend}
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
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </form>

      {#if formError}
        <p class="form-error" id="sentence-error" role="alert" data-testid="form-error">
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
          <span>{formError}</span>
        </p>
      {/if}

      {#if aiError}
        <div class="ai-error" role="alert" data-testid="ai-error">
          <p class="ai-error-label">AI request failed</p>
          <p class="ai-error-message">{aiError}</p>
          <div class="ai-error-actions">
            <button class="text-link" type="button" onclick={openAiSettings}> AI settings </button>
            <button class="text-link" type="button" onclick={openManualPlaceholder}>
              Open manual placeholder
            </button>
            <DiagnosticsButton record={aiDiagnostic} />
          </div>
        </div>
      {:else if aiReady}
        <p class="ai-meta" data-testid="ai-status">
          AI breakdown via {provider.label}, <span class="ai-model">{model}</span>
          <button class="text-link" type="button" onclick={openAiSettings}>Settings</button>
        </p>
      {:else if proxyRequired}
        <p class="ai-meta" data-testid="ai-status">
          OpenCode proxy required for AI.
          <button class="text-link" type="button" onclick={openAiSettings}>AI settings</button>
        </p>
      {/if}

      <button class="sample-card" type="button" data-testid="sample-card" onclick={openSample}>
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
          >{#each sampleSession.chunks as chunk (chunk.n)}<span
              class="chunk is-static c{chunk.color}">{chunk.jp}</span
            >{/each}</span
        >
      </button>
    {/if}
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

  .analysis {
    display: flex;
    min-height: min(460px, 60vh);
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 20px 0 10px;
    text-align: center;
    outline: none;
    animation: analysis-in 240ms var(--ease-out);
  }

  .analysis-stage {
    position: relative;
    display: grid;
    width: 144px;
    height: 144px;
    place-items: center;
    margin-bottom: 22px;
  }

  .analysis-halo {
    position: absolute;
    inset: 0;
    width: 122px;
    height: 122px;
    margin: auto;
    border-radius: 50%;
    background: radial-gradient(
      circle,
      color-mix(in srgb, var(--c4) 30%, transparent) 0%,
      transparent 68%
    );
    filter: blur(8px);
    animation: analysis-halo 2.8s ease-in-out infinite;
    will-change: transform, opacity;
  }

  .analysis-ring {
    position: absolute;
    inset: 0;
    width: 82px;
    height: 82px;
    margin: auto;
    border: 1px solid color-mix(in srgb, var(--c4) 48%, transparent);
    border-radius: 50%;
    opacity: 0;
  }

  .analysis-token {
    position: relative;
    z-index: 1;
    display: grid;
    width: 68px;
    height: 68px;
    place-items: center;
    border-radius: 14px;
    background: var(--desk);
    color: #fbf8f1;
    font-family: var(--font-jp);
    font-size: 38px;
    line-height: 1;
    box-shadow:
      0 12px 28px color-mix(in srgb, var(--desk) 24%, transparent),
      0 0 24px color-mix(in srgb, var(--c4) 14%, transparent);
  }

  :global(:root[data-theme='dark']) .analysis-token {
    box-shadow:
      0 12px 28px color-mix(in srgb, var(--shadow-base) 45%, transparent),
      0 0 24px color-mix(in srgb, var(--c4) 18%, transparent);
  }

  .analysis-lens {
    position: absolute;
    inset: 0;
    z-index: 2;
    width: 84px;
    height: 84px;
    margin: auto;
    color: var(--c4);
    animation: analysis-orbit 4.8s linear infinite;
    will-change: transform;
  }

  .analysis.is-success .analysis-halo {
    animation: analysis-halo-out 500ms ease-out both;
  }

  .analysis.is-success .analysis-ring {
    animation: analysis-ring-out 560ms ease-out both;
  }

  .analysis.is-success .analysis-token {
    animation: analysis-mark-pulse 500ms cubic-bezier(0.22, 1.36, 0.36, 1) both;
  }

  .analysis.is-success .analysis-lens {
    animation: analysis-lens-out 500ms ease-out both;
  }

  .analysis-title {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 0;
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 16px;
    font-weight: 500;
    line-height: 1.3;
  }

  .analysis-dots {
    letter-spacing: -0.06em;
    animation: analysis-dot 1.6s ease-in-out infinite;
  }

  @keyframes analysis-dot {
    0%,
    100% {
      opacity: 0.4;
    }
    50% {
      opacity: 1;
    }
  }

  .analysis-sub {
    max-width: 36ch;
    margin-top: 8px;
    color: var(--muted);
    font-size: 12.5px;
    line-height: 1.5;
    text-wrap: pretty;
  }

  @keyframes analysis-halo {
    0%,
    100% {
      transform: scale(0.92);
      opacity: 0.55;
    }
    50% {
      transform: scale(1.07);
      opacity: 0.95;
    }
  }

  @keyframes analysis-in {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes analysis-orbit {
    0% {
      transform: translate(12px, 0);
    }
    12.5% {
      transform: translate(8.5px, 8.5px);
    }
    25% {
      transform: translate(0, 12px);
    }
    37.5% {
      transform: translate(-8.5px, 8.5px);
    }
    50% {
      transform: translate(-12px, 0);
    }
    62.5% {
      transform: translate(-8.5px, -8.5px);
    }
    75% {
      transform: translate(0, -12px);
    }
    87.5% {
      transform: translate(8.5px, -8.5px);
    }
    100% {
      transform: translate(12px, 0);
    }
  }

  @keyframes analysis-halo-out {
    0% {
      transform: scale(1);
      opacity: 0.8;
    }
    100% {
      transform: scale(1.8);
      opacity: 0;
    }
  }

  @keyframes analysis-ring-out {
    0% {
      transform: scale(0.8);
      opacity: 0.8;
    }
    100% {
      transform: scale(1.8);
      opacity: 0;
    }
  }

  @keyframes analysis-mark-pulse {
    0% {
      transform: scale(1);
    }
    45% {
      transform: scale(1.08);
    }
    100% {
      transform: scale(1);
    }
  }

  @keyframes analysis-lens-out {
    0% {
      transform: scale(1);
      opacity: 1;
    }
    100% {
      transform: scale(1.16);
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .analysis,
    .analysis-halo,
    .analysis-lens,
    .analysis-token,
    .analysis-ring,
    .analysis-dots {
      animation: none !important;
    }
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
    border-color: var(--focus);
    box-shadow: 0 0 0 2px var(--focus-soft);
  }

  .combo-input.is-error {
    border-color: var(--danger);
    box-shadow: 0 0 0 2px var(--danger-soft);
  }

  .combo-input.is-error .combo-send {
    background: var(--danger);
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
    box-shadow: 0 4px 12px color-mix(in srgb, var(--accent) 26%, transparent);
    transition:
      background 0.15s ease,
      opacity 0.15s ease;
  }

  .combo-send:disabled {
    cursor: default;
    opacity: 0.32;
  }

  .combo-send:not(:disabled):hover {
    background: color-mix(in srgb, var(--accent) 88%, var(--ink));
  }

  .combo-send svg {
    width: 18px;
    height: 18px;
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

  .form-error {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    margin: 8px 2px 0;
    color: var(--danger);
    font-size: 12px;
    line-height: 1.45;
    text-wrap: pretty;
  }

  .form-error svg {
    width: 14px;
    height: 14px;
    flex: 0 0 auto;
    margin-top: 1px;
  }

  .ai-error {
    margin-top: 10px;
    padding: 10px 12px;
    border: 1px solid var(--danger-line);
    border-radius: var(--r-note);
    background: var(--danger-soft);
  }

  .ai-error-label {
    color: var(--danger);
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
    align-items: center;
    gap: 12px;
    margin-top: 8px;
  }

  :global(:root[data-layout='phone']) .home {
    overflow-y: auto;
    padding: 28px 16px;
  }

  :global(:root[data-layout='phone']) .home-title {
    font-size: 24px;
  }
</style>
