/**
 * The body format the CMS exports (cms/src/site-data.ts writes it, src/components/RichText.astro renders it).
 * A body is a list of blocks; text inside a block is a list of runs. Pictures are file names in src/content/media.
 */
export interface Inline {
  text: string;
  bold?: true;
  italic?: true;
  code?: true;
  href?: string;
}
export interface Picture {
  image: string;
  imageDark?: string;
  alt: string;
}
export interface Slide {
  caption: string;
  layout: "object" | "screen" | "toy";
  image?: string;
  imageDark?: string;
  alt?: string;
  frame?: true;
  displayWidth?: number;
  more?: Picture[];
  phone?: string;
  phoneAlt?: string;
  toy?: string;
}
export type Block =
  | { type: "p" | "h2" | "h3" | "quote"; text: Inline[] }
  | { type: "ul" | "ol"; items: Inline[][] }
  | { type: "hr" }
  | ({ type: "image" } & Picture)
  | { type: "deck"; label: string; slides: Slide[] }
  | { type: "callout"; text: string }
  | { type: "code"; language?: string; code: string };
export type Body = Block[];

/** Runs grouped into links: each group is either plain runs or the runs of one link. */
export function linkGroups(runs: Inline[]): { href?: string; runs: Inline[] }[] {
  const groups: { href?: string; runs: Inline[] }[] = [];
  for (const r of runs) {
    const last = groups[groups.length - 1];
    if (last && last.href === r.href) last.runs.push(r);
    else groups.push({ href: r.href, runs: [r] });
  }
  return groups;
}

const plain = (runs: Inline[]) => runs.map((r) => r.text).join("");

/** The words of a body, for reading time. */
export function bodyText(body: Body): string {
  return body
    .map((b) => {
      if ("text" in b) return typeof b.text === "string" ? b.text : plain(b.text);
      if ("items" in b) return b.items.map(plain).join(" ");
      if (b.type === "deck") return b.slides.map((s) => s.caption).join(" ");
      if (b.type === "code") return b.code;
      return "";
    })
    .join(" ");
}

/** The first paragraph as plain text, for cards. */
export function firstParagraph(body: Body | undefined): string | undefined {
  const p = body?.find((b) => b.type === "p");
  return p && "text" in p && typeof p.text !== "string" ? plain(p.text) : undefined;
}

function mdInline(runs: Inline[]): string {
  return linkGroups(runs)
    .map(({ href, runs }) => {
      const s = runs
        .map((r) => {
          let t = r.code ? `\`${r.text}\`` : r.text;
          if (r.italic) t = `*${t}*`;
          if (r.bold) t = `**${t}**`;
          return t;
        })
        .join("");
      return href ? `[${s}](${href})` : s;
    })
    .join("");
}

/** Plain Markdown for the agent-facing .md twins. A deck becomes its label plus one bullet per slide caption. */
export function bodyToMarkdown(body: Body): string {
  return body
    .map((b) => {
      switch (b.type) {
        case "p":
          return mdInline(b.text);
        case "h2":
          return `## ${mdInline(b.text)}`;
        case "h3":
          return `### ${mdInline(b.text)}`;
        case "quote":
          return `> ${mdInline(b.text)}`;
        case "ul":
          return b.items.map((i) => `- ${mdInline(i)}`).join("\n");
        case "ol":
          return b.items.map((i, n) => `${n + 1}. ${mdInline(i)}`).join("\n");
        case "hr":
          return "---";
        case "image":
          return `![${b.alt}](/media/${b.image})`;
        case "deck":
          return `**${b.label}**\n\n${b.slides.map((s) => `- ${s.caption}`).join("\n")}`;
        case "callout":
          return `> ${b.text}`;
        case "code":
          return `\`\`\`${b.language ?? ""}\n${b.code}\n\`\`\``;
      }
    })
    .join("\n\n");
}

/**
 * Curly quotes and ellipses, the way the old Markdown pipeline (smartypants) set them. `before` is the character
 * that comes before this text in the block, so a quote at the start of a run still knows which way to face.
 */
export function smartQuotes(text: string, before = ""): string {
  let out = "";
  let prev = before;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1] ?? "";
    const opening = prev === "" || /[\s([{—–-]/.test(prev);
    if (c === "'") out += /[\p{L}\p{N}]/u.test(prev) || !opening || /[\s.,;:!?)]|^$/.test(next) ? "’" : "‘";
    else if (c === "\"") out += opening ? "“" : "”";
    else if (c === "." && text.startsWith("...", i)) {
      out += "…";
      i += 2;
    } else out += c;
    prev = out[out.length - 1];
  }
  return out;
}

/** Heading anchors the way the old Markdown pipeline (github-slugger) made them: "How it's built" -> "how-its-built". */
export function headingIds(body: Body): Map<Block, string> {
  const seen = new Map<string, number>();
  const ids = new Map<Block, string>();
  for (const b of body) {
    if (b.type !== "h2" && b.type !== "h3") continue;
    const base = plain(b.text)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/ /g, "-");
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    ids.set(b, n ? `${base}-${n}` : base);
  }
  return ids;
}
