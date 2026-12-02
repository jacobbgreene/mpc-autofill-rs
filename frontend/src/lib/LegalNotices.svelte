<script lang="ts">
  import license from "../../../LICENSE?raw";
  import notices from "../../../NOTICE.md?raw";
  import Icon from "./Icon.svelte";

  let dialog: HTMLDialogElement;

  export function open() {
    if (dialog && !dialog.open) dialog.showModal();
  }
</script>

<dialog
  class="studio-dialog legal-dialog"
  bind:this={dialog}
  aria-labelledby="legal-title"
>
  <header class="dialog-header">
    <div>
      <p class="eyebrow">About this application</p>
      <h2 id="legal-title">MPC Autofill (Rust)</h2>
    </div>
    <button
      type="button"
      class="btn-icon"
      aria-label="Close about and licenses"
      on:click={() => dialog.close()}
    >
      <Icon name="close" />
    </button>
  </header>

  <div class="dialog-body legal-body">
    <p>
      An unofficial Rust/Tauri adaptation of MPC Autofill by chilli-axe and
      contributors, maintained separately from the upstream project.
    </p>
    <p>
      Rust/Tauri modifications copyright © 2026 jacobbgreene and contributors.
    </p>
    <p>
      You may redistribute and modify this software under the GNU General Public
      License version 3 only (GPL-3.0-only). It comes without any warranty,
      including merchantability or fitness for a particular purpose.
    </p>
    <p>
      Source repository:
      <code>https://github.com/jacobbgreene/mpc-autofill-rs</code>
    </p>
    <p>
      If you received an installer without repository access, obtain its
      matching source archive from the person who supplied it.
    </p>
    <details>
      <summary>Attribution and modification notices</summary>
      <pre>{notices}</pre>
    </details>
    <details>
      <summary>GNU General Public License v3 — full text</summary>
      <pre>{license}</pre>
    </details>
  </div>

  <footer class="dialog-footer">
    <button
      type="button"
      class="btn btn-secondary"
      on:click={() => dialog.close()}>Close</button
    >
  </footer>
</dialog>

<style>
  .legal-dialog {
    width: min(720px, calc(100vw - 32px));
  }

  .legal-body {
    line-height: 1.6;
    font-size: var(--text-base);
  }

  .legal-body p + p {
    margin-top: 10px;
  }

  details {
    margin-top: 16px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-inset);
    padding: 10px 12px;
  }

  summary {
    font-weight: 600;
    font-size: var(--text-sm);
  }

  pre,
  code {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: var(--text-sm);
  }

  pre {
    margin: 10px 0 0;
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius-xs);
    background: var(--panel);
    max-height: 280px;
    overflow: auto;
  }
</style>
