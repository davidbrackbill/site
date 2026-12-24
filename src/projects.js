import { getCollection } from "astro:content";
import { commitActivity } from "./github.js";

const commitActivityAt = (github) => {
  const [repo, path] = new URL(github).pathname.slice(1).split("/tree/main/");
  return commitActivity(repo, path);
};

export const projects = await Promise.all(
  (await getCollection("projects")).map(async ({ id, data }) => ({
    ...data,
    id,
    href: data.site,
    commit: await commitActivityAt(data.github),
  }))
);

export const projectEntries = projects
  .map(({ commit, id, ...project }) => ({
    ...project,
    ...commit,
  }))
  .sort((a, b) => b.datetime.localeCompare(a.datetime));
