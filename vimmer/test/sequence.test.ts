import { describe, expect, test } from "bun:test";
import { MermaidWysiwygEditor } from "@visimer/core";
import { diagramOf, neighborMessages, renamed } from "../src/diagrams.ts";
import { Editor } from "../src/document.ts";
import { setup } from "./setup.ts";
import { PRESETS } from "../src/samples.ts";

describe("sequence diagrams", () => {
  const diagram = (editor: MermaidWysiwygEditor) => diagramOf(editor.result)!;
  const code = PRESETS.sequence;

  test("the root is found and a motion with nothing selected picks it", () => {
    const { editor, press } = setup(code);
    press("j");
    expect(editor.selection).toEqual(["participant:H"]);
  });

  test("O adds a participant as one undo step", () => {
    const { editor, press } = setup(code, "participant:H");
    const count = diagram(editor).nodes.length;
    const added = press("O")!.edit!;
    expect(diagram(editor).nodes).toHaveLength(count + 1);
    expect(editor.selection).toEqual([added]);
    press("u");
    expect(editor.code).toBe(code);
  });

  test("c connects selected participants", () => {
    const { editor, press } = setup(code, "participant:H");
    editor.setSelection(["participant:H", "participant:D"]);
    press("c");
    expect(diagram(editor).links).toContainEqual(
      expect.objectContaining({ source: "participant:H", target: "participant:D" }),
    );
  });

  test("d removes the selected participant", () => {
    const { editor, press } = setup(code, "participant:D");
    press("d");
    expect(diagram(editor).nodes.map((n) => n.id)).not.toContain("participant:D");
  });
});

describe("participant types", () => {
  test.each([
    ["participant D as Diagram", 'participant D@{ "type" : "database" } as Diagram', "Diagram"],
    ["participant D", 'participant D@{ "type" : "database" }', "D"],
  ])("%s takes a type in the order Mermaid reads", (before, after, label) => {
    const code = `sequenceDiagram\n  ${before}\n  D->>D: hi`;
    const editor = new Editor({ code });
    editor.dispatch({ type: "seq.setParticipantType", id: "D", ptype: "database" }, "canvas");
    expect(editor.source).toBe(code.replace(before, after));
    const reopened = new Editor({ code: editor.source });
    expect(reopened.source).toBe(editor.source);
    expect(reopened.result.sequence!.participants).toEqual([
      expect.objectContaining({ id: "D", label, ptype: "database" }),
    ]);
    editor.undo();
    expect(editor.source).toBe(code);
  });
});

describe("sequence messages", () => {
  const messages = (editor: MermaidWysiwygEditor) =>
    diagramOf(editor.result)!.links.map((l) => `${l.source.slice(12)}>${l.target.slice(12)}`);

  test.each([
    ["o", ["H>E", "E>D", "D>E", "D>E", "E>H"]],
    ["A", ["H>E", "E>D", "D>E", "D>E", "E>H"]],
    ["I", ["H>E", "E>D", "E>D", "D>E", "E>H"]],
  ])("%s on a message adds one beside it and selects it", (key, expected) => {
    const { editor, press } = setup(PRESETS.sequence, "event:5");
    const added = press(key)!.edit!;
    expect(messages(editor)).toEqual(expected);
    expect(editor.selection).toEqual([added]);
    expect(editor.code.split("\n")[Number(added.slice(6))]).toContain(": message");
  });

  test("inserting before a message keeps it inside its fragment", () => {
    const code = "sequenceDiagram\n A->>B: one\n alt ok\n    B->>A: next\n end";
    const { editor, press } = setup(code, "event:3");
    expect(press("I")).toEqual({ edit: "event:3" });
    expect(editor.code).toBe(
      code.replace("    B->>A: next", "    B->>A: message\n    B->>A: next"),
    );
    press("u");
    expect(editor.code).toBe(code);
  });

  test("a lone participant can reply to a self-message", () => {
    const { editor, press } = setup("sequenceDiagram\n A->>A: first", "event:1");
    press("o");
    expect(messages(editor)).toEqual(["A>A", "A>A"]);
  });

  test("o on a participant sends a message to its neighbor", () => {
    const { editor, press } = setup(PRESETS.sequence, "participant:D");
    press("o");
    expect(messages(editor).at(-1)).toBe("D>E");
  });

  test.each([
    ["H", ["→ Message right E"]],
    ["E", ["← Message left H", "→ Message right D"]],
    ["D", ["← Message left E"]],
  ])("the menu on %s offers a message to each neighbor", (participant, expected) => {
    const { editor } = setup(PRESETS.sequence);
    const items = neighborMessages(editor.result, participant);
    expect(items.map((i) => `${i.label} ${i.target}`)).toEqual(expected);
  });

  test("d on a message selects the one before it", () => {
    const { editor, press } = setup(PRESETS.sequence, "event:5");
    press("d");
    expect(editor.selection).toEqual(["event:4"]);
  });
});

describe("renaming", () => {
  test("a participant whose id changes with its name is still found", () => {
    const editor = new Editor({ code: "sequenceDiagram\n  Human->>Editor: hi" });
    editor.setSelection(["participant:Editor"]);
    const before = editor.diagram;
    editor.dispatch({ type: "seq.renameParticipant", id: "Editor", name: "Pane" });
    const after = editor.diagram;
    expect(editor.selection).toEqual(["participant:Pane"]);
    expect(renamed(before, after, "participant:Editor")).toBe("participant:Pane");
  });
});
