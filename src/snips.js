import { lastCommit } from "./github.js";

export const snips = [
  {
    title: "Priority queue",
    href: "/viz/pqueue.html",
    description: "Visualization for a priority queue built on a heap.",
    path: "public/viz/pqueue.html",
  },
  {
    title: "Red-black tree",
    href: "/viz/rbt.html",
    description: "Visualization for a red-black tree as a 2-3-4 tree.",
    path: "public/viz/rbt.html",
  },
  {
    title: "NBA sankey",
    href: "/viz/nba-sankey.html",
    description: "Visualize games from ESPN box scores.",
    path: "public/viz/nba-sankey.html",
  },
];

export const snipEntries = (
  await Promise.all(
    snips.map(async ({ path, ...snip }) => ({
      ...snip,
      ...(await lastCommit("davidbrackbill/site", path)),
      label: "Last commit",
    }))
  )
).sort((a, b) => b.datetime.localeCompare(a.datetime));
