<script lang="ts">
  import { tick } from 'svelte'
  import { referencesForChunk } from '../data/references'
  import type { NoteSurface } from '../layout'
  import { appState, closeNote, openNote, selectChunk } from '../stores/app.svelte'
  import { aiState } from '../stores/ai.svelte'
  import { lookupForChunk } from '../tatoeba/lookup'
  import { animateScrim, animateSidebarPanel, animateSidebarRail } from '../utils/motion'
  import ConstructionTrace from './ConstructionTrace.svelte'
  import GrammarNote from './GrammarNote.svelte'
  import TatoebaExamples from './TatoebaExamples.svelte'

  let { noteSurface = 'column' }: { noteSurface?: NoteSurface } = $props()
  const isDialog = $derived(noteSurface === 'dialog')
  const isSheet = $derived(noteSurface === 'sheet')
  const isOverlay = $derived(noteSurface !== 'column')
  let sheetExpanded = $state(false)
  const isFullSheet = $derived(isSheet && sheetExpanded && appState.noteOpen)
  const modal = $derived((isDialog || isFullSheet) && appState.noteOpen)
  let panelEl: HTMLElement | undefined = $state()
  let bodyEl: HTMLElement | undefined = $state()
  let gripEl: HTMLButtonElement | undefined = $state()
  let returnFocus: HTMLElement | null = null
  let drawerWasOpen = false
  let dragActive = false
  let dragStartY = 0
  let dragStartHeight = 0
  let dragMoved = false
  let springTimer: number | undefined

  const session = $derived(appState.currentSession)
  const selectedChunk = $derived(
    session.chunks.find((chunk) => chunk.n === appState.selectedChunk) ?? session.chunks[0],
  )
  const references = $derived(referencesForChunk(selectedChunk))
  const aiExamples = $derived(
    selectedChunk.examples.filter((example) => (example.source ?? 'ai') === 'ai'),
  )
  const tatoebaLookup = $derived(lookupForChunk(selectedChunk))
  const showExamples = $derived(aiExamples.length > 0 || Boolean(tatoebaLookup.query))
  const isFirst = $derived(selectedChunk.n === 1)
  const isLast = $derived(selectedChunk.n === session.chunks.length)

  $effect(() => {
    const sessionId = appState.currentSession.id
    const selected = appState.selectedChunk
    if (sessionId && selected > 0 && bodyEl) bodyEl.scrollTop = 0
  })

  $effect(() => {
    const open = isOverlay && appState.noteOpen
    if (open === drawerWasOpen) return
    drawerWasOpen = open

    if (open) {
      const active = document.activeElement
      returnFocus =
        active instanceof HTMLElement &&
        (active.matches('[data-chunk]') || Boolean(active.closest('[data-testid="sidebar-rail"]')))
          ? active
          : document.querySelector<HTMLElement>('[data-chunk][aria-pressed="true"]')
      return
    }

    const target = returnFocus
    returnFocus = null
    if (target?.isConnected) target.focus()
  })

  $effect(() => {
    if (!appState.noteOpen || !isSheet) sheetExpanded = false
  })

  $effect(() => {
    if (!modal) return

    const panel = panelEl
    if (!panel) return
    const root: HTMLElement = panel

    const focusFirst = () => {
      if (isFullSheet) {
        panel.focus()
        return
      }
      getFocusable(root)[0]?.focus()
    }
    focusFirst()

    function handleTab(event: KeyboardEvent): void {
      if (event.key !== 'Tab' || aiState.settingsOpen) return

      const items = getFocusable(root)
      if (items.length === 0) return

      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement

      if (event.shiftKey) {
        if (active === first || active === root || !root.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || active === root || !root.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleTab)
    return () => document.removeEventListener('keydown', handleTab)
  })

  $effect(() => {
    if (!isFullSheet) return

    function handleEscape(event: KeyboardEvent): void {
      if (event.key !== 'Escape' || event.defaultPrevented || aiState.settingsOpen) return
      event.preventDefault()
      void collapseSheet()
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  })

  async function collapseSheet(): Promise<void> {
    sheetExpanded = false
    await tick()
    gripEl?.focus()
  }

  function toggleSheet(): void {
    if (dragMoved) {
      dragMoved = false
      return
    }

    if (sheetExpanded) {
      void collapseSheet()
      return
    }
    sheetExpanded = true
  }

  function clearSpring(): void {
    if (springTimer === undefined) return
    window.clearTimeout(springTimer)
    springTimer = undefined
  }

  function clearDragStyles(): void {
    const panel = panelEl
    if (!panel) return
    panel.style.transition = ''
    panel.style.height = ''
    panel.style.maxHeight = ''
  }

  /** The height the current sheet state wants, with the drag styles lifted. */
  function naturalHeight(): number | null {
    const panel = panelEl
    if (!panel) return null

    const height = panel.style.height
    const maxHeight = panel.style.maxHeight
    panel.style.height = ''
    panel.style.maxHeight = ''
    const value = panel.getBoundingClientRect().height
    panel.style.height = height
    panel.style.maxHeight = maxHeight
    return value
  }

  function rubberBand(distance: number, limit: number): number {
    return limit * (1 - Math.exp(-distance / limit))
  }

  function springHeightTo(target: number): void {
    const panel = panelEl
    if (!panel) return

    clearSpring()
    const current = panel.getBoundingClientRect().height
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduce || Math.abs(current - target) < 1) {
      panel.style.height = `${target}px`
      clearDragStyles()
      return
    }

    panel.style.transition = 'height 380ms cubic-bezier(0.22, 1.36, 0.36, 1)'
    panel.style.height = `${target}px`

    springTimer = window.setTimeout(() => {
      springTimer = undefined
      clearDragStyles()
    }, 400)
  }

  function onGripPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return

    const panel = panelEl
    if (!panel) return

    clearSpring()
    panel.style.transition = ''

    dragStartY = event.clientY
    dragStartHeight = panel.getBoundingClientRect().height
    dragMoved = false
    dragActive = true

    try {
      ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    } catch {
      // Synthetic events in tests have no capturable pointer.
    }

    panel.style.height = `${dragStartHeight}px`
    panel.style.maxHeight = 'none'
  }

  function onGripPointerMove(event: PointerEvent): void {
    if (!dragActive) return

    const panel = panelEl
    if (!panel) return

    const dy = event.clientY - dragStartY
    if (Math.abs(dy) > 6) dragMoved = true

    const viewport = window.innerHeight
    const min = 64
    const raw = dragStartHeight - dy
    let next = raw

    if (raw > viewport) {
      next = viewport + rubberBand(raw - viewport, 64)
    } else if (raw < min) {
      next = min - rubberBand(min - raw, 48)
    }

    panel.style.height = `${next}px`
  }

  async function onGripPointerUp(): Promise<void> {
    if (!dragActive) return
    dragActive = false

    const panel = panelEl
    if (!panel) return

    const height = panel.getBoundingClientRect().height
    const viewport = window.innerHeight
    const fullEnough = height >= viewport * 0.72

    if (sheetExpanded) {
      if (fullEnough) {
        springHeightTo(naturalHeight() ?? viewport)
        return
      }

      sheetExpanded = false
      await tick()
      springHeightTo(naturalHeight() ?? viewport * 0.55)
      gripEl?.focus()
      return
    }

    if (fullEnough) {
      sheetExpanded = true
      await tick()
      springHeightTo(naturalHeight() ?? viewport)
      return
    }

    if (dragMoved && height < dragStartHeight - 72) {
      closeNote()
      await tick()
      springTimer = window.setTimeout(() => {
        springTimer = undefined
        clearDragStyles()
      }, 260)
      return
    }

    springHeightTo(naturalHeight() ?? dragStartHeight)
  }

  function onGripPointerCancel(): void {
    if (!dragActive) return
    dragActive = false
    springHeightTo(naturalHeight() ?? dragStartHeight)
  }

  function getFocusable(root: HTMLElement): HTMLElement[] {
    return Array.from(
      root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0)
  }

  function pad(n: number): string {
    return String(n).padStart(2, '0')
  }
</script>

<aside
  class="sidebar"
  data-testid="breakdown-sidebar"
  aria-label="Chunk breakdown"
  data-open={appState.noteOpen ? 'true' : 'false'}
  data-surface={noteSurface}
>
  {#if isDialog || isFullSheet}
    <button
      class="drawer-scrim"
      type="button"
      tabindex="-1"
      aria-label="Close breakdown"
      aria-hidden={appState.noteOpen ? undefined : 'true'}
      inert={!appState.noteOpen}
      data-testid="drawer-scrim"
      data-surface={noteSurface}
      use:animateScrim={appState.noteOpen}
      onclick={closeNote}
    ></button>
  {/if}

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    class="sidebar-panel"
    data-testid="sidebar-panel"
    data-surface={noteSurface}
    data-expanded={isFullSheet ? 'true' : 'false'}
    bind:this={panelEl}
    use:animateSidebarPanel={{ open: appState.noteOpen, mode: noteSurface }}
    role={modal ? 'dialog' : isSheet ? 'region' : undefined}
    aria-modal={modal ? 'true' : undefined}
    aria-hidden={appState.noteOpen ? undefined : 'true'}
    inert={!appState.noteOpen}
    aria-label="Chunk breakdown"
    tabindex={isFullSheet ? -1 : undefined}
  >
    {#if isSheet}
      <button
        class="sheet-grip"
        type="button"
        aria-label={sheetExpanded ? 'Collapse breakdown' : 'Expand breakdown'}
        aria-expanded={sheetExpanded}
        title={sheetExpanded ? 'Drag down or tap to collapse' : 'Drag up or tap to expand'}
        bind:this={gripEl}
        onclick={toggleSheet}
        onpointerdown={onGripPointerDown}
        onpointermove={onGripPointerMove}
        onpointerup={onGripPointerUp}
        onpointercancel={onGripPointerCancel}
      >
        <span class="grip-pill" aria-hidden="true"></span>
      </button>
    {/if}

    <header class="sidebar-head">
      <div class="kicker">
        <span class="swatch c{selectedChunk.color}" aria-hidden="true"></span>
        <h2 class="panel-label" id="chunk-breakdown-title">
          Chunk {pad(selectedChunk.n)}
        </h2>
        <button
          class="icon-btn close-btn"
          type="button"
          aria-label="Collapse note"
          title="Collapse note (Esc)"
          onclick={closeNote}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      </div>

      <p class="sidebar-jp" lang="ja">{selectedChunk.jp}</p>
      {#if selectedChunk.kana}
        <p class="sidebar-kana" lang="ja">{selectedChunk.kana}</p>
      {/if}
      {#if selectedChunk.gloss}
        <p class="sidebar-gloss">{selectedChunk.gloss}</p>
      {/if}
    </header>

    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      class="sidebar-body scroll-region"
      role="region"
      tabindex="0"
      aria-label="Breakdown details"
      data-testid="sidebar-body"
      bind:this={bodyEl}
    >
      <div class="field">
        <p class="field-label">Role</p>
        <p class="field-value">{selectedChunk.role || '—'}</p>
      </div>

      {#if selectedChunk.construction.length > 0}
        <section class="bd-section">
          <h3 class="sec-label">Construction</h3>
          <ConstructionTrace steps={selectedChunk.construction} color={selectedChunk.color} />
        </section>
      {/if}

      {#if showExamples}
        <section class="bd-section">
          <h3 class="sec-label">Examples</h3>
          <TatoebaExamples
            lookup={tatoebaLookup}
            fallbackExamples={aiExamples}
            sessionSentence={session.sentence}
            active={appState.noteOpen}
          />
        </section>
      {/if}

      {#if selectedChunk.note}
        <section class="bd-section">
          <h3 class="sec-label">Grammar note</h3>
          <GrammarNote note={selectedChunk.note} />
        </section>
      {/if}

      {#if references.length > 0}
        <section class="bd-section" data-testid="chunk-references">
          <h3 class="sec-label">Guides</h3>
          <ul class="ref-list">
            {#each references as reference (reference.source + reference.label)}
              <li class="ref-item">
                {#if reference.url}
                  <a class="ref-link" href={reference.url} target="_blank" rel="noreferrer">
                    {reference.source}, {reference.label}
                  </a>
                {:else}
                  <span class="ref-link">{reference.source}, {reference.label}</span>
                {/if}
                <span class="ref-detail">{reference.detail}</span>
              </li>
            {/each}
          </ul>
          {#if references.some((reference) => reference.source === 'Cure Dolly')}
            <p class="ref-archive">
              <a href="https://github.com/Kellenok/cure-script" target="_blank" rel="noreferrer">
                Cure Dolly transcript archive (GitHub)
              </a>
            </p>
          {/if}
        </section>
      {/if}
    </div>

    <footer class="sidebar-foot">
      <div class="pager">
        <button
          class="pager-btn"
          type="button"
          aria-label="Previous chunk"
          disabled={isFirst}
          onclick={() => selectChunk(selectedChunk.n - 1)}
        >
          Previous
        </button>
        <span class="pager-count" data-testid="sidebar-pager">
          {pad(selectedChunk.n)} / {pad(session.chunks.length)}
        </span>
        <button
          class="pager-btn"
          type="button"
          aria-label="Next chunk"
          disabled={isLast}
          onclick={() => selectChunk(selectedChunk.n + 1)}
        >
          Next
        </button>
      </div>
    </footer>
  </div>

  <div
    class="sidebar-rail"
    data-testid="sidebar-rail"
    use:animateSidebarRail={appState.noteOpen}
    aria-hidden={appState.noteOpen ? 'true' : undefined}
    inert={appState.noteOpen}
  >
    <span class="rail-chunk c{selectedChunk.color}">{pad(selectedChunk.n)}</span>
    <button
      class="icon-btn"
      type="button"
      aria-label="Expand breakdown"
      title="Expand breakdown"
      onclick={openNote}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M15 6l-6 6 6 6" />
      </svg>
    </button>
  </div>
</aside>

<style>
  .sidebar {
    min-width: 0;
    height: 100%;
  }

  .sidebar-panel {
    display: flex;
    height: 100%;
    min-height: 0;
    flex-direction: column;
    border-left: 1px solid var(--line);
    background: var(--surface-2);
    box-shadow: var(--shadow-panel);
  }

  .sidebar-head {
    flex: 0 0 auto;
    padding: 16px 18px 12px;
    border-bottom: 1px solid var(--line);
    background: var(--surface-2);
  }

  .kicker {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }

  .swatch {
    width: 10px;
    height: 10px;
    border-radius: 3px;
    background: var(--cc, var(--line));
  }

  .close-btn {
    width: 30px;
    height: 30px;
    margin-left: auto;
  }

  .sidebar-jp {
    overflow-wrap: anywhere;
    color: var(--ink);
    font-family: var(--font-jp);
    font-size: 18px;
    line-height: 1.5;
  }

  .sidebar-kana {
    overflow-wrap: anywhere;
    color: var(--kana-ink);
    font-family: var(--font-jp);
    font-size: var(--fs-kana);
    line-height: var(--lh-kana);
  }

  .sidebar-gloss {
    margin-top: 8px;
    color: var(--muted);
    font-family: var(--font-reading);
    font-size: 16px;
    font-style: italic;
    line-height: 1.4;
    text-wrap: pretty;
  }

  .sidebar-body {
    min-height: 0;
    flex: 1 1 auto;
    padding: 16px 18px;
  }

  .field-label {
    margin-bottom: 4px;
    color: var(--muted);
    font-size: var(--fs-label);
    letter-spacing: 0.06em;
    line-height: var(--lh-label);
    text-transform: uppercase;
  }

  .field-value {
    color: var(--ink);
    font-size: 14px;
    line-height: 1.5;
  }

  .bd-section {
    margin-top: 26px;
    padding-top: 22px;
    border-top: 1px solid var(--line);
  }

  .ref-list {
    display: flex;
    flex-direction: column;
    gap: 9px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ref-item {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-top: 9px;
    border-top: 1px dashed var(--line);
  }

  .ref-item:first-child {
    padding-top: 0;
    border-top: 0;
  }

  .ref-link {
    color: var(--accent);
    font-size: 12px;
    line-height: 1.4;
    overflow-wrap: anywhere;
    text-decoration: none;
  }

  a.ref-link:hover {
    text-decoration: underline;
  }

  .ref-detail {
    color: var(--muted);
    font-size: 11px;
    line-height: 1.35;
    text-wrap: pretty;
  }

  .ref-archive {
    margin-top: 10px;
    padding-top: 9px;
    border-top: 1px dashed var(--line);
    font-size: 11px;
    line-height: 1.4;
  }

  .ref-archive a {
    color: var(--accent);
    text-decoration: none;
  }

  .ref-archive a:hover {
    text-decoration: underline;
  }

  .sidebar-foot {
    flex: 0 0 auto;
    padding: 12px 18px;
    border-top: 1px solid var(--line);
    background: var(--surface-2);
  }

  .pager {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .pager-btn {
    display: inline-flex;
    min-height: 30px;
    align-items: center;
    gap: 4px;
    padding: 0 8px;
    border-radius: var(--r-btn);
    color: var(--muted);
    font-size: 12px;
  }

  .pager-btn:hover:not(:disabled) {
    background: var(--surface-2);
    color: var(--ink);
  }

  .pager-btn:disabled {
    background: transparent;
    color: var(--muted);
    cursor: default;
    opacity: 0.4;
  }

  .pager-count {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: var(--fs-data);
    line-height: var(--lh-data);
  }

  .sidebar-rail {
    display: flex;
    height: 100%;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding-top: 14px;
    border-left: 1px solid var(--line);
    background: var(--surface-2);
    box-shadow: var(--shadow-panel);
  }

  .rail-chunk {
    display: grid;
    width: 26px;
    height: 26px;
    place-items: center;
    border: 1px solid var(--cc);
    border-radius: var(--r-btn);
    background: color-mix(in srgb, var(--cc) var(--tint-pct), transparent);
    color: var(--ink);
    font-family: var(--font-data);
    font-size: var(--fs-data);
  }

  .drawer-scrim {
    position: fixed;
    top: 52px;
    right: 0;
    bottom: 0;
    left: var(--history-w, 240px);
    z-index: 21;
    padding: 0;
    border: 0;
    background: color-mix(in srgb, var(--ink) 22%, transparent);
    cursor: pointer;
  }

  .sheet-grip {
    display: none;
  }

  :global(:root[data-theme='dark']) .drawer-scrim {
    background: rgba(0, 0, 0, 0.52);
  }

  .sidebar-panel[data-surface='dialog'] {
    position: fixed;
    top: 52px;
    right: 0;
    bottom: 0;
    z-index: 22;
    width: min(340px, 90vw);
    height: auto;
    border-radius: var(--r-sheet) 0 0 var(--r-sheet);
    box-shadow: -12px 0 36px color-mix(in srgb, var(--shadow-base) 18%, transparent);
  }

  :global(:root[data-theme='dark']) .sidebar-panel[data-surface='dialog'] {
    box-shadow: -12px 0 36px color-mix(in srgb, var(--shadow-base) 48%, transparent);
  }

  .sidebar[data-surface='column'] {
    position: relative;
    overflow: hidden;
  }

  .sidebar[data-surface='column'] .sidebar-panel {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 1;
    width: var(--sidebar-open-w, 300px);
    height: auto;
  }

  .sidebar[data-surface='column'] .sidebar-rail {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 0;
    width: 44px;
    height: auto;
  }
  .sidebar[data-surface='sheet'] {
    display: contents;
  }

  .sidebar[data-surface='sheet'] .sidebar-rail {
    display: none;
  }

  .sidebar[data-surface='sheet'] .sidebar-panel {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 25;
    width: auto;
    max-height: 55dvh;
    height: auto;
    border-top: 1px solid var(--line);
    border-left: 0;
    border-radius: var(--r-sheet) var(--r-sheet) 0 0;
    box-shadow: 0 -12px 36px color-mix(in srgb, var(--shadow-base) 20%, transparent);
    padding-bottom: env(safe-area-inset-bottom);
  }

  .sidebar[data-surface='sheet'] .sidebar-panel[data-expanded='true'] {
    max-height: none;
    height: 100dvh;
    padding-top: env(safe-area-inset-top);
    border: 0;
    border-radius: 0;
  }

  .sidebar[data-surface='sheet'] .sheet-grip {
    display: flex;
    width: 100%;
    height: 44px;
    flex: 0 0 auto;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: grab;
    touch-action: none;
    user-select: none;
  }

  .sidebar[data-surface='sheet'] .sheet-grip:active {
    cursor: grabbing;
  }

  .sidebar[data-surface='sheet'] .sheet-grip:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -4px;
  }

  .sidebar[data-surface='sheet'] .grip-pill {
    width: 36px;
    height: 3px;
    border-radius: 2px;
    background: var(--line-strong);
  }

  .sidebar[data-surface='sheet'] .drawer-scrim {
    inset: 0;
    z-index: 24;
  }

  .sidebar[data-surface='sheet'] .sidebar-panel .sidebar-head {
    padding-top: 4px;
  }

  .sidebar[data-surface='sheet'] .sidebar-panel .close-btn {
    display: none;
  }

  .sidebar[data-surface='sheet'] .pager-btn {
    min-height: 36px;
    padding: 0 10px;
    font-size: 12.5px;
  }

  :global(:root[data-theme='dark']) .sidebar[data-surface='sheet'] .sidebar-panel {
    box-shadow: 0 -12px 36px color-mix(in srgb, var(--shadow-base) 48%, transparent);
  }
  @media (max-height: 520px) {
    .sidebar[data-surface='sheet'] .sidebar-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      column-gap: 12px;
      row-gap: 2px;
      padding: 4px 18px 8px;
    }

    .sidebar[data-surface='sheet'] .sidebar-head .kicker {
      margin-bottom: 0;
    }

    .sidebar[data-surface='sheet'] .sidebar-jp {
      font-size: 16px;
      line-height: 1.35;
    }

    .sidebar[data-surface='sheet'] .sidebar-kana {
      display: none;
    }

    .sidebar[data-surface='sheet'] .sidebar-gloss {
      overflow: hidden;
      max-width: 100%;
      margin-top: 0;
      font-size: 13px;
      line-height: 1.35;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .sidebar[data-surface='sheet'] .sidebar-body {
      padding-top: 10px;
    }
  }
</style>
