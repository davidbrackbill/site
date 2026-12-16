import type { MermaidWysiwygEditor, ParseResult } from "@visimer/core";
import { flowchartText } from "./flowchart.ts";
import { sequenceText } from "./sequence.ts";

export const asciiText = (result: ParseResult) => flowchartText(result) || sequenceText(result);

export function mountAscii(controls: Element, editor: MermaidWysiwygEditor) {
  const button = document.createElement("button");
  button.type = "button";
  button.id = "copy-ascii";
  button.className = "mw-zoom-btn";
  button.ariaLabel = "Copy ASCII graph";
  button.setAttribute("aria-describedby", "ascii-preview");
  button.innerHTML = `<span class="idle">A</span><span class="done" aria-label="Copied">✓</span>`;
  const preview = document.createElement("pre");
  preview.id = "ascii-preview";
  preview.role = "tooltip";
  preview.dir = "ltr";
  Object.assign(preview.style, { whiteSpace: "pre", lineHeight: "1.2", minWidth: "100%" });
  const draw = () => (preview.textContent = asciiText(editor.result));
  button.addEventListener("pointerenter", draw);
  button.addEventListener("focus", draw);
  controls.prepend(button, preview);
}
