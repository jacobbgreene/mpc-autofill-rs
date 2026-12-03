<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import ArtworkGallery from "./ArtworkGallery.svelte";
  import ArtworkThumbnail from "./ArtworkThumbnail.svelte";
  import CardPreview from "./CardPreview.svelte";
  import type { ArtworkSearch, ArtworkChoice } from "./artwork";
  import type { ImageState } from "./draft";

  export let image: ImageState;
  export let search: ArtworkSearch;
  export let disabled = false;

  const dispatch = createEventDispatcher<{
    choose: ArtworkChoice;
    load: number;
    edit: number;
    retry: void;
  }>();

  $: name = image.item.query;
  $: face = image.item.face;
  $: selected = image.choice;
  $: query = selected?.query ?? name;
  $: count = selected?.count ?? 0;
  $: busy = image.busy;
  $: error = image.error;
  $: notFound = image.status === "no-match" && !selected;

  let variant: number | undefined = 1;
  let previousChoice: ArtworkChoice | null = null;
  let gallery = false;
  let previewOpen = false;
  let previewFailed = false;
  let previewRetry = 0;

  $: if (selected !== previousChoice) {
    previousChoice = selected;
    variant = selected ? selected.index + 1 : 1;
    previewFailed = false;
    previewRetry = 0;
  }

  function load(index: number) {
    dispatch("load", index);
  }

  function choose(choice: ArtworkChoice) {
    dispatch("choose", choice);
  }

  function jump() {
    const next = Number(variant);
    if (!Number.isInteger(next) || next < 1 || next > count) {
      variant = selected ? selected.index + 1 : 1;
      return;
    }
    load(next - 1);
  }
</script>

<article
  class="artwork-card"
  class:artwork-not-found={notFound}
  aria-label={`${name} ${face} artwork`}
  aria-busy={busy}
>
  <header class="art-card-header">
    <div class="art-card-title-row">
      <h3 title={name}>{name}</h3>
      {#if face === "back"}
        <span class="pill pill-accent face-tag">Reverse</span>
      {/if}
    </div>
    <div class="artwork-entry-links">
      <button
        type="button"
        class="line-chip edit-chip"
        {disabled}
        on:click={() => dispatch("edit", image.item.source_lines[0])}
      >
        Edit entry
      </button>
      {#each image.item.source_lines as line}
        <button
          type="button"
          class="line-chip tabular-nums"
          {disabled}
          on:click={() => dispatch("edit", line)}>Line {line}</button
        >
      {/each}
    </div>
  </header>

  {#if notFound}
    <div class="artwork-not-found-label">
      <Icon name="warning" size={15} />
      <strong>Card not found</strong>
    </div>
  {/if}

  <div class="artwork-stage">
    <button
      type="button"
      class="artwork-card-preview"
      aria-label={`Preview artwork for ${name} (${face})`}
      title="Preview artwork"
      disabled={busy || disabled || !selected}
      on:click={() => (previewOpen = true)}
    >
      {#if selected}
        {#key selected.art.drive_id}
          <ArtworkThumbnail
            driveId={selected.art.drive_id}
            label={selected.art.label}
            retry={previewRetry}
            trimBleed
            on:error={() => (previewFailed = true)}
            on:loaded={() => (previewFailed = false)}
          />
        {/key}
      {:else}
        <span class="art-placeholder" class:is-error={notFound}>
          <Icon name={notFound ? "warning" : "image"} size={24} />
          <span>
            {busy
              ? "Finding artwork…"
              : notFound
                ? "Check the name in your decklist"
                : "Find artwork"}
          </span>
        </span>
      {/if}
    </button>

    {#if count > 1 || selected}
      <button
        type="button"
        class="variant-arrow previous"
        aria-label={`Previous artwork for ${name} (${face})`}
        disabled={busy || disabled || !selected || selected.index === 0}
        on:click={() => selected && load(selected.index - 1)}
      >
        <Icon name="chevron-left" size={16} />
      </button>
      <button
        type="button"
        class="variant-arrow next"
        aria-label={`Next artwork for ${name} (${face})`}
        disabled={busy || disabled || !selected || selected.index + 1 >= count}
        on:click={() => selected && load(selected.index + 1)}
      >
        <Icon name="chevron-right" size={16} />
      </button>
    {/if}

    {#if busy && selected}
      <span class="variant-loading">Loading…</span>
    {/if}
  </div>

  <div class="artwork-card-details">
    <div class="status-and-stepper">
      {#if !notFound}
        <p
          class="artwork-match-status"
          class:is-ok={image.status === "selected"}
          class:is-fail={image.status === "failed"}
        >
          {image.status === "searching"
            ? "Searching…"
            : image.status === "no-match"
              ? "No matches"
              : image.status === "failed"
                ? "Search failed"
                : "Artwork selected"}
        </p>
      {/if}

      {#if count || !selected}
        <form class="variant-field" on:submit|preventDefault={jump}>
          <label>
            <span>Art</span>
            <input
              type="number"
              min="1"
              max={Math.max(count, 1)}
              step="1"
              bind:value={variant}
              on:change={jump}
              aria-label={`Artwork number for ${name} (${face})`}
              disabled={busy || disabled || !count}
            />
          </label>
          <span class="tabular-nums">of {count || "—"}</span>
          {#if selected}<span class="selected-check"><Icon name="check" size={13} /></span>{/if}
        </form>
      {/if}
    </div>

    <p
      class="artwork-credit tabular-nums"
      title={selected ? `${selected.art.source} · ${selected.art.dpi} DPI` : ""}
    >
      {selected
        ? `${selected.art.source}${selected.art.dpi ? ` · ${selected.art.dpi} DPI` : ""}`
        : busy
          ? "Searching MPC Autofill"
          : "No artwork selected"}
    </p>

    {#if error}
      <p class="artwork-card-error">{error}</p>
      <button
        type="button"
        class="btn-link"
        disabled={busy || disabled}
        on:click={() => dispatch("retry")}>Retry</button
      >
    {/if}

    {#if previewFailed}
      <button
        type="button"
        class="btn-link retry-preview"
        on:click={() => {
          previewFailed = false;
          previewRetry++;
        }}>Retry preview</button
      >
    {/if}

    <button
      type="button"
      class="btn btn-secondary btn-sm browse-artwork"
      {disabled}
      on:click={() => (gallery = true)}
    >
      <Icon name="grid" size={13} />
      <span>{selected ? "Choose different artwork" : "Find artwork"}</span>
    </button>
  </div>
</article>

{#if previewOpen && selected}
  <CardPreview
    artwork={selected.art}
    on:close={() => (previewOpen = false)}
  />
{/if}

{#if gallery}
  <ArtworkGallery
    {search}
    title={name}
    {query}
    {selected}
    editableEntry
    on:edit={() => {
      gallery = false;
      dispatch("edit", image.item.source_lines[0]);
    }}
    on:close={() => (gallery = false)}
    on:choose={(event) => {
      choose(event.detail);
      gallery = false;
    }}
  />
{/if}

<style>
  .artwork-card {
    display: flex;
    flex-direction: column;
    min-width: 0;
    align-self: start;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--panel);
    box-shadow: var(--shadow-xs);
    overflow: hidden;
  }

  .artwork-card.artwork-not-found {
    border-color: var(--fail);
    box-shadow: 0 0 0 1px var(--fail);
  }

  .art-card-header {
    padding: 10px 10px 8px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .art-card-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    min-width: 0;
  }

  .artwork-card h3 {
    font-size: var(--text-base);
    font-weight: 650;
    line-height: 1.3;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    min-width: 0;
  }

  .face-tag {
    font-size: 10px;
    padding: 1px 6px;
    flex-shrink: 0;
  }

  .artwork-entry-links {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .line-chip {
    border: 0;
    padding: 2px 6px;
    min-height: 22px;
    border-radius: 4px;
    background: var(--surface);
    color: var(--muted);
    font-size: var(--text-xs);
    font-weight: 600;
    transition:
      background var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out);
  }

  .line-chip:hover:not(:disabled) {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .edit-chip {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .artwork-not-found-label {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 10px 8px;
    padding: 6px 8px;
    border-radius: 6px;
    background: var(--fail-soft);
    color: var(--fail);
    font-size: var(--text-sm);
  }

  .artwork-stage {
    position: relative;
    padding: 0 10px;
  }

  .artwork-card-preview {
    display: block;
    width: 100%;
    padding: 0;
    aspect-ratio: var(--card-trim-ratio);
    border: 0;
    border-radius: var(--card-corner-radius);
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--card-edge-ring);
    overflow: hidden;
    cursor: zoom-in;
  }

  .artwork-not-found .artwork-card-preview:disabled {
    opacity: 1;
    cursor: default;
  }

  .art-placeholder.is-error {
    color: var(--fail);
    background: var(--fail-soft);
    font-weight: 600;
  }

  .variant-arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    display: grid;
    place-items: center;
    width: 28px;
    height: 34px;
    padding: 0;
    border: 1px solid var(--border-strong);
    border-radius: 7px;
    background: var(--panel);
    color: var(--text);
    box-shadow: var(--shadow-sm);
    opacity: 0.92;
    transition:
      background var(--duration-fast) var(--ease-out),
      border-color var(--duration-fast) var(--ease-out),
      color var(--duration-fast) var(--ease-out);
  }

  .variant-arrow.previous {
    left: 14px;
  }

  .variant-arrow.next {
    right: 14px;
  }

  .variant-arrow:hover:not(:disabled) {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
  }

  .variant-arrow:disabled {
    opacity: 0.35;
  }

  .variant-loading {
    position: absolute;
    bottom: 8px;
    left: 50%;
    transform: translateX(-50%);
    padding: 3px 9px;
    border-radius: var(--radius-pill);
    background: var(--card-scrim);
    color: #ffffff;
    font-size: var(--text-xs);
    font-weight: 600;
  }

  .artwork-card-details {
    padding: 9px 10px 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .status-and-stepper {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .artwork-match-status {
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--muted);
  }

  .artwork-match-status.is-ok {
    color: var(--ok);
  }

  .artwork-match-status.is-fail {
    color: var(--fail);
  }

  .variant-field {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: var(--text-sm);
    color: var(--muted);
  }

  .variant-field label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  .variant-field input {
    width: 48px;
    min-height: 26px;
    padding: 2px 4px;
    border: 1px solid var(--control-border);
    border-radius: 5px;
    background: var(--bg-inset);
    color: var(--text);
    text-align: center;
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }

  .selected-check {
    margin-left: auto;
    color: var(--ok);
    display: inline-flex;
  }

  .artwork-credit {
    font-size: var(--text-xs);
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .artwork-card-error {
    font-size: var(--text-xs);
    line-height: 1.45;
    color: var(--fail);
    overflow-wrap: anywhere;
  }

  .browse-artwork {
    width: 100%;
    margin-top: 2px;
  }

  @media (max-height: 660px) {
    .artwork-card-preview {
      aspect-ratio: auto;
      height: 168px;
    }
  }
</style>
