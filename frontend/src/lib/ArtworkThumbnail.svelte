<script context="module" lang="ts">
  import { invoke, convertFileSrc } from "@tauri-apps/api/core";
  import { createArtworkPreview } from "./artwork";
  const preview = createArtworkPreview(async (driveId) =>
    convertFileSrc(await invoke<string>("artwork_thumbnail", { driveId })),
  );
</script>

<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy } from "svelte";
  import Icon from "./Icon.svelte";
  import { observePreview } from "./previewVisibility";

  export let driveId: string;
  export let label: string;
  export let retry = 0;
  export let trimBleed = false;

  const dispatch = createEventDispatcher<{
    error: string;
    loaded: { naturalWidth: number; naturalHeight: number };
  }>();
  let container: HTMLSpanElement;
  let visible = false;
  let src = "";
  let error = "";
  let loading = false;
  let generation = 0;
  let requestedId = "";

  $: if (visible) void load(driveId, retry);
  onMount(() => observePreview(container, () => (visible = true)));
  onDestroy(() => {
    generation++;
  });

  async function load(id: string, attempt: number) {
    if (requestedId === id && !error) return;
    requestedId = id;
    const token = ++generation;
    src = "";
    error = "";
    loading = true;
    try {
      const path = await preview(id, attempt > 0);
      if (token === generation) src = path;
    } catch (e) {
      if (token === generation) fail(String(e));
    }
  }

  function fail(reason: string) {
    loading = false;
    error = reason;
    dispatch("error", reason);
  }
</script>

<span
  class="artwork-preview-image"
  bind:this={container}
  aria-busy={loading}
  title={error || undefined}
>
  {#if src && !error}
    {#key src}
      <img
        {src}
        alt={label}
        class:card-bleed-img={trimBleed}
        decoding="async"
        on:load={(event) => {
          loading = false;
          const img = event.currentTarget as HTMLImageElement;
          dispatch("loaded", {
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          });
        }}
        on:error={() =>
          fail(
            "The cached preview could not be displayed. Try loading it again.",
          )}
      />
    {/key}
  {:else}
    <span class="artwork-placeholder art-placeholder">
      <Icon name="image" size={24} />
      <span>{error ? "Couldn’t load card artwork" : "Loading card artwork…"}</span>
    </span>
  {/if}
</span>

<style>
  .artwork-preview-image {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }

  .artwork-preview-image > img:not(.card-bleed-img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
