import { toggleDirection } from "./diagrams.ts";
import { mountEditor } from "./editor.ts";
import { codeFromHash, nameFromHash, toHash } from "./hash.ts";
import { type PresetKey, PRESETS, TYPE_LABELS } from "./samples.ts";
import { editorThemeCss, type Skin } from "./theme.ts";

const URL_DELAY = 400;
const COPIED_DELAY = 1400;

export function mountPlayground(root: HTMLElement) {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!;
  const listeners = new AbortController();
  const { signal } = listeners;

  const palette = document.createElement("style");
  if (import.meta.hot) {
    palette.textContent = editorThemeCss();
    document.head.append(palette);
  }

  const skin: Skin = "dark";
  root.dataset.skin = skin;
  const canvas = find("#canvas");
  const focusCanvas = () => canvas.focus({ preventScroll: true });
  const mounted = mountEditor(
    canvas,
    find("#search"),
    codeFromHash(location.hash) ?? PRESETS.flowchart,
    skin,
  );
  const { editor } = mounted;

  const help = document.createElement("button");
  help.type = "button";
  help.className = "mw-zoom-btn";
  help.textContent = "?";
  help.title = "Keybindings";
  help.setAttribute("popovertarget", "keys");
  const controls = find(".mw-zoom-controls");
  controls.prepend(find<HTMLTemplateElement>("#canvas-controls").content.cloneNode(true));
  controls.append(help);
  for (const type of ["pointerdown", "click", "wheel"]) {
    controls.addEventListener(type, (event) => event.stopPropagation(), { signal });
  }

  find("#keys").addEventListener(
    "toggle",
    (e) => {
      const idle = [help, document.body].includes(document.activeElement as HTMLElement);
      if ((e as ToggleEvent).newState === "closed" && idle) focusCanvas();
    },
    { signal },
  );

  const direction = find<HTMLButtonElement>("#direction");
  direction.addEventListener(
    "click",
    () => {
      toggleDirection(editor);
      focusCanvas();
    },
    { signal },
  );
  const syncDiagram = () => {
    const graph = editor.result.flowchart;
    direction.hidden = !graph;
    if (graph) {
      const current = graph.direction ?? "TD";
      const horizontal = current === "LR" || current === "RL";
      direction.title = horizontal ? "Switch to top-down layout" : "Switch to left-to-right layout";
      direction.setAttribute("aria-label", direction.title);
    }
    const type = editor.result.typeInfo?.id as PresetKey;
    find("#mermaid-preview").textContent = editor.code;
    find("#graph-type").textContent = TYPE_LABELS[type] ?? "Graphs";
  };
  editor.on("change", syncDiagram);
  syncDiagram();

  const name = find<HTMLInputElement>("#name");
  name.value = nameFromHash(location.hash);
  const writeUrl = () => history.replaceState(null, "", toHash(editor.code, name.value));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const queueUrl = () => {
    clearTimeout(timer);
    timer = setTimeout(writeUrl, URL_DELAY);
  };
  editor.on("change", queueUrl);
  name.addEventListener("input", queueUrl, { signal });
  name.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Enter" || e.key === "Escape") focusCanvas();
    },
    { signal },
  );
  addEventListener(
    "hashchange",
    () => {
      const incoming = codeFromHash(location.hash);
      if (incoming === null) return;
      name.value = nameFromHash(location.hash);
      editor.setCode(incoming, "api");
    },
    { signal },
  );

  function copies(selector: string, text: () => string) {
    const button = find(selector);
    button.addEventListener(
      "click",
      async () => {
        const value = text();
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          showCopyFallback(selector === "#copy" ? "Copy Mermaid" : "Copy link", value);
          return;
        }
        button.toggleAttribute("data-copied", true);
        setTimeout(() => button.removeAttribute("data-copied"), COPIED_DELAY);
      },
      { signal },
    );
  }
  copies("#copy", () => editor.code);
  copies("#share", () => {
    writeUrl();
    return location.href;
  });

  const samples = find<HTMLButtonElement>("#samples");
  const menu = find("#samples-menu");
  const showMenu = (open: boolean) => {
    menu.hidden = !open;
    samples.setAttribute("aria-expanded", String(open));
  };
  const restoreFocus = () => {
    if (signal.aborted || !document.hasFocus() || !menu.hidden) return;
    if (document.activeElement === document.body) focusCanvas();
  };
  window.addEventListener("focus", restoreFocus, { signal });
  root.addEventListener("focusout", () => queueMicrotask(restoreFocus), { signal });
  root.addEventListener(
    "click",
    (event) => {
      const button = (event.target as Element).closest("button");
      requestAnimationFrame(() => {
        if (signal.aborted || !menu.hidden || !document.hasFocus()) return;
        if (button && button !== help && document.activeElement === button) focusCanvas();
        else restoreFocus();
      });
    },
    { capture: true, signal },
  );

  const dialog = find<HTMLDialogElement>("#transfer");
  const input = find<HTMLTextAreaElement>("#mermaid-text");
  function showCopyFallback(title: string, value: string) {
    showMenu(false);
    find("#transfer-title").textContent = title;
    input.value = value;
    dialog.showModal();
    input.select();
  }
  dialog.addEventListener(
    "close",
    () => {
      input.value = "";
      focusCanvas();
    },
    { signal },
  );
  const paste = find<HTMLButtonElement>("#paste");
  const notice = find("#paste-notice");
  let hideNotice: ReturnType<typeof setTimeout> | undefined;
  function notify(message: string) {
    clearTimeout(hideNotice);
    notice.textContent = message;
    hideNotice = setTimeout(() => {
      notice.textContent = "";
    }, 3000);
  }
  paste.addEventListener(
    "click",
    async () => {
      paste.disabled = true;
      notice.textContent = "";
      try {
        const code = await navigator.clipboard.readText();
        const { default: mermaid } = await import("mermaid");
        const valid = code.trim() && (await mermaid.parse(code, { suppressErrors: true }));
        if (signal.aborted) return;
        if (!valid) {
          notify("Clipboard doesn’t contain valid Mermaid");
          return;
        }
        editor.setCode(code, "api");
        restoreFocus();
      } catch {
        notify("Couldn’t paste Mermaid. Check clipboard access.");
      } finally {
        paste.disabled = false;
      }
    },
    { signal },
  );

  samples.addEventListener("click", () => showMenu(Boolean(menu.hidden)), { signal });
  menu.addEventListener(
    "click",
    (e) => {
      const key = (e.target as HTMLElement).dataset.sample as PresetKey | undefined;
      if (!key) return;
      editor.setCode(PRESETS[key], "api");
      showMenu(false);
      focusCanvas();
    },
    { signal },
  );
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!samples.parentElement!.contains(e.target as Node)) showMenu(false);
    },
    { signal },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape" || menu.hidden) return;
      showMenu(false);
      focusCanvas();
    },
    { signal },
  );

  return {
    destroy() {
      clearTimeout(timer);
      clearTimeout(hideNotice);
      listeners.abort();
      mounted.destroy();
      palette.remove();
    },
  };
}
