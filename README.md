# CombatProStream

The live stream site for CombatPro fights. The fight is broadcast to YouTube;
this site plays that broadcast with its own controls (sound, volume, full
screen) under the CombatPro name.

Every event has its own page, `/e/<event slug>`, with the video, a live chat
and the fight card. The home page sends people to whichever event is live.
There is no sign-in and nowhere to enter a link: the YouTube link is pasted
in CombatPro (control room → Stream). CombatPro writes a row to the shared
`streams` table and the event's page switches on and off by itself.

The tables' SQL lives with CombatPro's migrations (`0056`–`0058`).

## Setup

Copy `.env.example` to `.env.local`, fill in the three Supabase values from
CombatPro, then:

```
npm install
npm run dev
```

## YouTube side

The broadcast must allow embedding (YouTube Studio → the stream → Details →
"Allow embedding"), and be Public or Unlisted. Private broadcasts can't play
on another site.
