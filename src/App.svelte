<script lang="ts">
  import { onMount } from 'svelte'
  import AiSettingsDrawer from './lib/components/AiSettingsDrawer.svelte'
  import BreakdownSidebar from './lib/components/BreakdownSidebar.svelte'
  import HistoryPanel from './lib/components/HistoryPanel.svelte'
  import Home from './lib/components/Home.svelte'
  import PwaUpdate from './lib/components/PwaUpdate.svelte'
  import ReadingSheet from './lib/components/ReadingSheet.svelte'
  import Toast from './lib/components/Toast.svelte'
  import TopBar from './lib/components/TopBar.svelte'
  import { appState, toggleHistory } from './lib/stores/app.svelte'
  import { aiState } from './lib/stores/ai.svelte'
  import { initializeHistory } from './lib/stores/history.svelte'
  import { historyColumnWidth, layoutFor, noteColumnWidth } from './lib/layout'
  import { installViewportHeight } from './lib/viewport'
  import { readLayout, writeLayout } from './lib/utils/persistence'

  let centerScrollEl: HTMLElement | undefined = $state()
  let viewportWidth = $state(typeof window === 'undefined' ? 1280 : window.innerWidth)
  const layout = $derived(layoutFor(viewportWidth))
  const historyWidth = $derived(historyColumnWidth(layout, appState.historyOpen))
  const noteWidth = $derived(noteColumnWidth(layout, appState.noteOpen))
  const historyModal = $derived(layout.history === 'drawer' && appState.historyOpen)
  const settingsModal = $derived(aiState.settingsOpen)
  const appInert = $derived(historyModal || settingsModal)

  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    document.documentElement.dataset.layout = layoutFor(window.innerWidth).kind
  }

  $effect(() => {
    document.documentElement.dataset.layout = layout.kind
  })

  onMount(() => {
    void initializeHistory()
    const removeViewport = installViewportHeight()

    let lastWidth = window.innerWidth
    const handleResize = () => {
      const width = window.innerWidth
      const before = layoutFor(lastWidth)
      const after = layoutFor(width)
      const stored = readLayout()

      if (!after.canExpandHistory || (before.historyOpenByDefault && !after.historyOpenByDefault)) {
        appState.historyOpen = false
      } else if (before.history !== after.history && after.history === 'rail' && stored) {
        appState.historyOpen = stored.history === 'open'
      }

      if (after.kind === 'phone' || (before.noteIsColumn && !after.noteIsColumn)) {
        appState.noteOpen = false
      } else if (!before.noteIsColumn && after.noteIsColumn && stored) {
        appState.noteOpen = stored.note === 'open'
      }

      lastWidth = width
      viewportWidth = width
    }

    window.addEventListener('resize', handleResize)
    return () => {
      removeViewport()
      window.removeEventListener('resize', handleResize)
    }
  })

  $effect(() => {
    document.documentElement.dataset.theme = appState.theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', appState.theme === 'dark' ? '#12100e' : '#e7dcc9')
  })

  $effect(() => {
    const sessionId = appState.currentSession.id
    if (sessionId && appState.view === 'workspace' && centerScrollEl) {
      centerScrollEl.scrollTop = 0
    }
  })

  $effect(() => {
    const stored = readLayout()
    writeLayout({
      history:
        layout.history === 'rail'
          ? appState.historyOpen
            ? 'open'
            : 'collapsed'
          : (stored?.history ?? 'collapsed'),
      note:
        layout.note === 'column'
          ? appState.noteOpen
            ? 'open'
            : 'collapsed'
          : (stored?.note ?? 'collapsed'),
    })
  })
</script>

<div
  class="app"
  inert={settingsModal}
  data-testid="app-shell"
  data-view={appState.view}
  data-history={appState.historyOpen ? 'open' : 'collapsed'}
>
  <a class="skip-link" href="#main-content" inert={appInert}>Skip to main content</a>

  <TopBar inert={appInert} />

  {#if historyModal}
    <button
      class="history-scrim"
      type="button"
      tabindex="-1"
      aria-label="Close history"
      onclick={toggleHistory}
    ></button>
  {/if}

  <div
    class="shell"
    inert={settingsModal}
    data-view={appState.view}
    data-note={appState.noteOpen ? 'open' : 'collapsed'}
    style:--history-w="{historyWidth}px"
    style:--sidebar-w="{noteWidth}px"
    style:--sidebar-open-w="{layout.noteWidth}px"
  >
    <HistoryPanel drawer={layout.history === 'drawer'} />

    {#if appState.view === 'workspace'}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <main
        class="center"
        id="main-content"
        tabindex="-1"
        inert={appInert}
        data-testid="workspace-view"
        aria-label="Reading workspace"
      >
        <header class="center-head">
          <span class="center-label">Reading</span>
          <span class="center-meta">
            {appState.currentSession.chunks.length}
            {appState.currentSession.chunks.length === 1 ? 'chunk' : 'chunks'},
            {String(appState.selectedChunk).padStart(2, '0')} selected
          </span>
        </header>

        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          class="center-scroll scroll-region"
          role="region"
          tabindex="0"
          aria-label="Reading page"
          bind:this={centerScrollEl}
        >
          <ReadingSheet session={appState.currentSession} />
        </div>
      </main>
    {:else}
      <main
        class="center home-center"
        id="main-content"
        tabindex="-1"
        inert={appInert}
        aria-label="Home"
      >
        <Home />
      </main>
    {/if}

    {#if appState.view === 'workspace'}
      <BreakdownSidebar
        noteSurface={layout.note === 'column'
          ? 'column'
          : layout.kind === 'phone'
            ? 'sheet'
            : 'dialog'}
      />
    {/if}
  </div>

  <PwaUpdate />
</div>

<Toast inert={settingsModal} />
{#if aiState.settingsOpen}
  <AiSettingsDrawer />
{/if}

<style>
  .skip-link {
    position: fixed;
    top: 8px;
    left: 8px;
    z-index: 100;
    padding: 8px 12px;
    border: 1px solid var(--control-line);
    border-radius: var(--r-btn);
    background: var(--surface);
    color: var(--ink);
    font-size: 13px;
    text-decoration: none;
    transform: translateY(calc(-100% - 16px));
    transition: transform 120ms var(--ease-out);
  }

  .skip-link:focus {
    transform: translateY(0);
  }

  .center:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  .app {
    display: flex;
    height: var(--app-height, 100dvh);
    flex-direction: column;
    overflow: hidden;
    background-color: var(--bg);
    background-image: var(--bg-gradient);
  }

  .shell {
    --history-w: 240px;
    --sidebar-open-w: 300px;
    --sidebar-w: var(--sidebar-open-w);

    display: grid;
    min-height: 0;
    flex: 1 1 auto;
    grid-template-columns: var(--history-w) minmax(0, 1fr) var(--sidebar-w);
    grid-template-rows: minmax(0, 1fr);
  }

  .shell[data-view='workspace'] {
    transition: grid-template-columns 220ms var(--ease-out);
  }

  .shell[data-view='home'] {
    grid-template-columns: var(--history-w) minmax(0, 1fr);
  }

  .center {
    display: flex;
    min-width: 0;
    min-height: 0;
    flex-direction: column;
    overflow: hidden;
    background: transparent;
  }

  .home-center {
    overflow: hidden;
  }

  .center-head {
    display: flex;
    min-height: 39px;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 18px;
    border-bottom: 1px solid var(--line);
  }

  .center-label {
    color: var(--muted);
    font-size: var(--fs-label);
    letter-spacing: 0.08em;
    line-height: var(--lh-label);
    text-transform: uppercase;
  }

  .center-meta {
    color: var(--muted);
    font-family: var(--font-data);
    font-size: var(--fs-data);
    font-weight: 500;
    line-height: var(--lh-data);
    white-space: nowrap;
  }

  .center-scroll {
    min-height: 0;
    flex: 1 1 auto;
    padding: 32px 10px 44px;
  }

  .history-scrim {
    position: fixed;
    inset: 0;
    z-index: 39;
    padding: 0;
    border: 0;
    background: color-mix(in srgb, var(--ink) 18%, transparent);
  }

  :global(:root[data-theme='dark']) .history-scrim {
    background: rgba(0, 0, 0, 0.5);
  }

  :global(:root[data-layout='phone']) .shell,
  :global(:root[data-layout='phone']) .shell[data-view='home'] {
    grid-template-columns: minmax(0, 1fr);
  }

  :global(:root[data-layout='phone']) .center-scroll {
    padding: 18px 14px 32px;
  }

  :global(:root[data-layout='phone']) .home-center {
    overflow-y: auto;
  }

  :global(:root[data-layout='phone']) .center-head {
    min-height: 36px;
    padding: 7px 14px;
  }
</style>
