<script lang="ts">
  import { createEventDispatcher, onMount } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import Icon from "./Icon.svelte";
  import {
    extractStockCode,
    type OrderSummary,
    type StockCode,
  } from "./order";

  export let summary: OrderSummary;

  const dispatch = createEventDispatcher<{
    close: void;
    applied: OrderSummary;
  }>();

  let dialog: HTMLDialogElement;
  let name = summary.name;
  let stock: StockCode = extractStockCode(summary.stock);
  let foil = summary.foil;
  let busy = false;
  let error = "";

  $: if (stock === "P10") foil = false;
  $: trimmedName = name.trim();
  $: changed =
    trimmedName !== summary.name ||
    stock !== extractStockCode(summary.stock) ||
    foil !== summary.foil;
  $: canSubmit = !busy && trimmedName.length > 0;

  onMount(() => {
    dialog.showModal();
  });

  function close() {
    if (busy) return;
    dialog?.close();
    dispatch("close");
  }

  async function submit() {
    if (!canSubmit) return;
    if (!changed) {
      close();
      return;
    }
    busy = true;
    error = "";
    try {
      const text = await invoke<string>("get_decklist");
      const edited = await invoke<OrderSummary>("edit_decklist", {
        text,
        selections: [],
        options: {
          name: trimmedName,
          stock,
          foil,
          cardback: null,
        },
      });
      dialog?.close();
      dispatch("applied", edited);
    } catch (e) {
      error = `Could not update print settings: ${String(e)}`;
    } finally {
      busy = false;
    }
  }
</script>

<dialog
  bind:this={dialog}
  class="studio-dialog print-dialog"
  aria-labelledby="print-settings-dialog-title"
  on:cancel={(event) => {
    event.preventDefault();
    close();
  }}
>
  <header class="dialog-header">
    <div>
      <p class="eyebrow">Order configuration</p>
      <h2 id="print-settings-dialog-title">Print settings</h2>
    </div>
    <button
      type="button"
      class="btn-icon"
      aria-label="Close print settings"
      disabled={busy}
      on:click={close}
    >
      <Icon name="close" size={18} />
    </button>
  </header>

  <form class="print-form" on:submit|preventDefault={submit}>
    <div class="dialog-body print-fields">
      {#if error}
        <div class="notice-banner tone-danger" role="alert">
          <Icon name="warning" size={16} />
          <div class="notice-body"><p>{error}</p></div>
        </div>
      {/if}

      <label class="form-field">
        <span class="field-label">Deck name</span>
        <input
          class="field-input"
          bind:value={name}
          maxlength="200"
          disabled={busy}
          required
        />
      </label>

      <label class="form-field">
        <span class="field-label">Cardstock</span>
        <select
          class="field-select"
          aria-label="Cardstock"
          bind:value={stock}
          disabled={busy}
        >
          <option value="S27">S27 · Smooth (270 gsm)</option>
          <option value="S30">S30 · Standard Smooth (300 gsm)</option>
          <option value="S33">S33 · Superior Smooth (330 gsm)</option>
          <option value="M31">M31 · Linen (310 gsm)</option>
          <option value="P10">P10 · Plastic (No foil)</option>
        </select>
      </label>

      <div class="foil-row">
        <label class="toggle-field" class:is-disabled={busy || stock === "P10"}>
          <input
            type="checkbox"
            bind:checked={foil}
            disabled={busy || stock === "P10"}
          />
          <span>Foil finish</span>
        </label>
        <p class="field-hint">
          {stock === "P10"
            ? "Foil finish is unavailable for P10 Plastic cardstock."
            : "Applies MakePlayingCards holographic foil across the deck."}
        </p>
      </div>

      <p class="save-note">
        Changes apply as unsaved edits until you click <strong>Save</strong>.
        Renaming a saved deck suggests a new XML filename.
      </p>
    </div>

    <footer class="dialog-footer">
      <button
        type="button"
        class="btn btn-secondary"
        disabled={busy}
        on:click={close}>Cancel</button
      >
      <button type="submit" class="btn btn-primary" disabled={!canSubmit}>
        <Icon name="check" size={15} />
        <span>{busy ? "Applying…" : "Apply changes"}</span>
      </button>
    </footer>
  </form>
</dialog>

<style>
  .print-dialog {
    width: min(460px, calc(100vw - 32px));
  }

  .print-form {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
  }

  .print-fields {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .form-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field-label {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--text);
  }

  .foil-row {
    padding: 12px 14px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-inset);
  }

  .field-hint {
    margin-top: 6px;
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.45;
  }

  .save-note {
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.5;
  }
</style>
