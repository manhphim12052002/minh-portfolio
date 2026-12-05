---
title: "VN-AMS Badminton"
description: "A phone-first app that runs one badminton club: monthly seasons, sign-ups, passed slots, and payments that check themselves."
date: "2026-11-01"
draft: false
outcome: "Runs one club's monthly seasons, 47-seat sessions, and Bunq payments that check themselves."
tools: ["nextjs", "supabase", "workers"]
cover: "./season.jpg"
coverLayout: "phone"
heroImage: "./session.jpg"
order: 3
---

My badminton club used to run on a spreadsheet and a group chat. Who's playing Sunday? Who paid? Who's taking the last seat? The app answers all three. It's internal and invite-only, so here are pictures instead of a link.

![The monthly poll: subscribe to December 2026, four sessions at 5.50 euros each for 22 euros in total, with the dates, times and hall, and a green "Payment verified" notice.](./season.jpg)

Each month opens with a poll. One payment covers every session in the season, and the app confirms the Bunq payment on its own. Nobody has to chase anyone in the chat.

![The upcoming sessions list with one session open: Sunday 6 December, 13:00 to 15:30, 17 of 47 seats left, with "Pass my slot" and "Invite a guest" buttons.](./session.jpg)

Can't make it? Pass your slot so someone else plays instead of the seat staying empty. Each player can also bring a guest for a free trial.

![A player's session history: each date with its hall, how the player joined, and whether they were in and paid.](./history.jpg)

Every player can see what they attended and what they paid.

![The admin overview: 3 pending approvals, the December 2026 season in its poll, the next session with 30 of 47 confirmed, and no flagged payments.](./admin.jpg)

Organizers get one screen for what needs them: new members to approve, the season, the next session, and payments that didn't match.

It's built with Next.js, Supabase Postgres, and Cloudflare Workers.
