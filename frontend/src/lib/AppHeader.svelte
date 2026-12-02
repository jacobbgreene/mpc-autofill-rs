<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import Icon from "./Icon.svelte";
  import ThemePicker from "./ThemePicker.svelte";
  import ActionMenu, { type MenuItem } from "./ActionMenu.svelte";
  import type { OrderSummary } from "./order";

  export let summary: OrderSummary | null = null;
  export let editorMode: "edit" | "replace" | "create" | null = null;
  export let busy = false;
  export let connected = false;
  export let headerEl: HTMLElement | undefined = undefined;

  const dispatch = createEventDispatcher<{
    home: void;
    editList: void;
    continueImport: void;
    save: boolean;
    replaceDeck: void;
    importReplacement: void;
    newDeck: void;
    openOrder: void;
    about: void;
  }>();

  $: studioLabel =
    editorMode === "create"
      ? "New deck"
      : editorMode === "edit"
        ? "Edit decklist"
        : "Replace decklist";

  $: menuItems = [
    ...(!summary?.draft
      ? ([
          {
            kind: "action",
            label: "Replace deck",
            icon: "swap",
            disabled: busy,
            onSelect: () => dispatch("replaceDeck"),
          },
          {
            kind: "action",
            label: "Import replacement .txt",
            icon: "import",
            disabled: busy || !connected,
            onSelect: () => dispatch("importReplacement"),
          },
          { kind: "separator" },
          {
            kind: "action",
            label: "Save as…",
            icon: "save",
            shortcut: "Ctrl+Shift+S",
            disabled: busy || !connected,
            onSelect: () => dispatch("save", true),
          },
        ] as MenuItem[])
      : []),
    {
      kind: "action",
      label: "New deck",
      icon: "plus",
      disabled: busy || !connected,
      onSelect: () => dispatch("newDeck"),
    },
    {
      kind: "action",
      label: "Open order",
      icon: "folder",
      disabled: busy || !connected,
      onSelect: () => dispatch("openOrder"),
    },
    { kind: "separator" },
    {
      kind: "action",
      label: "About & licenses",
      icon: "info",
      onSelect: () => dispatch("about"),
    },
  ] satisfies MenuItem[];
</script>

<header
  class="app-bar"
  class:is-sticky={!!summary || !!editorMode}
  bind:this={headerEl}
>
  <div class="app-bar-inner">
    <div class="bar-left">
      {#if summary && !editorMode}
        <button
          type="button"
          class="brand-button"
          disabled={busy}
          title="Back to Saved decks"
          aria-label="MPC Autofill — Saved decks"
          on:click={() => dispatch("home")}
        >
          <span class="brand-mark"><Icon name="cards" size={18} /></span>
          <span class="brand-name">MPC <strong>Autofill</strong></span>
        </button>
        <span class="crumb-sep" aria-hidden="true">/</span>
        <span class="crumb-current" title={summary.name}>{summary.name}</span>
      {:else}
        <div class="brand">
          <span class="brand-mark"><Icon name="cards" size={18} /></span>
          <span class="brand-name">MPC <strong>Autofill</strong></span>
        </div>
        {#if editorMode}
          <span class="crumb-sep" aria-hidden="true">/</span>
          <span class="pill pill-accent studio-mode-pill">{studioLabel}</span>
        {:else}
          <span class="app-tagline">A little less work. A lot more cards.</span>
        {/if}
      {/if}
    </div>

    <div class="bar-right">
      {#if summary && !editorMode}
        <button
          type="button"
          class="btn btn-ghost btn-sm nav-decks-btn"
          disabled={busy}
          on:click={() => dispatch("home")}
        >
          <Icon name="grid" size={15} />
          <span>Saved decks</span>
        </button>
        {#if summary.draft}
          <button
            type="button"
            class="btn btn-primary btn-sm"
            disabled={busy}
            on:click={() => dispatch("continueImport")}
          >
            Continue import
          </button>
        {:else}
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            disabled={busy}
            on:click={() => dispatch("editList")}
          >
            <Icon name="edit" size={14} />
            <span>Edit list</span>
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm save-btn"
            class:has-unsaved={summary.dirty}
            disabled={busy || !connected}
            title="Save order (Ctrl+S)"
            on:click={() => dispatch("save", false)}
          >
            <Icon name="save" size={14} />
            <span>Save</span>
            {#if summary.dirty}<span class="unsaved-dot" aria-hidden="true"></span>{/if}
          </button>
        {/if}
        <ActionMenu
          label="More"
          items={menuItems}
          disabled={busy}
        />
      {:else if !editorMode}
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          on:click={() => dispatch("about")}
        >
          <Icon name="info" size={15} />
          <span class="about-label">About</span>
        </button>
      {/if}
      <ThemePicker />
    </div>
  </div>
</header>

<style>
  .app-bar {
    min-height: var(--header-height);
    border-bottom: 1px solid var(--border);
    background: var(--header-bg);
    backdrop-filter: blur(10px);
    flex-shrink: 0;
  }

  .app-bar.is-sticky {
    position: sticky;
    top: 0;
    z-index: 20;
  }

  .app-bar-inner {
    max-width: var(--shell-max-width);
    margin: 0 auto;
    min-height: var(--header-height);
    padding: 8px var(--gutter-x);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }

  .bar-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .brand,
  .brand-button {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    font-size: 15px;
    letter-spacing: -0.02em;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .brand-button {
    border: 0;
    padding: 3px 6px 3px 3px;
    margin-left: -3px;
    border-radius: var(--radius-sm);
    background: transparent;
    transition: background var(--duration-fast) var(--ease-out);
  }

  .brand-button:hover:not(:disabled) {
    background: var(--surface);
  }

  .brand-name strong {
    font-weight: 700;
  }

  .brand-mark {
    width: 30px;
    height: 30px;
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: var(--accent-soft);
    color: var(--accent);
    flex-shrink: 0;
  }

  .app-tagline {
    font-size: var(--text-sm);
    color: var(--muted);
    white-space: nowrap;
    padding-left: 4px;
    border-left: 1px solid var(--border);
  }

  .crumb-sep {
    color: var(--border-strong);
    font-size: 14px;
    user-select: none;
  }

  .crumb-current {
    font-size: var(--text-base);
    font-weight: 600;
    color: var(--text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 240px;
  }

  .studio-mode-pill {
    font-weight: 650;
  }

  .bar-right {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-shrink: 0;
  }

  .save-btn.has-unsaved {
    border-color: var(--warning);
  }

  .unsaved-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--warning);
  }

  @media (max-width: 900px) {
    .app-tagline,
    .crumb-sep,
    .crumb-current {
      display: none;
    }
  }

  @media (max-width: 720px) {
    .brand-mark {
      display: none;
    }
    .nav-decks-btn span,
    .about-label {
      display: none;
    }
  }

  @media (max-width: 560px) {
    .app-bar-inner {
      gap: 8px;
    }
    .bar-right {
      gap: 5px;
    }
  }

  @media (max-height: 480px) {
    .app-bar,
    .app-bar-inner {
      min-height: 44px;
    }
    .app-bar-inner {
      padding-top: 4px;
      padding-bottom: 4px;
    }
  }
</style>
