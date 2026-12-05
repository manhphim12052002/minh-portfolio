![Astro Nano](_astro_nano.png)

Astro Nano is a static, minimalist, lightweight, lightning fast portfolio and blog theme.

Built with Astro, Tailwind and Typescript, an no frameworks.

It was designed as an even more minimal theme than my popular theme [Astro Sphere](https://github.com/markhorn-dev/astro-sphere)

## Content

The site's content (projects, essays, notes, reading log, now updates and work) lives in a Payload CMS in `cms/`, the
same setup as Klinkerpad. Publishing there exports the content to `src/content/data/*.json` and its pictures to
`src/content/media/`, commits them as "content: sync from the CMS", and Cloudflare Pages deploys the site.

- Don't edit `src/content/data` or `src/content/media` by hand: the next export overwrites them. Change content in the
  CMS (admin panel, or over MCP as an agent: agents save drafts only, Minh publishes).
- Bodies are rendered by `src/components/RichText.astro` from the format in `src/lib/body.ts`. A new block goes in
  `cms/src/rich-text.ts`, `cms/src/site-data.ts`, `src/lib/body.ts`, `RichText.astro` and `src/content.config.ts`.
- The Markdown folders under `src/content/` (projects, writing, notes, reading, now, work) are the old sources. The
  site no longer reads them; they're kept only to fill the live CMS once (`cd cms && npm run import:markdown:live`)
  and can be deleted after that.
- How to run and deploy the CMS: `cms/README.md`.

## 🚀 Deploy your own

[![Deploy with Vercel](_deploy_vercel.svg)](https://vercel.com/new/clone?repository-url=https://github.com/markhorn-dev/astro-nano)  [![Deploy with Netlify](_deploy_netlify.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/markhorn-dev/astro-nano)

## 📋 Features

- ✅ 100/100 Lighthouse performance
- ✅ Responsive
- ✅ Accessible
- ✅ SEO-friendly
- ✅ Typesafe
- ✅ Minimal style
- ✅ Light/Dark Theme
- ✅ Animated UI
- ✅ Tailwind styling
- ✅ Auto generated sitemap
- ✅ Auto generated RSS Feed
- ✅ Markdown support
- ✅ MDX Support (components in your markdown)

## 💯 Lighthouse score
![Astro Nano Lighthouse Score](_lighthouse.png)

## 🕊️ Lightweight
No frameworks or added bulk

## ⚡︎ Fast
Rendered in ~40ms on localhost

## 📄 Configuration

The blog posts on the demo serve as the documentation and configuration.

## 💻 Commands

All commands are run from the root of the project, from a terminal:

Replace npm with your package manager of choice. `npm`, `pnpm`, `yarn`, `bun`, etc

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run dev:network`     | Starts local dev server on local network         |
| `npm run sync`            | Generates TypeScript types for all Astro modules.|
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run preview:network` | Preview build on local network                   |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |
| `npm run lint`            | Run ESLint                                       |
| `npm run lint:fix`        | Auto-fix ESLint issues                           |

## 🏛️ License

MIT