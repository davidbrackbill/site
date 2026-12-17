import type { EdgeArrow, EdgeLine, FlowGraph, ParseResult, ShapeId } from "@visimer/core";
import { layout } from "dagre-d3-es/src/dagre/index.js";
import { Graph } from "dagre-d3-es/src/graphlib/index.js";
import { toCells } from "./cells.ts";

const NODE_WIDTH = 28;
const LABEL_WIDTH = 20;
const MARGIN = 8;
const RETURN_ROWS = 6;
const EXTRA_ROOM = 4;
const COST = {
  across: 2,
  down: 4,
  bend: 6,
  cross: 10,
  offCentre: 6,
  side: 8,
  against: 24,
  beside: 2,
  apart: 12,
};

const STEPS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
const VERTICAL = 5;
const HORIZONTAL = 10;
const SOLID = " │─└││┌├─┘─┴┐┤┬┼";
const THICK = " ┃━┗┃┃┏┣━┛━┻┓┫┳╋";
const HEADS: Record<EdgeArrow, string> = { arrow: "▲►▼◄", circle: "oooo", cross: "xxxx", open: "" };
const FLOWS: Record<string, number> = { BT: 0, LR: 1, RL: 3 };
const CORNERS: Partial<Record<ShapeId, string>> = {
  round: "╭╮╰╯",
  stadium: "╭╮╰╯",
  circle: "╭╮╰╯",
  doublecircle: "╭╮╰╯",
  diamond: "╱╲╲╱",
  hexagon: "╱╲╲╱",
};

interface Box {
  id: string;
  x: number;
  y: number;
  width: number;
  rows: string[];
}

interface Leg {
  from: Box;
  to: Box;
  line: EdgeLine;
  tail: EdgeArrow;
  head: EdgeArrow;
  bundle: Leg[];
}

interface Wire {
  legs: Leg[];
  line: EdgeLine;
  mask: number;
  end: boolean;
  head?: string;
}

const bit = (direction: number) => 1 << direction;
const opposite = (direction: number) => (direction + 2) % 4;

function wrap(text: string, limit: number) {
  return text
    .trim()
    .split(/<br\s*\/?>|\n/i)
    .flatMap((part) => {
      const lines = [""];
      for (const word of part.trim().split(/\s+/)) {
        const line = lines.at(-1)!;
        if (line && toCells(line).length + toCells(word).length >= limit) lines.push(word);
        else lines[lines.length - 1] = line ? `${line} ${word}` : word;
      }
      return lines;
    });
}

function centred(lines: string[]) {
  const width = Math.max(...lines.map((line) => toCells(line).length));
  return lines.map((line) => {
    const space = width - toCells(line).length;
    const left = Math.floor(space / 2);
    return ` ${" ".repeat(left)}${line}${" ".repeat(space - left)} `;
  });
}

function outline(label: string, shape: ShapeId) {
  const lines = centred(wrap(label, NODE_WIDTH));
  const corners = CORNERS[shape] ?? "┌┐└┘";
  const bar = "─".repeat(toCells(lines[0]!).length);
  if (corners[0] !== "╱")
    return [
      `${corners[0]}${bar}${corners[1]}`,
      ...lines.map((line) => `│${line}│`),
      `${corners[2]}${bar}${corners[3]}`,
    ];
  return [` ╱${bar}╲ `, ...lines.map((line) => `< ${line} >`), ` ╲${bar}╱ `];
}

function arrange(graph: FlowGraph, room: number) {
  const flow = FLOWS[graph.direction ?? ""] ?? 2;
  const sideways = flow % 2 === 1;
  const labelled = graph.edges.some((edge) => edge.label);
  const dagre = new Graph({ multigraph: true, compound: true });
  dagre.setGraph({
    rankdir: ["BT", "LR", "TB", "RL"][flow],
    nodesep: (sideways ? 1 : 4) + room,
    edgesep: sideways ? 1 : 3,
    ranksep: (sideways ? 6 : labelled ? 4 : 3) + room,
  });

  const groups = new Set(graph.subgraphs.map(({ id }) => id));
  const nodes = graph.nodes.filter(({ id }) => !groups.has(id));
  const around = (line: number) =>
    graph.subgraphs.findLast(({ openLine, endLine }) => openLine < line && line < endLine)?.id;
  const parents = new Map<string, string | null | undefined>([
    ...graph.subgraphs.map(({ id, parent }) => [id, parent] as const),
    ...nodes.map(
      ({ id, refs }) => [id, refs.map((ref) => around(ref.lineIndex)).find(Boolean)] as const,
    ),
  ]);
  const inside = (id: string, group: string): boolean => {
    const parent = parents.get(id);
    return parent === group || (!!parent && inside(parent, group));
  };
  const member = (id: string) =>
    groups.has(id) ? nodes.find((node) => inside(node.id, id))?.id : id;

  const boxes = new Map<string, Box>();
  for (const { id, label, shape } of nodes) {
    const rows = outline(label, shape);
    const width = toCells(rows[0]!).length;
    boxes.set(id, { id, x: 0, y: 0, width, rows });
    dagre.setNode(id, { width, height: rows.length });
  }
  const frames = graph.subgraphs.filter(({ id }) => member(id));
  for (const { id } of frames) dagre.setNode(id, {});
  for (const [id, parent] of parents) if (parent && dagre.hasNode(id)) dagre.setParent(id, parent);

  const edges = graph.edges.flatMap((edge) => {
    const source = member(edge.source);
    const target = member(edge.target);
    if (!source || !target) return [];
    const rows = edge.label ? centred(wrap(edge.label, LABEL_WIDTH)) : [];
    const width = toCells(rows[0] ?? "").length;
    const size = { width, height: rows.length, labelpos: "c" };
    dagre.setEdge(source, target, size, edge.entityId);
    return [{ edge, source, target, rows, width }];
  });
  layout(dagre, {});
  if (sideways) {
    for (const { edge, source, target, rows } of edges) {
      const ahead = dagre.node(target).x - dagre.node(source).x;
      if (rows.length && (flow === 1 ? ahead < 0 : ahead > 0))
        dagre.edge(source, target, edge.entityId).height = rows.length + 2 * RETURN_ROWS;
    }
    layout(dagre, {});
  }

  const corner = (at: { x: number; y: number }, width: number, height: number) => ({
    x: Math.round(at.x - width / 2),
    y: Math.round(at.y - height / 2),
  });
  for (const box of boxes.values())
    Object.assign(box, corner(dagre.node(box.id), box.width, box.rows.length));

  const labels: Box[] = [];
  const legs = edges.flatMap(({ edge, source, target, rows, width }): Leg[] => {
    const { line, arrowStart: tail, arrowEnd: head } = edge.seg;
    const from = boxes.get(source)!;
    const to = boxes.get(target)!;
    if (!rows.length) return [{ from, to, line, tail, head, bundle: [] }];
    const at = corner(dagre.edge(source, target, edge.entityId), width, rows.length);
    const label = { id: edge.entityId, width, rows, ...at };
    labels.push(label);
    return [
      { from, to: label, line, tail, head: "open", bundle: [] },
      { from: label, to, line, tail: "open", head, bundle: [] },
    ];
  });
  return {
    flow,
    boxes: [...boxes.values()],
    labels,
    legs: legs.filter(({ line }) => line !== "invisible"),
    frames: frames.map(({ id, title }) => {
      const { x, y, width, height } = dagre.node(id);
      return {
        title: title ?? id,
        width: Math.round(width),
        height: Math.round(height) + 1,
        ...corner({ x, y }, width, height),
      };
    }),
  };
}

function unambiguous(legs: Leg[]) {
  const sources = new Set(legs.map(({ from }) => from));
  const targets = new Set(legs.map(({ to }) => to));
  return (
    legs.every(
      (leg) =>
        leg.line === legs[0]!.line &&
        leg.tail === "open" &&
        legs.every((other) => other.to !== leg.to || other.head === leg.head),
    ) &&
    [...sources].every((from) =>
      [...targets].every((to) => legs.some((leg) => leg.from === from && leg.to === to)),
    )
  );
}

function bundle(legs: Leg[]) {
  for (const leg of legs) leg.bundle = [leg];
  for (const end of ["from", "to"] as const)
    for (const leg of legs)
      for (const other of legs) {
        if (leg[end] !== other[end] || leg.bundle === other.bundle) continue;
        const merged = [...leg.bundle, ...other.bundle];
        if (unambiguous(merged)) for (const each of merged) each.bundle = merged;
      }
}

export function flowchartText({ flowchart }: ParseResult) {
  if (!flowchart?.nodes.length) return "";
  let drawing = draw(flowchart, 0);
  for (let room = 1; drawing.missed && room <= EXTRA_ROOM; room++) drawing = draw(flowchart, room);
  return drawing.text;
}

function draw(flowchart: FlowGraph, room: number) {
  const { flow, boxes, labels, legs, frames } = arrange(flowchart, room);
  bundle(legs);
  const solids = [...boxes, ...labels];
  const areas = [...solids.map((box) => ({ ...box, height: box.rows.length })), ...frames];
  const left = Math.min(...areas.map(({ x }) => x)) - MARGIN;
  const top = Math.min(...areas.map(({ y }) => y)) - MARGIN;
  for (const area of [...solids, ...frames]) {
    area.x -= left;
    area.y -= top;
  }
  const columns = Math.max(...areas.map(({ x, width }) => x + width)) - left + MARGIN;
  const height = Math.max(...areas.map((area) => area.y + area.height)) - top + MARGIN;
  const cells = columns * height;
  const text: (string | undefined)[] = Array(cells);
  const gaps = new Set<number>();
  const wires: Wire[][] = Array.from({ length: cells }, () => []);

  for (const frame of frames) {
    const right = frame.x + frame.width - 1;
    const bottom = frame.y + frame.height - 1;
    const put = (x: number, y: number, mask: number) =>
      wires[y * columns + x]!.push({ legs: [], line: "solid", mask, end: false });
    for (let x = frame.x + 1; x < right; x++)
      [frame.y, bottom].forEach((y) => put(x, y, HORIZONTAL));
    for (let y = frame.y + 1; y < bottom; y++) [frame.x, right].forEach((x) => put(x, y, VERTICAL));
    put(frame.x, frame.y, 6);
    put(right, frame.y, 12);
    put(frame.x, bottom, 3);
    put(right, bottom, 9);
    toCells(` ${frame.title} `)
      .slice(0, frame.width - 4)
      .forEach((char, i) => {
        text[frame.y * columns + frame.x + 2 + i] = char;
      });
  }
  for (const { x, y, rows } of solids)
    rows.forEach((row, r) =>
      toCells(row).forEach((char, c) => {
        const cell = (y + r) * columns + x + c;
        text[cell] = char;
        if (char === " " && /[╱╲]/.test(rows[0]!)) gaps.add(cell);
      }),
    );

  function ports(box: Box, facing: number, leg: Leg) {
    const { x, y, width, rows } = box;
    const aside = labels.includes(box) ? 3 * COST.side : COST.side;
    return [0, 1, 2, 3].flatMap((side) => {
      const along = side % 2 ? rows.length : width;
      const turn = side === facing ? 0 : side === opposite(facing) ? COST.against : aside;
      const spots = Array.from({ length: along }, (_, i) => {
        const column = side === 1 ? x + width - 1 : side === 3 ? x : x + i;
        const row = side === 0 ? y : side === 2 ? y + rows.length - 1 : y + i;
        const border = row * columns + column;
        const [dx, dy] = STEPS[side]!;
        const cell = border + dy * columns + dx;
        const offset = Math.abs(i - Math.floor((along - 1) / 2));
        return { side, border, cell, offset, taken: !!joined(cell, leg)?.end };
      }).filter(({ border }) => !/[╭╮╰╯╱╲┌┐└┘]/.test(text[border]!) && !gaps.has(border));
      const apart = spots.some(({ taken }) => taken) ? COST.apart : 0;
      return spots.map(({ offset, taken, ...spot }) => ({
        ...spot,
        cost: turn + (taken ? 0 : apart + offset * COST.offCentre),
      }));
    });
  }

  const joined = (cell: number, leg: Leg) =>
    wires[cell]!.find(
      ({ legs: others, head }) =>
        others[0]?.bundle === leg.bundle && (!head || others.every((other) => other.to === leg.to)),
    );

  function enter(cell: number, direction: number, leg: Leg) {
    if (text[cell] !== undefined) return;
    const shared = joined(cell, leg);
    const others = wires[cell]!.filter((wire) => wire !== shared);
    const across = direction % 2 ? VERTICAL : HORIZONTAL;
    if (others.some(({ end, mask }) => end || mask !== across)) return;
    const step = direction % 2 ? COST.across : COST.down;
    const [side, ahead] = direction % 2 ? [columns, 1] : [1, columns];
    const beside =
      [cell - side, cell + side].some((at) => text[at] !== undefined) &&
      [cell - ahead, cell + ahead].every((at) => text[at] === undefined);
    const cost = step - (shared ? 1 : 0) + others.length * COST.cross + (beside ? COST.beside : 0);
    const split = shared && shared.mask !== VERTICAL && shared.mask !== HORIZONTAL;
    return { cost, crossing: others.length > 0, split };
  }

  function backward({ from, to }: Leg) {
    const ahead = flow % 2 ? to.x - from.x : to.y - from.y;
    return flow === 1 || flow === 2 ? ahead < 0 : ahead > 0;
  }

  const landable = (cell: number, leg: Leg) =>
    leg.head === "open" ||
    wires[cell]!.every(({ legs: others }) => others.every((other) => other.to === leg.to));

  function route(leg: Leg) {
    const facing = backward(leg) ? opposite(flow) : flow;
    const starts = ports(leg.from, facing, leg);
    const goals = new Map(
      ports(leg.to, opposite(facing), leg).map((port) => [
        port.cell * 4 + opposite(port.side),
        port,
      ]),
    );
    const total = cells * 4;
    const best = new Int32Array(total * 2).fill(2 ** 30);
    const previous = new Int32Array(total * 2).fill(-1);
    const queue: number[][] = [];
    const push = (state: number, cost: number, from: number) => {
      if (cost >= best[state]!) return;
      best[state] = cost;
      previous[state] = from;
      (queue[cost] ??= []).push(state);
    };
    for (const { cell, side, cost } of starts) {
      const entry = enter(cell, side, leg);
      if (entry && !entry.crossing) push(cell * 4 + side, cost + entry.cost, -1);
    }
    for (let cost = 0; cost < queue.length; cost++) {
      for (const state of queue[cost] ?? []) {
        if (best[state] !== cost) continue;
        if (state >= total) {
          const path: number[] = [];
          for (let at = state - total; at >= 0; at = previous[at]!) path.unshift(at);
          const start = starts.find(({ cell, side }) => cell * 4 + side === path[0])!;
          return { path, start: start.border, goal: goals.get(state - total)!.border };
        }
        const cell = Math.floor(state / 4);
        const direction = state % 4;
        const { crossing, split } = enter(cell, direction, leg)!;
        const goal = goals.get(state);
        if (goal && !crossing && landable(cell, leg)) push(state + total, cost + goal.cost, state);
        const x = cell % columns;
        STEPS.forEach(([dx, dy], next) => {
          const bend = next !== direction;
          if (next === opposite(direction) || (bend && crossing)) return;
          if (bend && leg.tail !== "open" && previous[state] === -1) return;
          if (x + dx < 0 || x + dx >= columns) return;
          const to = cell + dy * columns + dx;
          if (to < 0 || to >= cells) return;
          const entry = enter(to, next, leg);
          if (entry)
            push(
              to * 4 + next,
              cost + entry.cost + (bend ? COST.bend - (split ? 1 : 0) : 0),
              state,
            );
        });
      }
    }
  }

  const tee = (border: number, side: number) => {
    const char = text[border]!;
    if (SOLID.includes(char) && char !== " ")
      text[border] =
        SOLID[
          SOLID.indexOf(char) |
            (char === "│" ? VERTICAL : 0) |
            (char === "─" ? HORIZONTAL : 0) |
            bit(side)
        ];
  };
  const distance = ({ from, to }: Leg) => Math.abs(from.x - to.x) + 2 * Math.abs(from.y - to.y);
  const missed: Leg[] = [];
  for (const leg of legs.toSorted(
    (a, b) => Number(backward(a)) - Number(backward(b)) || distance(a) - distance(b),
  )) {
    const found = route(leg);
    if (!found) {
      missed.push(leg);
      continue;
    }
    const { path, start, goal } = found;
    path.forEach((state, i) => {
      const cell = Math.floor(state / 4);
      const direction = state % 4;
      const last = i === path.length - 1;
      const mask = bit(opposite(direction)) | bit(last ? direction : path[i + 1]! % 4);
      let wire = joined(cell, leg);
      if (!wire) wires[cell]!.push((wire = { legs: [], line: leg.line, mask: 0, end: false }));
      wire.legs.push(leg);
      wire.mask |= mask;
      wire.end ||= !i || last;
      if (!i) wire.head ||= HEADS[leg.tail][opposite(direction)];
      if (last) wire.head ||= HEADS[leg.head][direction];
    });
    if (leg.tail === "open") tee(start, path[0]! % 4);
    if (leg.head === "open") tee(goal, opposite(path.at(-1)! % 4));
  }

  function glyph(cell: number) {
    if (text[cell] !== undefined) return text[cell];
    const wire = wires[cell]!.find(({ mask }) => mask === VERTICAL) ?? wires[cell]![0];
    if (!wire) return " ";
    if (wire.head) return wire.head;
    if (wire.line === "thick") return THICK[wire.mask];
    if (wire.line === "dotted" && wire.mask === VERTICAL) return "╎";
    if (wire.line === "dotted" && wire.mask === HORIZONTAL) return "╌";
    return SOLID[wire.mask];
  }
  const rows = Array.from({ length: height }, (_, y) =>
    Array.from({ length: columns }, (_, x) => glyph(y * columns + x))
      .join("")
      .trimEnd(),
  );
  const used = rows.filter(Boolean);
  const indent = Math.min(...used.map((row) => row.search(/\S/)));
  const drawn = rows
    .slice(rows.indexOf(used[0]!), rows.findLastIndex(Boolean) + 1)
    .map((row) => row.slice(indent));
  const name = ({ id, rows: lines }: Box) =>
    labels.some((label) => label.id === id) ? lines.join(" ").trim() : id;
  const notes = missed.map(({ from, to }) => `(not drawn: ${name(from)} → ${name(to)})`);
  return { text: [...drawn, ...notes].join("\n"), missed: missed.length };
}
