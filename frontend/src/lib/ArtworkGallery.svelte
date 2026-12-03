<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy } from "svelte";
  import Icon from "./Icon.svelte";
  import ArtworkThumbnail from "./ArtworkThumbnail.svelte";
  import CardPreview from "./CardPreview.svelte";
  import { favoriteBacks, toggleFavoriteBack } from "./favoriteBacks";
  import { dpiQuality } from "./order";
  import {
    ARTWORK_PAGE_SIZE,
    type Artwork,
    type ArtworkSearch,
    type ArtworkResults,
    type ArtworkChoice,
    type ArtworkKind,
  } from "./artwork";

  export let search: ArtworkSearch;
  export let title: string;
  export let query: string;
  export let kind: ArtworkKind = "card";
  export let selected: ArtworkChoice | null = null;
  export let selectedId = "";
  export let applying = false;
  export let applyError = "";
  export let description = "";
  export let editableEntry = false;

  const dispatch = createEventDispatcher<{
    close: void;
    choose: ArtworkChoice;
    edit: void;
  }>();

  let dialog: HTMLDialogElement;
  let body: HTMLDivElement;
  let inputQuery = query;
  let results: ArtworkResults | null = null;
  let choices: ArtworkChoice[] = [];
  let sortMode: "default" | "dpi-desc" = "default";
  let zoomedArt: Artwork | null = null;
  let page =
    kind === "card" && selected
      ? Math.floor(selected.index / ARTWORK_PAGE_SIZE)
      : 0;
  let pageInput: number | undefined = page + 1;
  let busy = false;
  let loadingMore = false;
  let error = "";
  let requested = { page, query, append: false };
  let generation = 0;
  let failedPreviews = new Set<string>();
  let previewRetry = 0;
  let favorites = favoriteBacks();

  $: locked = (busy && !loadingMore) || applying;
  $: currentId = selected?.art.drive_id ?? selectedId;
  $: pages = Math.max(1, Math.ceil((results?.count ?? 0) / ARTWORK_PAGE_SIZE));
  $: resultLabel = kind === "cardback" ? "card backs" : "artwork";
  $: displayedChoices =
    sortMode === "dpi-desc"
      ? [...choices].sort((a, b) => b.art.dpi - a.art.dpi || a.index - b.index)
      : choices;

  onMount(() => {
    dialog.showModal();
    void load(page);
  });

  onDestroy(() => {
    generation++;
    dialog?.close();
  });

  async function load(nextPage: number, nextQuery = query, append = false) {
    if (applying || (append && busy)) return;
    const token = ++generation;
    busy = true;
    loadingMore = append;
    error = "";
    requested = { page: nextPage, query: nextQuery, append };
    if (!append) {
      page = nextPage;
      pageInput = nextPage + 1;
      results = null;
      choices = [];
      failedPreviews = new Set();
      if (body) body.scrollTop = 0;
    }
    try {
      const found = await search(nextQuery, nextPage, kind);
      if (token !== generation) return;
      results = {
        ...found,
        next_page:
          found.cards.length &&
          found.next_page !== null &&
          found.next_page > nextPage
            ? found.next_page
            : null,
      };
      const nextChoices = found.cards.map((art, i) => ({
        art,
        query: nextQuery,
        index: nextPage * ARTWORK_PAGE_SIZE + i,
        count: found.count,
      }));
      if (append) {
        const seen = new Set(choices.map((choice) => choice.art.drive_id));
        choices = [
          ...choices,
          ...nextChoices.filter((choice) => {
            if (seen.has(choice.art.drive_id)) return false;
            seen.add(choice.art.drive_id);
            return true;
          }),
        ];
      } else {
        choices = nextChoices;
        failedPreviews = new Set();
        if (body) body.scrollTop = 0;
      }
      query = nextQuery;
      page = nextPage;
      pageInput = page + 1;
    } catch (e) {
      if (token === generation)
        error = `Search failed for “${nextQuery || "all card backs"}”: ${String(e)}`;
    } finally {
      if (token === generation) {
        busy = false;
        loadingMore = false;
      }
    }
  }

  function loadMore() {
    if (!busy && !applying && !error && results?.next_page != null)
      void load(results.next_page, query, true);
  }

  function observeMore(node: HTMLElement) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore();
      },
      { root: body, rootMargin: "300px 0px" },
    );
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }

  function jumpPage() {
    const next = Number(pageInput);
    if (!Number.isInteger(next) || next < 1 || next > pages) {
      pageInput = page + 1;
      return;
    }
    void load(next - 1);
  }

  function close() {
    if (!applying) {
      dialog.close();
      dispatch("close");
    }
  }
</script>

<dialog
  bind:this={dialog}
  class="studio-dialog artwork-gallery"
  aria-labelledby="gallery-title"
  on:cancel={(event) => {
    event.preventDefault();
    event.stopPropagation();
    close();
  }}
>
  <header class="dialog-header">
    <div>
      <p class="eyebrow">MPC Autofill · Artwork gallery</p>
      <h2 id="gallery-title">{title}</h2>
    </div>
    <button
      type="button"
      class="btn-icon"
      aria-label="Close artwork gallery"
      disabled={applying}
      on:click={close}
    >
      <Icon name="close" size={18} />
    </button>
  </header>

  <div class="gallery-controls-bar">
    <form
      class="gallery-search-form"
      on:submit|preventDefault={() => load(0, inputQuery.trim())}
    >
      <label class="search-box gallery-search-box">
        <Icon name="search" size={15} />
        <input
          id="gallery-search"
          bind:value={inputQuery}
          disabled={applying}
          aria-label={kind === "cardback"
            ? "Search card backs"
            : "Search replacement artwork"}
          placeholder={kind === "cardback"
            ? "Search card backs (leave empty to browse all)"
            : "Search replacement artwork…"}
        />
      </label>
      <button
        type="submit"
        class="btn btn-secondary btn-sm"
        disabled={applying || (kind === "card" && !inputQuery.trim())}
      >
        Search
      </button>
    </form>

    <div class="gallery-secondary-tools">
      {#if choices.length > 1}
        <label class="gallery-sort">
          <span class="sr-only">Sort artwork results</span>
          <Icon name="sort" size={14} />
          <select
            class="field-select gallery-sort-select"
            bind:value={sortMode}
            aria-label="Sort artwork results"
          >
            <option value="default">Default order</option>
            <option value="dpi-desc">Highest DPI first</option>
          </select>
        </label>
      {/if}

      {#if editableEntry}
        <button
          type="button"
          class="btn btn-subtle btn-sm"
          disabled={applying}
          on:click={() => dispatch("edit")}
        >
          <Icon name="edit" size={13} />
          <span>Edit entry</span>
        </button>
      {/if}
    </div>
  </div>

  {#if kind === "card" || description}
    <div class="gallery-context-strip">
      {#if description}
        <span>{description}</span>
      {:else if kind === "card"}
        <span>
          Choosing artwork for <strong>{title}</strong> — edit the decklist to
          change the card’s name.
        </span>
      {/if}
    </div>
  {/if}

  <div class="dialog-body editor-body gallery-body" bind:this={body} aria-busy={busy || applying}>
    {#if applying}
      <p class="gallery-status" role="status">Updating artwork…</p>
    {/if}

    {#if applyError}
      <div class="notice-banner tone-danger" role="alert">
        <Icon name="warning" size={16} />
        <div class="notice-body"><p>{applyError}</p></div>
      </div>
    {/if}

    {#if busy && !loadingMore}
      <p class="gallery-status" role="status">Searching MPC Autofill…</p>
    {/if}

    {#if error && !requested.append}
      <div class="notice-banner tone-danger" role="alert">
        <Icon name="warning" size={16} />
        <div class="notice-body"><p>{error}</p></div>
        <div class="notice-actions">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            disabled={locked}
            on:click={() =>
              load(requested.page, requested.query, requested.append)}
          >
            Retry search
          </button>
        </div>
      </div>
    {/if}

    {#if kind === "cardback" && favorites.length}
      <section class="favorite-backs" aria-label="Favorite card backs">
        <div class="favorite-header">
          <Icon name="star-filled" size={13} />
          <strong>Favorite backs</strong>
        </div>
        <div class="favorite-strip">
          {#each favorites as favorite (favorite.art.drive_id)}
            <button
              type="button"
              class="favorite-card"
              class:is-selected={currentId === favorite.art.drive_id}
              disabled={locked}
              on:click={() => dispatch("choose", favorite)}
            >
              <span class="favorite-thumb">
                <ArtworkThumbnail
                  driveId={favorite.art.drive_id}
                  label={favorite.art.label}
                  trimBleed
                />
              </span>
              <span class="favorite-meta">
                <strong title={favorite.art.label}>{favorite.art.label}</strong>
                {#if currentId === favorite.art.drive_id}
                  <span class="favorite-selected">✓ Selected</span>
                {/if}
              </span>
            </button>
          {/each}
        </div>
      </section>
    {/if}

    {#if results}
      <div class="results-bar">
        <p class="results-summary tabular-nums">
          {results.count} option{results.count === 1 ? "" : "s"} · Click an artwork
          to select it.
        </p>
        {#if failedPreviews.size}
          <button
            type="button"
            class="btn-link retry-preview"
            on:click={() => {
              failedPreviews = new Set();
              previewRetry++;
            }}>Retry failed previews</button
          >
        {/if}
      </div>

      <div class="artwork-grid" class:is-loading={busy && !loadingMore}>
        {#each displayedChoices as choice (choice.art.drive_id)}
          {@const art = choice.art}
          {@const isSelected = currentId === art.drive_id}
          {@const isFav = favorites.some((item) => item.art.drive_id === art.drive_id)}
          {@const quality = dpiQuality(art.dpi)}
          <div class="artwork-choice-wrap">
            <button
              type="button"
              class="artwork-choice"
              class:is-selected={isSelected}
              aria-pressed={isSelected}
              disabled={locked}
              on:click={() => dispatch("choose", choice)}
            >
              <span class="artwork-thumb">
                <ArtworkThumbnail
                  driveId={art.drive_id}
                  label={art.label}
                  retry={previewRetry}
                  trimBleed
                  on:error={() =>
                    (failedPreviews = new Set([...failedPreviews, art.drive_id]))}
                />
              </span>

              <span class="choice-meta">
                <strong title={art.label}>{art.label}</strong>
                <span class="choice-sub tabular-nums">
                  <span class="choice-source" title={art.source}>{art.source}</span>
                  <span class="choice-dpi" class:is-low={quality === "low"}>
                    {art.dpi} DPI
                  </span>
                </span>
                <span class="choice-cta">
                  {isSelected ? "✓ Selected" : `Use artwork ${choice.index + 1}`}
                </span>
              </span>
            </button>

            <button
              type="button"
              class="zoom-candidate-btn"
              title="Inspect larger preview"
              aria-label={`Inspect option ${choice.index + 1}`}
              on:click|stopPropagation={() => (zoomedArt = art)}
            >
              <Icon name="zoom-in" size={14} />
            </button>

            {#if kind === "cardback"}
              <button
                type="button"
                class="favorite-back-toggle"
                class:is-fav={isFav}
                aria-label={`${isFav ? "Remove" : "Add"} ${art.label} ${isFav ? "from" : "to"} favorites`}
                aria-pressed={isFav}
                disabled={locked}
                on:click={() => (favorites = toggleFavoriteBack(choice))}
              >
                <Icon name={isFav ? "star-filled" : "star"} size={13} />
                <span>{isFav ? "Favorited" : "Favorite"}</span>
              </button>
            {/if}
          </div>
        {/each}
      </div>

      {#if !choices.length}
        <div class="empty-state gallery-empty">
          <span class="empty-state-icon"><Icon name="search" size={22} /></span>
          <p>
            {kind === "cardback"
              ? "No matching card backs. Try another search or clear it to browse all backs."
              : "No matching artwork. Try the card’s full name or a different spelling."}
          </p>
        </div>
      {/if}

      {#if results.next_page !== null}
        {#key results.next_page}
          <div class="gallery-load-more" use:observeMore>
            {#if error && requested.append}
              <div class="notice-banner tone-danger" role="alert">
                <Icon name="warning" size={16} />
                <div class="notice-body">
                  <p>Could not load more {resultLabel}: {error}</p>
                </div>
                <div class="notice-actions">
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    disabled={busy || applying}
                    on:click={() => load(requested.page, requested.query, true)}
                  >
                    Retry loading
                  </button>
                </div>
              </div>
            {:else if loadingMore}
              <p class="gallery-status" role="status">
                Loading more {resultLabel}…
              </p>
            {:else}
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                disabled={busy || applying}
                on:click={loadMore}>Load more {resultLabel}</button
              >
            {/if}
          </div>
        {/key}
      {/if}
    {/if}
  </div>

  <footer class="dialog-footer gallery-footer">
    {#if kind === "cardback"}
      <span class="gallery-loaded-count tabular-nums" role="status">
        {#if results}
          {choices.length} of {results.count} card backs{results.next_page === null
            ? " · End of results"
            : " · Scroll for more"}
        {:else}
          Browse card backs
        {/if}
      </span>
    {:else}
      <button
        type="button"
        class="btn btn-secondary btn-sm"
        disabled={locked || !results || page === 0}
        on:click={() => load(page - 1)}
      >
        <Icon name="chevron-left" size={15} />
        <span>Previous</span>
      </button>

      <form class="artwork-page-field" on:submit|preventDefault={jumpPage}>
        <label>
          <span>Page</span>
          <input
            type="number"
            min="1"
            max={pages}
            step="1"
            bind:value={pageInput}
            on:change={jumpPage}
            disabled={locked || !results?.count}
            aria-label="Gallery page"
          />
        </label>
        <span class="tabular-nums">of {pages}</span>
      </form>

      <button
        type="button"
        class="btn btn-secondary btn-sm"
        disabled={locked || !results || results.next_page === null}
        on:click={() => results?.next_page != null && load(results.next_page)}
      >
        <span>Next</span>
        <Icon name="chevron-right" size={15} />
      </button>
    {/if}
  </footer>
</dialog>

{#if zoomedArt}
  <CardPreview
    artwork={zoomedArt}
    on:close={() => (zoomedArt = null)}
  />
{/if}

<style>
  .artwork-gallery {
    width: min(1160px, calc(100vw - 32px));
    height: min(880px, calc(100dvh - 32px));
  }

  .gallery-controls-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 14px;
    padding: 12px 20px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-inset);
    flex-shrink: 0;
  }

  .gallery-search-form {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1 1 320px;
    min-width: 0;
  }

  .gallery-search-box {
    flex: 1;
    min-width: 0;
  }

  .gallery-secondary-tools {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .gallery-sort {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--muted);
  }

  .gallery-sort-select {
    min-height: 30px;
    padding: 2px 8px;
    font-size: var(--text-sm);
    background: var(--panel);
  }

  .gallery-context-strip {
    padding: 8px 20px;
    border-bottom: 1px solid var(--border-subtle);
    font-size: var(--text-sm);
    color: var(--muted);
    background: var(--panel);
    flex-shrink: 0;
  }

  .gallery-body {
    background: var(--bg);
  }

  .gallery-status {
    padding: 14px 0;
    color: var(--muted);
    font-size: var(--text-sm);
  }

  /* Visual Favorite Card Backs Strip */
  .favorite-backs {
    margin-bottom: 18px;
    padding: 12px 14px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--panel);
  }

  .favorite-header {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: var(--text-sm);
    color: var(--accent);
    margin-bottom: 10px;
  }

  .favorite-header strong {
    color: var(--text);
  }

  .favorite-strip {
    display: flex;
    gap: 10px;
    overflow-x: auto;
    padding-bottom: 2px;
  }

  .favorite-card {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 6px 10px 6px 6px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-inset);
    text-align: left;
    flex: 0 0 auto;
    max-width: 210px;
    transition:
      border-color var(--duration-fast) var(--ease-out),
      background var(--duration-fast) var(--ease-out);
  }

  .favorite-card:hover:not(:disabled) {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .favorite-card.is-selected {
    border-color: var(--accent);
    background: var(--accent-soft);
  }

  .favorite-thumb {
    width: 34px;
    aspect-ratio: var(--card-trim-ratio);
    border-radius: var(--card-corner-radius);
    overflow: hidden;
    background: var(--surface);
    flex-shrink: 0;
  }

  .favorite-thumb :global(.artwork-placeholder > span) {
    display: none;
  }

  .favorite-meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }

  .favorite-meta strong {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .favorite-selected {
    font-size: var(--text-xs);
    font-weight: 650;
    color: var(--accent);
  }

  .results-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
  }

  .results-summary {
    font-size: var(--text-sm);
    color: var(--muted);
  }

  .artwork-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
    gap: 16px;
    align-items: start;
  }

  .artwork-grid.is-loading {
    opacity: 0.5;
  }

  .artwork-choice-wrap {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }

  .artwork-choice {
    width: 100%;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    overflow: hidden;
    background: var(--panel);
    text-align: left;
    display: flex;
    flex-direction: column;
    box-shadow: var(--shadow-xs);
    transition:
      border-color var(--duration-fast) var(--ease-out),
      transform var(--duration-fast) var(--ease-out),
      box-shadow var(--duration-fast) var(--ease-out);
  }

  .artwork-choice:hover:not(:disabled) {
    border-color: var(--accent);
    transform: translateY(-2px);
    box-shadow: var(--shadow-sm);
  }

  .artwork-choice.is-selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px var(--accent);
  }

  .artwork-thumb {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: var(--card-trim-ratio);
    overflow: hidden;
    background: var(--surface);
  }

  .choice-meta {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 9px 10px 10px;
    min-width: 0;
  }

  .choice-meta strong {
    font-size: var(--text-sm);
    font-weight: 600;
    line-height: 1.35;
    color: var(--text);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
  }

  .choice-sub {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: var(--text-xs);
    color: var(--muted);
  }

  .choice-source {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }

  .choice-dpi {
    flex-shrink: 0;
    font-weight: 600;
  }

  .choice-dpi.is-low {
    color: var(--warning);
  }

  .choice-cta {
    margin-top: 3px;
    font-size: var(--text-xs);
    font-weight: 650;
    color: var(--accent);
  }

  .zoom-candidate-btn {
    position: absolute;
    top: 7px;
    right: 7px;
    width: 28px;
    height: 28px;
    border: 1px solid rgba(255, 255, 255, 0.22);
    border-radius: 7px;
    background: var(--card-scrim);
    color: #ffffff;
    display: grid;
    place-items: center;
    opacity: 0;
    transition:
      opacity var(--duration-fast) var(--ease-out),
      transform var(--duration-fast) var(--ease-out);
  }

  .artwork-choice-wrap:hover .zoom-candidate-btn,
  .artwork-choice-wrap:focus-within .zoom-candidate-btn,
  .zoom-candidate-btn:focus-visible {
    opacity: 1;
  }

  .zoom-candidate-btn:hover {
    transform: scale(1.06);
  }

  .favorite-back-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    width: 100%;
    min-height: 28px;
    padding: 0 8px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: var(--panel);
    color: var(--muted);
    font-size: var(--text-xs);
    font-weight: 600;
    transition:
      border-color var(--duration-fast) var(--ease-out),
      background var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out);
  }

  .favorite-back-toggle:hover:not(:disabled),
  .favorite-back-toggle.is-fav {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }

  .gallery-empty {
    margin-top: 12px;
  }

  .gallery-load-more {
    display: flex;
    justify-content: center;
    padding-top: 18px;
    min-height: 54px;
  }

  .gallery-footer {
    justify-content: center;
    gap: 12px;
  }

  .gallery-loaded-count {
    font-size: var(--text-sm);
    color: var(--muted);
  }

  .artwork-page-field {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: var(--text-sm);
    color: var(--muted);
  }

  .artwork-page-field label {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  .artwork-page-field input {
    width: 56px;
    min-height: 30px;
    padding: 2px 6px;
    border: 1px solid var(--control-border);
    border-radius: 6px;
    background: var(--panel);
    color: var(--text);
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  @media (max-width: 640px) {
    .artwork-gallery {
      width: calc(100vw - 16px);
      height: calc(100dvh - 16px);
      max-height: calc(100dvh - 16px);
    }
    .gallery-controls-bar {
      padding: 10px 14px;
    }
    .artwork-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .zoom-candidate-btn {
      opacity: 0.9;
    }
  }
</style>
