import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const writing = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/writing" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().optional(),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/notes" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().optional(),
    tags: z.array(z.string()).optional(),
  }),
});

const reading = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/reading" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().optional(),
    author: z.string().optional(),
    sourceURL: z.url().optional(),
  }),
});

const now = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/now" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().optional(),
  }),
});

const work = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/work" }),
  schema: z.object({
    company: z.string(),
    role: z.string(),
    dateStart: z.coerce.date(),
    dateEnd: z.union([z.coerce.date(), z.string()]),
    /** Tools named in the entry, by the ids in src/lib/tools.ts. */
    tools: z.array(z.string()).max(4).optional(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/projects" }),
  schema: ({ image }) => z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    draft: z.boolean().optional(),
    demoURL: z.string().optional(),
    repoURL: z.string().optional(),
    /** One line with a real, checkable fact. Shown on the project card. */
    outcome: z.string().optional(),
    /** Up to four tools, by the names in src/lib/tools.ts. */
    tools: z.array(z.string()).max(4).optional(),
    /** The card picture on the home page and the projects index. */
    cover: image().optional(),
    coverDark: image().optional(),
    /** A different picture of the same project for the home page's opening wall, so no picture shows twice. */
    heroImage: image().optional(),
    heroImageDark: image().optional(),
    /** How the cover sits in its frame: a cut-out centred, a window running off the corner, or a phone screen. */
    coverLayout: z.enum(["object", "window", "phone"]).optional(),
    /** Home page order: lower comes first. */
    order: z.number().optional(),
  }),
});

export const collections = { writing, notes, reading, now, work, projects };
