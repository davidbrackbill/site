import type { Editor } from "./document.ts";
import type { Diagram, Place } from "./diagrams.ts";
import type { Hints } from "./hints.ts";
import { type Motion, nearest, type Target } from "./spatial.ts";

export interface Press {
  search?: string;
  edit?: string;
  caret?: "start" | "end";
  zoom?: "in" | "out" | "fit";
}

const isMotion = (key: string): key is Motion => ["h", "j", "k", "l"].includes(key);

function step(diagram: Diagram, locate: () => Target[], from: string | undefined, key: string) {
  if (key === "G") return diagram.nodes.at(-1)?.id;
  if (!from || key === "g") return diagram.root;
  if (isMotion(key)) return nearest(locate(), from, key);
  const node = diagram.nodeById.get(from);
  if (node) return diagram.nodes[node.index + (key === "w" ? 1 : -1)]?.id;
  const link = diagram.linkById.get(from);
  if (link) return key === "w" ? link.target : link.source;
  return key === "w" ? diagram.nodes[0]?.id : undefined;
}

export function createKeymap(editor: Editor, locate: () => Target[]) {
  let visual = false;

  function reset() {
    visual = false;
  }

  editor.on("change", reset);

  function select(ids: string[]): Press {
    editor.setSelection(ids, "canvas");
    return {};
  }

  function jump(id: string, from: readonly string[] = editor.selection) {
    if (!visual) return select([id]);
    const index = from.indexOf(id);
    return select(index < 0 ? [...from, id] : from.slice(0, index + 1));
  }

  function commands(searched: boolean) {
    const bindings = new Map<string, (key: string) => Press | void>();
    const groups: Hints["groups"] = [];
    function group() {
      const rows: Record<string, string> = {};
      groups.push(rows);
      return (names: string, label: string | false, run: (key: string) => Press | void) => {
        if (label === false) return;
        if (label) rows[names] = label;
        for (const key of names.split(" ")) bindings.set(key, run);
      };
    }
    const { diagram, selection: path } = editor;
    if (!diagram) return { title: "Limited support", groups, bindings };
    const selected = path.at(-1) ?? "";
    const node = diagram.nodeById.has(selected);
    const link = diagram.linkById.has(selected);
    const flow = diagram.kind === "flowchart";
    const multi = visual || path.length > 1;
    const move = group();
    const motion = (key: string) => {
      const next = step(diagram, locate, selected, key);
      if (next) return jump(next);
    };
    move("h j k l", "move", motion);
    move("g", "go to root", motion);
    move("G w b", "", motion);
    move("/", "search", (search) => ({ search }));
    move("n N", searched && "next, previous match", (search) => ({ search }));
    move("z + -", "", (key) => ({ zoom: key === "z" ? "fit" : key === "+" ? "in" : "out" }));
    const edit = group();
    if (!multi) {
      edit("i a", (node || link) && "edit label", (key) => ({
        edit: selected,
        caret: key === "i" ? "start" : "end",
      }));
      const add = (place: Place) => () => ({ edit: editor.add(place, selected || undefined) });
      const child = flow ? "add child" : link ? "reply" : "send a message";
      if (selected) edit("o A", (node || (!flow && link)) && child, add("child"));
      edit("s", flow && node && !!diagram.back(selected) && "add sibling", add("sibling"));
      edit("I", flow ? node && "insert parent" : link && "add a message before", add("before"));
      edit(selected ? "O" : "O o A", flow ? "add node" : "add participant", add("alone"));
    }
    const source = multi && node && path.find((id) => diagram.nodeById.has(id));
    if (source && source !== selected) {
      edit("c", "connect first to last", () => {
        editor.dispatch(diagram.connect(source, selected));
        return select([selected]);
      });
    } else if (node && !multi) {
      edit("c", flow ? "connect nodes" : "connect participants", () => {
        visual = true;
      });
    }
    edit("d x", !!selected && (multi ? "delete selection" : "delete"), () => {
      const back = diagram.back(selected);
      reset();
      editor.deleteEntities(path, "canvas");
      return select(back && !path.includes(back) ? [back] : []);
    });
    const mode = group();
    function leave() {
      reset();
      return select(selected ? [selected] : []);
    }
    mode("v", multi ? "" : "select along a path", () => {
      if (visual) return leave();
      const ids = path.length ? [...path] : diagram.root ? [diagram.root] : [];
      visual = !!ids.length;
      return select(ids);
    });
    mode("o", visual && path.length > 1 && "switch active end", () => select(path.toReversed()));
    mode("*", "select everything", () => {
      const ids = [...diagram.nodes, ...diagram.links].map((item) => item.id);
      visual = !!ids.length;
      return select(ids);
    });
    mode("Esc", multi ? "keep only the last" : "", leave);
    const history = group();
    history("u", editor.canUndo && (multi ? "" : "undo"), () => void editor.undo());
    history("^r", editor.canRedo && (multi ? "" : "redo"), () => void editor.redo());
    const nodeTitle = flow ? "Node" : "Participant";
    const linkTitle = flow ? "Link" : "Message";
    const entity = node ? nodeTitle : link ? linkTitle : "Nothing selected";
    return { title: multi ? path.length + " selected" : entity, groups, bindings };
  }

  return {
    press(key: string, searched = false): Press | null {
      const name = key === "Escape" ? "Esc" : key === "ctrl+r" ? "^r" : key;
      const run = commands(searched).bindings.get(name);
      return run ? (run(name) ?? {}) : null;
    },
    reset,
    jump,
    hints(searched = false): Hints {
      const { title, groups } = commands(searched);
      return { title, groups };
    },
    get visual() {
      return visual;
    },
  };
}
