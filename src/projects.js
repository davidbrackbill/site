import { getCollection } from "astro:content";
import { lastCommit } from "./github.js";

const lastCommitAt = (github) => {
  const [repo, path] = new URL(github).pathname.slice(1).split("/tree/main/");
  return lastCommit(repo, path);
};

export const projects = await Promise.all(
  (await getCollection("projects")).map(async ({ id, data }) => ({
    ...data,
    id,
    href: data.site,
    commit: await lastCommitAt(data.github),
  }))
);

export const projectEntries = projects
  .map(({ commit, id, ...project }) => ({
    ...project,
    ...commit,
    label: "Last commit",
  }))
  .sort((a, b) => b.datetime.localeCompare(a.datetime));
