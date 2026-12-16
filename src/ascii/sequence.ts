import type { ParseResult, SeqEvent } from "@visimer/core";

const PLAIN: Record<string, string> = { "─": "-", "╌": ".", "│": "|", "►": ">", "◄": "<" };
const HEADS: Record<string, [string, string]> = {
  ">>": ["◄", "►"],
  x: ["x", "x"],
  ")": ["(", ")"],
};

const split = (text: string) => text.trim().split(/<br\s*\/?>/i);
const widest = (lines: string[]) => Math.max(...lines.map((line) => [...line].length));

function box(lines: string[]) {
  const width = widest(lines);
  const rows = lines.map((line) => {
    const left = Math.floor((width - [...line].length) / 2);
    return `│ ${(" ".repeat(left) + line).padEnd(width)} │`;
  });
  return [`┌${"─".repeat(width + 2)}┐`, ...rows, `└${"─".repeat(width + 2)}┘`];
}

export function sequenceText({ sequence, lines }: ParseResult) {
  if (!sequence) return "";
  const { participants, events, statements, autonumber } = sequence;
  const heads = participants.map(({ label }) => box(split(label)));
  const column = new Map(participants.map(({ id }, i) => [id, i]));
  const needs: { from: number; to: number; width: number }[] = [];
  const need = (from: number, to: number, width: number) => needs.push({ from, to, width });
  heads.forEach((head, i) => {
    if (i) need(i - 1, i, Math.ceil((widest(heads[i - 1]!) + widest(head)) / 2) + 2);
  });

  let number = 0;
  const items = events.map((event: SeqEvent) => {
    const { stmt } = event;
    const ends = stmt.kind === "message" ? [stmt.source, stmt.target] : stmt.targets;
    const at = ends.map((id) => column.get(id) ?? 0);
    const text = split(stmt.text);
    const from = Math.min(...at);
    const to = Math.max(...at);
    if (stmt.kind === "message" && autonumber.enabled) text[0] = `${++number}. ${text[0]}`;
    const width = widest(text);
    if (stmt.kind === "message")
      need(from, from === to ? from + 1 : to, width + (from === to ? 7 : 4));
    else if (stmt.placement === "left of") need(from - 1, from, width + 7);
    else if (stmt.placement === "right of") need(to, to + 1, width + 7);
    else if (from === to) {
      const half = Math.ceil(width / 2) + 4;
      need(from - 1, from, half);
      need(to, to + 1, half);
    } else need(from, to, width);
    return { event, text, from, to, back: at[0]! > at.at(-1)! };
  });

  const x: number[] = [];
  for (let i = 0; i <= participants.length; i++) {
    const before = needs.filter(({ to }) => to === i);
    const first = i ? 0 : Math.floor(widest(heads[0] ?? [""]) / 2);
    x.push(Math.max(first, ...before.map(({ from, width }) => (x[from] ?? 0) + width)));
  }
  const rows: string[][] = [];
  const put = (row: string[], start: number, text: string) =>
    [...text].forEach((char, i) => (row[start + i] = char));
  function line(...parts: [number, string][]) {
    const row: string[] = [];
    for (let i = 0; i < participants.length; i++) row[x[i]!] = "│";
    for (const [start, text] of parts) put(row, start, text);
    rows.push(row);
  }

  const tall = Math.max(...heads.map((head) => head.length));
  for (let r = 0; r < tall; r++) {
    const row: string[] = [];
    heads.forEach((head, i) => {
      const text = head[r];
      if (text) put(row, x[i]! - Math.floor(widest(head) / 2), text);
      else row[x[i]!] = "│";
      if (r === head.length - 1) row[x[i]!] = "┬";
    });
    rows.push(row);
  }

  const total = Math.max(...x.slice(0, participants.length)) + 1;
  const blocks = [...statements].filter(([, { kind }]) => /^(block|end)/.test(kind));
  const marks = blocks.map(([index]) => ({ index, text: ` ${lines[index]!.text.trim()} ` }));
  function markUntil(index: number) {
    while (marks.length && marks[0]!.index < index) {
      const { text } = marks.shift()!;
      line();
      line([0, `╌╌${text}`.padEnd(total, "╌")]);
    }
  }

  for (const { event, text, from, to, back } of items) {
    markUntil(event.lineIndex);
    const left = x[from]!;
    const right = x[to]!;
    line();
    if (event.kind === "note") {
      const note = box(text);
      const width = Math.max(widest(note), from === to ? 0 : right - left + 5);
      const { placement } = event.stmt;
      const middle = Math.floor((left + right - width) / 2) + (from === to ? 0 : 1);
      const start =
        placement === "left of" ? left - width - 1 : placement === "right of" ? right + 2 : middle;
      for (const row of note) {
        const fill = row[0] === "│" ? " " : "─";
        line([Math.max(start, 0), row.slice(0, -1).padEnd(width - 1, fill) + row.at(-1)]);
      }
      continue;
    }
    const { op } = event.stmt;
    const dash = op.startsWith("--") ? "╌" : "─";
    const head = HEADS[op.replace(/^-+/, "")]?.[Number(!back)] ?? dash;
    if (from === to) {
      line([left, `├${dash.repeat(2)}┐ ${text[0]}`]);
      for (const more of text.slice(1)) line([left + 3, `│ ${more}`]);
      line([left, `│${HEADS[op.replace(/^-+/, "")]?.[0] ?? dash}${dash}┘`]);
      continue;
    }
    const space = right - left - 1;
    for (const row of text)
      line([left + 1 + Math.max(0, Math.floor((space - [...row].length) / 2)), row]);
    const shaft = dash.repeat(space - 1);
    line([left, back ? `│${head}${shaft}┤` : `├${shaft}${head}│`]);
  }
  markUntil(Infinity);
  line();
  return rows
    .map((row) =>
      Array.from(row, (char) => char ?? " ")
        .join("")
        .trimEnd(),
    )
    .join("\n");
}

export const plain = (text: string) =>
  text.replace(/[─╌│►◄┌┐└┘├┤┬]/g, (char) => PLAIN[char] ?? "+");
