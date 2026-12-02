<script lang="ts">
  import { onMount, tick } from "svelte";
  import { invoke, convertFileSrc } from "@tauri-apps/api/core";
  import { listen, type UnlistenFn } from "@tauri-apps/api/event";
  import { getCurrentWebview } from "@tauri-apps/api/webview";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { open, save, confirm } from "@tauri-apps/plugin-dialog";
  import Icon from "./lib/Icon.svelte";
  import AppHeader from "./lib/AppHeader.svelte";
  import HomeHub from "./lib/HomeHub.svelte";
  import OrderView from "./lib/OrderView.svelte";
  import DraftReview from "./lib/DraftReview.svelte";
  import LocalImages from "./lib/LocalImages.svelte";
  import CardPreview from "./lib/CardPreview.svelte";
  import DeckEditor from "./lib/DeckEditor.svelte";
  import LegalNotices from "./lib/LegalNotices.svelte";
  import ChangeArtwork from "./lib/ChangeArtwork.svelte";
  import PrintSettingsDialog from "./lib/PrintSettingsDialog.svelte";
  import { createCloseController } from "./lib/closing";
  import { cachedArtworkDpi, rememberArtworkDpi } from "./lib/artwork";
  import {
    cardKey,
    filterCards,
    patchCards,
    sortCards,
    type Card,
    type CardSort,
    type Face,
    type Filter,
    type GridDensity,
    type OrderSummary,
    type Status,
  } from "./lib/order";

  const densityStorageKey = "mpc-autofill-grid-density";
  function readDensity(): GridDensity {
    try {
      const value = localStorage.getItem(densityStorageKey);
      if (value === "compact" || value === "comfortable" || value === "large") {
        return value;
      }
    } catch {
      /* Storage may be unavailable in restricted contexts. */
    }
    return "comfortable";
  }

  let summary: OrderSummary | null = null;
  let reviewLocal = false;
  let localBusy = false;
  let editingPrintSettings = false;
  let cards: Card[] = [];
  let phase = "";
  let busy = false;
  let connected = false;
  let error = "";
  let orderError = "";
  let orderErrorTitle = "Couldn’t open order";
  let previewError = "";
  let dpiError = "";
  let dpiGeneration = 0;
  let libraryWarning = "";
  let dragging = false;
  let query = "";
  let filter: Filter = "all";
  let sort: CardSort = "slots";
  let density: GridDensity = readDensity();
  let selectedKey: string | null = null;
  let artworkCard: Card | null = null;
  let artworkApplying = false;
  let downloadCompleted = 0;
  let downloadFailures = 0;
  let searchInput: HTMLInputElement | undefined = undefined;
  let editorMode: "edit" | "replace" | "create" | null = null;
  let resumeDraft = false;
  let draftText = "";
  let draftName = "New deck";
  let running = false;
  let draftDirty = false;
  let closeError = "";
  let closeErrorDialog: HTMLDialogElement;
  let appBar: HTMLElement | undefined = undefined;
  let appBarHeight = 56;
  let deckEditorRef: DeckEditor | undefined = undefined;
  let legalNoticesRef: LegalNotices | undefined = undefined;

  const closeController = createCloseController({
    context: () => ({
      dirty: !!summary?.dirty || draftDirty || artworkApplying || localBusy,
      running,
    }),
    confirm: (message, labels) =>
      confirm(message, {
        title: "Close MPC Autofill",
        kind: "warning",
        ...labels,
      }),
    destroy: () => getCurrentWindow().destroy(),
    changed: (_state, message) => {
      closeError = message;
      if (message) void tick().then(() => closeErrorDialog?.showModal());
    },
  });

  $: unapprovedImages = cards.filter(
    (card) => card.source === "LocalFile" && !card.local_approved,
  );
  $: filename = summary?.path.split(/[\\/]/).pop() || "Not saved yet";
  $: visibleCards = sortCards(filterCards(cards, filter, query), sort);
  $: selectedIndex = selectedKey
    ? visibleCards.findIndex((card) => cardKey(card) === selectedKey)
    : -1;
  $: selectedCard =
    cards.find((card) => cardKey(card) === selectedKey) ?? null;
  $: canPrevCard = selectedIndex > 0;
  $: canNextCard =
    selectedIndex >= 0 && selectedIndex < visibleCards.length - 1;
  $: inspectorPosition =
    selectedIndex >= 0 && visibleCards.length > 1
      ? `${selectedIndex + 1} / ${visibleCards.length}`
      : "";

  // Coalesce event bursts without conflating a front's placement with its back.
  let pending: {
    driveId: string;
    change: Partial<Card>;
    face?: Face;
    source?: Card["source"];
    sessionId?: number;
  }[] = [];
  let frame: number | null = null;

  function flush() {
    frame = null;
    for (const update of pending)
      if (update.sessionId === summary?.session_id)
        cards = patchCards(
          cards,
          update.driveId,
          update.change,
          update.face,
          update.source,
        );
    pending = [];
  }

  function patch(
    driveId: string,
    change: Partial<Card>,
    face?: Face,
    source?: Card["source"],
    sessionId = summary?.session_id,
  ) {
    pending.push({ driveId, change, face, source, sessionId });
    if (frame === null) frame = requestAnimationFrame(flush);
  }

  onMount(() => {
    let disposed = false;
    const unlisteners: UnlistenFn[] = [];
    const toolbarSize = new ResizeObserver(() => {
      if (appBar) appBarHeight = appBar.clientHeight;
    });
    if (appBar) toolbarSize.observe(appBar);

    async function register(subscription: Promise<UnlistenFn>) {
      const off = await subscription;
      if (disposed) off();
      else unlisteners.push(off);
    }

    async function connect() {
      try {
        await Promise.all([
          register(
            listen<string>("library-warning", ({ payload }) => {
              libraryWarning = payload;
            }),
          ),
          register(
            listen<{
              drive_id: string;
              source?: Card["source"];
              ok: boolean;
              error?: string;
            }>("download-progress", ({ payload }) => {
              downloadCompleted = Math.min(
                cards.length,
                downloadCompleted +
                  cards.filter(
                    (card) =>
                      card.drive_id === payload.drive_id &&
                      (card.source ?? "GoogleDrive") ===
                        (payload.source ?? "GoogleDrive"),
                  ).length,
              );
              if (!payload.ok) downloadFailures += 1;
              patch(
                payload.drive_id,
                {
                  status: payload.ok ? "downloaded" : "download-failed",
                  error: payload.ok ? undefined : payload.error,
                },
                undefined,
                payload.source,
              );
            }),
          ),
          register(
            listen<{ phase: string }>("phase", ({ payload }) => {
              phase = payload.phase;
              if (phase === "downloading") {
                downloadCompleted = 0;
                downloadFailures = 0;
              }
            }),
          ),
          register(
            listen<{
              drive_id: string;
              source?: Card["source"];
              face: Face;
              status: Status;
            }>("card-status", ({ payload }) => {
              patch(
                payload.drive_id,
                { status: payload.status },
                payload.face,
                payload.source,
              );
            }),
          ),
          register(
            listen<{
              drive_id: string;
              session_id?: number;
              source?: Card["source"];
              path?: string;
              error?: string;
            }>("thumb-ready", ({ payload }) => {
              patch(
                payload.drive_id,
                {
                  thumb: payload.path
                    ? convertFileSrc(payload.path)
                    : undefined,
                  thumbStatus: payload.path ? "ready" : "failed",
                  thumbError: payload.error,
                },
                undefined,
                payload.source,
                payload.session_id,
              );
            }),
          ),
          register(
            getCurrentWebview().onDragDropEvent(({ payload }) => {
              if (
                busy ||
                editorMode ||
                artworkCard ||
                reviewLocal ||
                editingPrintSettings
              )
                return;
              if (payload.type === "enter" || payload.type === "over")
                dragging = true;
              else dragging = false;
              if (payload.type === "drop") {
                if (
                  payload.paths.length !== 1 ||
                  !/\.(xml|txt|mpcdeck)$/i.test(payload.paths[0])
                ) {
                  orderError =
                    "Choose one .xml deck, .mpcdeck draft, or .txt decklist at a time.";
                  orderErrorTitle = "Couldn’t open file";
                  return;
                }
                void openPath(payload.paths[0]);
              }
            }),
          ),
          register(
            getCurrentWindow().onCloseRequested(async (event) => {
              event.preventDefault();
              await closeController.request();
            }),
          ),
        ]);
        if (!disposed) connected = true;
      } catch (e) {
        if (!disposed)
          orderError = `Could not connect to the desktop app: ${String(e)}`;
      }
    }

    void connect();
    return () => {
      disposed = true;
      dpiGeneration++;
      toolbarSize.disconnect();
      unlisteners.forEach((off) => off());
      if (frame !== null) cancelAnimationFrame(frame);
    };
  });

  function setDensity(next: GridDensity) {
    density = next;
    try {
      localStorage.setItem(densityStorageKey, next);
    } catch {
      /* Keep in memory for this session. */
    }
  }

  async function loadOrder(path: string) {
    if (busy || !connected) return;
    busy = true;
    orderError = "";
    orderErrorTitle = "Couldn’t open order";
    libraryWarning = "";
    dragging = false;
    try {
      if (
        summary?.dirty &&
        !(await confirm(
          "Open another order and discard your unsaved changes?",
          { title: "Unsaved changes", kind: "warning" },
        ))
      )
        return;
      const loaded = await invoke<OrderSummary>("load_order", { path });
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      pending = [];
      summary = loaded;
      cards = loaded.cards.map((card) => ({
        ...card,
        status: "pending",
        thumbStatus: "loading",
      }));
      if (!loaded.draft) void loadDpi();
      phase = "";
      error = "";
      previewError = "";
      downloadCompleted = 0;
      downloadFailures = 0;
      query = "";
      filter = "all";
      sort = "slots";
      selectedKey = null;
      await tick();
      window.scrollTo({ top: 0 });
      if (!loaded.draft)
        invoke("thumbnails").catch(() => {
          if (summary === loaded)
            previewError =
              "Card previews could not be loaded. You can still start autofill.";
        });
    } catch (e) {
      orderError = `Could not open this order: ${String(e)}`;
    } finally {
      busy = false;
    }
  }

  function pasteDecklist() {
    draftText = "";
    draftName = "New deck";
    resumeDraft = false;
    editorMode = "create";
  }

  function replaceWithDecklist(text = "") {
    draftText = text;
    resumeDraft = false;
    editorMode = "replace";
  }

  async function openPath(path: string) {
    if (!path.toLowerCase().endsWith(".txt")) return loadOrder(path);
    if (busy || !connected) return;
    busy = true;
    dragging = false;
    orderError = "";
    try {
      draftText = await invoke<string>("read_decklist", { path });
      draftName =
        path
          .split(/[\\/]/)
          .pop()
          ?.replace(/\.txt$/i, "") || "New deck";
      resumeDraft = false;
      editorMode = summary && !summary.draft ? "replace" : "create";
    } catch (e) {
      orderError = `Could not import this decklist: ${String(e)}`;
      orderErrorTitle = "Couldn’t import decklist";
    } finally {
      busy = false;
    }
  }

  async function openOrder(textOnly = false) {
    if (busy || !connected) return;
    busy = true;
    orderError = "";
    try {
      const path = await open({
        multiple: false,
        filters: textOnly
          ? [{ name: "Text decklist", extensions: ["txt"] }]
          : summary
            ? [{ name: "Order or draft", extensions: ["xml", "mpcdeck"] }]
            : [
                {
                  name: "Order, draft, or decklist",
                  extensions: ["xml", "mpcdeck", "txt"],
                },
              ],
      });
      busy = false;
      if (typeof path === "string") await openPath(path);
    } catch (e) {
      orderError = `Could not open the file picker: ${String(e)}`;
      orderErrorTitle = "Couldn’t open file picker";
    } finally {
      busy = false;
    }
  }

  async function fill() {
    if (
      busy ||
      !summary ||
      summary.draft ||
      !connected ||
      unapprovedImages.length
    )
      return;
    busy = true;
    running = true;
    error = "";
    phase = "downloading";
    downloadCompleted = 0;
    downloadFailures = 0;
    flush();
    cards = cards.map((card) => ({
      ...card,
      status: "pending",
      error: undefined,
    }));
    try {
      await invoke("fill");
    } catch (e) {
      error = String(e);
      flush();
      cards = cards.map((card) =>
        card.status === "uploading"
          ? {
              ...card,
              status: "interrupted",
              error:
                "Autofill stopped before this placement was confirmed. Check the browser project before ordering.",
            }
          : card,
      );
    } finally {
      busy = false;
      running = false;
    }
  }

  async function saveOrder(saveAs = false) {
    if (busy || !summary || summary.draft) return;
    busy = true;
    orderError = "";
    orderErrorTitle = "Couldn’t save";
    libraryWarning = "";
    try {
      let path: string | null = null;
      const renamed =
        !!summary.path && filename.replace(/\.xml$/i, "") !== summary.name;
      if (saveAs || !summary.path || renamed) {
        let defaultPath = summary.path;
        const suggestedName = `${summary.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")}.xml`;
        if (renamed)
          defaultPath = summary.path.replace(/[^\\/]+$/, () => suggestedName);
        if (!defaultPath) {
          const fileName = `${summary.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")}.xml`;
          try {
            defaultPath = await invoke<string>("default_deck_path", {
              fileName,
            });
          } catch {
            defaultPath = fileName;
            libraryWarning =
              "The default deck folder is unavailable. Choose another save location.";
          }
        }
        path = await save({
          defaultPath,
          filters: [{ name: "Order XML", extensions: ["xml"] }],
        });
        if (!path) return;
      }
      summary = await invoke<OrderSummary>("save_order", { path });
    } catch (e) {
      orderError = `Your deck is still in the app. Try Save again, or use More → Save as… to choose another location. ${String(e)}`;
    } finally {
      busy = false;
    }
  }

  async function goHome() {
    if (busy) return;
    busy = true;
    try {
      if (
        summary?.dirty &&
        !(await confirm(
          "Return to saved decks and discard your unsaved changes?",
          { title: "Unsaved changes", kind: "warning" },
        ))
      )
        return;
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      pending = [];
      summary = null;
      cards = [];
      selectedKey = null;
      orderError = "";
      libraryWarning = "";
      await tick();
      window.scrollTo({ top: 0 });
    } catch (e) {
      orderError = `Could not open saved decks: ${String(e)}`;
      orderErrorTitle = "Couldn’t open saved decks";
    } finally {
      busy = false;
    }
  }

  async function loadDpi() {
    const generation = ++dpiGeneration;
    dpiError = "";
    cards = cards.map((card) => ({
      ...card,
      dpi: card.source === "LocalFile" ? null : cachedArtworkDpi(card.drive_id),
    }));
    const ids = [
      ...new Set(
        cards
          .filter((card) => card.dpi === undefined)
          .map((card) => card.drive_id),
      ),
    ];
    if (!ids.length) return;
    try {
      const values = await invoke<Record<string, number | null>>(
        "artwork_dpi",
        { driveIds: ids },
      );
      rememberArtworkDpi(values);
      if (generation !== dpiGeneration) return;
      cards = cards.map((card) => ({
        ...card,
        dpi:
          card.source === "LocalFile"
            ? null
            : (cachedArtworkDpi(card.drive_id) ?? null),
      }));
    } catch {
      if (generation !== dpiGeneration) return;
      cards = cards.map((card) => ({ ...card, dpi: card.dpi ?? null }));
      dpiError = "Some artwork DPI values could not be loaded.";
    }
  }

  function changeArtwork(card: Card) {
    if (busy || !connected) return;
    selectedKey = null;
    artworkCard = card;
  }

  async function applyArtworkChange(order: OrderSummary, previewId: string) {
    const face = artworkCard?.face;
    applyEditedOrder(order, true);
    artworkCard = null;
    invoke<string>("artwork_thumbnail", { driveId: previewId })
      .then((path) =>
        patch(
          previewId,
          { thumb: convertFileSrc(path) },
          undefined,
          "GoogleDrive",
        ),
      )
      .catch(() => {});
    await tick();
    document
      .querySelector<HTMLButtonElement>(
        `:is(.card-change-art, .common-back-change)[data-card-key="${CSS.escape(`${face}:${previewId}`)}"]`,
      )
      ?.focus({ preventScroll: true });
  }

  function applyEditedOrder(edited: OrderSummary, keepView = false) {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    pending = [];
    const sessionChanged = edited.session_id !== summary?.session_id;
    const thumbnails = new Map(
      cards
        .filter((card) => !sessionChanged || card.source !== "LocalFile")
        .map((card) => [cardKey(card), card.thumb]),
    );
    summary = edited;
    cards = edited.cards.map((card) => ({
      ...card,
      thumb: thumbnails.get(cardKey(card)),
      thumbStatus: thumbnails.get(cardKey(card)) ? "ready" : "loading",
      status: "pending",
    }));
    if (!edited.draft) void loadDpi();
    phase = "";
    error = "";
    orderError = "";
    previewError = "";
    downloadCompleted = 0;
    downloadFailures = 0;
    if (!keepView) {
      query = "";
      filter = "all";
    }
    editorMode = null;
    editingPrintSettings = false;
    if (!edited.draft)
      invoke("thumbnails").catch(
        () =>
          (previewError =
            "Card previews could not be loaded. You can still start autofill."),
      );
  }

  function previewFailed(card: Card) {
    patch(
      card.drive_id,
      {
        thumbStatus: "failed",
        thumbError: "The preview could not be displayed.",
      },
      undefined,
      card.source ?? "GoogleDrive",
    );
  }

  async function retryPreview(card: Card) {
    if (card.source === "LocalFile") return;
    const order = summary;
    patch(
      card.drive_id,
      {
        thumb: undefined,
        thumbStatus: "loading",
        thumbError: undefined,
      },
      undefined,
      "GoogleDrive",
    );
    try {
      const path = await invoke<string>("artwork_thumbnail", {
        driveId: card.drive_id,
      });
      if (summary === order)
        patch(
          card.drive_id,
          {
            thumb: convertFileSrc(path),
            thumbStatus: "ready",
          },
          undefined,
          "GoogleDrive",
        );
    } catch (e) {
      if (summary === order)
        patch(
          card.drive_id,
          { thumbStatus: "failed", thumbError: String(e) },
          undefined,
          "GoogleDrive",
        );
    }
  }

  function stepSelectedCard(delta: number) {
    const next = visibleCards[selectedIndex + delta];
    if (next) selectedKey = cardKey(next);
  }
</script>

<svelte:window
  on:keydown={(event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === "s" &&
      summary &&
      !summary.draft &&
      !editorMode &&
      !artworkCard &&
      !selectedCard &&
      !editingPrintSettings
    ) {
      event.preventDefault();
      void saveOrder(event.shiftKey);
    }
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === "f" &&
      summary &&
      !summary.draft &&
      !selectedCard &&
      !artworkCard &&
      !editorMode &&
      !editingPrintSettings
    ) {
      event.preventDefault();
      searchInput?.focus();
      searchInput?.scrollIntoView({ block: "center" });
    }
    if (
      event.key === "Escape" &&
      !event.defaultPrevented &&
      editorMode &&
      !document.querySelector("dialog[open]") &&
      !document.querySelector('[aria-expanded="true"]')
    ) {
      event.preventDefault();
      void deckEditorRef?.requestClose();
    }
  }}
/>

<div class="app-shell" style:--app-bar-height={`${appBarHeight}px`}>
  <AppHeader
    bind:headerEl={appBar}
    {summary}
    {editorMode}
    {busy}
    {connected}
    on:home={goHome}
    on:editList={() => (editorMode = "edit")}
    on:continueImport={() => {
      resumeDraft = true;
      editorMode = "create";
    }}
    on:save={(event) => saveOrder(event.detail)}
    on:replaceDeck={() => replaceWithDecklist()}
    on:importReplacement={() => openOrder(true)}
    on:newDeck={pasteDecklist}
    on:openOrder={() => openOrder()}
    on:about={() => legalNoticesRef?.open()}
  />

  {#if editorMode}
    <main class="studio-main">
      <DeckEditor
        bind:this={deckEditorRef}
        mode={editorMode}
        initialText={editorMode !== "edit" && !resumeDraft ? draftText : ""}
        initialName={resumeDraft && summary ? summary.name : draftName}
        initialDraft={editorMode === "create" && resumeDraft
          ? (summary?.draft ?? null)
          : null}
        currentOrder={summary}
        replacingUnsaved={summary?.dirty ?? false}
        bind:dirty={draftDirty}
        on:close={() => (editorMode = null)}
        on:applied={(event) => applyEditedOrder(event.detail)}
      />
    </main>
  {:else}
    <main class="content-main">
      {#if orderError}
        <div class="notice-banner tone-danger" role="alert">
          <Icon name="warning" size={18} />
          <div class="notice-body">
            <strong>{orderErrorTitle}</strong>
            <p>{orderError}</p>
          </div>
          <button
            type="button"
            class="btn-icon"
            aria-label="Dismiss order error"
            on:click={() => (orderError = "")}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      {/if}

      {#if libraryWarning}
        <div class="notice-banner tone-warning" role="status">
          <Icon name="warning" size={18} />
          <div class="notice-body"><p>{libraryWarning}</p></div>
        </div>
      {/if}

      {#if !summary}
        <HomeHub
          disabled={busy || !connected}
          {busy}
          {dragging}
          on:select={(event) => loadOrder(event.detail)}
          on:open={(event) => openOrder(event.detail)}
          on:paste={pasteDecklist}
          on:about={() => legalNoticesRef?.open()}
        />
      {:else if summary.draft}
        <DraftReview
          {summary}
          {busy}
          {connected}
          on:continueImport={() => {
            resumeDraft = true;
            editorMode = "create";
          }}
          on:savedDecks={goHome}
        />
      {:else}
        <OrderView
          {summary}
          {cards}
          {filename}
          {phase}
          {busy}
          {running}
          {connected}
          {error}
          {previewError}
          {dpiError}
          {downloadCompleted}
          {downloadFailures}
          bind:query
          bind:filter
          bind:sort
          {density}
          bind:searchInput
          on:startFill={fill}
          on:editPrintSettings={() => (editingPrintSettings = true)}
          on:reviewLocal={() => (reviewLocal = true)}
          on:retryDpi={() => loadDpi()}
          on:selectCard={(event) => (selectedKey = cardKey(event.detail))}
          on:changeArtwork={(event) => changeArtwork(event.detail)}
          on:retryPreview={(event) => retryPreview(event.detail)}
          on:previewFailed={(event) => previewFailed(event.detail)}
          on:densityChange={(event) => setDensity(event.detail)}
          on:about={() => legalNoticesRef?.open()}
        />
      {/if}
    </main>
  {/if}
</div>

{#if dragging && summary && !editorMode}
  <div class="drop-overlay" role="status">
    <span class="drop-overlay-icon"><Icon name="import" size={34} /></span>
    <h2>Drop a .txt decklist or .xml deck</h2>
    <p>
      {summary.draft
        ? "Text lists start a new deck; saved drafts can be resumed."
        : "Text lists replace the open deck and can reuse its artwork; saved drafts can be resumed."}
    </p>
  </div>
{/if}

<CardPreview
  card={selectedCard}
  editable
  disabled={busy || !connected}
  canPrev={canPrevCard}
  canNext={canNextCard}
  positionLabel={inspectorPosition}
  on:close={() => (selectedKey = null)}
  on:prev={() => stepSelectedCard(-1)}
  on:next={() => stepSelectedCard(1)}
  on:changeArtwork={(event) => changeArtwork(event.detail)}
  on:retry={(event) => retryPreview(event.detail)}
  on:previewFailed={(event) => previewFailed(event.detail)}
/>

{#if artworkCard}
  <ChangeArtwork
    card={artworkCard}
    bind:applying={artworkApplying}
    on:close={() => (artworkCard = null)}
    on:applied={(event) =>
      applyArtworkChange(event.detail.order, event.detail.previewId)}
  />
{/if}

{#if editingPrintSettings && summary && !summary.draft}
  <PrintSettingsDialog
    {summary}
    on:close={() => (editingPrintSettings = false)}
    on:applied={(event) => applyEditedOrder(event.detail, true)}
  />
{/if}

{#if reviewLocal}
  <LocalImages
    {cards}
    on:close={() => (reviewLocal = false)}
    on:applied={(event) => applyEditedOrder(event.detail, true)}
    on:busy={(event) => {
      localBusy = event.detail;
      busy = event.detail;
    }}
  />
{/if}

<LegalNotices bind:this={legalNoticesRef} />

{#if closeError}
  <dialog
    bind:this={closeErrorDialog}
    class="studio-dialog close-error-dialog"
    aria-labelledby="close-error-title"
    on:cancel={() => (closeError = "")}
  >
    <header class="dialog-header">
      <h2 id="close-error-title">The app could not close</h2>
    </header>
    <div class="dialog-body">
      <p role="alert">{closeError}</p>
    </div>
    <footer class="dialog-footer">
      <button
        type="button"
        class="btn btn-secondary"
        on:click={() => {
          closeErrorDialog.close();
          closeError = "";
        }}>Keep editing</button
      >
      <button
        type="button"
        class="btn btn-primary"
        on:click={() => {
          closeErrorDialog.close();
          void closeController.request();
        }}>Retry close</button
      >
    </footer>
  </dialog>
{/if}

<style>
  .app-shell {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
  }

  .content-main {
    width: 100%;
    max-width: var(--shell-max-width);
    margin: 0 auto;
    padding: 0 var(--gutter-x);
    flex: 1;
  }

  .studio-main {
    flex: 1;
    min-height: 0;
  }

  .drop-overlay {
    position: fixed;
    inset: 14px;
    z-index: 50;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding: 24px;
    text-align: center;
    background: var(--panel);
    border: 2px dashed var(--accent);
    border-radius: var(--radius-xl);
    box-shadow: var(--shadow-dialog);
    pointer-events: none;
  }

  .drop-overlay-icon {
    width: 64px;
    height: 64px;
    border-radius: var(--radius-lg);
    background: var(--accent-soft);
    color: var(--accent);
    display: grid;
    place-items: center;
  }

  .drop-overlay h2 {
    font-size: var(--text-xl);
    color: var(--accent);
  }

  .drop-overlay p {
    color: var(--muted);
    max-width: 420px;
  }

  .close-error-dialog {
    width: min(460px, calc(100vw - 32px));
  }
</style>
