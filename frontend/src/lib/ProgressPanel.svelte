<script lang="ts">
  import Icon from "./Icon.svelte";
  import {
    phaseIndex,
    placementCounts,
    autofillRecovery,
    type Card,
    type Face,
  } from "./order";

  export let cards: Card[];
  export let phase: string;
  export let busy: boolean;
  export let error: string;
  export let downloadCompleted: number;
  export let downloadFailures: number;

  const steps = [
    "Prepare images",
    "Set up project",
    "Upload fronts",
    "Upload backs",
    "Review",
  ];

  let activeFace: Face;
  $: active = !!(phase || busy || error);
  $: step = phaseIndex(phase);
  $: counts = placementCounts(cards);
  $: activeFace = step === 2 ? "front" : "back";
  $: faceCounts = placementCounts(cards, activeFace);
  $: uploading = phase === "uploading-fronts" || phase === "uploading-backs";
  $: attention = counts.attention > 0 || downloadFailures > 0;
  $: title = error
    ? "Autofill stopped"
    : ({
        downloading: "Preparing your card images",
        "starting-browser": "Opening the automation browser",
        "awaiting-sign-in": "Your turn: sign in to MakePlayingCards",
        configuring: "Setting up your project",
        "uploading-fronts": "Adding card fronts",
        "paging-to-backs": "Getting ready for card backs",
        "uploading-backs": "Adding card backs",
        "paging-to-review": "Opening project review",
        done: attention
          ? "Ready for review · check missing images"
          : "Your project is ready for review",
      }[phase] ?? "Ready when you are");
  $: description = error
    ? autofillRecovery(phase, error)
    : phase === "awaiting-sign-in"
      ? "Sign in in the Chrome window. Autofill will continue automatically."
      : phase === "done"
        ? `${counts.inserted} images added · ${counts.skipped} skipped. Review your cards in Chrome before ordering.`
        : phase === "downloading"
          ? `${downloadCompleted} of ${cards.length} images processed${downloadFailures ? ` · ${downloadFailures} failed` : ""}`
          : uploading
            ? `${faceCounts.inserted} of ${faceCounts.total} ${activeFace} images added${faceCounts.skipped ? ` · ${faceCounts.skipped} skipped` : ""}`
            : busy
              ? "Autofill is working in Chrome. You can keep browsing your cards here."
              : "Start autofill to prepare your images and open MakePlayingCards in Chrome.";
</script>

{#if active}
  <section
    class="autofill-runner"
    class:is-attention={phase === "awaiting-sign-in" ||
      (phase === "done" && attention)}
    class:is-done={phase === "done" && !attention && !error}
    class:is-error={!!error}
    aria-label="Autofill progress"
  >
    <ol class="step-track">
      {#each steps as label, index}
        <li
          class:is-active={step === index}
          class:is-complete={step > index || phase === "done"}
          aria-current={step === index ? "step" : undefined}
        >
          <span class="step-dot">
            {#if step > index || phase === "done"}
              <Icon name="check" size={12} />
            {:else}
              {index + 1}
            {/if}
          </span>
          <span class="step-label">{label}</span>
        </li>
      {/each}
    </ol>

    <div class="runner-body">
      <span
        class="runner-icon"
        class:is-working={busy && phase !== "awaiting-sign-in" && !error}
      >
        <Icon
          name={error || (phase === "done" && attention)
            ? "warning"
            : phase === "awaiting-sign-in"
              ? "browser"
              : phase === "done"
                ? "check"
                : busy
                  ? "upload"
                  : "cards"}
          size={19}
        />
      </span>

      <div
        class="progress-copy"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <h2>{title}</h2>
        <p>{description}</p>
      </div>

      {#if counts.attention}
        <button type="button" class="btn btn-secondary btn-sm attention-btn" on:click>
          <span>{counts.attention} need attention</span>
          <Icon name="arrow" size={14} />
        </button>
      {/if}
    </div>

    {#if busy && !error && phase !== "awaiting-sign-in"}
      {#if phase === "downloading" && cards.length}
        <progress
          value={downloadCompleted}
          max={cards.length}
          aria-label="Image preparation"
        ></progress>
      {:else if uploading && faceCounts.total}
        <progress
          value={faceCounts.inserted + faceCounts.skipped}
          max={faceCounts.total}
          aria-label={`Processing ${activeFace} images`}
        ></progress>
      {:else}
        <progress aria-label="Setting up MakePlayingCards"></progress>
      {/if}
    {/if}
  </section>
{/if}

<style>
  .autofill-runner {
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--panel);
    box-shadow: var(--shadow-sm);
    overflow: hidden;
  }

  .autofill-runner.is-attention {
    border-color: var(--warning);
  }

  .autofill-runner.is-done {
    border-color: var(--ok);
  }

  .autofill-runner.is-error {
    border-color: var(--fail);
  }

  .step-track {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    padding: 12px 18px;
    list-style: none;
    border-bottom: 1px solid var(--border-subtle);
    background: var(--bg-inset);
  }

  .step-track li {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: var(--text-sm);
    font-weight: 500;
    color: var(--muted);
    flex: 1;
    white-space: nowrap;
  }

  .step-track li:not(:last-child)::after {
    content: "";
    height: 1px;
    background: var(--border);
    flex: 1;
    margin-left: 6px;
  }

  .step-track li:last-child {
    flex: 0;
  }

  .step-dot {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--surface);
    color: var(--muted);
    font-size: var(--text-xs);
    font-weight: 700;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }

  .step-track li.is-active {
    color: var(--accent);
    font-weight: 650;
  }

  .step-track li.is-active .step-dot {
    background: var(--button-bg);
    color: var(--button-text);
  }

  .step-track li.is-complete .step-dot {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .runner-body {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 18px;
  }

  .runner-icon {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-sm);
    display: grid;
    place-items: center;
    background: var(--accent-soft);
    color: var(--accent);
    flex-shrink: 0;
  }

  .is-attention .runner-icon {
    background: var(--warning-soft);
    color: var(--warning);
  }

  .is-done .runner-icon {
    background: var(--ok-soft);
    color: var(--ok);
  }

  .is-error .runner-icon {
    background: var(--fail-soft);
    color: var(--fail);
  }

  .progress-copy {
    flex: 1;
    min-width: 0;
  }

  .progress-copy h2 {
    font-size: var(--text-md);
    font-weight: 650;
    line-height: 1.35;
  }

  .is-attention .progress-copy h2 {
    color: var(--warning);
  }

  .is-done .progress-copy h2 {
    color: var(--ok);
  }

  .is-error .progress-copy h2 {
    color: var(--fail);
  }

  .progress-copy p {
    margin-top: 2px;
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.5;
  }

  .attention-btn {
    flex-shrink: 0;
    border-color: var(--warning);
    color: var(--warning);
  }

  progress {
    display: block;
    border: 0;
    width: 100%;
    height: 3px;
    background: var(--surface);
    color: var(--accent);
    accent-color: var(--accent);
    appearance: none;
  }

  progress::-webkit-progress-bar {
    background: var(--surface);
  }

  progress::-webkit-progress-value {
    background: var(--accent);
    transition: width 0.2s var(--ease-out);
  }

  progress::-moz-progress-bar {
    background: var(--accent);
  }

  progress:indeterminate {
    background: linear-gradient(
      90deg,
      var(--surface) 0%,
      var(--accent) 50%,
      var(--surface) 100%
    );
    background-size: 200% 100%;
    animation: progress-slide 1.8s linear infinite;
  }

  progress:indeterminate::-webkit-progress-bar {
    background: transparent;
  }

  .is-working :global(svg) {
    animation: pulse-work 1.6s ease-in-out infinite;
  }

  @keyframes progress-slide {
    to {
      background-position: -200% 0;
    }
  }

  @keyframes pulse-work {
    50% {
      opacity: 0.45;
    }
  }

  @media (max-width: 720px) {
    .step-track {
      padding: 10px 12px;
      gap: 6px;
    }
    .step-track li {
      flex: 1;
      flex-direction: column;
      white-space: normal;
      text-align: center;
      font-size: var(--text-xs);
      gap: 4px;
    }
    .step-track li:last-child {
      flex: 1;
    }
    .step-track li::after {
      display: none;
    }
    .runner-body {
      flex-wrap: wrap;
      padding: 12px 14px;
    }
  }
</style>
