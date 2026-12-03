---
title: "Klinkerpad"
description: "A free Dutch course from A1 to B2, on Cloudflare Workers, with a CMS that agents can draft into but never publish."
date: "2026-11-30"
demoURL: "https://klinkerpad.ngocminhpham66.workers.dev"
draft: false
---

Klinkerpad is a free Dutch course, from A1 to B2. It has courses, lessons, quizzes, flashcards, drills, games, reading, exam practice, and a leaderboard.

It covers the feature set of nederlearn.nl under a new name, with its own design and original content.

## How it's built

The site is React with TanStack Start, Router, and Query, in TypeScript. It runs on Cloudflare Workers. Accounts and progress live in D1, and guests keep their progress in the browser until they sign in. Then the two merge.

The lessons come from a CMS, Payload 3, deployed as its own Worker. But the site never talks to the CMS while it runs. Published content is exported to JSON, committed, and built into the site.

So what happens when someone presses publish?

1. The CMS sends a dispatch to GitHub.
2. A workflow exports the published content to JSON.
3. It commits the export.
4. It deploys the site.

Drafts and version history stay in the CMS. Only published versions ever reach the site.

## Agents as editors

The part I care about most is who may change what. People sign in as admin, editor, or agent. An agent connects to the CMS over MCP with its own key. It can find, create, and update drafts. It can never publish or delete.

That rule is checked, not just written down. A test runs the roles and the MCP rules against a fresh database on every pull request.

## What it leaves out

No Google sign-in, no AI chat or writing coach, no speaking part of the exam, and no ads. The app shows no emoji either. Icons come from Phosphor, plus 15 drawn for Klinkerpad in the same style.
