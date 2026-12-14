<script lang="ts">
  let {
    theme,
    onToggleTheme,
    onHome,
  }: {
    theme: 'light' | 'dark'
    onToggleTheme: () => void
    onHome: () => void
  } = $props()
</script>

<header class="topbar">
  <button class="brand" type="button" onclick={onHome} aria-label="Bunkai preview home">
    <span class="mark" aria-hidden="true">文</span>
    <span class="wordmark">Bunkai</span>
    <span class="badge">Preview</span>
  </button>

  <div class="actions">
    <a
      class="repo-link"
      href="https://github.com/GilbertImmanuel/bunkai"
      target="_blank"
      rel="noreferrer"
    >
      GitHub
      <span aria-hidden="true">↗</span>
    </a>
    <button
      class="theme-btn"
      type="button"
      aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
      title="Toggle theme"
      onclick={onToggleTheme}
    >
      {#if theme === 'light'}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" />
        </svg>
      {:else}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z" />
        </svg>
      {/if}
    </button>
  </div>
</header>

<style>
  .topbar {
    display: flex;
    height: 60px;
    flex: 0 0 auto;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 0 18px;
    border-bottom: 1px solid var(--line);
    background: color-mix(in srgb, var(--surface) 86%, transparent);
    box-shadow: var(--shadow-panel);
  }

  .brand {
    display: inline-flex;
    min-width: 0;
    align-items: center;
    gap: 9px;
    text-align: left;
  }

  .mark {
    display: grid;
    width: 30px;
    height: 30px;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 7px;
    background: var(--desk);
    color: #fbf8f1;
    font-family: var(--font-jp);
    font-size: 19px;
    line-height: 1;
  }

  .wordmark {
    color: var(--ink);
    font-family: var(--font-reading);
    font-size: 18px;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  .badge {
    padding: 3px 6px;
    border: 1px solid var(--line);
    border-radius: 999px;
    color: var(--muted);
    font-family: var(--font-data);
    font-size: 9px;
    letter-spacing: 0.08em;
    line-height: 1.2;
    text-transform: uppercase;
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .repo-link {
    display: inline-flex;
    min-height: 36px;
    align-items: center;
    gap: 4px;
    color: var(--muted);
    font-size: 12px;
    text-decoration: none;
  }

  .repo-link:hover {
    color: var(--ink);
  }

  .theme-btn {
    display: grid;
    width: 36px;
    height: 36px;
    place-items: center;
    border: 1px solid var(--line);
    border-radius: 9px;
    background: var(--surface);
    color: var(--ink);
  }

  .theme-btn svg {
    width: 17px;
    height: 17px;
  }

  @media (max-width: 520px) {
    .topbar {
      padding: 0 12px;
    }

    .badge {
      display: none;
    }

    .repo-link {
      font-size: 11px;
    }
  }
</style>
