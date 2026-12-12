# CombatProStream

The live stream site for CombatPro fights. The fight is broadcast to YouTube;
this site plays that broadcast with its own controls (sound, volume, full
screen) under the CombatPro name.

It is one public page and nothing else: no sign-in, no settings, nowhere to
enter a link. The YouTube link is pasted in CombatPro (control room →
Stream). CombatPro writes a row to the shared `streams` table and this site
shows whichever row is live, switching on and off by itself.

The table's SQL lives with CombatPro's migrations (`0056_streams.sql`).

## Setup

Copy `.env.example` to `.env.local`, fill in the two Supabase values from
CombatPro, then:

```
npm install
npm run dev
```

## YouTube side

The broadcast must allow embedding (YouTube Studio → the stream → Details →
"Allow embedding"), and be Public or Unlisted. Private broadcasts can't play
on another site.
