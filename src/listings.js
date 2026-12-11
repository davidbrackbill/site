export const groupByYear = (entries) => {
  const years = new Map();
  for (const entry of entries) {
    const year = entry.datetime.slice(0, 4);
    years.set(year, [...(years.get(year) ?? []), entry]);
  }
  return [...years]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([year, group]) => ({ year, entries: group }));
};
