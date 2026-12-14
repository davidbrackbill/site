import { toggleDirection } from "../src/diagrams.ts";
import { describe, expect, test } from "bun:test";
import { MermaidWysiwygEditor } from "@visimer/core";
import { codeFromHash, encodeCode, nameFromHash, toHash } from "../src/hash.ts";
import { PRESET_KEYS, PRESETS, TYPE_LABELS } from "../src/samples.ts";

describe("share links", () => {
  test("source survives the trip through the URL", () => {
    const code = "flowchart TD\n  A[héllo → 世界] -->|a+b/c?| B";
    const encoded = encodeCode(code);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(codeFromHash(`#code=${encoded}`)).toBe(code);
  });

  test("a name travels beside the source", () => {
    const name = "a & b = code=x + 100%.mmd";
    const hash = toHash("flowchart TD", name);
    expect(nameFromHash(hash)).toBe(name);
    expect(codeFromHash(hash)).toBe("flowchart TD");
  });

  test("an unnamed diagram keeps Visimer's link format", () => {
    const hash = toHash("flowchart TD", "");
    expect(hash).toBe(`#code=${encodeCode("flowchart TD")}`);
    expect(nameFromHash(hash)).toBe("");
  });

  test("older links with a divider still load", () => {
    const hash = toHash("flowchart TD", "a.mmd") + "&split=62.5";
    expect(nameFromHash(hash)).toBe("a.mmd");
    expect(codeFromHash(hash)).toBe("flowchart TD");
  });

  test.each(["", "#other", "#code=a"])("%j carries no source", (hash) => {
    expect(codeFromHash(hash)).toBeNull();
  });
});

describe("samples", () => {
  test.each(PRESET_KEYS)("%s parses as its diagram type", (key) => {
    expect(new MermaidWysiwygEditor({ code: PRESETS[key] }).result.typeInfo?.id).toBe(key);
  });

  test("the page offers every sample", async () => {
    const html = await Bun.file(`${import.meta.dir}/../src/index.html`).text();
    for (const key of PRESET_KEYS) {
      expect(html).toContain(`data-sample="${key}">${TYPE_LABELS[key]}</button>`);
    }
  });
});

describe("flowchart direction", () => {
  test("the sample starts top down", () => {
    expect(new MermaidWysiwygEditor({ code: PRESETS.flowchart }).result.flowchart?.direction).toBe(
      "TD",
    );
  });
  test.each(["graph", "flowchart"])("%s keeps its contents and supports undo", (keyword) => {
    const code = `${keyword} TD\n A[TD] --> B[LR]`;
    const editor = new MermaidWysiwygEditor({ code });
    toggleDirection(editor);
    expect(editor.code).toBe(code.replace(" TD", " LR"));
    toggleDirection(editor);
    expect(editor.code).toBe(code);
    editor.undo();
    expect(editor.result.flowchart?.direction).toBe("LR");
  });
  test("sequence messages stay in their original top-to-bottom order", () => {
    const editor = new MermaidWysiwygEditor({ code: PRESETS.sequence });
    toggleDirection(editor);
    expect(editor.code).toBe(PRESETS.sequence);
  });
});
