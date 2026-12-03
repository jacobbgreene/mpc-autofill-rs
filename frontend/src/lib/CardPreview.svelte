<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import ArtworkThumbnail from "./ArtworkThumbnail.svelte";
  import type { Artwork } from "./artwork";
  import { dpiLabel } from "./artwork";
  import { classifyImageAspect, localAspectNotice } from "./cardFrame";
  import {
    cardKey,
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
  let viewMode: "trimmed" | "bleed" = "trimmed";
  let imageLoaded = false;
  let imageDimensions: { width: number; height: number } | null = null;
  let lastTargetKey = "";

  $: targetKey = artwork
    ? `art:${artwork.drive_id}`
    : card
      ? `card:${cardKey(card)}:${card.thumb ?? ""}`
      : "";

  $: if (targetKey !== lastTargetKey) {
    lastTargetKey = targetKey;
    broken = false;
    imageLoaded = false;
    imageDimensions = null;
    retry = 0;
    if (!targetKey) {
      viewMode = "trimmed";
    }
  }

  $: if (dialog && (card || artwork) && !dialog.open) dialog.showModal();
  $: if (dialog && !card && !artwork && dialog.open) dialog.close();
  $: activeDpi = artwork ? artwork.dpi : card?.dpi;
  $: quality = dpiQuality(activeDpi);
  $: hasImage = artwork
    ? !broken
    : !!(card?.thumb && card.thumbStatus !== "failed" && !broken);
  $: showBleedMode = viewMode === "bleed" && imageLoaded && hasImage;
  $: aspectKind = imageDimensions
    ? classifyImageAspect(imageDimensions.width, imageDimensions.height)
    : null;
  $: aspectNotice = card ? localAspectNotice(card.source, aspectKind) : "";

  function trackImageLoad(node: HTMLImageElement) {
    const report = () => {
      if (node.naturalWidth > 0 && node.naturalHeight > 0) {
        broken = false;
        imageLoaded = true;
        imageDimensions = {
          width: node.naturalWidth,
          height: node.naturalHeight,
        };
      }
    };
    if (node.complete && node.naturalWidth > 0) {
      report();
    }
    node.addEventListener("load", report);
    return {
      destroy() {
        node.removeEventListener("load", report);
      },
    };
  }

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
    <div class="inspector-stage" class:has-nav={canPrev || canNext}>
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

      <div class="stage-main">
        <div
          class="preview-slot"
          class:is-bleed={showBleedMode}
          class:is-loaded={imageLoaded && hasImage}
        >
          <div class="preview-art">
            {#if artwork}
              {#key artwork.drive_id}
                <ArtworkThumbnail
                  driveId={artwork.drive_id}
                  label={artwork.label}
                  {retry}
                  trimBleed={!showBleedMode}
                  on:error={() => {
                    broken = true;
                    imageLoaded = false;
                    imageDimensions = null;
                    if (card) dispatch("previewFailed", card);
                  }}
                  on:loaded={(event) => {
                    broken = false;
                    imageLoaded = true;
                    imageDimensions = {
                      width: event.detail.naturalWidth,
                      height: event.detail.naturalHeight,
                    };
                  }}
                />
              {/key}
            {:else if card?.thumb && card.thumbStatus !== "failed" && !broken}
              {#key targetKey}
                <img
                  src={card.thumb}
                  alt={card.name}
                  class:card-bleed-img={!showBleedMode}
                  class:bleed-full-img={showBleedMode}
                  use:trackImageLoad
                  on:error={() => {
                    broken = true;
                    imageLoaded = false;
                    imageDimensions = null;
                  }}
                />
              {/key}
            {:else}
              <div class="art-placeholder">
                <Icon
                  name={card?.source === "LocalFile" && !card.local_approved
                    ? "shield"
                    : "image"}
                  size={36}
                />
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

          {#if showBleedMode}
            <div class="bleed-guides" aria-hidden="true">
              <div class="trim-guide"></div>
              <div class="safe-guide"></div>
            </div>
          {/if}
        </div>

        {#if hasImage}
          <div class="stage-controls">
            <div
              class="segmented preview-mode-toggle"
              role="group"
              aria-label="Card preview framing"
            >
              <button
                type="button"
                class:active={viewMode === "trimmed"}
                aria-pressed={viewMode === "trimmed"}
                disabled={!imageLoaded}
                on:click={() => (viewMode = "trimmed")}
              >
                Printed card
              </button>
              <button
                type="button"
                class:active={viewMode === "bleed"}
                aria-pressed={viewMode === "bleed"}
                disabled={!imageLoaded}
                on:click={() => (viewMode = "bleed")}
              >
                Full bleed
              </button>
            </div>

            <div class="stage-caption">
              {#if showBleedMode}
                <span class="bleed-legend">
                  <span class="legend-item">
                    <span class="legend-swatch swatch-trim" aria-hidden="true"></span>
                    Cut line (63×88 mm)
                  </span>
                  <span class="legend-item">
                    <span class="legend-swatch swatch-safe" aria-hidden="true"></span>
                    Safe area
                  </span>
                </span>
              {:else}
                <span class="preview-caption">63 × 88 mm printed preview</span>
              {/if}
            </div>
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

        {#if aspectNotice}
          <p class="aspect-notice" role="status">
            <Icon name="info" size={14} />
            <span>{aspectNotice}</span>
          </p>
        {/if}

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
    width: min(880px, calc(100vw - 32px));
    max-height: calc(100dvh - 32px);
    overflow: hidden;
  }

  .inspector-dialog[open] {
    display: grid;
    grid-template-columns: minmax(0, 1.18fr) minmax(260px, 1fr);
  }

  .inspector-stage {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 18px 24px 16px;
    background: var(--bg-inset);
    border-right: 1px solid var(--border);
    min-height: 0;
    min-width: 0;
  }

  .inspector-stage.has-nav {
    padding-inline: 54px;
  }

  .stage-main {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .preview-slot {
    position: relative;
    width: min(100%, 364px, calc((100dvh - 178px) * 816 / 1110));
    aspect-ratio: var(--card-bleed-ratio);
  }

  .preview-art {
    position: absolute;
    inset: var(--card-trim-inset-y) var(--card-trim-inset-x);
    border-radius: var(--card-corner-radius);
    overflow: hidden;
    background: var(--surface);
    box-shadow:
      0 0 0 1px var(--card-edge-ring),
      var(--card-preview-shadow);
  }

  .preview-slot.is-loaded .preview-art {
    background: transparent;
  }

  .preview-slot.is-loaded .preview-art::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--card-edge-highlight);
    pointer-events: none;
    z-index: 2;
  }

  .preview-slot.is-bleed .preview-art {
    inset: 0;
    border-radius: 3px;
  }

  .preview-art .bleed-full-img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .bleed-guides {
    position: absolute;
    inset: 0;
    border-radius: 3px;
    overflow: hidden;
    pointer-events: none;
    z-index: 3;
    animation: guide-fade var(--duration-fast) var(--ease-out);
  }

  .trim-guide {
    position: absolute;
    inset: var(--card-trim-inset-y) var(--card-trim-inset-x);
    border-radius: var(--card-corner-radius);
    box-shadow:
      0 0 0 999px rgba(10, 12, 20, 0.42),
      0 0 0 1px rgba(10, 12, 20, 0.72);
    border: 1.5px dashed rgba(255, 255, 255, 0.92);
  }

  .safe-guide {
    position: absolute;
    inset: var(--card-safe-inset-y) var(--card-safe-inset-x);
    border-radius: 3.2% / 2.3%;
    border: 1px dashed rgba(120, 210, 255, 0.72);
    box-shadow: 0 0 0 1px rgba(10, 12, 20, 0.35);
  }

  @keyframes guide-fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .stage-controls {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    max-width: 100%;
  }

  .preview-mode-toggle {
    padding: 2px;
    border-radius: 8px;
  }

  .preview-mode-toggle button {
    min-height: 24px;
    padding: 0 10px;
    font-size: var(--text-xs);
  }

  .stage-caption {
    min-height: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--text-xs);
    color: var(--muted);
    line-height: 1.4;
  }

  .bleed-legend {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 12px;
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }

  .legend-swatch {
    width: 12px;
    height: 0;
    border-top-width: 1.5px;
    border-top-style: dashed;
  }

  .swatch-trim {
    border-top-color: var(--text);
  }

  .swatch-safe {
    border-top-color: #3ea6e8;
  }

  .aspect-notice {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    padding: 9px 11px;
    border: 1px solid var(--warning);
    border-radius: var(--radius-sm);
    background: var(--warning-soft);
    color: var(--warning);
    font-size: var(--text-xs);
    line-height: 1.45;
  }

  .aspect-notice :global(svg) {
    margin-top: 1px;
    flex-shrink: 0;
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
      padding: 14px 16px 12px;
      border-right: 0;
      border-bottom: 1px solid var(--border);
    }
    .inspector-stage.has-nav {
      padding-inline: 50px;
    }
    .preview-slot {
      width: min(100%, 290px, calc(42dvh * 816 / 1110));
    }
  }
</style>
