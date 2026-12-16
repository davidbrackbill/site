import type { MermaidWysiwygEditor } from "@visimer/core";
import { flowchartText } from "./flowchart.ts";
import { sequenceText } from "./sequence.ts";

const PANEL = `
  inset: 64px auto auto 16px; margin: 0; padding: 14px; overflow: auto;
  max-width: calc(100vw - 32px); max-height: calc(100vh - 140px);
  border: 1px solid var(--border); border-radius: 10px;
  background: var(--base00); color: var(--base05); box-shadow: var(--shadow);
  font: 13px/1.2 ui-monospace, Menlo, monospace; user-select: text;`;

export function mountAscii(controls: Element, editor: MermaidWysiwygEditor) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "mw-zoom-btn";
  button.textContent = "T";
  button.ariaLabel = "Show as text";
  const panel = document.createElement("pre");
  panel.popover = "manual";
  panel.style.cssText = PANEL;
  const draw = () => {
    if (!panel.matches(":popover-open")) return;
    panel.textContent = flowchartText(editor.result) || sequenceText(editor.result);
  };
  button.addEventListener("click", () => {
    panel.togglePopover();
    draw();
  });
  editor.on("change", draw);
  controls.prepend(button, panel);
}
