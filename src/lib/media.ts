import type { ImageMetadata } from "astro";

/** Pictures exported from the CMS, by file name. The site's image pipeline resizes them at build time. */
const files = import.meta.glob<ImageMetadata>("/src/content/media/*.{png,jpg,jpeg,webp,gif,svg}", { eager: true, import: "default" });
const byName = new Map(Object.entries(files).map(([path, image]) => [path.split("/").pop()!, image]));

export function media(name: string): ImageMetadata;
export function media(name: string | undefined): ImageMetadata | undefined;
export function media(name: string | undefined): ImageMetadata | undefined {
  if (!name) return undefined;
  const image = byName.get(name);
  if (!image) throw new Error(`Picture "${name}" is not in src/content/media. Run the CMS export.`);
  return image;
}
