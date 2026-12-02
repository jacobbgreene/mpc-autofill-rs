<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import type { OrderSummary } from "./order";

  export let summary: OrderSummary;
  export let busy = false;
  export let connected = false;

  const dispatch = createEventDispatcher<{
    continueImport: void;
    savedDecks: void;
  }>();

  $: lines = (summary.draft?.text ?? "").replace(/\r\n?/g, "\n").split("\n");
</script>

<section class="draft-review" aria-labelledby="draft-title">
  <div class="draft-card">
    <div class="draft-header">
      <div>
        <span class="pill pill-warning draft-pill">
          <Icon name="warning" size={12} />
          Unfinished deck
        </span>
        <h1 id="draft-title">{summary.name}</h1>
        <p class="draft-subtitle">
          This deck is saved as XML. Continue importing to fix its issues;
          autofill becomes available when the deck is complete.
        </p>
      </div>

      <div class="draft-specs">
        <span class="pill tabular-nums">
          {summary.quantity ? `${summary.quantity} cards` : "Card count pending"}
        </span>
        <span class="pill">{summary.stock}</span>
        <span class="pill" class:pill-accent={summary.foil}>
          {summary.foil ? "Foil finish" : "Non-foil"}
        </span>
      </div>
    </div>

    {#if summary.draft_error}
      <div class="notice-banner tone-danger" role="alert">
        <Icon name="warning" size={18} />
        <div class="notice-body">
          <strong>What needs attention</strong>
          <p>{summary.draft_error}</p>
        </div>
      </div>
    {:else}
      <div class="notice-banner tone-ok" role="status">
        <Icon name="check" size={18} />
        <div class="notice-body">
          <p>This deck is ready to finish. Continue import to review it.</p>
        </div>
      </div>
    {/if}

    <div class="draft-actions">
      <button
        type="button"
        class="btn btn-primary"
        disabled={busy || !connected}
        on:click={() => dispatch("continueImport")}
      >
        <Icon name="edit" size={15} />
        <span>Continue import</span>
      </button>
      <button
        type="button"
        class="btn btn-secondary"
        disabled={busy}
        on:click={() => dispatch("savedDecks")}
      >
        <Icon name="grid" size={15} />
        <span>Saved decks</span>
      </button>
    </div>

    <div class="draft-source">
      <h2>Saved decklist ({lines.length} line{lines.length === 1 ? "" : "s"})</h2>
      <div class="draft-code-box">
        <ol class="draft-lines">
          {#each lines as line}
            <li><code>{line || " "}</code></li>
          {/each}
        </ol>
      </div>
    </div>
  </div>
</section>

<style>
  .draft-review {
    max-width: 820px;
    margin: 20px auto 36px;
  }

  .draft-card {
    padding: 24px;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--panel);
    box-shadow: var(--shadow-sm);
  }

  .draft-header {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .draft-pill {
    margin-bottom: 8px;
  }

  .draft-card h1 {
    font-size: clamp(22px, 3vw, 28px);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.2;
  }

  .draft-subtitle {
    margin-top: 6px;
    font-size: var(--text-md);
    color: var(--muted);
    line-height: 1.55;
  }

  .draft-specs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .draft-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 16px;
  }

  .draft-source {
    margin-top: 22px;
    padding-top: 18px;
    border-top: 1px solid var(--border-subtle);
  }

  .draft-source h2 {
    font-size: var(--text-sm);
    font-weight: 650;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 10px;
  }

  .draft-code-box {
    max-height: 360px;
    overflow: auto;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-inset);
    padding: 10px 0;
  }

  .draft-lines {
    margin: 0;
    padding: 0 14px 0 42px;
    font-family: var(--font-mono);
    font-size: var(--text-sm);
    line-height: 1.7;
    color: var(--muted);
  }

  .draft-lines li {
    padding-left: 6px;
  }

  .draft-lines code {
    color: var(--text);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
