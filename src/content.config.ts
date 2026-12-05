// The site's content, exported from the CMS (cms/) into src/content/data/*.json by `npm run export` there.
// Don't edit the JSON by hand: the CMS is the source of truth, and the next export overwrites it.
// Pictures are file names in src/content/media; resolve them with media() from src/lib/media.ts.
import { defineCollection } from "astro:content";
import { file } from "astro/loaders";
import { z } from "astro/zod";

const run = z.object({
  text: z.string(),
  bold: z.literal(true).optional(),
  italic: z.literal(true).optional(),
  code: z.literal(true).optional(),
  href: z.string().optional(),
});
const picture = { image: z.string(), imageDark: z.string().optional(), alt: z.string() };
const slide = z.object({
  caption: z.string(),
  layout: z.enum(["object", "screen", "toy"]),
  image: z.string().optional(),
  imageDark: z.string().optional(),
  alt: z.string().optional(),
  frame: z.literal(true).optional(),
  displayWidth: z.number().optional(),
  more: z.array(z.object(picture)).optional(),
  phone: z.string().optional(),
  phoneAlt: z.string().optional(),
  toy: z.string().optional(),
});
/** Matches the Body type in src/lib/body.ts. */
const body = z.array(
  z.discriminatedUnion("type", [
    z.object({ type: z.enum(["p", "h2", "h3", "quote"]), text: z.array(run) }),
    z.object({ type: z.enum(["ul", "ol"]), items: z.array(z.array(run)) }),
    z.object({ type: z.literal("hr") }),
    z.object({ type: z.literal("image"), ...picture }),
    z.object({ type: z.literal("deck"), label: z.string(), slides: z.array(slide) }),
    z.object({ type: z.literal("callout"), text: z.string() }),
    z.object({ type: z.literal("code"), language: z.string().optional(), code: z.string() }),
  ]),
);
const data = (name: string) => file(`src/content/data/${name}.json`);

const entry = {
  title: z.string(),
  description: z.string(),
  date: z.coerce.date(),
  /** Always absent: only published entries are exported. Kept so old filters keep working. */
  draft: z.boolean().optional(),
  body,
};

const writing = defineCollection({ loader: data("writing"), schema: z.object(entry) });

const notes = defineCollection({
  loader: data("notes"),
  schema: z.object({ ...entry, tags: z.array(z.string()).optional() }),
});

const reading = defineCollection({
  loader: data("reading"),
  schema: z.object({ ...entry, author: z.string().optional(), sourceURL: z.url().optional() }),
});

const now = defineCollection({ loader: data("now"), schema: z.object(entry) });

const work = defineCollection({
  loader: data("work"),
  schema: z.object({
    company: z.string(),
    role: z.string(),
    dateStart: z.coerce.date(),
    dateEnd: z.union([z.literal("Current"), z.coerce.date()]),
    /** Tools named in the entry, by the ids in src/lib/tools.ts. */
    tools: z.array(z.string()).max(4).optional(),
    body,
  }),
});

const projects = defineCollection({
  loader: data("projects"),
  schema: z.object({
    ...entry,
    demoURL: z.string().optional(),
    repoURL: z.string().optional(),
    /** One line with a real, checkable fact. Shown on the project card. */
    outcome: z.string().optional(),
    /** Up to four tools, by the names in src/lib/tools.ts. */
    tools: z.array(z.string()).max(4).optional(),
    /** The card picture on the home page and the projects index (file names in src/content/media). */
    cover: z.string().optional(),
    coverDark: z.string().optional(),
    /** A different picture of the same project for the home page's opening wall, so no picture shows twice. */
    heroImage: z.string().optional(),
    heroImageDark: z.string().optional(),
    /** How the cover sits in its frame: a cut-out centred, a window running off the corner, or a phone screen. */
    coverLayout: z.enum(["object", "window", "phone"]).optional(),
    /** Home page order (the CMS's drag-and-drop order): lower comes first. */
    order: z.number().optional(),
  }),
});

export const collections = { writing, notes, reading, now, work, projects };
