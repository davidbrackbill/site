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

const monthIndex = (date) => date.getUTCFullYear() * 12 + date.getUTCMonth();
const today = new Date();
const currentMonth = monthIndex(today);
const monthLabel = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const commitActivity = async (repo, path) => {
  const query = new URLSearchParams({
    per_page: "100",
    ...(path && { path }),
    ...(repo === process.env.GITHUB_REPOSITORY && {
      sha: process.env.GITHUB_SHA,
    }),
  });
  const counts = Array(12).fill(0);
  let length = 0;
  let datetime;
  let beforeWindow = false;
  for (let page = 1; ; page++) {
    query.set("page", page);
    const response = await fetch(
      `https://api.github.com/repos/${repo}/commits?${query}`,
      { headers: githubHeaders }
    );
    if (!response.ok)
      throw new Error(
        `GitHub commits for ${repo} ${path ?? ""}: ${response.status}`
      );
    const commits = await response.json();
    for (const { commit } of commits) {
      const date = commit.committer.date;
      datetime ??= date;
      const index = currentMonth - monthIndex(new Date(date));
      if (index < 0) continue;
      length = Math.min(counts.length, Math.max(length, index + 1));
      if (index < counts.length) counts[index]++;
      else beforeWindow = true;
    }
    if (commits.length < 100 || beforeWindow) break;
  }
  if (!datetime) throw new Error(`No commits for ${repo} ${path ?? ""}`);
  const months = counts.slice(0, length).map((count, i) => ({
    count,
    label: monthLabel.format(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i)
    ),
  }));
  return { date: formatDate(datetime), datetime, months };
};
