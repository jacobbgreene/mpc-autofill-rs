<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import OrderHeader from "./OrderHeader.svelte";
  import ProgressPanel from "./ProgressPanel.svelte";
  import CardTile from "./CardTile.svelte";
  import {
    cardKey,
    filterCards,
    needsAttention,
    sortCards,
    type Card,
    type CardSort,
    type Filter,
    type GridDensity,
    type OrderSummary,
  } from "./order";

  export let summary: OrderSummary;
  export let cards: Card[];
  export let filename: string;
  export let phase: string;
  export let busy: boolean;
  export let running: boolean;
  export let connected: boolean;
  export let error: string;
  export let previewError: string;
  export let dpiError: string;
  export let downloadCompleted: number;
  export let downloadFailures: number;
  export let query = "";
  export let filter: Filter = "all";
  export let sort: CardSort = "slots";
  export let density: GridDensity = "comfortable";
  export let searchInput: HTMLInputElement | undefined = undefined;

  const dispatch = createEventDispatcher<{
    startFill: void;
    editPrintSettings: void;
    reviewLocal: void;
    retryDpi: void;
    selectCard: Card;
    changeArtwork: Card;
    retryPreview: Card;
    previewFailed: Card;
    densityChange: GridDensity;
    about: void;
  }>();

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: "All artwork" },
    { value: "back", label: "Backs" },
    { value: "attention", label: "Needs attention" },
  ];

  const densitySizes: Record<GridDensity, string> = {
    compact: "126px",
    comfortable: "158px",
    large: "208px",
  };

  $: localImages = cards.filter((card) => card.source === "LocalFile");
  $: unapprovedImages = localImages.filter((card) => !card.local_approved);
  $: commonBack = cards.find((card) => card.cardback) ?? null;
  $: attentionCount = cards.filter(needsAttention).length;
  $: filteredCards = filterCards(cards, filter, query);
  $: visibleCards = sortCards(filteredCards, sort);

  function showAttention() {
    query = "";
    filter = "attention";
    searchInput?.focus();
  }
</script>

<div class="order-view">
  <OrderHeader
    {summary}
    {commonBack}
    {filename}
    {busy}
    {connected}
    {running}
    {phase}
    {error}
    blockedByLocal={unapprovedImages.length > 0}
    on:startFill={() => dispatch("startFill")}
    on:editPrintSettings={() => dispatch("editPrintSettings")}
    on:previewBack={(e) => dispatch("selectCard", e.detail)}
    on:changeBack={(e) => dispatch("changeArtwork", e.detail)}
  />

  {#if localImages.length}
    <div
      class="notice-banner"
      class:tone-warning={unapprovedImages.length > 0}
      class:tone-ok={unapprovedImages.length === 0}
      role="status"
    >
      <Icon name="shield" size={18} />
      <div class="notice-body">
        <p>
          {unapprovedImages.length
            ? `${unapprovedImages.length} local artwork image(s) need your approval before autofill.`
            : "Local artwork approved for this session."}
        </p>
      </div>
      <div class="notice-actions">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          disabled={busy}
          on:click={() => dispatch("reviewLocal")}>Review local images</button
        >
      </div>
    </div>
  {/if}

  <ProgressPanel
    {cards}
    {phase}
    busy={running}
    {error}
    {downloadCompleted}
    {downloadFailures}
    on:click={showAttention}
  />

  {#if error}
    <details class="error-details">
      <summary>Technical error details</summary>
      <p>{error}</p>
    </details>
  {/if}

  {#if previewError}
    <div class="notice-banner" role="status">
      <Icon name="warning" size={16} />
      <div class="notice-body"><p>{previewError}</p></div>
    </div>
  {/if}

  {#if dpiError}
    <div class="notice-banner" role="status">
      <Icon name="warning" size={16} />
      <div class="notice-body"><p>{dpiError}</p></div>
      <div class="notice-actions">
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          on:click={() => dispatch("retryDpi")}>Retry DPI</button
        >
      </div>
    </div>
  {/if}

  <section class="library" aria-labelledby="library-title">
    <div class="library-heading">
      <div class="library-title-block">
        <h2 id="library-title">Your cards</h2>
        <span class="library-summary tabular-nums">
          {summary.quantity} cards · {cards.length} artwork images
        </span>
      </div>

      <div class="library-search-group">
        <label class="search-box card-search">
          <Icon name="search" size={15} />
          <input
            bind:this={searchInput}
            bind:value={query}
            type="search"
            placeholder="Find a card…"
            aria-label="Search cards by name"
          />
          {#if query}
            <button
              type="button"
              class="search-clear"
              aria-label="Clear search"
              on:click={() => {
                query = "";
                searchInput?.focus();
              }}
            >
              <Icon name="close" size={13} />
            </button>
          {:else}
            <kbd class="search-kbd" aria-hidden="true">Ctrl F</kbd>
          {/if}
        </label>
      </div>
    </div>

    <div class="library-controls">
      <div class="segmented filters" role="group" aria-label="Filter cards">
        {#each filters as item}
          <button
            type="button"
            class:active={filter === item.value}
            aria-pressed={filter === item.value}
            on:click={() => (filter = item.value)}
          >
            {item.label}
            {#if item.value === "attention" && attentionCount}
              <span class="filter-count">{attentionCount}</span>
            {/if}
          </button>
        {/each}
      </div>

      <div class="view-controls">
        <span class="result-count tabular-nums" aria-live="polite">
          {visibleCards.length} image{visibleCards.length === 1 ? "" : "s"}
        </span>

        <label class="sort-wrap">
          <span class="sr-only">Sort cards</span>
          <Icon name="sort" size={14} />
          <select
            class="field-select sort-select"
            bind:value={sort}
            aria-label="Sort cards"
          >
            <option value="slots">Deck order</option>
            <option value="name">Name (A–Z)</option>
            <option value="dpi-asc">Lowest DPI</option>
            <option value="quantity">Most copies</option>
          </select>
        </label>

        <div class="density-toggle" role="group" aria-label="Card grid size">
          <button
            type="button"
            class:active={density === "compact"}
            aria-pressed={density === "compact"}
            title="Compact cards"
            aria-label="Compact card grid"
            on:click={() => dispatch("densityChange", "compact")}
          >
            <Icon name="grid-dense" size={14} />
          </button>
          <button
            type="button"
            class:active={density === "comfortable"}
            aria-pressed={density === "comfortable"}
            title="Comfortable cards"
            aria-label="Comfortable card grid"
            on:click={() => dispatch("densityChange", "comfortable")}
          >
            <Icon name="grid" size={14} />
          </button>
          <button
            type="button"
            class:active={density === "large"}
            aria-pressed={density === "large"}
            title="Large cards"
            aria-label="Large card grid"
            on:click={() => dispatch("densityChange", "large")}
          >
            <Icon name="grid-large" size={14} />
          </button>
        </div>
      </div>
    </div>

    {#if visibleCards.length}
      <div
        class="card-grid"
        style:--card-min={densitySizes[density]}
      >
        {#each visibleCards as card (cardKey(card))}
          <CardTile
            {card}
            disabled={busy || !connected}
            on:click={() => dispatch("selectCard", card)}
            on:changeArtwork={(event) => dispatch("changeArtwork", event.detail)}
            on:retry={(event) => dispatch("retryPreview", event.detail)}
            on:previewFailed={(event) => dispatch("previewFailed", event.detail)}
          />
        {/each}
      </div>
    {:else}
      <div class="empty-state">
        <span class="empty-state-icon">
          <Icon
            name={filter === "attention" && !query ? "check" : "search"}
            size={24}
          />
        </span>
        <h3>
          {filter === "attention" && !query
            ? "Nothing needs attention"
            : "No matching cards"}
        </h3>
        <p>
          {filter === "attention" && !query
            ? "Images with download or placement issues will appear here."
            : "Try a different name or show all cards."}
        </p>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          on:click={() => {
            query = "";
            filter = "all";
          }}>Show all cards</button
        >
      </div>
    {/if}
  </section>

  <footer class="order-footer">
    <span class="order-footer-meta tabular-nums">
      <Icon name="cards" size={14} />
      {summary.quantity} cards · {cards.length} artwork images
    </span>
    <button type="button" class="btn-link" on:click={() => dispatch("about")}>
      About &amp; licenses
    </button>
  </footer>
</div>

<style>
  .order-view {
    padding: 16px 0 28px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .library {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding-top: 4px;
  }

  .library-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 16px;
  }

  .library-title-block {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 6px 10px;
  }

  .library-title-block h2 {
    font-size: var(--text-lg);
    font-weight: 650;
    letter-spacing: -0.02em;
  }

  .library-summary {
    font-size: var(--text-sm);
    color: var(--muted);
  }

  .card-search {
    width: 248px;
  }

  .search-clear {
    display: inline-grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border: 0;
    padding: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--muted);
  }

  .search-clear:hover {
    background: var(--surface);
    color: var(--text);
  }

  .library-controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 14px;
  }

  .view-controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-left: auto;
  }

  .result-count {
    font-size: var(--text-sm);
    color: var(--muted);
    white-space: nowrap;
  }

  .sort-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--muted);
  }

  .sort-select {
    min-height: 30px;
    padding: 2px 8px;
    font-size: var(--text-sm);
    background: var(--panel);
  }

  .density-toggle {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface);
  }

  .density-toggle button {
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 26px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--muted);
    transition:
      background var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out);
  }

  .density-toggle button:hover:not(.active) {
    color: var(--text);
  }

  .density-toggle button.active {
    background: var(--panel);
    color: var(--accent);
    box-shadow: var(--shadow-xs);
  }

  .card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(var(--card-min, 158px), 100%), 1fr));
    gap: 20px 16px;
    padding-top: 4px;
  }

  .order-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
    font-size: var(--text-sm);
    color: var(--muted);
  }

  .order-footer-meta {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  @media (max-width: 900px), (max-height: 660px) {
    .order-view {
      padding: 12px 0 20px;
      gap: 10px;
    }
    .library {
      gap: 10px;
      padding-top: 0;
    }
    .card-grid {
      gap: 16px 12px;
      grid-template-columns: repeat(auto-fill, minmax(min(130px, 100%), 1fr));
    }
    .search-kbd {
      display: none;
    }
  }

  @media (max-width: 640px) {
    .library-search-group,
    .card-search {
      width: 100%;
    }
    .density-toggle {
      display: none;
    }
    .card-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
