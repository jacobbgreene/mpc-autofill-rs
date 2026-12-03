<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import ArtworkThumbnail from "./ArtworkThumbnail.svelte";
  import Icon from "./Icon.svelte";
  import { extractStockCode } from "./order";

  type SavedDeck = {
    path: string;
    name: string;
    quantity: number;
    stock: string;
    foil: boolean;
    modified: number;
    preview_id: string | null;
    draft: boolean;
  };
  type Listing = { decks: SavedDeck[]; folder: string; warning: string | null };

  export let disabled = false;

  const dispatch = createEventDispatcher<{
    select: string;
    about: void;
  }>();

  let decks: SavedDeck[] = [];
  let folder = "";
  let warning = "";
  let error = "";
  let loading = true;
  let disposed = false;
  let query = "";
  let sort: "modified" | "name" = "modified";
  let statusFilter: "all" | "ready" | "draft" = "all";

  $: draftCount = decks.filter((deck) => deck.draft).length;
  $: readyCount = decks.length - draftCount;
  $: if (!draftCount && statusFilter !== "all") statusFilter = "all";
  $: search = query.trim().toLocaleLowerCase();
  $: visible = decks
    .filter((deck) => {
      if (statusFilter === "ready" && deck.draft) return false;
      if (statusFilter === "draft" && !deck.draft) return false;
      return `${deck.name} ${deck.path}`.toLocaleLowerCase().includes(search);
    })
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : b.modified - a.modified || a.name.localeCompare(b.name),
    );

  onMount(() => {
    void refresh();
  });

  onDestroy(() => {
    disposed = true;
  });

  async function refresh() {
    loading = true;
    error = "";
    try {
      const result = await invoke<Listing>("list_saved_decks");
      if (disposed) return;
      decks = result.decks;
      folder = result.folder;
      warning = result.warning || "";
    } catch (e) {
      if (!disposed) error = `Could not load saved decks: ${String(e)}`;
    } finally {
      if (!disposed) loading = false;
    }
  }

  function formatDate(value: number) {
    return value
      ? new Date(value).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "Date unavailable";
  }
</script>

<section class="library-section" aria-label="Saved decks">
  {#if error}
    <div class="notice-banner tone-danger" role="alert">
      <Icon name="warning" size={18} />
      <div class="notice-body">
        <p>{error}</p>
      </div>
      <div class="notice-actions">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          disabled={loading}
          on:click={refresh}>Retry</button
        >
      </div>
    </div>
  {/if}

  {#if warning}
    <div class="notice-banner tone-warning" role="status">
      <Icon name="warning" size={18} />
      <div class="notice-body"><p>{warning}</p></div>
    </div>
  {/if}

  {#if loading && !decks.length}
    <div class="library-loading" role="status">
      <Icon name="clock" size={18} />
      <span>Finding saved decks…</span>
    </div>
  {:else if decks.length}
    <div class="library-header">
      <div class="library-title-group">
        <h2 id="saved-decks-title">Saved decks</h2>
        <span class="pill pill-round tabular-nums">{decks.length}</span>
      </div>

      <div class="library-toolbar">
        {#if draftCount > 0}
          <div class="segmented" role="group" aria-label="Filter saved decks">
            <button
              type="button"
              class:active={statusFilter === "all"}
              aria-pressed={statusFilter === "all"}
              on:click={() => (statusFilter = "all")}>All ({decks.length})</button
            >
            <button
              type="button"
              class:active={statusFilter === "ready"}
              aria-pressed={statusFilter === "ready"}
              on:click={() => (statusFilter = "ready")}
              >Ready ({readyCount})</button
            >
            <button
              type="button"
              class:active={statusFilter === "draft"}
              aria-pressed={statusFilter === "draft"}
              on:click={() => (statusFilter = "draft")}
              >Drafts ({draftCount})</button
            >
          </div>
        {/if}

        <label class="search-box deck-search">
          <Icon name="search" size={15} />
          <input
            type="search"
            bind:value={query}
            placeholder="Find a saved deck…"
            aria-label="Search saved decks"
          />
        </label>

        <label class="sort-control">
          <span class="sr-only">Sort saved decks</span>
          <Icon name="sort" size={14} />
          <select
            class="field-select sort-select"
            bind:value={sort}
            aria-label="Sort saved decks"
          >
            <option value="modified">Recently saved</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </label>

        <button
          type="button"
          class="btn-icon"
          title="Refresh saved decks"
          aria-label={loading ? "Refreshing saved decks" : "Refresh saved decks"}
          disabled={loading || disabled}
          on:click={refresh}
        >
          <Icon name="refresh" size={15} />
        </button>
      </div>
    </div>

    {#if visible.length}
      <div class="deck-grid">
        {#each visible as deck (deck.path)}
          <button
            type="button"
            class="deck-card"
            {disabled}
            on:click={() => dispatch("select", deck.path)}
            aria-label={`Open ${deck.name}, ${deck.draft ? "saved draft" : `${deck.quantity} cards`}`}
          >
            <span class="deck-cover" class:has-stack={!deck.draft}>
              {#if deck.preview_id}
                <ArtworkThumbnail
                  driveId={deck.preview_id}
                  label={`${deck.name} artwork`}
                  trimBleed
                />
              {:else}
                <span class="deck-cover-fallback">
                  <Icon name={deck.draft ? "file-text" : "cards"} size={26} />
                </span>
              {/if}
            </span>

            <span class="deck-info">
              <span class="deck-top">
                <strong class="deck-name">{deck.name}</strong>
                {#if deck.draft}
                  <span class="pill pill-warning deck-draft-pill">Draft</span>
                {/if}
              </span>

              <span class="deck-specs">
                <span class="pill tabular-nums">
                  {deck.quantity
                    ? `${deck.quantity} card${deck.quantity === 1 ? "" : "s"}`
                    : "Pending"}
                </span>
                <span class="pill">{extractStockCode(deck.stock)}</span>
                {#if deck.foil}
                  <span class="pill pill-accent">
                    <Icon name="sparkles" size={11} />
                    Foil
                  </span>
                {/if}
              </span>

              <span class="deck-meta">
                <span>Saved {formatDate(deck.modified)}</span>
                <span class="deck-path" title={deck.path}>{deck.path}</span>
              </span>
            </span>
          </button>
        {/each}
      </div>
    {:else}
      <div class="empty-state">
        <span class="empty-state-icon"><Icon name="search" size={22} /></span>
        <h3>No matching decks</h3>
        <p>Try a different name, path, or filter.</p>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          on:click={() => {
            query = "";
            statusFilter = "all";
          }}>Show all decks</button
        >
      </div>
    {/if}
  {:else if !error}
    <section class="onboarding-panel" aria-labelledby="welcome-title">
      <div class="onboarding-emblem" aria-hidden="true">
        <span class="fan-card fan-left"></span>
        <span class="fan-card fan-right"></span>
        <span class="fan-card fan-center"><Icon name="cards" size={34} /></span>
      </div>
      <p class="eyebrow onboarding-eyebrow">Your next deck starts here</p>
      <h2 id="welcome-title">
        Great cards. <span>Less clicking.</span>
      </h2>
      <p class="onboarding-lead">
        Bring a text decklist or MPC order XML. Preview and swap artwork, set
        cardstock and backs, then let Chrome build your MakePlayingCards
        project automatically.
      </p>
      <ol class="onboarding-steps">
        <li>
          <span class="step-badge">01</span>
          <div>
            <strong>Import &amp; pick art</strong>
            <span>Paste or drop a decklist and browse high-DPI art.</span>
          </div>
        </li>
        <li>
          <span class="step-badge">02</span>
          <div>
            <strong>Set print &amp; card back</strong>
            <span>Choose cardstock, foil finish, and favorite backs.</span>
          </div>
        </li>
        <li>
          <span class="step-badge">03</span>
          <div>
            <strong>Autofill in Chrome</strong>
            <span>Review the completed project before ordering.</span>
          </div>
        </li>
      </ol>
    </section>
  {/if}

  {#if !loading || decks.length}
    <footer class="hub-footer">
      {#if folder}
        <p class="hub-folder" title={folder}>
          <Icon name="folder" size={14} />
          <span>Decks folder: <code>{folder}</code></span>
        </p>
      {/if}
      <div class="hub-footer-actions">
        {#if !decks.length}
          <button
            type="button"
            class="btn-link"
            disabled={loading || disabled}
            on:click={refresh}>Refresh saved decks</button
          >
        {/if}
        <button
          type="button"
          class="btn-link"
          on:click={() => dispatch("about")}>About &amp; licenses</button
        >
      </div>
    </footer>
  {/if}
</section>

<style>
  .library-section {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .library-loading {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    padding: 56px 0;
    color: var(--muted);
    font-size: var(--text-base);
  }

  .library-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px 16px;
  }

  .library-title-group {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .library-title-group h2 {
    font-size: var(--text-lg);
    font-weight: 650;
    letter-spacing: -0.02em;
  }

  .library-toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .deck-search {
    width: 220px;
  }

  .sort-control {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--muted);
  }

  .sort-select {
    min-height: 34px;
    padding: 4px 10px;
    font-size: var(--text-sm);
    background: var(--panel);
  }

  .deck-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(296px, 100%), 1fr));
    gap: 14px;
  }

  .deck-card {
    display: flex;
    align-items: stretch;
    gap: 14px;
    padding: 14px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--panel);
    box-shadow: var(--shadow-xs);
    text-align: left;
    min-width: 0;
    transition:
      border-color var(--duration-fast) var(--ease-out),
      box-shadow var(--duration-fast) var(--ease-out),
      transform var(--duration-fast) var(--ease-out),
      background var(--duration-fast) var(--ease-out);
  }

  .deck-card:hover:not(:disabled) {
    border-color: var(--accent);
    box-shadow: var(--shadow-sm);
    transform: translateY(-2px);
  }

  .deck-cover {
    position: relative;
    width: 72px;
    aspect-ratio: var(--card-trim-ratio);
    flex-shrink: 0;
    border-radius: var(--card-corner-radius);
    overflow: hidden;
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--card-edge-ring);
    display: grid;
    place-items: center;
    color: var(--accent);
  }

  .deck-cover.has-stack {
    box-shadow:
      0 0 0 1px var(--card-edge-ring),
      3px 3px 0 -1px var(--bg),
      3px 3px 0 0 var(--border-strong);
  }

  .deck-cover :global(.artwork-placeholder > span) {
    display: none;
  }

  .deck-cover-fallback {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .deck-info {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    flex: 1;
    min-width: 0;
  }

  .deck-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  .deck-name {
    font-size: var(--text-md);
    font-weight: 650;
    line-height: 1.35;
    color: var(--text);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }

  .deck-draft-pill {
    font-size: var(--text-xs);
    flex-shrink: 0;
  }

  .deck-specs {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
  }

  .deck-specs .pill {
    font-size: var(--text-xs);
    padding: 2px 7px;
  }

  .deck-meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: var(--text-xs);
    color: var(--muted);
    min-width: 0;
  }

  .deck-path {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    opacity: 0.85;
  }

  /* First-Run Onboarding Showcase */
  .onboarding-panel {
    text-align: center;
    padding: 36px 24px 32px;
    border: 1px solid var(--border);
    border-radius: var(--radius-xl);
    background: var(--panel);
    box-shadow: var(--shadow-sm);
  }

  .onboarding-emblem {
    position: relative;
    width: 144px;
    height: 112px;
    margin: 0 auto 18px;
  }

  .fan-card {
    position: absolute;
    width: 72px;
    height: 98px;
    left: 36px;
    top: 8px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--panel);
    box-shadow: var(--shadow-sm);
  }

  .fan-left {
    transform: translate(-26px, 7px) rotate(-16deg);
    background: var(--surface);
  }

  .fan-right {
    transform: translate(26px, 7px) rotate(16deg);
    background: var(--accent-soft);
  }

  .fan-center {
    display: grid;
    place-items: center;
    color: var(--accent);
    transform: rotate(-2deg);
  }

  .fan-center::after {
    content: "";
    position: absolute;
    inset: 6px;
    border: 1px solid var(--border);
    border-radius: 6px;
  }

  .onboarding-eyebrow {
    color: var(--accent);
    margin-bottom: 8px;
  }

  .onboarding-panel h2 {
    font-size: clamp(24px, 3.8vw, 34px);
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.15;
  }

  .onboarding-panel h2 span {
    color: var(--accent);
  }

  .onboarding-lead {
    max-width: 540px;
    margin: 12px auto 0;
    font-size: var(--text-md);
    line-height: 1.6;
    color: var(--muted);
  }

  .onboarding-steps {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    max-width: 780px;
    margin: 26px auto 0;
    padding: 0;
    list-style: none;
    text-align: left;
  }

  .onboarding-steps li {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    background: var(--bg-inset);
  }

  .step-badge {
    font-size: var(--text-xs);
    font-weight: 700;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 2px 7px;
    border-radius: var(--radius-xs);
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }

  .onboarding-steps strong {
    display: block;
    font-size: var(--text-base);
    font-weight: 650;
    color: var(--text);
  }

  .onboarding-steps span {
    display: block;
    margin-top: 2px;
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.45;
  }

  .hub-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 16px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
    font-size: var(--text-sm);
    color: var(--muted);
  }

  .hub-folder {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    max-width: 100%;
  }

  .hub-folder span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hub-folder code {
    font-size: var(--text-xs);
    color: var(--text);
  }

  .hub-footer-actions {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-left: auto;
  }

  @media (max-width: 720px) {
    .onboarding-steps {
      grid-template-columns: 1fr;
    }

    .deck-search {
      width: 100%;
      flex: 1 1 180px;
    }
  }

  @media (max-height: 620px) {
    .onboarding-emblem {
      display: none;
    }
    .onboarding-panel {
      padding: 20px 18px;
    }
  }
</style>
