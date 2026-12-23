import type { Canvas } from "./canvas.ts";
import type { Editor } from "./document.ts";
import { listen } from "./dom.ts";
import { matches, panToward, repeatIndex } from "./search.ts";

export function createSearch(
  bar: HTMLElement,
  view: Canvas,
  editor: Editor,
  jump: (id: string, from?: readonly string[]) => void,
  signal: AbortSignal,
) {
  const input = bar.querySelector("input")!;
  let before: { selection: string[]; position: Canvas["position"] };
  let found: string[] = [];
  let index = 0;
  let query = "";

  function show(from: readonly string[] = before.selection) {
    const id = found[index];
    if (!id) {
      view.moveTo(before.position);
      editor.setSelection(before.selection, "canvas");
      return;
    }
    const target = view.targets().find((t) => t.id === id);
    const pan = target && panToward(target, view.container.getBoundingClientRect());
    if (pan) view.panBy(pan.dx, pan.dy);
    jump(id, from);
  }

  function update() {
    found = editor.diagram ? matches(editor.diagram, input.value) : [];
    index = 0;
    show();
  }

  function press(key: string) {
    const next = key === "ArrowDown";
    if (next || key === "ArrowUp") {
      if (!found.length) return;
      index = (index + (next ? 1 : found.length - 1)) % found.length;
      return show();
    }
    if (key === "Escape") {
      found = [];
      show();
    } else if (found.length) query = input.value;
    bar.hidden = true;
    view.focus();
  }

  const on = listen(signal);
  on(input, "input", update);
  on(input, "keydown", (e) => {
    if (e.isComposing) return;
    const key =
      e.ctrlKey && e.key === "n" ? "ArrowDown" : e.ctrlKey && e.key === "p" ? "ArrowUp" : e.key;
    if (!["ArrowDown", "ArrowUp", "Escape", "Enter"].includes(key)) return;
    e.preventDefault();
    e.stopPropagation();
    press(key);
  });
  on(input, "blur", () => (bar.hidden = true));

  return {
    press,
    get active() {
      return query !== "";
    },
    repeat(backward: boolean) {
      const { diagram } = editor;
      if (!query || !diagram) return;
      found = matches(diagram, query);
      if (!found.length) return;
      index = repeatIndex(found, editor.selection.at(-1), backward);
      show(editor.selection);
    },
    open() {
      before = { selection: [...editor.selection], position: view.position };
      found = [];
      input.value = "";
      bar.hidden = false;
      input.focus();
    },
  };
}
