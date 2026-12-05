// Checks the content exported from the CMS (src/content/data/*.json and src/content/media) before it is committed:
// ids are unique slugs, tools and toys are known, and every picture exists and is used. It also warns (without
// failing) where text breaks two voice rules of the design system: no em dashes, no exclamation marks.
// The content-sync workflow runs it after each export.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const dataDir = join(root, "src/content/data");
const mediaDir = join(root, "src/content/media");
const tools = new Set([...readFileSync(join(root, "src/lib/tools.ts"), "utf8").matchAll(/^\s+"?([\w-]+)"?: \{ name:/gm)].map((m) => m[1]));
const toys = new Set([...readFileSync(join(root, "src/components/RichText.astro"), "utf8").matchAll(/^\s+"([\w-]+)": \w+,$/gm)].map((m) => m[1]));

const failures = [];
const fail = (msg) => failures.push(msg);
const warnings = [];
const warn = (msg) => warnings.push(msg);
const used = new Set();
const runsText = (runs) => runs.map((r) => r.text).join("");

function blockTexts(b) {
  if (Array.isArray(b.text)) return [runsText(b.text)];
  if (typeof b.text === "string") return [b.text];
  if (b.items) return b.items.map(runsText);
  if (b.type === "deck") return [b.label, ...b.slides.flatMap((s) => [s.caption, s.alt, s.phoneAlt, ...(s.more ?? []).map((p) => p.alt)])];
  if (b.type === "image") return [b.alt];
  return [];
}

for (const name of ["projects", "writing", "notes", "reading", "now", "work"]) {
  const file = join(dataDir, `${name}.json`);
  if (!existsSync(file)) {
    fail(`${name}.json is missing`);
    continue;
  }
  const items = JSON.parse(readFileSync(file, "utf8"));
  const ids = new Set();
  for (const item of items) {
    const at = `${name}/${item.id}`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.id ?? "")) fail(`${at}: the id is not a slug`);
    if (ids.has(item.id)) fail(`${at}: the id is used twice`);
    ids.add(item.id);
    for (const t of item.tools ?? []) if (!tools.has(t)) fail(`${at}: unknown tool "${t}" (add it to src/lib/tools.ts or fix the id)`);
    for (const key of ["cover", "coverDark", "heroImage", "heroImageDark"]) if (item[key]) used.add(item[key]);
    const texts = [item.title, item.description, item.outcome];
    for (const b of item.body ?? []) {
      texts.push(...blockTexts(b));
      if (b.type === "image") [b.image, b.imageDark].filter(Boolean).forEach((f) => used.add(f));
      if (b.type === "deck")
        for (const s of b.slides) {
          [s.image, s.imageDark, s.phone, ...(s.more ?? []).flatMap((p) => [p.image, p.imageDark])].filter(Boolean).forEach((f) => used.add(f));
          if (s.layout === "toy" && !toys.has(s.toy)) fail(`${at}: unknown toy "${s.toy}"`);
          if (s.layout !== "toy" && !s.image) fail(`${at}: slide "${s.caption}" has no picture`);
          if (s.image && !s.alt) fail(`${at}: slide "${s.caption}" has no alt text`);
        }
    }
    for (const t of texts.filter(Boolean)) {
      if (t.includes("—")) fail(`${at}: em dash in "${t.slice(0, 60)}"`);
      if (/!(\s|$)/.test(t)) warn(`${at}: exclamation mark in "${t.slice(0, 60)}"`);
    }
  }
  console.log(`${name}: ${items.length}`);
}

const files = existsSync(mediaDir) ? readdirSync(mediaDir).filter((f) => !f.startsWith(".")) : [];
for (const f of used) if (!files.includes(f)) fail(`picture ${f} is used but missing from src/content/media`);
for (const f of files) if (!used.has(f)) fail(`picture ${f} is in src/content/media but nothing uses it`);
console.log(`media: ${files.length}`);

if (warnings.length) console.warn(`\nVoice warnings (not blocking):\n${warnings.map((w) => `- ${w}`).join("\n")}`);
if (failures.length) {
  console.error(`\nContent check failed:\n${failures.map((f) => `- ${f}`).join("\n")}`);
  process.exit(1);
}
console.log("Content check passed.");
