import { describe, expect, test } from "bun:test";
import { actionKeys, arrange, createActions, editorActions } from "../src/actions.ts";
describe("actions", () => {
  test("node and link actions get their own letters", () => {
    expect(actionKeys(["Node shape", "Colors", "Duplicate", "Delete"])).toEqual([..."scdx"]);
    const link = actionKeys(["Line style", "Edge color", "Reverse direction", "Delete"]);
    expect(link).toEqual([..."scrx"]);
  });

  test("a link's line choices share one panel and label editing is left to i and a", () => {
    const choices = (title: string) => ({
      title,
      panel: { title, sections: [{ items: [{ title: `${title} 1`, onClick() {} }] }] },
    });
    const [style, ...rest] = arrange([
      choices("Arrow"),
      choices("Stroke"),
      choices("Edge color"),
      choices("Animate edge"),
      choices("Edge curve (diagram-wide)"),
      { title: "Edit text" },
      { title: "Delete" },
    ]);
    expect(style?.panel?.sections?.map((section) => section.title)).toEqual([
      "Stroke",
      "Arrow",
      "Edge curve (diagram-wide)",
      "Animate edge",
    ]);
    expect(rest.map((action) => action.title)).toEqual(["Edge color", "Delete"]);
  });

  test("a panel opens, steps back and runs the chosen item", () => {
    const ran: string[] = [];
    const item = (title: string) => ({ title, onClick: () => ran.push(title) });
    const actions = createActions(() => [
      {
        title: "Colors",
        panel: { title: "Colors", sections: [{ items: [item("Red")] }, { items: [item("Blue")] }] },
      },
      item("Duplicate"),
    ]);
    expect(actions.palette()?.keys).toEqual(["c", "d"]);
    expect(actions.active).toBeFalse();
    actions.open();
    expect(actions.hints()).toBeUndefined();
    actions.press("c");
    expect(actions.hints()?.title).toBe("Colors");
    actions.press("Escape");
    expect(actions.hints()).toBeUndefined();
    expect(actions.active).toBeTrue();
    for (const key of "cb") actions.press(key);
    expect(ran).toEqual(["Blue"]);
    expect(actions.active).toBeFalse();
  });

  test("other actions take unused letters", () => {
    expect(actionKeys(["Something", "Delete", "Another"])).toEqual(["a", "x", "b"]);
  });
});

test("conflicting preferred shortcuts stay distinct", () => {
  expect(actionKeys(["Colors", "Edge color", "Delete"])).toEqual(["c", "a", "x"]);
});
test("reverse follows the action even when assigned another key", () => {
  const calls: string[] = [];
  const items = editorActions(
    [{ title: "Reverse direction", onClick: () => calls.push("reverse") }],
    () => {},
    (run) => {
      run();
      calls.push("select");
    },
  );
  items[0]?.onClick?.();
  expect(calls).toEqual(["reverse", "select"]);
});
