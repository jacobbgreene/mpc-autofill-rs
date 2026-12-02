<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import ArtworkThumbnail from "./ArtworkThumbnail.svelte";
  import type { Artwork } from "./artwork";
  import { dpiLabel } from "./artwork";
  import {
    displayName,
    dpiQuality,
    needsAttention,
    statusLabels,
    type Card,
  } from "./order";

  export let card: Card | null = null;
  export let artwork: Artwork | null = null;
  export let editable = false;
  export let disabled = false;
  export let canPrev = false;
  export let canNext = false;
  export let positionLabel = "";

  const dispatch = createEventDispatcher<{
    close: void;
    changeArtwork: Card;
    retry: Card;
    previewFailed: Card;
    prev: void;
    next: void;
  }>();

  let dialog: HTMLDialogElement;
  let broken = false;
  let retry = 0;

  $: if (card?.thumb) broken = false;
  $: if (artwork?.drive_id) {
    broken = false;
    retry = 0;
  }
  $: if (dialog && (card || artwork) && !dialog.open) dialog.showModal();
  $: if (dialog && !card && !artwork && dialog.open) dialog.close();
  $: activeDpi = artwork ? artwork.dpi : card?.dpi;
  $: quality = dpiQuality(activeDpi);

  function onWindowKeydown(event: KeyboardEvent) {
    if (!dialog?.open) return;
    const openDialogs = document.querySelectorAll("dialog[open]");
    if (openDialogs[openDialogs.length - 1] !== dialog) return;
    if (event.key === "ArrowLeft" && canPrev) {
      event.preventDefault();
      dispatch("prev");
    } else if (event.key === "ArrowRight" && canNext) {
      event.preventDefault();
      dispatch("next");
    }
  }
</script>

<svelte:window on:keydown={onWindowKeydown} />

<dialog
  bind:this={dialog}
  class="inspector-dialog"
  class:artwork-detail={!!artwork}
  aria-labelledby="preview-title"
  on:cancel={(event) => {
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  }}
  on:close={() => dispatch("close")}
>
  {#if card || artwork}
    <div class="inspector-stage">
      {#if canPrev}
        <button
          type="button"
          class="stage-nav stage-prev"
          aria-label="Previous card"
          title="Previous card (Left arrow)"
          on:click={() => dispatch("prev")}
        >
          <Icon name="chevron-left" size={20} />
        </button>
      {/if}

      <div class="preview-art">
        {#if artwork}
          {#key artwork.drive_id}
            <ArtworkThumbnail
              driveId={artwork.drive_id}
              label={artwork.label}
              {retry}
              on:error={() => {
                broken = true;
                if (card) dispatch("previewFailed", card);
              }}
              on:loaded={() => (broken = false)}
            />
          {/key}
        {:else if card?.thumb && card.thumbStatus !== "failed" && !broken}
          <img
            src={card.thumb}
            alt={card.name}
            on:error={() => (broken = true)}
          />
        {:else}
          <div class="art-placeholder">
            <Icon name={card?.source === "LocalFile" && !card.local_approved ? "shield" : "image"} size={36} />
            <span>
              {card?.source === "LocalFile"
                ? card.local_approved
                  ? "Couldn’t open this local image. Check it in Review local images."
                  : "Allow this image in Review local images to see its artwork."
                : card?.thumbStatus === "failed" || broken
                  ? "Couldn’t load card artwork. Use Retry preview to try again."
                  : "Loading card artwork…"}
            </span>
          </div>
        {/if}
      </div>

      {#if canNext}
        <button
          type="button"
          class="stage-nav stage-next"
          aria-label="Next card"
          title="Next card (Right arrow)"
          on:click={() => dispatch("next")}
        >
          <Icon name="chevron-right" size={20} />
        </button>
      {/if}
    </div>

    <div class="inspector-sidebar">
      <div class="inspector-top">
        <span class="eyebrow">
          {#if artwork}
            Artwork preview
          {:else if card}
            {card.cardback ? "Common cardback" : `${card.face} image`}
          {/if}
        </span>
        <div class="inspector-top-right">
          {#if positionLabel}
            <span class="pill pill-round tabular-nums">{positionLabel}</span>
          {/if}
          <form method="dialog" class="dialog-close">
            <button
              type="submit"
              class="btn-icon"
              aria-label="Close preview"
            >
              <Icon name="close" size={18} />
            </button>
          </form>
        </div>
      </div>

      {#if artwork}
        <h2 id="preview-title">{artwork.label}</h2>
        <dl class="spec-grid">
          <div>
            <dt>Artist / Source</dt>
            <dd>{artwork.source}</dd>
          </div>
          <div>
            <dt>Resolution</dt>
            <dd class="tabular-nums">
              {artwork.dpi} DPI
              {#if quality === "high"}
                <span class="pill pill-ok quality-pill">High-res</span>
              {:else if quality === "low"}
                <span class="pill pill-warning quality-pill">Lower-res</span>
              {/if}
            </dd>
          </div>
        </dl>

        {#if broken}
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            on:click={() => {
              broken = false;
              retry++;
            }}
          >
            <Icon name="refresh" size={14} />
            <span>Retry preview</span>
          </button>
        {/if}
      {:else if card}
        <h2 id="preview-title">{displayName(card)}</h2>

        <dl class="spec-grid">
          <div>
            <dt>Resolution</dt>
            <dd class="tabular-nums">
              <span>{dpiLabel(card.dpi)}</span>
              {#if quality === "high"}
                <span class="pill pill-ok quality-pill">High-res</span>
              {:else if quality === "low"}
                <span class="pill pill-warning quality-pill">Lower-res</span>
              {/if}
            </dd>
          </div>

          <div>
            <dt>Status</dt>
            <dd>
              <span
                class="pill"
                class:pill-ok={card.status === "inserted"}
                class:pill-accent={card.status === "downloaded" || card.status === "uploading"}
                class:pill-danger={needsAttention(card) && card.source !== "LocalFile"}
                class:pill-warning={card.source === "LocalFile" && !card.local_approved}
              >
                {statusLabels[card.status]}
              </span>
            </dd>
          </div>

          <div>
            <dt>Copies</dt>
            <dd class="tabular-nums">
              Used in {card.slots.length} card slot{card.slots.length === 1 ? "" : "s"}
            </dd>
          </div>

          <div>
            <dt>Source</dt>
            <dd>
              {card.source === "LocalFile"
                ? card.local_approved
                  ? "Local file (Approved)"
                  : "Local file (Pending approval)"
                : "MPC Autofill"}
            </dd>
          </div>
        </dl>

        <details class="slot-details">
          <summary>Card slots ({card.slots.length})</summary>
          <p class="slot-list tabular-nums">
            {card.slots.map((slot) => `#${slot + 1}`).join(", ") || "No slots assigned"}
          </p>
        </details>

        {#if card.error}
          <details class="error-details" open>
            <summary>Error details</summary>
            <p>{card.error}</p>
          </details>
        {/if}

        <div class="inspector-actions">
          {#if (broken || card.thumbStatus === "failed") && card.source !== "LocalFile"}
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              on:click={() => {
                broken = false;
                if (card) dispatch("retry", card);
              }}
            >
              <Icon name="refresh" size={14} />
              <span>Retry preview</span>
            </button>
          {/if}

          {#if editable}
            <button
              type="button"
              class="btn btn-primary preview-change-art"
              {disabled}
              on:click={() => card && dispatch("changeArtwork", card)}
            >
              <Icon name="swap" size={15} />
              <span>{card.cardback ? "Change back" : "Change artwork"}</span>
            </button>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
</dialog>

<style>
  .inspector-dialog {
    width: min(860px, calc(100vw - 32px));
    max-height: calc(100dvh - 32px);
    overflow: hidden;
  }

  .inspector-dialog[open] {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(260px, 1fr);
  }

  .inspector-stage {
    position: relative;
    display: grid;
    place-items: center;
    padding: 24px;
    background: var(--bg-inset);
    border-right: 1px solid var(--border);
    min-height: 0;
  }

  .preview-art {
    width: 100%;
    max-width: 360px;
    aspect-ratio: 5 / 7;
    max-height: calc(100dvh - 96px);
    border-radius: var(--radius-md);
    overflow: hidden;
    background: var(--surface);
    border: 1px solid var(--border);
    box-shadow: var(--shadow-md);
  }

  .preview-art img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }

  .stage-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 36px;
    height: 44px;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-sm);
    background: var(--panel);
    color: var(--text);
    display: grid;
    place-items: center;
    box-shadow: var(--shadow-sm);
    z-index: 2;
    transition:
      background var(--duration-fast) var(--ease-out),
      border-color var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out);
  }

  .stage-nav:hover {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
  }

  .stage-prev {
    left: 10px;
  }

  .stage-next {
    right: 10px;
  }

  .inspector-sidebar {
    padding: 18px 22px 22px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    overflow-y: auto;
    min-width: 0;
  }

  .inspector-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .inspector-top-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .dialog-close {
    margin: 0;
  }

  .inspector-sidebar h2 {
    font-size: var(--text-xl);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  .spec-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 10px;
    margin: 0;
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--bg-inset);
  }

  .spec-grid > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: var(--text-sm);
  }

  .spec-grid dt {
    color: var(--muted);
    font-weight: 500;
    flex-shrink: 0;
  }

  .spec-grid dd {
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    color: var(--text);
    text-align: right;
  }

  .quality-pill {
    font-size: var(--text-xs);
    padding: 1px 6px;
  }

  .slot-details {
    font-size: var(--text-sm);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 9px 12px;
    background: var(--panel);
  }

  .slot-details summary {
    font-weight: 600;
  }

  .slot-list {
    margin-top: 8px;
    max-height: 110px;
    overflow: auto;
    color: var(--muted);
    line-height: 1.6;
  }

  .inspector-actions {
    margin-top: auto;
    padding-top: 6px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .preview-change-art {
    flex: 1;
  }

  @media (max-width: 680px) {
    .inspector-dialog[open] {
      grid-template-columns: 1fr;
    }
    .inspector-stage {
      padding: 16px;
      border-right: 0;
      border-bottom: 1px solid var(--border);
    }
    .preview-art {
      max-height: 44dvh;
      width: auto;
    }
  }
</style>
