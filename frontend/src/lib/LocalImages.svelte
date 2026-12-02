<script lang="ts">
  import { createEventDispatcher, onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import Icon from "./Icon.svelte";
  import { displayName, type Card, type OrderSummary } from "./order";

  export let cards: Card[];

  const dispatch = createEventDispatcher<{
    close: void;
    applied: OrderSummary;
    busy: boolean;
  }>();

  let dialog: HTMLDialogElement;
  let busy = false;
  let error = "";

  $: local = [
    ...new Map(
      cards
        .filter((card) => card.source === "LocalFile")
        .map((card) => [card.drive_id, card]),
    ).values(),
  ];

  onMount(() => dialog.showModal());

  async function choose(card: Card, replacement = false) {
    if (busy) return;
    busy = true;
    dispatch("busy", true);
    error = "";
    try {
      const order = await invoke<OrderSummary>(
        replacement ? "replace_local_image" : "approve_local_image",
        { driveId: card.drive_id },
      );
      dispatch("applied", order);
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
      dispatch("busy", false);
    }
  }
</script>

<dialog
  bind:this={dialog}
  class="studio-dialog local-images"
  aria-labelledby="local-images-title"
  on:cancel={(event) => {
    if (busy) event.preventDefault();
  }}
  on:close={() => dispatch("close")}
>
  <header class="dialog-header">
    <div>
      <p class="eyebrow">Local file consent</p>
      <h2 id="local-images-title">Review local images</h2>
    </div>
    <button
      type="button"
      class="btn-icon"
      aria-label="Close local images review"
      disabled={busy}
      on:click={() => dialog.close()}
    >
      <Icon name="close" size={18} />
    </button>
  </header>

  <div class="dialog-body local-body">
    <p class="local-intro">
      This deck refers to files on your computer. Allow each image before
      previewing or uploading it to MakePlayingCards. A private copy is used for
      this session.
    </p>

    {#if error}
      <div class="notice-banner tone-danger" role="alert">
        <Icon name="warning" size={16} />
        <div class="notice-body"><p>{error}</p></div>
      </div>
    {/if}

    <div class="local-image-list">
      {#each local as card (card.drive_id)}
        <section class="local-card" aria-label={displayName(card)}>
          <div class="local-card-top">
            <strong>{displayName(card)}</strong>
            <span
              class="pill pill-round"
              class:pill-ok={card.local_approved}
              class:pill-warning={!card.local_approved}
            >
              <span class="status-dot" aria-hidden="true"></span>
              {card.local_approved
                ? "Image approved for this session"
                : "Not read or approved"}
            </span>
          </div>
          <code class="local-path">{card.drive_id}</code>
          <div class="local-image-actions">
            {#if !card.local_approved}
              <button
                type="button"
                class="btn btn-primary btn-sm"
                disabled={busy}
                on:click={() => choose(card)}>Allow image…</button
              >
            {/if}
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              disabled={busy}
              on:click={() => choose(card, true)}>Choose replacement…</button
            >
          </div>
        </section>
      {/each}
    </div>
  </div>

  <footer class="dialog-footer local-footer">
    <p class="local-footer-note">
      Replacing a file updates the draft. Save to keep the new reference in your
      XML.
    </p>
    <button
      type="button"
      class="btn btn-secondary"
      disabled={busy}
      on:click={() => dialog.close()}>Done</button
    >
  </footer>
</dialog>

<style>
  .local-images {
    width: min(640px, calc(100vw - 32px));
  }

  .local-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .local-intro {
    font-size: var(--text-base);
    color: var(--muted);
    line-height: 1.55;
  }

  .local-image-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .local-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--bg-inset);
  }

  .local-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }

  .local-card-top strong {
    font-size: var(--text-md);
    font-weight: 650;
  }

  .local-path {
    display: block;
    padding: 7px 10px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--panel);
    font-size: var(--text-sm);
    color: var(--muted);
    overflow-wrap: anywhere;
  }

  .local-image-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .local-footer {
    justify-content: space-between;
    gap: 14px;
  }

  .local-footer-note {
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.45;
  }
</style>
