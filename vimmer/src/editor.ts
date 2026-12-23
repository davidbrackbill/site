import type { MermaidConfig } from "mermaid";
import { arrange, createActions, editorActions } from "./actions.ts";
import { Canvas, ENTITY } from "./canvas.ts";
import { Editor, toMermaid } from "./document.ts";
import { listen, take } from "./dom.ts";
import { SEARCHING, TYPING } from "./hints.ts";
import { createKeymap, type Press } from "./keys.ts";
import { createSearch } from "./search-box.ts";
import { themeConfig } from "./theme.ts";
import { createWhichKey } from "./which-key.ts";

const ZOOM_STEP = 1.25;

function lazyMermaid() {
  let config: MermaidConfig;
  const load = async () => {
    const { default: mermaid } = await import("mermaid");
    mermaid.initialize(config);
    return mermaid;
  };
  return {
    initialize: (next: MermaidConfig) => void (config = next),
    render: async (id: string, code: string) => (await load()).render(id, toMermaid(code)),
    parse: async (code: string) => (await load()).parse(toMermaid(code)),
  };
}

export function mountEditor(
  canvas: HTMLElement,
  searchBar: HTMLElement,
  keyPanel: HTMLElement,
  value: string,
  signal: AbortSignal,
) {
  const editor = new Editor({ code: value });
  let selectRoot = true;
  editor.on("change", ({ origin }) => {
    if (origin === "api") selectRoot = true;
  });
  const view = new Canvas({
    editor,
    container: canvas,
    mermaid: lazyMermaid(),
    panZoom: true,
    debounceMs: 80,
    accentColor: "var(--base0b)",
    mermaidConfig: themeConfig(getComputedStyle(canvas)),
  });

  const keys = createKeymap(editor, () => view.targets());
  const actions = createActions(() => {
    const [id, ...others] = editor.selection;
    if (!id || others.length) return [];
    const found = editorActions(view.actions(id), () => void keys.press("d"), reverse);
    return editor.diagram ? arrange(found) : found;
  });
  editor.on("selectionChange", actions.reset);
  editor.on("change", actions.reset);
  const search = createSearch(searchBar, view, editor, keys.jump, signal);
  function currentHints() {
    if (!searchBar.hidden) return SEARCHING;
    if (document.activeElement?.matches("[contenteditable]")) return TYPING;
    const palette = keys.visual ? undefined : actions.palette();
    const choosing = actions.active;
    return actions.hints() ?? { ...keys.hints(search.active), palette, choosing };
  }
  const updateHints = createWhichKey(keyPanel, clickHint, currentHints, signal);
  let pending: (Press & { typed: string }) | undefined;

  function markSelection() {
    if (keys.visual) canvas.dataset.mode = "VISUAL · " + editor.selection.length;
    else delete canvas.dataset.mode;
    updateHints();
    const cursor = keys.visual ? editor.selection.at(-1) : undefined;
    for (const g of canvas.querySelectorAll("[data-mw-entity]")) {
      const id = g.getAttribute("data-mw-entity");
      g.classList.toggle("mw-visual-cursor", id === cursor);
    }
  }

  editor.on("selectionChange", markSelection);
  view.on("render", ({ ok }) => {
    if (ok && selectRoot) {
      selectRoot = false;
      const root = editor.diagram?.root;
      if (root) editor.setSelection([root], "canvas");
    }
    markSelection();
    const press = pending;
    pending = undefined;
    if (ok && press) {
      view.editLabel(press);
      if (press.typed) document.execCommand("insertText", false, press.typed);
    }
  });

  function reverse(run: () => void) {
    const index = editor.diagram?.links.findIndex((l) => l.id === editor.selection[0]) ?? -1;
    run();
    const reversed = !editor.selection.length && editor.diagram?.links[index];
    if (reversed) editor.setSelection([reversed.id], "canvas");
  }

  function prepareOverlayLabel(target: EventTarget | null) {
    if (!(target instanceof HTMLElement) || !target.matches(".mw-inplace-editor")) return;
    const text = target.innerText.trimEnd().replace(/\r?\n/g, "<br/>");
    if (target.textContent !== text) target.textContent = text;
  }

  function onLabelKey(e: KeyboardEvent) {
    if (e.key === "Escape") {
      take(e);
      view.focus();
    } else if (e.key === "Enter" && e.shiftKey) {
      e.stopImmediatePropagation();
    } else if (e.key === "Enter") {
      prepareOverlayLabel(e.target);
      setTimeout(() => view.focus());
    }
  }

  function onCanvasKey(e: KeyboardEvent) {
    if (e.isComposing) return;
    const target = e.target as HTMLElement;
    if (target.isContentEditable) return onLabelKey(e);
    if (target.closest("button, input, select, textarea")) return;
    const redo = e.ctrlKey && e.key === "r";
    if (e.metaKey || e.altKey || (e.ctrlKey && !redo)) return;
    if (pending) {
      take(e);
      if (e.key.length === 1 && !e.ctrlKey) pending.typed += e.key;
      return;
    }
    if (e.key === "Tab" || e.key === "Shift") return;
    if (dispatch(redo ? "ctrl+r" : e.key)) take(e);
  }

  function clickHint(key: string, palette: boolean) {
    if (!searchBar.hidden) return search.press(key);
    if (document.activeElement?.matches("[contenteditable]")) {
      if (key === "⇧Enter") document.execCommand("insertLineBreak");
      else view.focus();
      return;
    }
    if (pending) return;
    if (palette && !actions.active && !actions.open()) return;
    dispatch(key);
  }

  function dispatch(key: string) {
    const before = editor.code;
    if (actions.active) actions.press(key);
    else if (key === " " && !keys.visual) return actions.open();
    else {
      const press = keys.press(key, search.active);
      if (!press) return false;
      apply(press, before);
    }
    markSelection();
    if (editor.code !== before) void view.render();
    return true;
  }

  function apply(press: Press, before: string) {
    if (press.search === "/") return search.open();
    if (press.search) return search.repeat(press.search === "N");
    if (press.zoom === "fit") view.fitView();
    else if (press.zoom) view.zoomBy(press.zoom === "in" ? ZOOM_STEP : 1 / ZOOM_STEP);
    if (press.edit && editor.code === before) view.editLabel(press);
    else if (press.edit) pending = { ...press, typed: "" };
  }
  const on = listen(signal, true);
  on(canvas, "keydown", onCanvasKey);
  on(canvas, "click", (event) => {
    if (!(event.target instanceof Element)) return;
    const id = event.target.closest("[data-mw-entity]")?.getAttribute("data-mw-entity");
    if (!id || !ENTITY.test(id) || !keys.visual) return;
    take(event);
    keys.jump(id);
    view.focus();
  });
  on(canvas, "pointerdown", (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest("[data-mw-entity], button, [contenteditable]")
    )
      return;
    keys.reset();
    markSelection();
  });
  on(canvas, "focus", ({ target }) => {
    if (target instanceof HTMLElement && target.matches(".mw-inplace-editor")) {
      target.textContent = target.textContent.replace(/<br\s*\/?>/gi, "\n");
    }
  });
  on(canvas, "blur", ({ target }) => prepareOverlayLabel(target));
  const ignoreHover = (ignore: boolean) => () => canvas.toggleAttribute("data-keyboard", ignore);
  on(window, "keydown", ignoreHover(true));
  on(window, "pointermove", ignoreHover(false));
  on(window, "pointerdown", ignoreHover(false));
  const { fonts } = document;
  function onFontsLoaded(event: FontFaceSetLoadEvent) {
    if (event.fontfaces.some((face) => face.family === "Inter")) view.setMermaidConfig({});
  }
  fonts.addEventListener("loadingdone", onFontsLoaded);
  view.focus();

  signal.addEventListener(
    "abort",
    () => {
      fonts.removeEventListener("loadingdone", onFontsLoaded);
      view.destroy();
    },
    { once: true },
  );
  return { editor, view };
}
