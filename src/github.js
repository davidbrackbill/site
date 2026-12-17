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

export const lastCommit = async (repo, path) => {
  const query = new URLSearchParams({
    per_page: "1",
    ...(path && { path }),
    ...(repo === process.env.GITHUB_REPOSITORY && {
      sha: process.env.GITHUB_SHA,
    }),
  });
  const response = await fetch(
    `https://api.github.com/repos/${repo}/commits?${query}`,
    { headers: githubHeaders }
  );
  if (!response.ok)
    throw new Error(
      `GitHub commits for ${repo} ${path ?? ""}: ${response.status}`
    );
  const [{ commit }] = await response.json();
  return {
    date: formatDate(commit.committer.date),
    datetime: commit.committer.date,
  };
};
