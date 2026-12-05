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
| `scripts/import-markdown.ts` | One-time move of the old Markdown and MDX in `../src/content/<collection>/` into the CMS, drafts included |
| `scripts/check-rich-text.ts` | No database: every exported body survives the trip to Lexical and back |
| `scripts/check-access.mjs` | Against a running CMS on a fresh database: roles, validation and the MCP rules |

## Run it locally

```bash
cd cms
npm install
cp .env.example .env            # then set PAYLOAD_SECRET to a long random string
npm run migrate                 # local D1 in .wrangler/state
npm run import:markdown         # once: the old Markdown, drafts included (or `npm run seed` for published only)
npm run dev                     # http://localhost:3002/admin; the first account you create is the admin
npm run export                  # after publishing: writes ../src/content/data and ../src/content/media
```

From the site root, `pnpm content:pull` runs the export and the content check in one go.

After changing a collection or block: `npm run migrate:create -- <name>`, commit the migration, and update
`src/site-data.ts`, `../src/lib/body.ts`, `../src/components/RichText.astro` and `../src/content.config.ts`.

## First deploy (needs Minh, on the Klinkerpad Cloudflare account)

Nothing below has been run yet. Each step creates or changes something live, so it's yours to run.

1. **Database and bucket.**
   ```bash
   cd cms
   npx wrangler d1 create minh-portfolio-cms        # paste its database_id into wrangler.jsonc
   npx wrangler r2 bucket create minh-portfolio-media
   npx wrangler secret put PAYLOAD_SECRET -c wrangler.jsonc   # a long random string (openssl rand -hex 32)
   ```
2. **First deploy, URL still off.** `npm run deploy` (migrations on the remote D1, then the Worker).
   `"workers_dev": false` keeps the CMS unreachable for now, because an empty CMS lets the first visitor create the
   admin account.
3. **Cloudflare Access**, as for Klinkerpad (Zero Trust > Access > Applications):
   - Self-hosted app for `minh-portfolio-cms.ngocminhpham66.workers.dev`, no path. Policy "People": Allow, your email.
   - A second app for the same domain with path `api/mcp`. Policy "Agents": Bypass, Everyone. The MCP endpoint
     checks agent keys itself.
   - A service token for Wrangler (Access controls > Service credentials), added to the first app as a Service Auth
     policy. Store its two values as GitHub secrets `CLOUDFLARE_ACCESS_CLIENT_ID` and
     `CLOUDFLARE_ACCESS_CLIENT_SECRET`, and export the same two variables in your shell for runs by hand.
   - Then set `"workers_dev": true` in `wrangler.jsonc`, `npm run deploy`, open `/admin`, pass Access and create
     your account: it becomes the admin.
4. **Fill it.** `npm run import:markdown:live` (needs the Access variables). It moves the published entries and the
   drafts, and uploads the 22 pictures to R2. After that the Markdown folders in `../src/content/` can go.
5. **GitHub.**
   - Repository variable `CLOUDFLARE_ACCOUNT_ID`.
   - Secret `CLOUDFLARE_API_TOKEN`: template "Edit Cloudflare Workers" plus Account > D1 > Edit and
     Account > Workers R2 Storage > Edit, limited to the account.
   - A fine-grained token for `manhphim12052002/minh-portfolio` only, Contents: Read and write, stored on the Worker:
     `npx wrangler secret put GITHUB_DISPATCH_TOKEN -c wrangler.jsonc`.
6. **Agents.** In the admin panel: create a person with the Agent role, then an MCP API key for it under
   Settings > MCP API keys, with the collections it may use.

The CMS needs the Workers Paid plan (the Klinkerpad account has it): the Worker is larger than the free plan's 3 MB.

## Rollback

- Content: `git revert` the "content: sync from the CMS" commit, or restore an older version of the document in the
  CMS (each keeps 50) and publish it.
- Code: `npx wrangler rollback -c wrangler.jsonc`, or Deployments in the dashboard.
- Database: D1 Time Travel, `npx wrangler d1 time-travel restore minh-portfolio-cms`.
