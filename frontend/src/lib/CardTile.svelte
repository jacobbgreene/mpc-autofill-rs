<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import { dpiLabel } from "./artwork";
  import {
    cardKey,
    displayName,
    dpiQuality,
    needsAttention,
    statusLabels,
    type Card,
  } from "./order";

  export let card: Card;
  export let disabled = false;

  const dispatch = createEventDispatcher<{
    changeArtwork: Card;
    retry: Card;
    previewFailed: Card;
  }>();

  let broken = false;
  $: if (card.thumb) broken = false;
  $: attention = needsAttention(card);
  $: quality = dpiQuality(card.dpi);
  $: showStatus = card.status !== "pending" || (card.source === "LocalFile" && !card.local_approved);
  $: roleBadge = card.cardback
    ? "Common back"
    : card.face === "back"
      ? "Back"
      : card.source === "LocalFile"
        ? card.local_approved
          ? "Local"
          : "Needs approval"
        : "";
</script>

<div class="card-slot">
  <button
    type="button"
    class="card-tile"
    class:needs-attention={attention}
    on:click
    aria-label={`Preview ${card.name}, ${card.face}, ${statusLabels[card.status]}`}
  >
    <span
      class="card-art"
      class:has-image={!!(card.thumb && card.thumbStatus !== "failed" && !broken)}
    >
      {#if card.thumb && card.thumbStatus !== "failed" && !broken}
        <img
          class="card-bleed-img"
          src={card.thumb}
          alt=""
          loading="lazy"
          decoding="async"
          on:error={() => {
            broken = true;
            dispatch("previewFailed", card);
          }}
        />
      {:else}
        <span class="art-placeholder">
          <Icon name={card.source === "LocalFile" && !card.local_approved ? "shield" : "image"} size={24} />
          <span>
            {card.source === "LocalFile"
              ? card.local_approved
                ? "Couldn’t open this local image"
                : "Approve this local image to see its artwork"
              : card.thumbStatus === "failed" || broken
                ? "Couldn’t load card artwork. Retry below."
                : "Loading card artwork…"}
          </span>
        </span>
      {/if}

      {#if roleBadge}
        <span
          class="role-badge"
          class:is-warning={card.source === "LocalFile" && !card.local_approved}
        >
          {roleBadge}
        </span>
      {/if}

      {#if card.slots.length > 1}
        <span class="quantity-badge tabular-nums">×{card.slots.length}</span>
      {/if}

      <span class="preview-scrim" aria-hidden="true">
        <Icon name="zoom-in" size={14} />
        <span>Inspect</span>
      </span>
    </span>

    <span class="card-meta">
      <span class="card-name" title={displayName(card)}>{displayName(card)}</span>
      <span class="card-subrow">
        <span
          class="card-dpi tabular-nums"
          class:is-low={quality === "low"}
          title="Original artwork resolution reported by MPC Autofill"
        >
          {dpiLabel(card.dpi)}
        </span>
        {#if showStatus}
          <span
            class="card-status"
            class:downloaded={card.status === "downloaded"}
            class:uploading={card.status === "uploading"}
            class:inserted={card.status === "inserted"}
            class:download-failed={card.status === "download-failed"}
            class:skipped={card.status === "skipped"}
            class:interrupted={card.status === "interrupted"}
            class:is-local-unapproved={card.source === "LocalFile" && !card.local_approved}
          >
            <Icon
              name={attention
                ? "warning"
                : card.status === "inserted"
                  ? "check"
                  : card.status === "uploading"
                    ? "upload"
                    : card.status === "downloaded"
                      ? "import"
                      : "clock"}
              size={12}
            />
            <span>
              {card.source === "LocalFile" && !card.local_approved && card.status === "pending"
                ? "Approval needed"
                : statusLabels[card.status]}
            </span>
          </span>
        {/if}
      </span>
    </span>
  </button>

  <div class="card-actions">
    {#if (broken || card.thumbStatus === "failed") && card.source !== "LocalFile"}
      <button
        type="button"
        class="btn btn-secondary btn-sm retry-card-preview"
        aria-label={`Retry preview for ${displayName(card)}`}
        title={card.thumbError}
        on:click={() => {
          broken = false;
          dispatch("retry", card);
        }}
      >
        <Icon name="refresh" size={12} />
        <span>Retry</span>
      </button>
    {/if}
    <button
      type="button"
      class="card-change-art"
      data-card-key={cardKey(card)}
      {disabled}
      aria-label={`Change artwork for ${displayName(card)}, ${card.face}`}
      on:click={() => dispatch("changeArtwork", card)}
    >
      <Icon name="swap" size={13} />
      <span>{card.cardback ? "Change back" : "Change artwork"}</span>
    </button>
  </div>
</div>

<style>
  .card-slot {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .card-tile {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    text-align: left;
    min-width: 0;
    border-radius: var(--radius-md);
    scroll-margin-top: calc(var(--app-bar-height, 56px) + 16px);
  }

  .card-art {
    display: block;
    position: relative;
    width: 100%;
    aspect-ratio: var(--card-trim-ratio);
    border-radius: var(--card-corner-radius);
    overflow: hidden;
    background: var(--surface);
    box-shadow:
      0 0 0 1px var(--card-edge-ring),
      var(--shadow-xs);
    transition:
      transform var(--duration-fast) var(--ease-out),
      box-shadow var(--duration-fast) var(--ease-out);
  }

  .card-art.has-image {
    background: transparent;
  }

  .card-art.has-image::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--card-edge-highlight);
    pointer-events: none;
    z-index: 1;
  }

  .card-tile:hover .card-art,
  .card-tile:focus-visible .card-art {
    transform: translateY(-2px);
    box-shadow:
      0 0 0 1.5px var(--accent),
      var(--shadow-sm);
  }

  .needs-attention .card-art {
    box-shadow: 0 0 0 2px var(--fail);
  }

  .role-badge,
  .quantity-badge {
    position: absolute;
    bottom: 8px;
    z-index: 2;
    padding: 2px 7px;
    border-radius: var(--radius-xs);
    font-size: var(--text-xs);
    font-weight: 650;
    line-height: 1.4;
    background: var(--card-scrim);
    color: #ffffff;
    backdrop-filter: blur(4px);
  }

  .role-badge {
    left: 8px;
    max-width: calc(100% - 52px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .role-badge.is-warning {
    background: var(--warning);
    color: #ffffff;
  }

  .quantity-badge {
    right: 8px;
  }

  .preview-scrim {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    background: rgba(15, 16, 26, 0.45);
    color: #ffffff;
    font-size: var(--text-sm);
    font-weight: 600;
    opacity: 0;
    transition: opacity var(--duration-fast) var(--ease-out);
    pointer-events: none;
  }

  .card-tile:hover .preview-scrim,
  .card-tile:focus-visible .preview-scrim {
    opacity: 1;
  }

  .card-meta {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    padding: 0 2px;
  }

  .card-name {
    font-size: var(--text-base);
    font-weight: 600;
    line-height: 1.35;
    color: var(--text);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
    min-height: 2.7em;
  }

  .card-subrow {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 8px;
    min-height: 18px;
  }

  .card-dpi {
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.3;
  }

  .card-dpi.is-low {
    color: var(--warning);
    font-weight: 600;
  }

  .card-status {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: var(--text-xs);
    font-weight: 600;
    line-height: 1.3;
    color: var(--muted);
  }

  .card-status.downloaded,
  .card-status.uploading {
    color: var(--accent);
  }

  .card-status.inserted {
    color: var(--ok);
  }

  .card-status.download-failed,
  .card-status.skipped,
  .card-status.interrupted {
    color: var(--fail);
  }

  .card-status.is-local-unapproved {
    color: var(--warning);
  }

  .card-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: auto;
  }

  .card-change-art {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    flex: 1;
    min-height: 28px;
    padding: 0 8px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: var(--bg-inset);
    color: var(--muted);
    font-size: var(--text-sm);
    font-weight: 550;
    transition:
      background var(--duration-fast) var(--ease-out),
      border-color var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out);
  }

  .card-change-art:hover:not(:disabled) {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
  }

  .retry-card-preview {
    min-height: 28px;
    padding: 0 8px;
  }
</style>
