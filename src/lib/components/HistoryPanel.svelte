<script lang="ts">
  import { tick } from 'svelte'
  import { appState, goHome, openSession, toggleHistory } from '../stores/app.svelte'
  import { aiState } from '../stores/ai.svelte'
  import { deleteSession, historyState, undoDeletedSession } from '../stores/history.svelte'
  import { showToast } from '../stores/toast.svelte'
  import {
    buildHistoryEntries,
    filterHistoryEntries,
    groupHistoryEntries,
    type HistoryEntry,
  } from '../utils/history'
  import {
    clearLastSessionId,
    prunePinnedIds,
    readPinnedIds,
    writePinnedIds,
  } from '../utils/persistence'

  let { drawer = false }: { drawer?: boolean } = $props()

  let query = $state('')
  let menuSessionId = $state<string | null>(null)
  let menuButton: HTMLButtonElement | undefined = $state()
  let menuPanel: HTMLElement | undefined = $state()
  let menuPosition = $state({ top: 0, left: 0 })
  let pinnedIds = $state<string[]>(readPinnedIds())
  let panelEl: HTMLElement | undefined = $state()
  let searchEl: HTMLInputElement | undefined = $state()
  let wasOpen = false
  let opener: HTMLElement | null = null
  let closeFocus: 'opener' | 'main' | 'paste' = 'opener'

  let dragX = $state(0)
  let dragStartX = 0
  let dragStartY = 0
  let dragging = $state(false)
  let dragDecided = false

  function onDrawerPointerDown(event: PointerEvent): void {
    if (!drawer || event.pointerType === 'mouse') return
    dragStartX = event.clientX
    dragStartY = event.clientY
    dragging = true
    dragDecided = false
  }

  function onDrawerPointerMove(event: PointerEvent): void {
    if (!dragging) return

    const dx = event.clientX - dragStartX
    const dy = event.clientY - dragStartY

    if (!dragDecided) {
      if (Math.abs(dx) < 10) return
      if (Math.abs(dy) > Math.abs(dx)) {
        dragging = false
        return
      }
      dragDecided = true
      try {
        ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
      } catch {
        // Synthetic events in tests have no capturable pointer.
      }
    }

    dragX = Math.min(0, dx)
  }

  function onDrawerPointerUp(): void {
    if (!dragging) return
    dragging = false

    if (dragX < -72) {
      dragX = 0
      toggleHistory()
      return
    }

    dragX = 0
  }

  const entries = $derived(buildHistoryEntries(historyState.sessions))
  const filteredEntries = $derived(filterHistoryEntries(entries, query))
  const pinnedEntries = $derived.by(() => {
    const entriesById = new Map(filteredEntries.map((entry) => [entry.sessionId, entry]))
    return pinnedIds
      .map((id) => entriesById.get(id))
      .filter((entry): entry is HistoryEntry => Boolean(entry))
  })
  const unpinnedGroups = $derived(
    groupHistoryEntries(filteredEntries.filter((entry) => !pinnedIds.includes(entry.sessionId))),
  )
  const activeSessionId = $derived(
    appState.view === 'workspace' ? appState.currentSession.id : null,
  )
  const menuEntry = $derived(entries.find((entry) => entry.id === menuSessionId) ?? null)
  const menuPinned = $derived(menuEntry ? pinnedIds.includes(menuEntry.sessionId) : false)

  function togglePinnedMenu(): void {
    const entry = menuEntry
    if (!entry) return

    const next = pinnedIds.includes(entry.sessionId)
      ? pinnedIds.filter((id) => id !== entry.sessionId)
      : [entry.sessionId, ...pinnedIds]

    pinnedIds = next
    writePinnedIds(next)
    closeMenu()
  }

  function openHistoryItem(entry: HistoryEntry): void {
    closeMenu()
    openSession(entry.session)
    if (drawer) {
      closeFocus = 'main'
      toggleHistory()
    }
  }

  function goHomeFromHistory(): void {
    closeMenu()
    goHome()
    if (drawer) toggleHistory()
  }

  async function startNewBreakdown(): Promise<void> {
    closeMenu()
    query = ''
    clearLastSessionId()
    goHome()

    if (drawer) {
      closeFocus = 'paste'
      toggleHistory()
      return
    }

    await tick()
    document.getElementById('paste-input')?.focus()
  }

  function closeMenu(focus = false): void {
    if (!menuSessionId) return
    menuSessionId = null

    if (focus) {
      void tick().then(() => menuButton?.focus())
    }
  }

  $effect(() => {
    if (aiState.settingsOpen && menuSessionId) closeMenu()
  })

  function positionMenu(): void {
    if (!menuButton) return

    const rect = menuButton.getBoundingClientRect()
    const menuWidth = menuPanel?.offsetWidth ?? 156
    const menuHeight = menuPanel?.offsetHeight ?? 38
    const margin = 8
    const gap = 6

    const left = Math.min(
      Math.max(margin, rect.right - menuWidth),
      window.innerWidth - menuWidth - margin,
    )
    let top = rect.bottom + gap
    if (top + menuHeight > window.innerHeight - margin) {
      top = rect.top - menuHeight - gap
    }

    menuPosition = { top, left }
  }

  async function toggleMenu(event: MouseEvent, entry: HistoryEntry): Promise<void> {
    if (menuSessionId === entry.id) {
      closeMenu(true)
      return
    }

    menuSessionId = entry.id
    menuButton = event.currentTarget as HTMLButtonElement
    await tick()
    positionMenu()
    menuPanel?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
  }

  async function deleteMenuSession(): Promise<void> {
    const sessionId = menuSessionId
    if (!sessionId) return

    menuSessionId = null
    menuButton = undefined
    const result = await deleteSession(sessionId)
    await tick()
    document.querySelector<HTMLElement>('[data-testid="history-list"]')?.focus()
    showToast(
      result.persisted ? 'Query deleted' : 'Query deleted for this tab only',
      'Undo',
      undoDeletedSession,
    )
  }

  function handleWindowPointerDown(event: PointerEvent): void {
    if (!menuSessionId) return
    const target = event.target as Node
    if (menuButton?.contains(target) || menuPanel?.contains(target)) return
    closeMenu()
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !menuSessionId) return
    event.preventDefault()
    closeMenu(true)
  }

  $effect(() => {
    if (!appState.historyOpen && menuSessionId) menuSessionId = null
  })

  $effect(() => {
    if (!historyState.loaded) return

    const live = new Set(historyState.sessions.map((session) => session.id))
    const next = prunePinnedIds(pinnedIds, live)
    if (next.length === pinnedIds.length) return

    pinnedIds = next
    writePinnedIds(next)
  })

  function getFocusable(root: HTMLElement): HTMLElement[] {
    return Array.from(
      root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0)
  }

  $effect(() => {
    const open = drawer && appState.historyOpen
    if (open === wasOpen) return
    wasOpen = open

    if (open) {
      const active = document.activeElement
      opener =
        active instanceof HTMLElement && active.getAttribute('aria-controls') === 'history-panel'
          ? active
          : document.querySelector<HTMLElement>('[aria-controls="history-panel"]')
      closeFocus = 'opener'
      void tick().then(() => searchEl?.focus())
      return
    }

    const target = closeFocus
    closeFocus = 'opener'
    void tick().then(() => {
      if (target === 'main') {
        document.getElementById('main-content')?.focus()
        return
      }

      if (target === 'paste') {
        document.getElementById('paste-input')?.focus()
        return
      }

      opener?.focus()
    })
  })

  $effect(() => {
    if (!drawer || !appState.historyOpen) return

    function handleTab(event: KeyboardEvent): void {
      if (event.key !== 'Tab') return

      const panel = panelEl
      if (!panel) return

      const items = getFocusable(panel)
      if (items.length === 0) return

      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement

      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleTab)
    return () => document.removeEventListener('keydown', handleTab)
  })

  $effect(() => {
    if (!drawer || !appState.historyOpen) return

    function handleEscape(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return

      event.preventDefault()
      event.stopPropagation()

      if (menuSessionId) {
        closeMenu(true)
        return
      }

      toggleHistory()
    }

    window.addEventListener('keydown', handleEscape, true)
    return () => window.removeEventListener('keydown', handleEscape, true)
  })
</script>

<svelte:window
  onpointerdown={handleWindowPointerDown}
  onkeydown={handleWindowKeydown}
  onresize={() => closeMenu()}
/>

<aside
  class="history"
  id="history-panel"
  data-testid="history-panel"
  data-open={appState.historyOpen}
  data-mode={drawer ? 'drawer' : 'rail'}
  data-dragging={dragging}
  style:--drag-x="{dragX}px"
  aria-label="History"
  role={drawer ? 'dialog' : undefined}
  aria-modal={drawer && appState.historyOpen ? 'true' : undefined}
  aria-hidden={drawer && !appState.historyOpen ? 'true' : undefined}
  bind:this={panelEl}
  onpointerdown={onDrawerPointerDown}
  onpointermove={onDrawerPointerMove}
  onpointerup={onDrawerPointerUp}
  onpointercancel={onDrawerPointerUp}
>
  {#if appState.historyOpen}
    <div class="history-inner">
      <header class="history-head">
        <div class="history-title-row">
          <button
            class="history-brand"
            type="button"
            aria-label="文 Bunkai home"
            title="Bunkai home"
            onclick={goHomeFromHistory}
          >
            <span class="brand-mark" aria-hidden="true">文</span>
          </button>
          <span class="history-wordmark">Bunkai</span>
          <button
            class="icon-btn"
            type="button"
            aria-label="Collapse history"
            title="Collapse history"
            onclick={toggleHistory}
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

        <div class="search">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4-4" />
          </svg>
          <input
            type="text"
            placeholder="Search sessions…"
            aria-label="Search sessions"
            bind:value={query}
            bind:this={searchEl}
            oninput={() => closeMenu()}
          />
        </div>

        <button
          class="new-breakdown"
          type="button"
          aria-label="Start a new breakdown"
          onclick={startNewBreakdown}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          New breakdown
        </button>
      </header>

      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="history-scroll scroll-region"
        role="region"
        tabindex="0"
        aria-label="History sessions"
        data-testid="history-list"
        onscroll={() => closeMenu()}
      >
        {#snippet historyItem(entry: HistoryEntry)}
          <div class="history-item" class:is-active={activeSessionId === entry.sessionId}>
            <button
              class="history-open"
              class:is-active={activeSessionId === entry.sessionId}
              type="button"
              aria-current={activeSessionId === entry.sessionId ? 'true' : undefined}
              data-history-id={entry.id}
              onclick={() => openHistoryItem(entry)}
            >
              <span class="history-preview" lang="ja">{entry.preview}</span>
              <span class="history-meta">
                <span class="history-time">{entry.time}</span>
                <span class="history-count"
                  >{entry.count} {entry.count === 1 ? 'chunk' : 'chunks'}</span
                >
              </span>
            </button>

            <button
              class="history-menu-trigger"
              type="button"
              aria-label={`Query options for ${entry.preview}`}
              aria-haspopup="menu"
              aria-expanded={menuSessionId === entry.id}
              title="Query options"
              data-history-menu={entry.id}
              onclick={(event) => void toggleMenu(event, entry)}
            >
              <span class="history-strip" aria-hidden="true">
                {#each entry.colors as color, index (index)}
                  <i class="c{color}"></i>
                {/each}
              </span>
            </button>
          </div>
        {/snippet}

        {#if historyState.storageWarning}
          <p class="history-warning" role="status">{historyState.storageWarning}</p>
        {/if}

        {#if !historyState.loaded}
          <p class="history-empty">Loading sessions…</p>
        {:else if filteredEntries.length === 0}
          <p class="history-empty">
            {entries.length === 0 ? 'No saved sessions yet.' : 'No matching sessions.'}
          </p>
        {:else}
          {#if pinnedEntries.length > 0}
            <p class="history-group">Pinned</p>
            {#each pinnedEntries as entry (entry.id)}
              {@render historyItem(entry)}
            {/each}
          {/if}

          {#each unpinnedGroups as group (group.group)}
            <p class="history-group">{group.group}</p>
            {#each group.items as entry (entry.id)}
              {@render historyItem(entry)}
            {/each}
          {/each}
        {/if}
      </div>
    </div>
  {:else}
    <div class="history-rail">
      <button
        class="icon-btn"
        type="button"
        aria-label="Expand history"
        title="Expand history"
        onclick={toggleHistory}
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
      <span class="rail-label">History</span>
    </div>
  {/if}
</aside>

{#if appState.historyOpen && menuSessionId}
  <div
    class="history-menu"
    role="menu"
    aria-label="Query options"
    data-testid="history-menu"
    bind:this={menuPanel}
    style:top={`${menuPosition.top}px`}
    style:left={`${menuPosition.left}px`}
  >
    <button class="history-menu-item" type="button" role="menuitem" onclick={togglePinnedMenu}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M9 4h6M10 4l-1 6-2 2v2h10v-2l-2-2-1-6M12 14v6" />
      </svg>
      {menuPinned ? 'Unpin' : 'Pin to top'}
    </button>
    <button class="history-menu-item" type="button" role="menuitem" onclick={deleteMenuSession}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6" />
      </svg>
      Delete query
    </button>
  </div>
{/if}

<style>
  .history {
    display: flex;
    min-width: 0;
    flex-direction: column;
    overflow: hidden;
    border-right: 1px solid var(--line);
    background: var(--surface-2);
    box-shadow: var(--shadow-panel);
  }

  .history-inner {
    display: flex;
    min-height: 0;
    flex: 1 1 auto;
    flex-direction: column;
  }

  .history-head {
    flex: 0 0 auto;
    padding: 14px 14px 10px;
  }

  .history-title-row {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
  }

  .history-title-row .icon-btn {
    margin-left: auto;
  }

  .history-brand {
    display: inline-flex;
    flex: 0 0 auto;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .history-wordmark {
    color: var(--ink);
    font-family: var(--font-reading);
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  .search {
    display: flex;
    height: 32px;
    align-items: center;
    gap: 8px;
    margin-top: 22px;
    padding: 0 10px;
    border: 1px solid var(--control-line);
    border-radius: var(--r-btn);
    background: var(--bg);
    color: var(--muted);
  }

  .search:focus-within {
    border-color: var(--focus);
    box-shadow: 0 0 0 2px var(--focus-soft);
  }

  .search svg {
    width: 14px;
    height: 14px;
    flex: 0 0 auto;
  }

  .search input {
    width: 100%;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 13px;
  }

  .search input:focus {
    outline: none;
  }

  .search input::placeholder {
    color: var(--muted);
  }

  .new-breakdown {
    display: flex;
    width: 100%;
    min-height: 40px;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    margin-top: 14px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
    color: var(--ink);
    font-size: 13px;
    font-weight: 500;
    transition:
      background 0.15s ease,
      border-color 0.15s ease,
      color 0.15s ease;
  }

  .new-breakdown:hover {
    border-color: var(--focus);
    background: var(--surface-2);
    color: var(--ink);
  }

  .new-breakdown:focus-visible {
    border-color: var(--focus);
    box-shadow: 0 0 0 2px var(--focus-soft);
    outline: none;
  }

  .new-breakdown svg {
    width: 14px;
    height: 14px;
  }

  .history-scroll {
    min-height: 0;
    flex: 1 1 auto;
    padding: 4px 10px 12px;
  }

  .history-group {
    padding: 12px 4px 6px;
    color: var(--muted);
    font-size: var(--fs-data);
    font-weight: 500;
    letter-spacing: 0.04em;
    line-height: var(--lh-data);
  }

  .history-item {
    position: relative;
    width: 100%;
    margin-bottom: 6px;
    border: 1px solid transparent;
    border-radius: var(--r-hl);
    transition: background 0.15s ease;
  }

  .history-item:hover {
    background: var(--surface-2);
  }

  :global([data-theme='dark']) .history-item:hover {
    background: color-mix(in srgb, var(--surface-2) 88%, var(--ink));
  }

  .history-item.is-active {
    background: var(--accent-soft);
  }

  .history-open {
    display: flex;
    width: 100%;
    flex-direction: column;
    gap: 8px;
    padding: 10px 42px 10px 12px;
    border: 0;
    background: transparent;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .history-open:focus-visible {
    border-radius: var(--r-hl);
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  .history-preview {
    display: -webkit-box;
    overflow: hidden;
    color: var(--ink);
    font-family: var(--font-jp);
    font-size: 14px;
    line-height: 1.55;
    overflow-wrap: anywhere;
    word-break: keep-all;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .history-meta {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .history-time,
  .history-count {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: var(--fs-data);
    line-height: var(--lh-data);
  }

  .history-menu-trigger {
    position: absolute;
    right: 8px;
    bottom: 8px;
    display: inline-flex;
    width: 30px;
    height: 24px;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 1px solid transparent;
    border-radius: var(--r-btn);
    background: transparent;
    cursor: pointer;
    transition:
      background 0.15s ease,
      border-color 0.15s ease;
  }

  .history-menu-trigger:hover {
    border-color: var(--line);
    background: var(--surface);
  }

  .history-menu-trigger[aria-expanded='true'] {
    border-color: var(--line-strong);
    background: var(--surface);
  }

  .history-menu-trigger:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }

  .history-strip {
    display: flex;
    gap: 2px;
  }

  .history-strip i {
    width: 6px;
    height: 6px;
    border-radius: 2px;
    background: var(--cc);
  }

  .history-menu {
    position: fixed;
    z-index: 80;
    width: 156px;
    padding: 4px;
    border: 1px solid var(--line-strong);
    border-radius: var(--r-note);
    background: var(--surface-2);
    box-shadow: var(--shadow-raised);
  }

  :global(:root[data-theme='dark']) .history-menu {
    box-shadow: var(--shadow-overlay);
  }

  .history-menu-item {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: var(--r-btn);
    color: var(--ink);
    font-size: 13px;
    text-align: left;
  }

  .history-menu-item:hover {
    background: var(--surface);
  }

  .history-menu-item:focus-visible {
    background: var(--surface);
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  .history-menu-item svg {
    width: 14px;
    height: 14px;
    flex: 0 0 auto;
    color: var(--muted);
  }

  .history-empty {
    padding: 12px 4px;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.4;
  }

  .history-warning {
    margin: 4px 4px 10px;
    padding: 8px 10px;
    border: 1px solid var(--line);
    border-radius: var(--r-note);
    background: var(--surface);
    color: var(--muted);
    font-size: 12px;
    line-height: 1.4;
  }

  .history-rail {
    display: flex;
    height: 100%;
    flex: 1 1 auto;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding-top: 12px;
  }

  .rail-label {
    color: var(--muted);
    font-size: var(--fs-data);
    letter-spacing: 0.14em;
    text-orientation: mixed;
    text-transform: uppercase;
    writing-mode: vertical-rl;
  }
  .history[data-mode='drawer'] {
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
    touch-action: pan-y;
  }

  .history[data-mode='drawer'][data-open='true'] {
    transform: translateX(var(--drag-x, 0px));
    visibility: visible;
    transition:
      transform 220ms var(--ease-out),
      visibility 0s;
    pointer-events: auto;
  }

  .history[data-mode='drawer'][data-dragging='true'] {
    transition: none;
  }

  .history[data-mode='drawer'] .history-title-row .icon-btn {
    display: none;
  }

  .history[data-mode='drawer'] .history-brand {
    width: 44px;
    height: 44px;
    align-items: center;
    justify-content: center;
  }

  .history[data-mode='drawer'] .new-breakdown {
    min-height: 44px;
  }

  .history[data-mode='drawer'] .search {
    height: 44px;
  }

  .history[data-mode='drawer'] .search input {
    height: 40px;
  }

  .history[data-mode='drawer'] .history-menu-trigger {
    right: 6px;
    bottom: 6px;
    width: 36px;
    height: 36px;
  }

  .history[data-mode='drawer'] .history-open {
    padding-right: 48px;
  }

  .history[data-mode='drawer'] .history-menu-item {
    min-height: 36px;
    font-size: 12.5px;
  }

  .history[data-mode='drawer'] .history-head {
    padding-top: calc(14px + env(safe-area-inset-top));
  }
</style>
