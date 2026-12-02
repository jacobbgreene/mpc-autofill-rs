<script lang="ts">
  import { tick } from "svelte";
  import Icon from "./Icon.svelte";
  import { readTheme, saveTheme, themes, type Theme } from "./theme";

  let theme: Theme = readTheme();
  let open = false;
  let root: HTMLDivElement;
  let trigger: HTMLButtonElement;
  let optionButtons: HTMLButtonElement[] = [];

  const lightThemes = themes.filter((item) => item.group === "light");
  const darkThemes = themes.filter((item) => item.group === "dark");
  const orderedThemes = [...lightThemes, ...darkThemes];

  $: active = themes.find((item) => item.value === theme) ?? themes[0];

  async function toggle() {
    open = !open;
    if (open) {
      await tick();
      const index = orderedThemes.findIndex((item) => item.value === theme);
      optionButtons[index >= 0 ? index : 0]?.focus();
    }
  }

  function close(restoreFocus = false) {
    if (!open) return;
    open = false;
    if (restoreFocus) trigger?.focus();
  }

  function choose(value: Theme) {
    theme = value;
    saveTheme(value);
    close(true);
  }

  function onKeydown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    const currentIndex = optionButtons.findIndex(
      (btn) => btn === document.activeElement,
    );
    if (currentIndex < 0) return;
    let next = -1;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      next = (currentIndex + 1) % orderedThemes.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      next = (currentIndex - 1 + orderedThemes.length) % orderedThemes.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = orderedThemes.length - 1;
    }
    if (next >= 0) {
      event.preventDefault();
      optionButtons[next]?.focus();
    }
  }

  function onWindowPointerDown(event: PointerEvent) {
    if (open && root && !root.contains(event.target as Node)) close(false);
  }
</script>

<svelte:window on:pointerdown={onWindowPointerDown} on:keydown={onKeydown} />

<div class="theme-switcher" bind:this={root}>
  <button
    bind:this={trigger}
    type="button"
    class="theme-trigger"
    aria-label="Appearance"
    aria-haspopup="listbox"
    aria-expanded={open}
    title={`Appearance: ${active.label}`}
    on:click={toggle}
  >
    <span
      class="swatch-dot"
      style:--swatch-bg={active.swatchBg}
      style:--swatch-accent={active.swatchAccent}
      aria-hidden="true"
    ></span>
    <span class="theme-trigger-label">{active.label.replace(" (Default)", "")}</span>
    <Icon name="chevron-down" size={14} />
  </button>

  {#if open}
    <div
      class="theme-popover"
      role="listbox"
      aria-label="Appearance"
      tabindex="-1"
    >
      <div class="theme-group">
        <span class="theme-group-label">Light</span>
        <div class="theme-grid">
          {#each lightThemes as option, i}
            <button
              bind:this={optionButtons[i]}
              type="button"
              role="option"
              class="theme-option"
              class:is-selected={option.value === theme}
              aria-selected={option.value === theme}
              data-theme-value={option.value}
              on:click={() => choose(option.value)}
            >
              <span
                class="swatch-chip"
                style:--swatch-bg={option.swatchBg}
                style:--swatch-panel={option.swatchPanel}
                style:--swatch-accent={option.swatchAccent}
                aria-hidden="true"
              ></span>
              <span class="theme-option-label">{option.label}</span>
              {#if option.value === theme}
                <span class="theme-check"><Icon name="check" size={14} /></span>
              {/if}
            </button>
          {/each}
        </div>
      </div>

      <div class="theme-divider" role="separator"></div>

      <div class="theme-group">
        <span class="theme-group-label">Dark</span>
        <div class="theme-grid">
          {#each darkThemes as option, i}
            <button
              bind:this={optionButtons[lightThemes.length + i]}
              type="button"
              role="option"
              class="theme-option"
              class:is-selected={option.value === theme}
              aria-selected={option.value === theme}
              data-theme-value={option.value}
              on:click={() => choose(option.value)}
            >
              <span
                class="swatch-chip"
                style:--swatch-bg={option.swatchBg}
                style:--swatch-panel={option.swatchPanel}
                style:--swatch-accent={option.swatchAccent}
                aria-hidden="true"
              ></span>
              <span class="theme-option-label">{option.label}</span>
              {#if option.value === theme}
                <span class="theme-check"><Icon name="check" size={14} /></span>
              {/if}
            </button>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .theme-switcher {
    position: relative;
    flex-shrink: 0;
  }

  .theme-trigger {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 32px;
    padding: 0 9px;
    border: 1px solid var(--control-border);
    border-radius: var(--radius-sm);
    background: var(--panel);
    color: var(--text);
    font-size: var(--text-sm);
    font-weight: 550;
    box-shadow: var(--shadow-xs);
    transition:
      background var(--duration-fast) var(--ease-out),
      border-color var(--duration-fast) var(--ease-out);
  }

  .theme-trigger:hover {
    background: var(--surface);
    border-color: var(--muted);
  }

  .theme-trigger-label {
    max-width: 82px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .swatch-dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 1px solid var(--border-strong);
    background: linear-gradient(
      135deg,
      var(--swatch-bg) 50%,
      var(--swatch-accent) 50%
    );
    flex-shrink: 0;
  }

  .theme-popover {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 40;
    width: min(312px, calc(100vw - 24px));
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--bg-elevated);
    box-shadow: var(--shadow-md);
  }

  .theme-group-label {
    display: block;
    padding: 2px 6px 6px;
    font-size: var(--text-xs);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .theme-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
  }

  .theme-divider {
    height: 1px;
    background: var(--border-subtle);
    margin: 8px 2px;
  }

  .theme-option {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    padding: 5px 8px;
    border: 1px solid transparent;
    border-radius: 7px;
    background: transparent;
    color: var(--text);
    font-size: var(--text-sm);
    font-weight: 500;
    text-align: left;
    min-width: 0;
    transition:
      background var(--duration-fast) var(--ease-out),
      border-color var(--duration-fast) var(--ease-out);
  }

  .theme-option:hover {
    background: var(--surface);
  }

  .theme-option.is-selected {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }

  .swatch-chip {
    position: relative;
    width: 18px;
    height: 18px;
    border-radius: 5px;
    border: 1px solid var(--border-strong);
    background: var(--swatch-bg);
    flex-shrink: 0;
    overflow: hidden;
  }

  .swatch-chip::after {
    content: "";
    position: absolute;
    inset: 4px;
    border-radius: 2px;
    background: var(--swatch-accent);
  }

  .theme-option-label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .theme-check {
    display: inline-flex;
    color: var(--accent);
    flex-shrink: 0;
  }

  @media (max-width: 640px) {
    .theme-trigger-label {
      display: none;
    }
  }
</style>
