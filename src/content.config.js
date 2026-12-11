import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const posts = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/pages/blog" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.string(),
    datetime: z.string(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/pages/projects" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    site: z.string(),
    github: z.string(),
  }),
});

export const collections = { posts, projects };
