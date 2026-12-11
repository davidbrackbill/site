import { getCollection } from "astro:content";

const githubHeaders = {
  accept: "application/vnd.github+json",
  ...(process.env.GITHUB_TOKEN && {
    authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
  }),
};

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const lastCommit = async (github) => {
  const repo = new URL(github).pathname.slice(1);
  const response = await fetch(
    `https://api.github.com/repos/${repo}/commits?per_page=1`,
    { headers: githubHeaders }
  );
  if (!response.ok)
    throw new Error(`GitHub commits for ${repo}: ${response.status}`);
  const [{ commit }] = await response.json();
  return {
    date: formatDate(commit.committer.date),
    datetime: commit.committer.date,
  };
};

export const projects = await Promise.all(
  (await getCollection("projects")).map(async ({ id, data }) => ({
    ...data,
    id,
    href: data.site,
    commit: await lastCommit(data.github),
  }))
);

export const projectEntries = projects
  .map(({ commit, id, ...project }) => ({
    ...project,
    ...commit,
    href: `/projects/${id}`,
    label: "Last commit",
  }))
  .sort((a, b) => b.datetime.localeCompare(a.datetime));
