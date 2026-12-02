<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import SavedDecks from "./SavedDecks.svelte";

  export let disabled = false;
  export let busy = false;
  export let dragging = false;

  const dispatch = createEventDispatcher<{
    select: string;
    open: boolean;
    paste: void;
    about: void;
  }>();
</script>

<div class="home-hub">
  <section class="quickstart-card" class:is-dragging={dragging} aria-label="Start or open a deck">
    <div class="quickstart-lead">
      <span class="quickstart-icon" aria-hidden="true">
        <Icon name="import" size={22} />
      </span>
      <div class="quickstart-copy">
        <h1>
          {dragging ? "Drop your file to open" : "Start a deck or drop a file"}
        </h1>
        <p>
          Drop a <code>.txt</code> decklist or <code>.xml</code> order anywhere in
          this window, or choose an action.
        </p>
      </div>
    </div>

    <div class="quickstart-actions">
      <button
        type="button"
        class="btn btn-primary"
        {disabled}
        on:click={() => dispatch("open", true)}
      >
        <Icon name="import" size={16} />
        <span>Import .txt decklist</span>
      </button>
      <button
        type="button"
        class="btn btn-secondary"
        {disabled}
        on:click={() => dispatch("paste")}
      >
        <Icon name="file-text" size={16} />
        <span>Paste a decklist</span>
      </button>
      <button
        type="button"
        class="btn btn-secondary"
        {disabled}
        on:click={() => dispatch("open", false)}
      >
        <Icon name="folder" size={16} />
        <span>{busy ? "Opening…" : "Open deck…"}</span>
      </button>
    </div>
  </section>

  <SavedDecks
    {disabled}
    on:select={(event) => dispatch("select", event.detail)}
    on:about={() => dispatch("about")}
  />
</div>

<style>
  .home-hub {
    padding: 22px 0 36px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .quickstart-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px 24px;
    padding: 18px 20px;
    border: 1px dashed var(--drop-border);
    border-radius: var(--radius-lg);
    background: var(--panel);
    box-shadow: var(--shadow-sm);
    transition:
      background var(--duration-fast) var(--ease-out),
      border-color var(--duration-fast) var(--ease-out),
      box-shadow var(--duration-fast) var(--ease-out);
  }

  .quickstart-card.is-dragging {
    background: var(--accent-soft);
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--ring);
  }

  .quickstart-lead {
    display: flex;
    align-items: center;
    gap: 14px;
    flex: 1 1 280px;
    min-width: 0;
  }

  .quickstart-icon {
    width: 42px;
    height: 42px;
    border-radius: var(--radius-md);
    background: var(--accent-soft);
    color: var(--accent);
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }

  .quickstart-copy h1 {
    font-size: var(--text-lg);
    font-weight: 650;
    letter-spacing: -0.02em;
    line-height: 1.3;
  }

  .quickstart-copy p {
    margin-top: 3px;
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.5;
  }

  .quickstart-copy code {
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--surface);
    color: var(--text);
    font-size: var(--text-xs);
  }

  .quickstart-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  @media (max-width: 640px) {
    .home-hub {
      padding: 14px 0 24px;
      gap: 18px;
    }

    .quickstart-card {
      padding: 14px;
    }

    .quickstart-actions {
      width: 100%;
    }

    .quickstart-actions .btn {
      flex: 1 1 auto;
    }
  }
</style>
