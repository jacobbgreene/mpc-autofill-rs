<script lang="ts">
  import { createEventDispatcher, onMount, onDestroy, tick } from "svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { open, confirm } from "@tauri-apps/plugin-dialog";
  import Icon from "./Icon.svelte";
  import ArtworkCard from "./ArtworkCard.svelte";
  import ArtworkGallery from "./ArtworkGallery.svelte";
  import ArtworkThumbnail from "./ArtworkThumbnail.svelte";
  import {
    createArtworkSearch,
    type ArtworkChoice,
    type ArtworkResults,
  } from "./artwork";
  import {
    createDraftController,
    imageKey,
    lineRange,
    retainedChoice,
    type DraftPreview,
    type DraftState,
  } from "./draft";
  import {
    extractStockCode,
    type DeckDraft,
    type OrderSummary,
  } from "./order";
  import { initialCardBack, cardBackChanged } from "./favoriteBacks";

  export let mode: "edit" | "replace" | "create";
  export let initialText = "";
  export let initialName = "New deck";
  export let currentOrder: OrderSummary | null = null;
  export let replacingUnsaved = false;
  export let initialDraft: DeckDraft | null = null;
  export let dirty = false;

  const dispatch = createEventDispatcher<{
    close: void;
    applied: OrderSummary;
  }>();

  const artwork = createArtworkSearch((query, page, kind) =>
    invoke<ArtworkResults>("search_artwork", { query, page, kind }),
  );

  let textarea: HTMLTextAreaElement;
  let gutter: HTMLDivElement;
  let text = (initialDraft?.text ?? initialText).replace(/\r\n?/g, "\n");
  let originalText = text;
  const existing = mode === "create" ? null : currentOrder;
  let orderName = initialDraft?.name ?? existing?.name ?? "";
  let stock =
    initialDraft?.stock ??
    (existing ? extractStockCode(existing.stock) : "S30");
  let foil = initialDraft?.foil ?? existing?.foil ?? false;
  const originalName = orderName;
  const originalFoil = foil;
  const originalStock = stock;
  const originalBack = existing?.cards.find((card) => card.cardback);
  let commonBack: ArtworkChoice | null = originalBack
    ? retainedChoice(originalBack)
    : mode === "create"
      ? initialCardBack(initialDraft)
      : null;
  const originalBackId = commonBack?.art.drive_id ?? null;

  let backPreviewFailed = false;
  let backPreviewRetry = 0;
  let busy = true;
  let error = "";
  let closingDraft = false;
  let disposed = false;
  let backGallery = false;
  let showSyntaxHelp = false;
  let filter: "all" | "attention" = "all";
  let textRevision = 0;
  let focusImportRevision: number | null = text.trim() ? 0 : null;
  let pendingFocusRevision = -1;
  let pastingWholeDeck = false;
  let composing = false;
  let textPane: HTMLElement;
  let artworkPane: HTMLElement;
  let state: DraftState = {
    preview: null,
    images: [],
    updating: false,
    error: "",
  };

  $: effectiveName = orderName.trim() || initialName.trim() || "New deck";
  $: if (stock === "P10") foil = false;
  $: preview = state.preview;
  $: attention = state.images.filter((image) => image.status !== "selected");
  $: visibleImages = filter === "attention" ? attention : state.images;
  $: loading = state.images.filter((image) => image.busy).length;
  $: remaining = state.images.filter((image) => !image.choice).length;
  $: selections = state.images.flatMap(({ item, choice, modified }) =>
    choice && modified
      ? [
          {
            query: item.query,
            face: item.face,
            drive_id: choice.art.drive_id,
            name: choice.art.name,
          },
        ]
      : [],
  );
  $: needsBack = !!preview?.needs_common_back && !commonBack;
  $: hasBackItem = !!preview?.needs_common_back || !!preview?.common_back;
  $: showBackItem = hasBackItem && (filter === "all" || needsBack);
  $: issues = text.trim() ? (preview?.issues ?? []) : [];
  $: attentionCount =
    attention.length +
    Number(needsBack) +
    issues.length +
    Number(!!state.error);
  $: unmatched = state.images.filter(
    (image) => image.status === "no-match" && !image.choice,
  );
  $: problemLines = new Set([
    ...unmatched.flatMap((image) => image.item.source_lines),
    ...(preview?.issues.flatMap((issue) => (issue.line ? [issue.line] : [])) ??
      []),
  ]);
  $: autoFocusUnmatched(state, textRevision, busy || composing || backGallery);
  $: canApply =
    !!preview &&
    !state.updating &&
    !state.error &&
    !preview.issues.length &&
    preview.quantity > 0 &&
    !remaining &&
    !loading &&
    !needsBack &&
    !busy;
  $: dirty =
    !disposed &&
    (text !== originalText ||
      (mode !== "edit" && !initialDraft && !!text.trim()) ||
      state.images.some(
        ({ item, choice, modified }) =>
          modified &&
          choice?.art.drive_id !== initialDraft?.choices[imageKey(item)]?.art.drive_id,
      ) ||
      cardBackChanged(commonBack, originalBackId) ||
      orderName !== originalName ||
      stock !== originalStock ||
      foil !== originalFoil);
  $: lineNumbers = Array.from(
    { length: text.split("\n").length },
    (_, i) => i + 1,
  );

  const draft = createDraftController({
    initialChoices: initialDraft?.choices,
    preview: (value) =>
      mode === "create"
        ? invoke<DraftPreview>("preview_new_decklist", {
            text: value,
            selections: [],
            options: { ...newOrderOptions(), cardback: null },
          })
        : invoke<DraftPreview>("preview_decklist", {
            text: value,
            selections: [],
          }),
    search: artwork.search,
    changed: (value) => (state = value),
  });

  onMount(() => {
    if (mode === "edit") {
      invoke<string>("get_decklist")
        .then((value) => {
          if (!disposed) {
            text = value.replace(/\r\n?/g, "\n");
            originalText = text;
            focusImportRevision = textRevision;
            draft.update(text, true);
          }
        })
        .catch((e) => {
          if (!disposed) error = String(e);
        })
        .finally(() => {
          if (!disposed) busy = false;
        });
    } else {
      busy = false;
      if (text.trim()) draft.update(text, true);
    }
  });

  onDestroy(() => {
    disposed = true;
    dirty = false;
    draft.dispose();
    artwork.dispose();
  });

  function updateText(event: Event) {
    error = "";
    textRevision++;
    focusImportRevision =
      pastingWholeDeck && (event as InputEvent).inputType === "insertFromPaste"
        ? textRevision
        : null;
    pastingWholeDeck = false;
    draft.update(text);
  }

  function stopAutoFocus() {
    focusImportRevision = null;
  }

  function autoFocusUnmatched(
    value: DraftState,
    revision: number,
    blocked: boolean,
  ) {
    if (
      blocked ||
      value.updating ||
      focusImportRevision !== revision ||
      pendingFocusRevision === revision ||
      disposed
    )
      return;
    const first = value.images
      .filter((image) => image.status === "no-match" && !image.choice)
      .sort((a, b) => a.item.source_lines[0] - b.item.source_lines[0])[0];
    if (!first) return;
    // Guide a newly imported list once. Editing or moving the caret cancels
    // pending guidance; background validation must never interrupt corrections.
    pendingFocusRevision = revision;
    void focusLine(first.item.source_lines[0], revision).then((focused) => {
      if (focused && focusImportRevision === revision)
        focusImportRevision = null;
      if (pendingFocusRevision === revision) pendingFocusRevision = -1;
    });
  }

  async function focusLine(line: number, revision?: number) {
    if (revision === undefined) stopAutoFocus();
    await tick();
    if (disposed || !textarea) return false;
    const anyDialogOpen = document.querySelectorAll("dialog[open]").length > 0;
    if (
      revision !== undefined &&
      (revision !== textRevision ||
        focusImportRevision !== revision ||
        state.updating ||
        composing ||
        anyDialogOpen)
    )
      return false;
    const range = lineRange(text, line);
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(range.start, range.end);
    textarea.scrollTop = Math.max(
      0,
      (line - 1) * parseFloat(getComputedStyle(textarea).lineHeight),
    );
    if (gutter) gutter.scrollTop = textarea.scrollTop;
    // At enlarged scaling, keep the alert and selected line together in view.
    textPane?.scrollIntoView({ block: "start" });
    if (textPane) textPane.scrollTop = 0;
    const panes = textPane?.parentElement;
    if (panes && getComputedStyle(panes).display === "block") {
      const style = getComputedStyle(textarea);
      const lineBottom =
        textarea.getBoundingClientRect().top +
        parseFloat(style.paddingTop) +
        line * parseFloat(style.lineHeight) -
        textarea.scrollTop;
      panes.scrollTop += Math.max(
        0,
        lineBottom - panes.getBoundingClientRect().bottom + 2,
      );
    }
    return true;
  }

  export async function requestClose() {
    if (busy || closingDraft) return;
    closingDraft = true;
    error = "";
    try {
      if (
        dirty &&
        !(await confirm(
          "Discard this draft decklist? Your current order will stay unchanged.",
          {
            title: "Discard draft",
            kind: "warning",
            okLabel: "Discard draft",
            cancelLabel: "Keep editing",
          },
        ))
      )
        return;
      dispatch("close");
    } catch (e) {
      error = `Could not close this draft: ${String(e)}`;
    } finally {
      closingDraft = false;
    }
  }

  async function importText() {
    busy = true;
    error = "";
    try {
      const path = await open({
        multiple: false,
        filters: [{ name: "Text decklist", extensions: ["txt"] }],
      });
      if (typeof path !== "string") return;
      if (
        dirty &&
        !(await confirm(
          "Replace the text in this draft with the selected file?",
          { title: "Replace draft", kind: "warning" },
        ))
      )
        return;
      text = (await invoke<string>("read_decklist", { path })).replace(
        /\r\n?/g,
        "\n",
      );
      textRevision++;
      focusImportRevision = textRevision;
      draft.update(text, true);
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }

  function newOrderOptions() {
    return {
      name: effectiveName,
      stock,
      foil,
      cardback: commonBack
        ? { drive_id: commonBack.art.drive_id, name: commonBack.art.name }
        : null,
    };
  }

  async function apply(saveIncomplete = false) {
    if (
      busy ||
      (saveIncomplete ? mode !== "create" || !text.trim() : !canApply)
    )
      return;
    busy = true;
    error = "";
    try {
      if (
        mode === "create" &&
        replacingUnsaved &&
        !(await confirm(
          "Create this deck and discard the unsaved changes in your current order?",
          { title: "Unsaved changes", kind: "warning" },
        ))
      )
        return;
      const summary =
        mode === "create"
          ? await invoke<OrderSummary>("create_order", {
              draft: {
                version: 1,
                text,
                name: effectiveName,
                stock,
                foil,
                choices: Object.fromEntries(
                  state.images.flatMap(({ item, choice }) =>
                    choice ? [[imageKey(item), choice]] : [],
                  ),
                ),
                common_back: commonBack,
              },
            })
          : await invoke<OrderSummary>("edit_decklist", {
              text,
              selections,
              options: newOrderOptions(),
            });
      dispatch("applied", summary);
    } catch (e) {
      error = String(e);
    } finally {
      busy = false;
    }
  }
</script>

<section
  class="studio-workspace import-workspace"
  aria-labelledby="editor-title"
>
  <h1 id="editor-title" class="sr-only">
    {mode === "create"
      ? "Create a deck from text"
      : mode === "edit"
        ? "Edit your decklist"
        : "Replace your decklist"}
  </h1>

  <section
    class="workspace-print-settings"
    aria-label="Print settings"
  >
    <div class="print-ribbon-inner">
      <span class="print-ribbon-heading" aria-hidden="true">
        <Icon name="sliders" size={14} />
        <span>Print settings</span>
      </span>
      <div class="new-order-settings">
        <label class="order-name-field">
          <span class="ribbon-label">Deck name</span>
          <input
            class="field-input"
            bind:value={orderName}
            placeholder={initialName.trim() || "New deck"}
            maxlength="200"
            disabled={busy}
          />
        </label>

        <label class="stock-field">
          <span class="ribbon-label">Cardstock</span>
          <select
            class="field-select"
            aria-label="Cardstock"
            bind:value={stock}
            disabled={busy}
          >
            <option value="S27">S27 · Smooth</option>
            <option value="S30">S30 · Standard Smooth</option>
            <option value="S33">S33 · Superior Smooth</option>
            <option value="M31">M31 · Linen</option>
            <option value="P10">P10 · Plastic</option>
          </select>
        </label>

        <label
          class="toggle-field foil-option"
          class:is-disabled={busy || stock === "P10"}
        >
          <input
            type="checkbox"
            bind:checked={foil}
            disabled={busy || stock === "P10"}
          />
          <span>Foil finish</span>
        </label>
      </div>
    </div>
    {#if existing}
      <p class="settings-save-hint">
        Changes apply to this draft. Save writes the XML; a new deck name uses
        Save as.
      </p>
    {/if}
  </section>

  {#if error}
    <div class="notice-banner tone-danger workspace-error" role="alert">
      <Icon name="warning" size={16} />
      <div class="notice-body"><p>{error}</p></div>
    </div>
  {/if}

  <nav class="workspace-jumps" aria-label="Jump to import pane">
    <div class="segmented">
      <button
        type="button"
        on:click={() => {
          textPane.scrollIntoView({ block: "start" });
          textarea.focus({ preventScroll: true });
        }}
      >
        Decklist{#if issues.length} ({issues.length}){/if}
      </button>
      <button
        type="button"
        on:click={() => {
          artworkPane.scrollIntoView({ block: "start" });
          artworkPane.focus({ preventScroll: true });
        }}
      >
        Artwork
      </button>
    </div>
  </nav>

  <div class="workspace-panes">
    <section
      class="deck-text-pane"
      bind:this={textPane}
      aria-label="Decklist text and problems"
    >
      <div class="pane-toolbar">
        <label class="pane-title" for="decklist-text">Decklist</label>
        <div class="pane-toolbar-actions">
          <button
            type="button"
            class="btn btn-ghost btn-sm syntax-toggle"
            aria-expanded={showSyntaxHelp}
            on:click={() => (showSyntaxHelp = !showSyntaxHelp)}
          >
            <Icon name="info" size={14} />
            <span>Format</span>
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            disabled={busy}
            on:click={importText}
          >
            <Icon name="folder" size={14} />
            <span>Import .txt</span>
          </button>
        </div>
      </div>

      <p
        id="decklist-help"
        class="editor-help"
        class:is-collapsed={!showSyntaxHelp}
      >
        Edit names or quantities here. Artwork updates after you pause. Use
        <code>4 Island</code> or <code>Front | Back</code>; maximum 612 cards.
      </p>

      {#if unmatched.length && !state.updating}
        <div class="draft-match-alert" id="decklist-match-alert">
          <Icon name="warning" size={18} />
          <div class="match-alert-body">
            <strong>
              {unmatched.length === 1
                ? "Card not found"
                : `${unmatched.length} entries not found`}
            </strong>
            <p>
              Correct the highlighted {unmatched.length === 1
                ? "entry"
                : "entries"} in your decklist.
            </p>
            <div class="draft-match-links">
              {#each unmatched as image}
                <button
                  type="button"
                  class="btn-link"
                  on:click={() => focusLine(image.item.source_lines[0])}
                >
                  Line {image.item.source_lines[0]} · {image.item.query}
                </button>
              {/each}
            </div>
          </div>
        </div>
      {/if}

      <div
        class="numbered-decklist"
        class:has-problems={problemLines.size > 0 && !state.updating}
      >
        <div class="decklist-gutter tabular-nums" bind:this={gutter} aria-hidden="true">
          {#each lineNumbers as line}
            <div class:problem-line={problemLines.has(line) && !state.updating}>
              {line}
            </div>
          {/each}
        </div>
        <textarea
          id="decklist-text"
          bind:this={textarea}
          bind:value={text}
          on:input={updateText}
          on:paste={() => {
            pastingWholeDeck =
              textarea.selectionStart === 0 &&
              textarea.selectionEnd === text.length;
          }}
          on:keydown={stopAutoFocus}
          on:pointerdown={stopAutoFocus}
          on:compositionstart={() => {
            composing = true;
            stopAutoFocus();
          }}
          on:compositionend={() => (composing = false)}
          on:scroll={() => {
            if (gutter) gutter.scrollTop = textarea.scrollTop;
          }}
          disabled={busy}
          spellcheck="false"
          wrap="off"
          placeholder={"1 Lightning Bolt\n4 Island\n1 Delver of Secrets | Insectile Aberration"}
          aria-invalid={problemLines.size > 0 && !state.updating}
          aria-describedby={unmatched.length && !state.updating
            ? "decklist-help decklist-match-alert"
            : "decklist-help"}
        ></textarea>
      </div>

      <div
        class="draft-diagnostics"
        aria-label="Decklist problems"
        aria-busy={state.updating}
      >
        {#if state.error}
          <p class="diag-error" role="alert">{state.error}</p>
          <button
            type="button"
            class="btn-link"
            disabled={busy}
            on:click={() => draft.update(text, true)}>Retry preview</button
          >
        {/if}
        {#if !state.updating && text.trim()}
          {#each preview?.issues ?? [] as issue}
            <p class="draft-issue">
              {#if issue.line}
                <button
                  type="button"
                  class="btn-link"
                  on:click={() => focusLine(issue.line ?? 1)}
                >
                  Line {issue.line}
                </button>:
              {/if}
              {issue.message}
            </p>
          {/each}
          {#each attention.filter((image) => !image.busy && image.status !== "no-match") as image}
            <p class="draft-issue">
              <button
                type="button"
                class="btn-link"
                on:click={() => focusLine(image.item.source_lines[0])}
              >
                Line {image.item.source_lines[0]} · {image.item.query}
              </button>
              — Search failed
            </p>
          {/each}
        {/if}
      </div>
    </section>

    <section
      class="editor-body deck-art-pane"
      bind:this={artworkPane}
      tabindex="-1"
      aria-label="Deck artwork"
      aria-busy={state.updating}
    >
      <div class="art-pane-toolbar">
        <div class="art-pane-heading">
          <strong class="tabular-nums">
            {preview
              ? `${preview.quantity} cards${preview.issues.length ? " · Preview incomplete" : " in your deck"}`
              : "Your artwork"}
          </strong>
          {#if state.updating}
            <span class="pill pill-accent">Updating…</span>
          {:else if loading}
            <span class="pill pill-accent tabular-nums">Finding {loading}…</span>
          {/if}
        </div>

        <div
          class="segmented draft-grid-filter"
          role="group"
          aria-label="Filter draft artwork"
        >
          <button
            type="button"
            class:active={filter === "all"}
            aria-pressed={filter === "all"}
            on:click={() => (filter = "all")}
          >
            All ({state.images.length + Number(hasBackItem)})
          </button>
          <button
            type="button"
            class:active={filter === "attention"}
            aria-pressed={filter === "attention"}
            on:click={() => (filter = "attention")}
          >
            Needs attention ({attentionCount})
          </button>
        </div>
      </div>

      {#if filter === "attention" && !state.updating}
        {#if state.error}
          <div class="draft-match-alert">
            <Icon name="warning" size={18} />
            <div class="match-alert-body">
              <strong>Couldn’t prepare your deck preview</strong>
              <p>{state.error}</p>
              <button
                type="button"
                class="btn-link"
                on:click={() => draft.update(text, true)}>Retry preview</button
              >
            </div>
          </div>
        {/if}
        {#each issues as issue}
          <div class="draft-match-alert">
            <Icon name="warning" size={18} />
            <div class="match-alert-body">
              <strong>Decklist needs correction</strong>
              <p>{issue.message}</p>
              <button
                type="button"
                class="btn-link"
                on:click={() => focusLine(issue.line ?? 1)}
              >
                {issue.line ? `Edit line ${issue.line}` : "Edit decklist"}
              </button>
            </div>
          </div>
        {/each}
      {/if}

      <div class="artwork-deck-grid">
        {#if showBackItem}
          <div class="cardback-row">
            <article
              class="artwork-card deck-cardback"
              class:is-needed={needsBack}
              aria-label="Common card back"
            >
              <header class="back-card-header">
                <h3>Card back</h3>
                <span class="pill pill-accent">Back</span>
              </header>

              <div class="back-stage">
                <button
                  type="button"
                  class="artwork-card-preview cardback-choice-preview"
                  aria-label={commonBack
                    ? "Change card-back artwork"
                    : "Browse card-back artwork"}
                  disabled={busy || state.updating}
                  on:click={() => (backGallery = true)}
                >
                  {#if commonBack}
                    {#key commonBack.art.drive_id}
                      <ArtworkThumbnail
                        driveId={commonBack.art.drive_id}
                        label={commonBack.art.label}
                        retry={backPreviewRetry}
                        trimBleed
                        on:error={() => (backPreviewFailed = true)}
                        on:loaded={() => (backPreviewFailed = false)}
                      />
                    {/key}
                  {:else}
                    <span class="cardback-placeholder">
                      <Icon name="cards" size={30} />
                      <span>Choose your card back</span>
                    </span>
                  {/if}
                </button>
              </div>

              <div class="back-card-details">
                {#if commonBack}
                  <p class="back-status">Card back selected</p>
                {/if}
                <p class="cardback-help">
                  Used for cards without their own reverse.
                </p>
                {#if backPreviewFailed}
                  <button
                    type="button"
                    class="btn-link retry-preview"
                    disabled={busy || state.updating}
                    on:click={() => {
                      backPreviewFailed = false;
                      backPreviewRetry++;
                    }}>Retry preview</button
                  >
                {/if}
                <button
                  type="button"
                  class:btn-primary={needsBack}
                  class:btn-secondary={!needsBack}
                  class="btn btn-sm browse-back-btn"
                  disabled={busy || state.updating}
                  on:click={() => (backGallery = true)}
                >
                  {commonBack ? "Change card back" : "Choose card back"}
                </button>
              </div>
            </article>
          </div>
        {/if}

        {#each visibleImages as image (imageKey(image.item))}
          <ArtworkCard
            {image}
            disabled={busy || state.updating}
            search={artwork.search}
            on:choose={(event) => draft.choose(image.item, event.detail)}
            on:load={(event) => draft.load(image.item, event.detail)}
            on:retry={() => draft.retry(image.item)}
            on:edit={(event) => focusLine(event.detail)}
          />
        {/each}
      </div>

      {#if !visibleImages.length && !showBackItem && !needsBack && !state.updating && !issues.length && !state.error}
        <div class="empty-state art-empty">
          <span class="empty-state-icon">
            <Icon
              name={filter === "attention" ? "check" : "cards"}
              size={22}
            />
          </span>
          <p>
            {filter === "attention"
              ? "No artwork needs attention."
              : !text.trim()
                ? "Paste or import a decklist to see artwork here."
                : preview && !preview.issues.length
                  ? "Your existing artwork is ready."
                  : "Correct the highlighted problems to complete your preview."}
          </p>
        </div>
      {/if}
    </section>
  </div>

  <footer class="studio-footer">
    <span class="footer-status" class:is-ready={canApply}>
      {#if canApply}<Icon name="check" size={14} />{/if}
      <span>
        {state.updating
          ? "Updating preview…"
          : !text.trim()
            ? "Paste or import a decklist to begin."
            : state.error
              ? "Retry the preview or edit the text."
              : preview?.issues.length
                ? `${preview.issues.length} decklist problem(s) to correct.`
                : unmatched.length
                  ? `${unmatched.length} ${unmatched.length === 1 ? "entry" : "entries"} not found. Correct the highlighted text.`
                  : loading
                    ? `Finding artwork for ${loading} image(s)…`
                    : remaining
                      ? `${remaining} image(s) need artwork.`
                      : needsBack
                        ? "Choose your card back to continue."
                        : "Ready. Save your order as XML after applying."}
      </span>
    </span>

    <div class="footer-actions">
      <button
        type="button"
        class="btn btn-secondary btn-sm"
        disabled={busy || closingDraft}
        on:click={requestClose}>Cancel</button
      >
      {#if mode === "create" && !canApply}
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          disabled={busy || !text.trim() || state.updating || !!loading}
          on:click={() => apply(true)}>Save incomplete deck</button
        >
      {/if}
      <button
        type="button"
        class="btn btn-primary btn-sm"
        disabled={!canApply}
        on:click={() => apply()}
      >
        <span>
          {busy
            ? "Working…"
            : mode === "create"
              ? "Create deck"
              : "Apply changes"}
        </span>
        <Icon name="check" size={15} />
      </button>
    </div>
  </footer>

  <p class="sr-only" role="status" aria-atomic="true">
    {state.updating
      ? "Validating decklist."
      : loading
        ? "Finding artwork."
        : !text.trim()
          ? "Paste or import a decklist to begin."
          : attentionCount
            ? `${attentionCount} items need attention. Use the text links or Needs attention filter to review them.`
            : "Artwork ready. You can apply your deck."}
  </p>
</section>

{#if backGallery}
  <ArtworkGallery
    search={artwork.search}
    title="Choose a card back"
    query={commonBack?.query ?? ""}
    kind="cardback"
    selected={commonBack}
    on:close={() => (backGallery = false)}
    on:choose={(event) => {
      commonBack = event.detail;
      backPreviewFailed = false;
      backPreviewRetry = 0;
      backGallery = false;
    }}
  />
{/if}

<style>
  .studio-workspace {
    display: flex;
    flex-direction: column;
    height: calc(100dvh - var(--app-bar-height, 56px));
    min-height: 0;
    overflow: hidden;
    background: var(--bg);
  }

  /* Compact Top Print Settings Ribbon */
  .workspace-print-settings {
    flex-shrink: 0;
    padding: 10px var(--gutter-x);
    border-bottom: 1px solid var(--border);
    background: var(--panel);
  }

  .print-ribbon-inner {
    display: flex;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
  }

  .print-ribbon-heading {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: var(--text-sm);
    font-weight: 700;
    color: var(--muted);
    white-space: nowrap;
  }

  .new-order-settings {
    flex: 1;
    display: grid;
    grid-template-columns: minmax(150px, 1fr) minmax(155px, 220px) auto;
    align-items: center;
    gap: 10px 14px;
    min-width: 0;
  }

  .order-name-field,
  .stock-field {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .ribbon-label {
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--muted);
    white-space: nowrap;
    flex-shrink: 0;
  }

  .order-name-field input,
  .stock-field select {
    flex: 1;
    min-width: 0;
    width: 100%;
    min-height: 32px;
    padding: 4px 10px;
  }

  .settings-save-hint {
    margin-top: 6px;
    font-size: var(--text-xs);
    color: var(--muted);
  }

  .workspace-error {
    margin: 8px var(--gutter-x) 0;
    flex-shrink: 0;
  }

  .workspace-jumps {
    display: none;
    flex-shrink: 0;
    padding: 6px 12px;
    border-bottom: 1px solid var(--border);
    background: var(--panel);
  }

  /* Synchronized Split Panes */
  .workspace-panes {
    display: grid;
    grid-template-columns: minmax(250px, 34%) minmax(0, 1fr);
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  .deck-text-pane {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: auto;
    padding: 12px 16px;
    border-right: 1px solid var(--border);
    background: var(--panel);
  }

  .pane-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
    margin-bottom: 8px;
  }

  .pane-title {
    font-size: var(--text-base);
    font-weight: 650;
    color: var(--text);
  }

  .pane-toolbar-actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .editor-help {
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.5;
    margin-bottom: 8px;
    flex-shrink: 0;
  }

  .editor-help.is-collapsed {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .editor-help code {
    padding: 1px 4px;
    border-radius: 4px;
    background: var(--surface);
    color: var(--text);
    font-size: var(--text-xs);
  }

  .draft-match-alert {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    margin-bottom: 8px;
    padding: 9px 10px;
    border: 1px solid var(--fail);
    border-left-width: 3px;
    border-radius: var(--radius-sm);
    background: var(--fail-soft);
    color: var(--fail);
    font-size: var(--text-sm);
    flex-shrink: 0;
  }

  .match-alert-body {
    min-width: 0;
    flex: 1;
  }

  .match-alert-body strong {
    display: block;
    font-size: var(--text-base);
  }

  .match-alert-body p {
    margin-top: 2px;
    color: var(--text);
    font-size: var(--text-sm);
  }

  .draft-match-links {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    max-height: 52px;
    overflow: auto;
    margin-top: 4px;
  }

  .numbered-decklist {
    display: flex;
    flex: 1 0 140px;
    min-width: 0;
    min-height: 0;
    border: 1px solid var(--control-border);
    border-radius: var(--radius-sm);
    background: var(--bg-inset);
    overflow: hidden;
    transition:
      border-color var(--duration-fast) var(--ease-out),
      box-shadow var(--duration-fast) var(--ease-out);
  }

  .numbered-decklist:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--ring);
  }

  .numbered-decklist.has-problems {
    border-color: var(--fail);
  }

  .numbered-decklist textarea,
  .decklist-gutter {
    font-family: var(--font-mono);
    font-size: 13px;
    line-height: 22px;
    padding: 10px 8px;
  }

  .decklist-gutter {
    flex: 0 0 auto;
    min-width: 36px;
    text-align: right;
    color: var(--muted);
    background: var(--surface);
    border-right: 1px solid var(--border);
    overflow: hidden;
    user-select: none;
  }

  .decklist-gutter .problem-line {
    color: var(--fail);
    background: var(--fail-soft);
    font-weight: 700;
    margin: 0 -8px;
    padding: 0 8px;
  }

  .numbered-decklist textarea {
    flex: 1;
    min-width: 0;
    width: 0;
    min-height: 0;
    height: 100%;
    border: 0;
    outline: 0;
    resize: none;
    background: transparent;
    color: var(--text);
    overflow: auto;
    white-space: pre;
  }

  .draft-diagnostics {
    margin-top: 8px;
    font-size: var(--text-sm);
    max-height: 92px;
    overflow: auto;
    flex-shrink: 0;
  }

  .diag-error {
    color: var(--fail);
  }

  .draft-issue {
    margin: 4px 0;
    color: var(--text);
    line-height: 1.45;
  }

  /* Right Pane: Live Artwork Canvas */
  .deck-art-pane {
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 12px 18px 20px;
    scrollbar-gutter: stable;
    background: var(--bg);
  }

  .art-pane-toolbar {
    position: sticky;
    top: -12px;
    z-index: 4;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 12px;
    padding: 8px 0 10px;
    margin: -8px 0 8px;
    background: var(--bg);
    border-bottom: 1px solid var(--border-subtle);
  }

  .art-pane-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--text-md);
  }

  .artwork-deck-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
    gap: 14px;
    margin-top: 8px;
  }

  .cardback-row {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: inherit;
    column-gap: inherit;
  }

  .deck-cardback {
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

  .deck-cardback.is-needed {
    border-color: var(--accent);
    border-style: dashed;
  }

  .back-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 10px 10px 8px;
  }

  .back-card-header h3 {
    font-size: var(--text-base);
    font-weight: 650;
  }

  .back-card-header .pill {
    font-size: 10px;
    padding: 1px 6px;
  }

  .back-stage {
    padding: 0 10px;
  }

  .cardback-choice-preview {
    display: block;
    width: 100%;
    padding: 0;
    aspect-ratio: var(--card-trim-ratio);
    border: 0;
    border-radius: var(--card-corner-radius);
    background: var(--surface);
    box-shadow: 0 0 0 1px var(--accent);
    overflow: hidden;
    cursor: pointer;
  }

  .cardback-placeholder {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    height: 100%;
    padding: 14px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: var(--text-sm);
    font-weight: 650;
    text-align: center;
  }

  .back-card-details {
    padding: 9px 10px 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .back-status {
    font-size: var(--text-xs);
    font-weight: 600;
    color: var(--ok);
  }

  .cardback-help {
    font-size: var(--text-xs);
    color: var(--muted);
    line-height: 1.45;
  }

  .browse-back-btn {
    width: 100%;
    margin-top: 2px;
  }

  .art-empty {
    margin-top: 16px;
  }

  /* Pinned Bottom Action Footer */
  .studio-footer {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px var(--gutter-x);
    border-top: 1px solid var(--border);
    background: var(--panel);
  }

  .footer-status {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    font-size: var(--text-sm);
    color: var(--muted);
    line-height: 1.4;
  }

  .footer-status.is-ready {
    color: var(--ok);
    font-weight: 600;
  }

  .footer-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  @media (max-width: 860px), (max-height: 660px) {
    .workspace-print-settings {
      padding: 6px 12px;
    }
    .print-ribbon-heading {
      display: none;
    }
    .new-order-settings {
      gap: 6px 10px;
      grid-template-columns: minmax(110px, 1fr) minmax(130px, 190px) auto;
    }
    .ribbon-label {
      font-size: var(--text-xs);
    }
    .order-name-field input,
    .stock-field select {
      min-height: 28px;
      padding: 2px 7px;
      font-size: var(--text-sm);
    }
    .settings-save-hint {
      display: none;
    }
    .deck-text-pane,
    .deck-art-pane {
      padding: 8px 12px;
    }
    .art-pane-toolbar {
      top: -8px;
      padding: 6px 0 8px;
    }
    .artwork-deck-grid {
      grid-template-columns: repeat(auto-fill, minmax(136px, 1fr));
      gap: 10px;
    }
    .cardback-choice-preview {
      aspect-ratio: auto;
      height: 168px;
    }
    .studio-footer {
      padding: 7px 12px;
    }
  }

  @media (max-width: 639px) {
    .workspace-jumps {
      display: flex;
      padding: 4px 10px;
    }
    .workspace-print-settings {
      padding: 5px 10px;
    }
    .new-order-settings {
      grid-template-columns: minmax(0, 1fr) minmax(105px, 1fr) auto;
      gap: 6px;
    }
    .order-name-field,
    .stock-field {
      flex-direction: column;
      align-items: stretch;
      gap: 2px;
    }
    .workspace-panes {
      display: block;
      overflow-y: auto;
      scrollbar-gutter: stable;
    }
    .deck-text-pane {
      overflow: visible;
      border-right: 0;
      border-bottom: 1px solid var(--border);
      min-height: 220px;
      padding: 6px 10px;
    }
    .deck-art-pane {
      overflow: visible;
      padding: 6px 10px;
    }
    .pane-toolbar {
      margin-bottom: 5px;
    }
    .numbered-decklist {
      height: 136px;
      flex: none;
    }
    .draft-match-alert {
      padding: 5px 8px;
      margin-bottom: 5px;
    }
    .draft-match-alert p,
    .draft-match-links {
      display: none;
    }
    .studio-footer {
      flex-wrap: wrap;
      gap: 5px 8px;
      padding: 6px 10px;
    }
    .footer-status {
      flex: 1 1 100%;
      font-size: var(--text-xs);
    }
    .footer-actions {
      width: 100%;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 6px;
    }
  }
</style>
