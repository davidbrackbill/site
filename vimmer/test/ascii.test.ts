import { describe, expect, test } from "bun:test";
import { parse } from "@visimer/core";
import { flowchartText } from "../src/ascii/flowchart.ts";
import { sequenceText } from "../src/ascii/sequence.ts";
import { PRESETS } from "../src/samples.ts";

const FLOWCHARTS = {
  "sample top down": PRESETS.flowchart,
  "sample left to right": PRESETS.flowchart.replace("TD", "LR"),
  "single node": `flowchart TD
    A[Alone]`,
  "cycle top down": `flowchart TD
    A([Start]) --> B[Build]
    B --> C{Pass?}
    C -->|No| B
    C -->|Yes| D[Ship]`,
  "cycle left to right": `flowchart LR
    A([Start]) --> B[Build]
    B --> C{Pass?}
    C -->|No| B
    C -->|Yes| D[Ship]
    C -.-> E[Ask]
    E --> D`,
  "two nodes pointing at each other": `flowchart LR
    A[Ping] --> B[Pong]
    B --> A`,
  "self loop": `flowchart TD
    A[Retry] --> A
    A --> B[Done]`,
  "shared sources and targets": `flowchart TD
    A --> C
    A --> D
    B --> C
    B --> D
    A --> E
    E --> B`,
  "lines that cross": `flowchart TD
    A --> D
    A --> E
    A --> F
    B --> D
    B --> E
    B --> F
    C --> D
    C --> E
    C --> F`,
  "wrapped labels": `flowchart TD
    A[A long label that has to wrap across a couple of lines] -->|an edge label that also wraps| B[one<br/>two]`,
  "line and arrow styles": `flowchart LR
    A --- B
    A -.-> C
    A ==> D
    A --o E
    A --x F
    A <--> G`,
  "subgraph with edges in and out": `flowchart TD
    U[User] --> API
    subgraph back [Back end]
      API --> DB[(Database)]
      API --> Q[Queue]
    end
    Q --> W[Worker]`,
  "nested subgraphs": `flowchart LR
    subgraph outer [Outer]
      A --> B
      subgraph inner [Inner]
        B --> C
      end
    end
    C --> D`,
  "lines that would imply an extra edge": `flowchart TD
    A --> C
    A --> D
    B --> C`,
  "wide characters": `flowchart LR
    A[日本語] -->|確認| B[🚀 Ship]
    B --> C[Café 👩‍💻]
    A --> D[한국어]`,
  "node shapes": `flowchart LR
    A[Box] --> B(Round) --> C{Diamond} --> D{{Hexagon}} --> E((Circle))`,
  "bottom up": PRESETS.flowchart.replace("TD", "BT"),
  "right to left": PRESETS.flowchart.replace("TD", "RL"),
};

const SEQUENCES = {
  sample: PRESETS.sequence,
  "notes, blocks and a self message": `sequenceDiagram
    autonumber
    participant H as Human
    participant E as Editor
    participant D as Diagram
    H->>E: Click a node
    E->>E: Think about it
    Note over E,D: Both of them care
    alt valid
      E->>D: A long message that widens the gap
      D-->>E: ok
    else broken
      E-xH: Nope
    end
    Note right of D: Last one
    D-)E: fire and<br/>forget`,
  "wide characters": `sequenceDiagram
    participant A as 日本語
    participant B as 🚀 Ship
    A->>B: 確認 ✅
    Note over A,B: 👩‍💻 한국어
    B-->>A: ok`,
};

const STEPS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
const GLYPHS = [" │─└││┌├─┘─┴┐┤┬┼", " ┃━┗┃┃┏┣━┛━┻┓┫┳╋"];
const opposite = (direction: number) => (direction + 2) % 4;

function exits(char: string) {
  if (char === "╎") return 5;
  if (char === "╌") return 10;
  if ("▲▼".includes(char)) return 5;
  if ("►◄".includes(char)) return 10;
  if ("ox".includes(char)) return 15;
  const masks = GLYPHS.map((glyphs) => glyphs.indexOf(char, 1));
  const mask = Math.max(...masks);
  return "│┃".includes(char) ? 5 : "─━".includes(char) ? 10 : Math.max(mask, 0);
}

function connections(text: string, nodes: string[], labels: string[]) {
  const rows = text.split("\n").map((row) => [" ", ...row, " "]);
  const regions = new Map<string, string>();
  for (const name of [...nodes, ...labels]) {
    const y = rows.findIndex((row) => row.join("").includes(` ${name} `));
    expect(y, `${name} is missing from\n${text}`).not.toBe(-1);
    const x = [...rows[y]!.join("").split(` ${name} `)[0]!].length;
    const width = name.length + 2;
    const edge = nodes.includes(name) ? 1 : 0;
    for (let row = y - edge; row <= y + edge; row++)
      for (let column = x - edge; column < x + width + edge; column++)
        regions.set(`${column},${row}`, name);
  }
  const found = new Set<string>();
  const arrows = new Set<string>();
  for (const [key, name] of regions) {
    const [x, y] = key.split(",").map(Number) as [number, number];
    const pending = STEPS.map(([dx, dy], direction) => ({
      x: x + dx,
      y: y + dy,
      direction,
    })).filter(
      (at) =>
        !regions.has(`${at.x},${at.y}`) &&
        exits(rows[at.y]?.[at.x] ?? " ") & (1 << opposite(at.direction)),
    );
    const seen = new Set<string>();
    const leaving =
      nodes.includes(name) &&
      !pending.some((at) => rows[at.y]![at.x] === "▲►▼◄"[opposite(at.direction)]);
    for (const at of pending) {
      const id = `${at.x},${at.y},${at.direction}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const mask = exits(rows[at.y]?.[at.x] ?? " ");
      const joins = mask & (1 << opposite(at.direction));
      STEPS.forEach(([dx, dy], direction) => {
        if (joins ? !(mask & (1 << direction)) : !mask || direction !== at.direction) return;
        const next = { x: at.x + dx, y: at.y + dy, direction };
        const region = regions.get(`${next.x},${next.y}`);
        if (!region) pending.push(next);
        else if (direction !== opposite(at.direction)) {
          found.add(`${name} → ${region}`);
          if (leaving && rows[at.y]![at.x] === "▲►▼◄"[direction]) arrows.add(`${name} → ${region}`);
        }
      });
    }
  }
  return { found, arrows };
}

function expectConnected(code: string) {
  const result = parse(code);
  const { nodes, edges, nodeById } = result.flowchart!;
  const text = flowchartText(result);
  expect(text).not.toContain("not drawn");
  const label = (id: string) => nodeById.get(id)!.label;
  const { found, arrows } = connections(
    text,
    nodes.map((node) => node.label),
    edges.flatMap((edge) => edge.label ?? []),
  );
  const links = new Set<string>();
  for (const edge of edges) {
    const stops = [label(edge.source), edge.label, label(edge.target)].filter(Boolean);
    stops.slice(1).forEach((stop, i) => {
      const link = `${stops[i]} → ${stop}`;
      links.add(link);
      expect(found.has(link), `${link} is not connected in\n${code}\n${text}`).toBe(true);
    });
  }
  const extra = [...arrows].filter((link) => !links.has(link));
  expect(extra, `lines suggest edges that do not exist in\n${code}\n${text}`).toEqual([]);
}

function randomFlowchart(seed: number) {
  let state = seed;
  const random = (limit: number) => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return (state >> 8) % limit;
  };
  const size = 4 + random(7);
  const direction = ["TD", "LR", "BT", "RL"][seed % 4];
  const lines = Array.from({ length: size }, (_, i) => `N${i}[Node${i}]`);
  if (random(3) === 0) lines.push("subgraph G [Group]", "N1", "N2", "end");
  const count = size - 1 + random(5);
  for (let i = 0; i < count; i++) {
    const [from, to] = i < size - 1 ? [random(i + 1), i + 1] : [random(size), random(size)];
    lines.push(`N${from} -->${random(3) ? "" : `|label${i}|`} N${to}`);
  }
  return [`flowchart ${direction}`, ...lines].join("\n");
}

describe("flowchart text", () => {
  const { "wrapped labels": _, "wide characters": __, ...traceable } = FLOWCHARTS;

  test.each(Object.entries(FLOWCHARTS))("%s looks the same", (_name, code) => {
    expect(`\n${flowchartText(parse(code))}\n`).toMatchSnapshot();
  });

  test.each(Object.entries(traceable))("%s connects every edge", (_name, code) => {
    expectConnected(code);
  });

  test("one node can reach more targets than it has border ports", () => {
    const edges = Array.from({ length: 10 }, (_, i) => `A --> N${i}`);
    expectConnected(["flowchart TD", ...edges].join("\n"));
  });

  test.each([...Array(50).keys(), 51, 393, 461, 543, 717])(
    "random graph %i connects every edge",
    (seed) => {
      expectConnected(randomFlowchart(seed));
    },
  );
});

test("wide characters keep box borders aligned", () => {
  const rows = flowchartText(
    parse(`flowchart TD
    A[日本語<br/>🚀 Ship<br/>👩‍💻 Café<br/>한국어]`),
  ).split("\n");
  expect(new Set(rows.map((row) => Bun.stringWidth(row))).size).toBe(1);
});

describe("sequence text", () => {
  test.each(Object.entries(SEQUENCES))("%s looks the same", (_name, code) => {
    expect(`\n${sequenceText(parse(code))}\n`).toMatchSnapshot();
  });
});
