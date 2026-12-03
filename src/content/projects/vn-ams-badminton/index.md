---
title: "VN-AMS Badminton"
description: "A phone-first app that runs one badminton club: seasons, sign-ups, waitlists, and payments that settle themselves."
date: "2026-11-01"
draft: true
---

My badminton club used to run on a spreadsheet and a group chat. Who's playing Tuesday? Who paid? Who's taking the last seat? This app answers all three. It's internal and invite-only, so here are pictures instead of a link.

![A session card: Tuesday 1 September, 19:00, 12 of 12 seats left, a 7.50 euro drop-in with a Join button and an Invite a guest button.](./session.jpg)

A session shows what a player needs to decide: when, where, how many seats are left, and what it costs. One tap joins and sends a payment link.

![The admin overview: pending approvals, the current season, the next session with 0 of 12 confirmed, and flagged unpaid payments.](./admin.jpg)

Organizers get one screen for what needs them: approvals, the season, the next session, and payments that didn't match.

![A player's session history: three August sessions marked as subscription, drop-in, and passed slot, each with an attendance and a payment status.](./history.jpg)

Every player can see what they attended and what they owe. A player who can't make it passes the slot instead of leaving a seat empty.

## What it does

- Invite-only sign-up, with admin approval.
- Seasons with one payment, plus single drop-in sessions.
- Waitlists that promote the next player on their own.
- One free trial session per guest.
- Bunq payment links that the app checks by itself.

It's built with Next.js, Supabase Postgres, and Cloudflare Workers.
