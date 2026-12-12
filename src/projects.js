import { getCollection } from "astro:content";
import { lastCommit } from "./github.js";

export const projects = await Promise.all(
  (await getCollection("projects")).map(async ({ id, data }) => ({
    ...data,
    id,
    href: data.site,
    commit: await lastCommit(new URL(data.github).pathname.slice(1)),
  }))
);

export const projectEntries = projects
  .map(({ commit, id, ...project }) => ({
    ...project,
    ...commit,
    label: "Last commit",
  }))
  .sort((a, b) => b.datetime.localeCompare(a.datetime));
