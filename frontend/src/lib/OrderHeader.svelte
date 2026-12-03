<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import { dpiLabel } from "./artwork";
  import {
    cardKey,
    displayName,
    needsAttention,
    type Card,
    type OrderSummary,
  } from "./order";

  export let summary: OrderSummary;
  export let commonBack: Card | null = null;
  export let filename: string;
  export let busy = false;
  export let connected = false;
  export let running = false;
  export let phase = "";
  export let error = "";
  export let blockedByLocal = false;

  const dispatch = createEventDispatcher<{
    startFill: void;
    editPrintSettings: void;
    previewBack: Card;
    changeBack: Card;
  }>();
</script>

<section class="order-header" aria-labelledby="order-title">
  <div class="order-identity">
    <div class="title-row">
      <h1 id="order-title">{summary.name}</h1>
      <div class="order-save-state">
        <span
          class="pill pill-round save-status"
          class:pill-warning={summary.dirty}
          class:pill-ok={!summary.dirty}
          class:unsaved={summary.dirty}
          role="status"
        >
          <span class="status-dot" aria-hidden="true"></span>
          {summary.dirty ? "Unsaved changes" : "Saved"}
        </span>
        <span
          class="order-filename"
          title={summary.path || "Save to choose an XML file"}
        >
          {filename}
        </span>
      </div>
    </div>

    <div class="spec-row">
      <span class="pill tabular-nums">
        <Icon name="cards" size={13} />
        {summary.quantity} card{summary.quantity === 1 ? "" : "s"}
      </span>
      <span class="pill" title={summary.stock}>{summary.stock}</span>
      <span class="pill" class:pill-accent={summary.foil}>
        {#if summary.foil}<Icon name="sparkles" size={12} />{/if}
        {summary.foil ? "Foil finish" : "Non-foil"}
      </span>
      <button
        type="button"
        class="btn-link edit-specs-btn"
        disabled={busy}
        on:click={() => dispatch("editPrintSettings")}
      >
        <Icon name="sliders" size={13} />
        <span>Edit print settings</span>
      </button>
    </div>
  </div>

  <div class="order-cta-group">
    {#if commonBack}
      <div
        class="pinned-back"
        class:needs-attention={needsAttention(commonBack)}
      >
        <button
          type="button"
          class="pinned-back-thumb"
          aria-label={`Inspect common back ${displayName(commonBack)}`}
          title="Inspect common cardback"
          on:click={() => commonBack && dispatch("previewBack", commonBack)}
        >
          {#if commonBack.thumb && commonBack.thumbStatus !== "failed"}
            <img
              class="card-bleed-img"
              src={commonBack.thumb}
              alt=""
              decoding="async"
            />
          {:else}
            <Icon name="cards" size={16} />
          {/if}
        </button>
        <div class="pinned-back-info">
          <span class="pinned-back-label">Common back</span>
          <strong title={displayName(commonBack)}>{displayName(commonBack)}</strong>
          <span class="pinned-back-dpi tabular-nums">{dpiLabel(commonBack.dpi)}</span>
        </div>
        <button
          type="button"
          class="btn btn-subtle btn-sm common-back-change"
          data-card-key={cardKey(commonBack)}
          disabled={busy || !connected}
          aria-label={`Change common cardback ${displayName(commonBack)}`}
          on:click={() => commonBack && dispatch("changeBack", commonBack)}
        >
          <Icon name="swap" size={13} />
          <span>Swap</span>
        </button>
      </div>
    {/if}

    <div class="start-wrap">
      <button
        type="button"
        class="btn btn-primary btn-lg start-btn"
        on:click={() => dispatch("startFill")}
        disabled={busy || !connected || blockedByLocal}
        title={blockedByLocal
          ? "Approve local artwork before starting autofill"
          : undefined}
      >
        <Icon name={running ? "clock" : "arrow"} size={17} />
        <span>
          {running
            ? "Autofill in progress"
            : phase === "done"
              ? "Start new project"
              : error
                ? "Start over"
                : "Start autofill"}
        </span>
      </button>
      <span class="start-hint">
        {blockedByLocal
          ? "Approve local artwork first"
          : phase === "done" || error
            ? "Creates a new project in Chrome"
            : "Opens MakePlayingCards in Chrome"}
      </span>
    </div>
  </div>
</section>

<style>
  .order-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 14px 20px;
    padding: 16px 18px;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--panel);
    box-shadow: var(--shadow-xs);
  }

  .order-identity {
    flex: 1 1 280px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .title-row {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 8px 12px;
    min-width: 0;
  }

  .order-identity h1 {
    font-size: clamp(19px, 2.3vw, 24px);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  .order-save-state {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    max-width: 100%;
  }

  .save-status {
    font-size: var(--text-xs);
    font-weight: 650;
  }

  .order-filename {
    font-size: var(--text-sm);
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 240px;
  }

  .spec-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 8px;
  }

  .spec-row .pill {
    font-size: var(--text-sm);
  }

  .edit-specs-btn {
    margin-left: 2px;
  }

  .order-cta-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    margin-left: auto;
  }

  .pinned-back {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 10px 7px 8px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--bg-inset);
    max-width: 280px;
  }

  .pinned-back.needs-attention {
    border-color: var(--fail);
    background: var(--fail-soft);
  }

  .pinned-back-thumb {
    position: relative;
    width: 34px;
    aspect-ratio: var(--card-trim-ratio);
    padding: 0;
    border: 0;
    border-radius: var(--card-corner-radius);
    overflow: hidden;
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--card-edge-ring);
    color: var(--accent);
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }

  .pinned-back-info {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.25;
  }

  .pinned-back-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .pinned-back-info strong {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pinned-back-dpi {
    font-size: var(--text-xs);
    color: var(--muted);
  }

  .start-wrap {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
  }

  .start-btn {
    min-width: 168px;
  }

  .start-hint {
    font-size: var(--text-xs);
    color: var(--muted);
  }

  @media (max-width: 900px), (max-height: 660px) {
    .order-header {
      padding: 12px 14px;
      gap: 10px 14px;
    }
    .pinned-back {
      display: none;
    }
    .start-hint {
      display: none;
    }
    .start-btn {
      min-height: 36px;
      padding: 0 14px;
      min-width: 140px;
      font-size: var(--text-base);
    }
  }

  @media (max-width: 640px) {
    .order-cta-group {
      width: 100%;
      margin-left: 0;
    }
    .start-wrap {
      width: 100%;
      align-items: stretch;
    }
  }
</style>
