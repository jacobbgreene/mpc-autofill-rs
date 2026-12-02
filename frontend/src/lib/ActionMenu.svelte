<script context="module" lang="ts">
  export type MenuItem =
    | {
        kind: "action";
        label: string;
        icon?: string;
        shortcut?: string;
        disabled?: boolean;
        onSelect: () => void;
      }
    | { kind: "separator"; label?: string };
</script>

<script lang="ts">
  import { tick } from "svelte";
  import Icon from "./Icon.svelte";

  export let label = "More";
  export let ariaLabel = "";
  export let items: MenuItem[] = [];
  export let disabled = false;

  let open = false;
  let root: HTMLDivElement;
  let trigger: HTMLButtonElement;
  let menu: HTMLDivElement;

  async function toggle() {
    if (disabled) return;
    open = !open;
    if (open) {
      await tick();
      const first = menu?.querySelector<HTMLButtonElement>(
        'button[role="menuitem"]:not(:disabled)',
      );
      first?.focus();
    }
  }

  function close(restoreFocus = false) {
    if (!open) return;
    open = false;
    if (restoreFocus) trigger?.focus();
  }

  function activate(item: Extract<MenuItem, { kind: "action" }>) {
    if (item.disabled) return;
    open = false;
    item.onSelect();
  }

  function onKeydown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    const buttons = Array.from(
      menu?.querySelectorAll<HTMLButtonElement>(
        'button[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    if (!buttons.length) return;
    const index = buttons.findIndex((btn) => btn === document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      buttons[(index + 1) % buttons.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      buttons[(index - 1 + buttons.length) % buttons.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      buttons[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      buttons[buttons.length - 1]?.focus();
    }
  }

  function onWindowPointerDown(event: PointerEvent) {
    if (open && root && !root.contains(event.target as Node)) close(false);
  }
</script>

<svelte:window on:pointerdown={onWindowPointerDown} on:keydown={onKeydown} />

<div class="action-menu" bind:this={root}>
  <button
    bind:this={trigger}
    type="button"
    class="btn btn-secondary btn-sm action-menu-trigger"
    aria-label={ariaLabel || undefined}
    aria-haspopup="menu"
    aria-expanded={open}
    {disabled}
    on:click={toggle}
  >
    <span>{label}</span>
    <Icon name="chevron-down" size={14} />
  </button>

  {#if open}
    <div class="action-menu-popover" role="menu" bind:this={menu}>
      {#each items as item}
        {#if item.kind === "separator"}
          <div class="menu-sep" role="separator">
            {#if item.label}<span>{item.label}</span>{/if}
          </div>
        {:else}
          <button
            type="button"
            role="menuitem"
            class="menu-item"
            disabled={item.disabled}
            on:click={() => activate(item)}
          >
            {#if item.icon}
              <span class="menu-item-icon"><Icon name={item.icon} size={15} /></span>
            {/if}
            <span class="menu-item-label">{item.label}</span>
            {#if item.shortcut}
              <kbd class="menu-shortcut">{item.shortcut}</kbd>
            {/if}
          </button>
        {/if}
      {/each}
    </div>
  {/if}
</div>

<style>
  .action-menu {
    position: relative;
    flex-shrink: 0;
  }

  .action-menu-popover {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 40;
    min-width: 214px;
    padding: 5px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    box-shadow: var(--shadow-md);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .menu-sep {
    margin: 4px 6px;
    border-top: 1px solid var(--border-subtle);
  }

  .menu-sep span {
    display: block;
    padding-top: 6px;
    font-size: var(--text-xs);
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .menu-item {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    min-height: 32px;
    padding: 5px 9px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--text);
    font-size: var(--text-sm);
    font-weight: 500;
    text-align: left;
    transition: background var(--duration-fast) var(--ease-out);
  }

  .menu-item:hover:not(:disabled) {
    background: var(--surface);
  }

  .menu-item-icon {
    display: inline-flex;
    color: var(--muted);
  }

  .menu-item-label {
    flex: 1;
    white-space: nowrap;
  }

  .menu-shortcut {
    font-family: var(--font-sans);
    font-size: var(--text-xs);
    color: var(--muted);
    padding-left: 8px;
  }
</style>
