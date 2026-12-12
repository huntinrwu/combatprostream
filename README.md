# CombatProStream

The live stream site for CombatPro fights. The fight is broadcast to YouTube;
this site plays that broadcast with its own controls (sound, volume, full
screen) under the CombatPro name.

- `/` — public watch page. Shows whatever is live; switches on by itself.
- `/control` — CombatPro staff/admins paste the YouTube live link and go live.
- `/login` — same accounts as CombatPro.

## Setup

Shares CombatPro's Supabase project. Copy `.env.example` to `.env.local` and
fill in the same three Supabase values CombatPro uses, then:

```
npm install
npm run dev
```

One-time database step: run `supabase/migrations/stream_0001_streams.sql` in
the Supabase SQL editor. Until then the watch page shows "not live" and the
control page says setup is pending.

## YouTube side

The broadcast must allow embedding (YouTube Studio → the stream → Details →
"Allow embedding"), and be Public or Unlisted. Private broadcasts can't play
on another site.
