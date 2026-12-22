<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte'
  import { aiErrorMessage } from '../ui/errorCopy'
  import { buildDiagnosticRecord, type DiagnosticRecord } from '../ai/diagnostics'
  import {
    AI_PROVIDERS,
    OPENCODE_PLANS,
    alignOpenCodeProxyPlan,
    getAiProvider,
    isOpenCodePlan,
    type AiProviderId,
    type OpenCodePlan,
  } from '../ai/providers'
  import { recordDiagnostic } from '../stores/diagnostics.svelte'
  import DiagnosticsButton from '../ui/DiagnosticsButton.svelte'
  import {
    aiState,
    closeAiSettings,
    hasStoredKey,
    providerReady,
    removeStoredKey,
    saveAiPreferences,
    storedModel,
    storedProxy,
    testAiConnection,
  } from '../stores/ai.svelte'
  import DataPanel from './DataPanel.svelte'

  type StatusKind = 'idle' | 'info' | 'success' | 'error'
  type SettingsTab = 'ai' | 'data'

  const initialProvider = aiState.settings.provider
  let providerId = $state<AiProviderId>(initialProvider)
  let model = $state(storedModel(initialProvider))
  let key = $state('')
  let proxy = $state(storedProxy(initialProvider))
  let opencodePlan = $state<OpenCodePlan>(aiState.settings.opencodePlan)
  let testing = $state(false)
  let testToken = 0
  let status = $state<{
    kind: StatusKind
    message: string
    diagnostic?: DiagnosticRecord
  }>({
    kind: 'idle',
    message: '',
  })
  let panelEl: HTMLElement | undefined = $state()
  let bodyEl: HTMLElement | undefined = $state()
  let closeEl: HTMLButtonElement | undefined = $state()
  let tab = $state<SettingsTab>('ai')
  let visibleTab = $state<SettingsTab>('ai')
  let contentEl: HTMLElement | undefined = $state()
  let swapToken = 0
  let returnFocus: HTMLElement | null = null

  const provider = $derived(getAiProvider(providerId))
  const keySaved = $derived(hasStoredKey(providerId))
  const canTest = $derived((key.trim().length > 0 || keySaved) && !testing)

  onMount(() => {
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeEl?.focus()

    function onKeydown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeAiSettings()
        return
      }

      if (event.key !== 'Tab') return

      const panel = panelEl
      if (!panel) return

      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0)

      if (focusables.length === 0) return

      const first = focusables[0]
      const last = focusables[focusables.length - 1]

      if (event.shiftKey) {
        if (document.activeElement === first || !panel.contains(document.activeElement)) {
          event.preventDefault()
          last.focus()
        }
      } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeydown)
    return () => document.removeEventListener('keydown', onKeydown)
  })

  onDestroy(() => {
    testToken += 1
    const fallback = document.querySelector<HTMLElement>('[data-testid="settings-toggle"]')
    const target = returnFocus?.isConnected ? returnFocus : fallback
    if (target) {
      setTimeout(() => {
        if (target.isConnected) target.focus()
      }, 0)
    }
  })

  function invalidateTest(): void {
    testToken += 1
    testing = false
  }

  function selectProvider(event: Event): void {
    const next = (event.currentTarget as HTMLSelectElement).value as AiProviderId
    invalidateTest()
    providerId = next
    model = storedModel(next)
    proxy = storedProxy(next)
    key = ''
    status = { kind: 'idle', message: '' }
  }

  function clearStatus(): void {
    invalidateTest()
    if (status.kind !== 'idle') status = { kind: 'idle', message: '' }
  }

  function selectPlan(event: Event): void {
    const next = (event.currentTarget as HTMLSelectElement).value
    if (!isOpenCodePlan(next)) return
    opencodePlan = next
    proxy = alignOpenCodeProxyPlan(proxy, next)
    clearStatus()
  }

  function handleSave(event: SubmitEvent): void {
    event.preventDefault()
    invalidateTest()
    const result = saveAiPreferences({ provider: providerId, model, key, proxy, opencodePlan })

    if (!result.persisted) {
      status = {
        kind: 'error',
        message: result.error ?? 'Settings could not be saved in this browser.',
      }
      return
    }

    key = ''
    proxy = storedProxy(providerId)
    opencodePlan = aiState.settings.opencodePlan

    if (providerReady(providerId)) {
      status = { kind: 'success', message: 'Saved in this browser. AI is ready.' }
    } else if (!hasStoredKey(providerId)) {
      status = {
        kind: 'success',
        message: 'Saved. Add an API key to use AI, or continue in sample mode.',
      }
    } else if (provider.requiresProxy && !proxy.trim()) {
      status = {
        kind: 'info',
        message: 'Saved. Set an OpenCode proxy URL to use AI on this origin.',
      }
    } else {
      status = { kind: 'success', message: 'Saved in this browser.' }
    }
  }

  async function handleTest(): Promise<void> {
    const testedProvider = provider.id
    const testedModel = model.trim() || provider.defaultModel
    const testedPlan = opencodePlan
    const token = ++testToken
    testing = true
    status = { kind: 'info', message: `Testing ${provider.label}…` }

    try {
      await testAiConnection({
        provider: testedProvider,
        model: testedModel,
        key,
        proxy,
        opencodePlan: testedPlan,
      })
      if (token !== testToken) return
      status = { kind: 'success', message: 'Connection works.' }
    } catch (error) {
      if (token !== testToken) return
      const diagnostic = buildDiagnosticRecord({
        error,
        provider: testedProvider,
        model: testedModel,
      })
      recordDiagnostic(diagnostic)
      status = { kind: 'error', message: aiErrorMessage(error), diagnostic }
    } finally {
      if (token === testToken) testing = false
    }
  }

  function handleRemove(): void {
    invalidateTest()
    const result = removeStoredKey(providerId)
    key = ''

    status = result.persisted
      ? {
          kind: 'info',
          message: 'Key removed. Sample mode remains available.',
        }
      : {
          kind: 'error',
          message: result.error ?? 'The key could not be removed from this browser.',
        }
  }

  function wait(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  async function swapContent(next: SettingsTab): Promise<void> {
    const token = ++swapToken
    const direction = next === 'data' ? 1 : -1
    const panel = contentEl
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!panel || reduce) {
      visibleTab = next
      await tick()
      if (bodyEl) bodyEl.scrollTop = 0
      return
    }

    panel.style.transition = 'opacity 110ms ease, transform 110ms ease'
    panel.style.opacity = '0'
    panel.style.transform = `translateX(${-direction * 12}px)`
    await wait(110)
    if (token !== swapToken) return

    visibleTab = next
    if (bodyEl) bodyEl.scrollTop = 0
    await tick()
    if (token !== swapToken) return

    const nextPanel = contentEl
    if (!nextPanel) return

    nextPanel.style.transition = 'none'
    nextPanel.style.opacity = '0'
    nextPanel.style.transform = `translateX(${direction * 12}px)`
    void nextPanel.offsetWidth
    nextPanel.style.transition = 'opacity 190ms var(--ease-out), transform 190ms var(--ease-out)'
    nextPanel.style.opacity = '1'
    nextPanel.style.transform = 'translateX(0px)'
  }

  async function setTab(next: SettingsTab, focus = false): Promise<void> {
    if (next === tab) {
      if (!focus) return
      await tick()
      document.getElementById(`settings-tab-${next}`)?.focus()
      return
    }

    tab = next
    void swapContent(next)

    if (!focus) return
    await tick()
    document.getElementById(`settings-tab-${next}`)?.focus()
  }

  function handleTabsKeydown(event: KeyboardEvent): void {
    if (
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowRight' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return
    }

    event.preventDefault()
    const next = event.key === 'ArrowLeft' || event.key === 'Home' ? 'ai' : 'data'
    void setTab(next, true)
  }
</script>

<div class="settings-layer">
  <button
    class="settings-scrim"
    type="button"
    tabindex="-1"
    aria-label="Close settings"
    onclick={closeAiSettings}
  ></button>

  <div
    class="settings-panel"
    bind:this={panelEl}
    role="dialog"
    aria-modal="true"
    aria-labelledby="settings-title"
    data-testid="ai-settings"
  >
    <header class="settings-head">
      <div>
        <p class="panel-label">Settings</p>
        <h2 class="settings-title" id="settings-title">
          {tab === 'ai' ? 'AI breakdowns' : 'Local data'}
        </h2>
      </div>
      <button
        class="icon-btn"
        type="button"
        bind:this={closeEl}
        aria-label="Close settings"
        title="Close settings"
        onclick={closeAiSettings}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </header>

    <div
      class="settings-tabs"
      role="tablist"
      aria-label="Settings sections"
      tabindex="-1"
      onkeydown={handleTabsKeydown}
    >
      <span class="settings-thumb" data-tab={tab} aria-hidden="true"></span>
      <button
        class="settings-tab"
        class:is-active={tab === 'ai'}
        type="button"
        role="tab"
        id="settings-tab-ai"
        aria-selected={tab === 'ai'}
        aria-controls="settings-panel"
        tabindex={tab === 'ai' ? 0 : -1}
        data-testid="settings-tab-ai"
        onclick={() => void setTab('ai')}
      >
        AI
      </button>
      <button
        class="settings-tab"
        class:is-active={tab === 'data'}
        type="button"
        role="tab"
        id="settings-tab-data"
        aria-selected={tab === 'data'}
        aria-controls="settings-panel"
        tabindex={tab === 'data' ? 0 : -1}
        data-testid="settings-tab-data"
        onclick={() => void setTab('data')}
      >
        Data
      </button>
    </div>

    <div
      class="settings-body scroll-region"
      id="settings-panel"
      role="tabpanel"
      tabindex="0"
      aria-labelledby={`settings-tab-${visibleTab}`}
      bind:this={bodyEl}
    >
      <div class="tab-panel" bind:this={contentEl}>
        {#if visibleTab === 'ai'}
          <p class="settings-lede">Optional. Sample and manual mode work without a key.</p>

          <form class="settings-form" id="ai-settings-form" onsubmit={handleSave}>
            <section class="settings-card">
              <h3 class="card-title">Connection</h3>

              <label class="field">
                <span class="field-label">Provider</span>
                <select value={providerId} onchange={selectProvider}>
                  {#each AI_PROVIDERS as option (option.id)}
                    <option value={option.id}>{option.label}</option>
                  {/each}
                </select>
              </label>

              {#if provider.note}
                <p class="provider-note">{provider.note}</p>
              {/if}

              {#if provider.requiresProxy}
                <label class="field">
                  <span class="field-label">Plan</span>
                  <select value={opencodePlan} onchange={selectPlan}>
                    {#each OPENCODE_PLANS as plan (plan.id)}
                      <option value={plan.id}>{plan.label}</option>
                    {/each}
                  </select>
                </label>
                <label class="field">
                  <span class="field-label">Proxy base URL</span>
                  <input
                    type="text"
                    inputmode="url"
                    placeholder={provider.proxyPlaceholder}
                    autocomplete="off"
                    spellcheck="false"
                    bind:value={proxy}
                    oninput={clearStatus}
                  />
                </label>
                <p class="field-help">
                  Leave blank to use Bunkai's built-in local bridge with bun run dev or bun run
                  preview. For a static-hosted copy, run bun run proxy and paste its URL, such as
                  http://127.0.0.1:8787/go/v1 (or /zen/v1). A custom HTTP bridge must allow the
                  Authorization, Content-Type, X-Bunkai-Client-Version, and X-Bunkai-Request-Id
                  headers.
                </p>
              {/if}

              <label class="field">
                <span class="field-label">Model</span>
                <input
                  type="text"
                  placeholder={provider.defaultModel}
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={model}
                  oninput={clearStatus}
                />
              </label>
              <p class="field-help">Default: {provider.defaultModel}</p>
            </section>

            <section class="settings-card">
              <h3 class="card-title">Access</h3>

              <label class="field">
                <span class="field-label">API key</span>
                <input
                  type="password"
                  placeholder={keySaved
                    ? 'Key saved — enter a new key to replace'
                    : provider.keyPlaceholder}
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={key}
                  oninput={clearStatus}
                />
              </label>
              <p class="field-help">
                {keySaved
                  ? 'A key is saved for this provider. It is never shown again.'
                  : 'Stored only in this browser.'}
              </p>

              <a class="key-link" href={provider.keyUrl} target="_blank" rel="noreferrer">
                Get your {provider.label} key ↗
              </a>

              <p class="security-note">
                Browser storage is not a vault. Use a scoped key and do not share this device.
                {#if provider.requiresProxy}
                  Requests go from this browser through your local OpenCode bridge to {provider.label};
                  there is no Bunkai server.
                {:else}
                  Requests go directly from this browser to {provider.label}; there is no Bunkai
                  server.
                {/if}
                AI output can be wrong — verify it before saving.
              </p>
            </section>
          </form>
        {:else}
          <DataPanel />
        {/if}
      </div>
    </div>

    {#if visibleTab === 'ai'}
      <footer class="settings-actions">
        <p
          class="status"
          class:is-empty={!status.message}
          class:is-error={status.kind === 'error'}
          class:is-success={status.kind === 'success'}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {status.message}
        </p>
        {#if status.diagnostic}
          <div class="diagnostic-row">
            <DiagnosticsButton record={status.diagnostic} />
          </div>
        {/if}

        <div class="actions">
          <button class="button button-primary" type="submit" form="ai-settings-form">Save</button>
          <button
            class="button button-secondary"
            type="button"
            disabled={!canTest}
            onclick={handleTest}
          >
            {testing ? 'Testing…' : 'Test connection'}
          </button>
          <button
            class="button button-ghost"
            type="button"
            disabled={!keySaved}
            onclick={handleRemove}
          >
            Remove key
          </button>
        </div>
      </footer>
    {/if}
  </div>
</div>

<style>
  .settings-layer {
    position: fixed;
    inset: 0;
    z-index: 90;
    pointer-events: none;
  }

  .settings-scrim {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    padding: 0;
    border: 0;
    background: color-mix(in srgb, var(--ink) 28%, transparent);
    cursor: pointer;
    pointer-events: auto;
    animation: settings-scrim-in 160ms ease-out;
  }

  .settings-panel {
    position: fixed;
    top: 52px;
    right: 0;
    bottom: 0;
    display: flex;
    width: min(380px, 92vw);
    flex-direction: column;
    border-left: 1px solid var(--line-strong);
    background: var(--surface-2);
    box-shadow: -12px 0 36px color-mix(in srgb, var(--shadow-base) 18%, transparent);
    pointer-events: auto;
    animation: settings-panel-in 200ms var(--ease-out);
  }

  :global(:root[data-theme='dark']) .settings-panel {
    box-shadow: -12px 0 36px color-mix(in srgb, var(--shadow-base) 48%, transparent);
  }

  .settings-head {
    display: flex;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 18px 18px 12px;
  }

  .settings-tabs {
    position: relative;
    display: flex;
    flex: 0 0 auto;
    gap: 2px;
    margin: 0 18px 14px;
    padding: 3px;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: 11px;
  }

  .settings-thumb {
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 3px;
    width: calc(50% - 4px);
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
    box-shadow: 0 1px 3px color-mix(in srgb, var(--accent) 14%, transparent);
    pointer-events: none;
    transition: transform 320ms cubic-bezier(0.3, 1.14, 0.42, 1);
  }

  .settings-thumb[data-tab='data'] {
    transform: translateX(calc(100% + 2px));
  }

  :global(:root[data-theme='dark']) .settings-thumb {
    box-shadow: 0 1px 3px color-mix(in srgb, var(--shadow-base) 35%, transparent);
  }

  .settings-tab {
    position: relative;
    z-index: 1;
    flex: 1 1 0;
    min-height: 36px;
    padding: 0 12px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: var(--muted);
    font-size: 12.5px;
    font-weight: 500;
    transition: color 160ms ease;
  }

  .settings-tab:hover {
    color: var(--ink);
  }

  .settings-tab:focus-visible {
    outline-offset: -2px;
  }

  .settings-tab.is-active {
    border-color: transparent;
    background: transparent;
    color: var(--ink);
    box-shadow: none;
  }

  .settings-title {
    margin-top: 2px;
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 24px;
    font-weight: 500;
    letter-spacing: -0.01em;
    line-height: 1.15;
  }

  .settings-body {
    min-height: 0;
    flex: 1 1 auto;
    overflow-x: hidden;
    padding: 14px 18px 24px;
  }

  .tab-panel {
    min-width: 0;
  }

  .settings-lede {
    max-width: 46ch;
    color: var(--muted);
    font-size: 12.5px;
    line-height: 1.5;
    text-wrap: pretty;
  }

  .settings-form {
    display: flex;
    flex-direction: column;
    gap: 0;
    margin-top: 12px;
  }

  .settings-card {
    padding: 16px;
    border-radius: 12px;
    background: var(--surface);
  }

  .settings-card + .settings-card {
    margin-top: 10px;
  }

  .card-title {
    margin: 0 0 14px;
    color: var(--ink);
    font-size: 13px;
    font-weight: 500;
    line-height: 1.4;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 14px;
  }

  .card-title + .field {
    margin-top: 0;
  }

  .field-label {
    color: var(--muted);
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0;
    line-height: 1.4;
    text-transform: none;
  }

  .field input,
  .field select {
    width: 100%;
    height: 44px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--surface-2);
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 14px;
  }

  .field select {
    cursor: pointer;
  }

  .field input:focus,
  .field select:focus {
    border-color: var(--focus);
    box-shadow: 0 0 0 2px var(--focus-soft);
    outline: none;
  }

  .field input::placeholder {
    color: var(--muted);
  }

  .field-help,
  .provider-note {
    margin-top: 6px;
    color: var(--muted);
    font-size: 11.5px;
    line-height: 1.45;
    text-wrap: pretty;
  }

  .security-note {
    margin-top: 14px;
    padding: 12px 0 0;
    border: 0;
    border-top: 1px dashed var(--line);
    border-radius: 0;
    color: var(--muted);
    font-size: 11.5px;
    line-height: 1.5;
    text-wrap: pretty;
  }

  .key-link {
    display: inline-block;
    margin-top: 12px;
    color: var(--accent);
    font-size: 12px;
    text-decoration: none;
  }

  .key-link:hover {
    text-decoration: underline;
  }

  .settings-actions {
    position: relative;
    flex: 0 0 auto;
    padding: 12px 18px 16px;
    border-top: 1px solid var(--line);
    background: var(--surface-2);
  }

  .settings-actions .actions {
    margin-top: 0;
  }

  .settings-actions .status {
    margin: 0 0 10px;
  }

  .diagnostic-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 10px;
  }

  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 14px;
  }

  .button {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    justify-content: center;
    padding: 0 14px;
    border: 1px solid transparent;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 500;
  }

  .button-primary {
    grid-column: 1 / -1;
    background: var(--accent);
    color: var(--accent-fg);
  }

  .button-primary:hover {
    background: color-mix(in srgb, var(--accent) 88%, var(--ink));
  }

  .button-secondary {
    border-color: var(--line);
    background: var(--surface);
    color: var(--ink);
  }

  .button-secondary:hover:not(:disabled) {
    border-color: var(--line-strong);
  }

  .button-ghost {
    border-color: transparent;
    background: transparent;
    color: var(--muted);
  }

  .button-ghost:hover:not(:disabled) {
    background: var(--surface);
    color: var(--ink);
  }

  .button:disabled {
    cursor: default;
    opacity: 0.42;
  }

  .status {
    margin-top: 10px;
    padding: 12px 14px;
    border: 0;
    border-radius: 10px;
    background: var(--surface);
    color: var(--ink);
    font-size: 12px;
    line-height: 1.45;
    text-wrap: pretty;
  }

  .status.is-success {
    box-shadow: inset 3px 0 0 var(--accent);
  }

  .status.is-error {
    box-shadow: inset 3px 0 0 var(--ink);
  }

  .status.is-empty {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  :global(:root[data-theme='dark']) .settings-panel {
    border-color: var(--line-strong);
  }

  :global(:root[data-theme='dark']) .settings-scrim {
    background: rgba(0, 0, 0, 0.55);
  }

  :global(:root[data-theme='dark']) .field input,
  :global(:root[data-theme='dark']) .field select,
  :global(:root[data-theme='dark']) .button-secondary,
  :global(:root[data-theme='dark']) .status {
    border-color: var(--line-strong);
  }

  @keyframes settings-scrim-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes settings-panel-in {
    from {
      opacity: 0;
      transform: translateX(14px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .settings-thumb,
    .settings-tab {
      transition: none;
    }
  }

  :global(:root[data-layout='phone']) .settings-layer {
    display: block;
  }

  :global(:root[data-layout='phone']) .settings-scrim {
    top: 0;
  }

  :global(:root[data-layout='phone']) .settings-panel {
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    width: auto;
    padding-top: env(safe-area-inset-top);
    padding-bottom: env(safe-area-inset-bottom);
    border-left: 0;
    border-radius: 0;
    box-shadow: none;
    animation: settings-scrim-in 160ms ease-out;
  }

  :global(:root[data-layout='phone']) .settings-head {
    padding: 16px 16px 10px;
  }

  :global(:root[data-layout='phone']) .settings-head .icon-btn {
    width: 44px;
    height: 44px;
  }

  :global(:root[data-layout='phone']) .settings-tabs {
    margin: 0 16px 14px;
  }

  :global(:root[data-layout='phone']) .settings-tab {
    min-height: 44px;
    font-size: 13px;
  }

  :global(:root[data-layout='phone']) .settings-body {
    padding: 14px 16px 24px;
  }

  :global(:root[data-layout='phone']) .settings-actions {
    padding: 12px 16px 16px;
  }

  :global(:root[data-layout='phone']) .button {
    padding: 0 16px;
  }

  @media (max-height: 520px) {
    :global(:root[data-layout='phone']) .settings-actions .actions {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    :global(:root[data-layout='phone']) .settings-actions .button-primary {
      grid-column: auto;
    }
  }

  @media (max-width: 360px) {
    .settings-actions .button {
      padding: 0 10px;
      font-size: 12.5px;
    }
  }
</style>
