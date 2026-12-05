# manhphim.com CMS

Payload 3 on Cloudflare Workers (OpenNext), with the content in D1 and the pictures in R2. It's the Klinkerpad CMS
setup, with rich text and pictures added. The site never talks to the CMS while it runs: published content is
exported to `../src/content/data/*.json` and `../src/content/media/`, committed, and built into the site.

```
 Minh (admin panel) / agents (MCP, drafts only) ──> CMS Worker "minh-portfolio-cms" ──> D1 "minh-portfolio-cms"
                                                       │                              └> R2 "minh-portfolio-media"
                                                       │ publish: repository_dispatch "content-published"
                                                       ▼
            GitHub Action "content-sync": export ──> check ──> commit src/content/{data,media} to main
                                                       │
                                                       ▼
                                  Cloudflare Pages builds and deploys manhphim.com
```

## What's in it

| Collection | Site | Notes |
|---|---|---|
| Projects | `/projects`, home page cards and wall | Drag to reorder: the order is the home page order |
| Essays (`writing`) | `/writing` | |
| Notes | `/notes` | Tags |
| Reading log | `/reading` | Author, source URL |
| Now | `/now` | The newest published one is the page |
| Work | `/work`, home page, about | Empty end date: "Current" |
| Pictures (`media`) | everywhere | Stored in R2; alt text is written where a picture is used |

Every body is rich text (Lexical) with paragraphs, h2 and h3, bold, italic, inline code, links, lists, quotes, rules,
and four blocks: **Picture** (with an optional dark-mode twin), **Deck** (slides: cut-outs, screenshots or a toy),
**Callout** and **Code**. Toys are interactive pieces written in code (`../src/components/deck`); a deck slide picks
one by key (`src/rich-text.ts`, `TOYS`).

People sign in as **admin** (everything), **editor** (write and publish) or **agent** (drafts only). An agent
connects over MCP at `/api/mcp` with its own key; it can find, create and update drafts of the content and look up
pictures, but never publish, delete or upload. The MCP instructions carry the design system's voice rules.

## Files

| Path | What |
|---|---|
| `src/payload.config.ts` | D1, R2, the MCP plugin and its instructions |
| `src/collections/` | The collections and people |
| `src/rich-text.ts` | The editor and its blocks |
| `src/site-data.ts` | CMS documents ↔ the site's JSON, both ways, including Lexical ↔ the site's body format |
| `src/access.ts`, `src/publish-hook.ts` | Roles, drafts-only for agents, the publish dispatch |
| `scripts/export.ts` | Published content → `../src/content/data`, used pictures → `../src/content/media` |
| `scripts/seed.ts` | Fills an empty CMS from that JSON and those pictures (CI, or rebuilding the CMS) |
| `scripts/check-rich-text.ts` | No database: every exported body survives the trip to Lexical and back |
| `scripts/check-access.mjs` | Against a running CMS on a fresh database: roles, validation and the MCP rules |

## Run it locally

```bash
cd cms
npm install
cp .env.example .env            # then set PAYLOAD_SECRET to a long random string
npm run migrate                 # local D1 in .wrangler/state
npm run seed                    # once: fills the empty local CMS from ../src/content/data and ../src/content/media
npm run dev                     # http://localhost:3002/admin; the first account you create is the admin
npm run export                  # after publishing: writes ../src/content/data and ../src/content/media
```

From the site root, `pnpm content:pull` runs the export and the content check in one go.

After changing a collection or block: `npm run migrate:create -- <name>`, commit the migration, and update
`src/site-data.ts`, `../src/lib/body.ts`, `../src/components/RichText.astro` and `../src/content.config.ts`.

## Live setup (Klinkerpad Cloudflare account)

Done on 2026-12-06:

- D1 `minh-portfolio-cms` and R2 `minh-portfolio-media` exist, and `PAYLOAD_SECRET` is set on the Worker.
- The Worker runs at https://minh-portfolio-cms.ngocminhpham66.workers.dev/admin behind Cloudflare Access: app
  `minh-portfolio-cms` (policies People and Wrangler) and app `minh-portfolio-cms-mcp` for path `api/mcp` (policy
  Agents, Bypass: the MCP endpoint checks agent keys itself).
- Minh's admin account exists, and the content and pictures are in the CMS (drafts included). The old Markdown
  sources are gone from the repository.
- GitHub repository variable `CLOUDFLARE_ACCOUNT_ID`.

Still to do, all Minh's (they're secrets):

1. GitHub secrets on `manhphim12052002/minh-portfolio` (`gh secret set <NAME> --repo manhphim12052002/minh-portfolio`):
   - `CLOUDFLARE_API_TOKEN`: template "Edit Cloudflare Workers" plus Account > D1 > Edit and
     Account > Workers R2 Storage > Edit, limited to the account.
   - `CLOUDFLARE_ACCESS_CLIENT_ID` and `CLOUDFLARE_ACCESS_CLIENT_SECRET`: the Wrangler service token's two values.
2. A fine-grained GitHub token for `manhphim12052002/minh-portfolio` only, Contents: Read and write, stored on the
   Worker: `npx wrangler secret put GITHUB_DISPATCH_TOKEN -c wrangler.jsonc`. Without it, publishing doesn't start
   the content sync.
3. Optional, agents: in the admin panel, create a person with the Agent role, then an MCP API key for it under
   Settings > MCP API keys.

## Deploy

CI (`deploy-cms`) runs `npm run deploy` on pushes to `cms/`: migrations on the remote D1, then the Worker. By hand,
export `CLOUDFLARE_ACCESS_CLIENT_ID` and `CLOUDFLARE_ACCESS_CLIENT_SECRET` first: Wrangler's remote bindings pass
through Access, and an interactive terminal can sign in instead. Without the token, deploy only the Worker:

```bash
npx opennextjs-cloudflare build && npx wrangler deploy -c wrangler.jsonc
```

The CMS needs the Workers Paid plan (the Klinkerpad account has it): the Worker is larger than the free plan's 3 MB.

## Rollback

- Content: `git revert` the "content: sync from the CMS" commit, or restore an older version of the document in the
  CMS (each keeps 50) and publish it.
- Code: `npx wrangler rollback -c wrangler.jsonc`, or Deployments in the dashboard.
- Database: D1 Time Travel, `npx wrangler d1 time-travel restore minh-portfolio-cms`.
