import { Editor } from "../src/document.ts";
import { createKeymap } from "../src/keys.ts";
import type { Target } from "../src/spatial.ts";
export function setup(code: string, selected?: string, targets: Target[] = []) {
  const editor = new Editor({ code });
  if (selected) editor.setSelection([selected]);
  const keys = createKeymap(editor, () => targets);
  return { editor, keys, press: keys.press };
}
