import { getCollection } from "astro:content";

export const posts = (await getCollection("posts"))
  .map(({ id, data }) => ({ ...data, href: `/blog/${id}` }))
  .sort((a, b) => b.datetime.localeCompare(a.datetime));
