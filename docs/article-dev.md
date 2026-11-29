---
title: "Convivència en Joc: a city game where every decision helps someone and leaves someone else behind"
published: false
description: "A HackEPS 2026 project for Lleida's city council: a deterministic city simulator with twelve groups of citizens, and AI that explains, mediates and gives them a voice, but never invents a number."
tags: hackathon, ai, civictech, gemini
cover_image:
---

> **Delete this block before publishing.** Checklist:
> - Upload the screenshots in `docs/captures/` with the editor's image button, where the `[IMAGE: …]` markers are.
> - Check the challenge rules on dev.to for a required tag (and swap one of the four tags if needed).

## The challenge

At HackEPS 2026 in Lleida, the city council (La Paeria) asked for something unusual: not an app that
finds *the right answer*, but an interactive experience that helps people understand that **living
together means making decisions that never please everyone**.

Closing bar terraces at 11 pm lets the neighbours sleep, and it also empties the square that young
people use as a meeting point and costs the bar owner his best hours. Every decision has winners and
losers, and the losers are rarely the ones in the room.

## What we built

**Convivència en Joc** ("Living together, in play") is a 3D map of Lleida's ten neighbourhoods with
two sides:

- **The city council** sees how satisfied each group is, per neighbourhood and topic, where the
  biggest gaps between groups are, and which complaints are piling up. It can simulate a pending
  proposal (the map recolours itself), then validate, reject or undo it.
- **Citizens** sign in anonymously, vote on proposals, write new proposals or complaints in plain
  language, and play a **sandbox**: switch proposals on and off in a simulated Lleida and watch the
  indicators and a 0–100 "living together" score move.

[IMAGE: docs/captures/1-portada.png — the landing page over a 3D map of Lleida]

## Twelve groups, none of them the villain

[IMAGE: docs/captures/2-situacio-collectius.png — satisfaction of each group across the city]

The first version had six groups. Then we asked ourselves who in Lleida was missing, and the answer
was uncomfortable: the people who use public space the most are often the ones nobody designs for.
So we ended up with twelve:

| Group | Character | What they defend |
|---|---|---|
| Residents | Josep, 48, gets up at 5 am | Being able to rest at home, being asked before decisions |
| Older people | Rosa, 74 | Benches and shade, step-free pavements, not being alone |
| Young people | Pau, 20 | Places to meet without spending money, not being treated as suspects |
| Local shops and bars | Jordi, 52 | Streets with life, local jobs, stable rules |
| Women | Laia, 34, nurse and mother | Moving around at any hour without fear, a city designed for care work |
| Families and children | Marta, 39, single mum | Free, safe play areas and safe routes to school |
| People with disabilities | Àlex, 45, wheelchair user | Universal accessibility and autonomy |
| Neighbours of diverse origin | Youssef, 34, works in fruit packing | Using the square like any other neighbour, information they can understand |
| Homeless people and seasonal workers | Mamadou, 29, comes every summer for the fruit harvest | A dignified place to sleep and wash, public space that doesn't push them out |
| Teenagers | Nora, 14, plays basketball at the local court | Places to hang out in the afternoon without paying or being sent away, a say of their own |
| Pedestrians, cyclists and bus users | Sara, 33, doesn't own a car | Clear pavements, connected bike lanes, frequent buses with lit stops |
| Community organisations and mediation | Dolors, 56, community mediator in La Mariola | Solving conflicts by talking before fining, decisions made *with* the neighbourhood |

Two rules kept them from becoming stereotypes:

1. **Each group has "nuances" that cut against the cliché.** Rosa likes the square to be lively
   during the day: it keeps her company. Youssef also wants the street clean and quiet, because his
   kids live there. Mamadou has a job and a contract; nobody will rent him a room for three months.
   Sara isn't against cars: her father is a lorry driver. Dolors knows that mediating doesn't mean
   agreeing with everyone; sometimes you need a clear rule.
2. **No group is "the problem".** Everyone wins in some decisions and loses in others, and the AI is
   told to argue for each group's interests without ever blaming another group.

The most telling measure in the catalogue turned out to be *removing benches and adding
anti-sleeping furniture*. A few residents gain a little. Homeless people lose more than with any
other measure, but so do older people and wheelchair users, who also needed somewhere to sit.
Nobody had to explain hostile architecture; the bars on the screen did.

[IMAGE: docs/captures/3-simulacio-terrasses.png — closing the terraces at 11 pm: 46% agree, young people and bars lose]

## The one rule that shaped everything: the AI never invents numbers

A deterministic TypeScript engine (no dependencies, unit-tested) computes every effect:

- Each neighbourhood has six indicators (noise, cleanliness, perceived safety, street life,
  accessibility, local business), separately for **day and night**.
- Each group has its own sensitivity to each indicator, and it can change at night (at 2 am Rosa
  wants silence, not street life).
- Satisfaction is a smooth curve: `50 + 50·tanh(2x/50)`.
- **Losses weigh twice as much as gains** (loss aversion). This was the single change that made the
  results feel real.
- Some measures **push the problem next door**: close the terraces and part of the noise reappears in
  the neighbouring district the next turn.
- 22 measures in a catalogue, from terrace curfews and CCTV to an open sports court, a community
  space or a neighbourhood mediation table. Adding a measure enriches the game without touching the engine.

The AI works *around* the engine, with JSON outputs validated by Zod:

- **Gemini** moderates complaints and proposals (issues with spaces, services or behaviour, never
  with groups of people), turns free text into measures from the catalogue, warns when a similar
  proposal already exists, and recommends actions for the council.
- **Mastra** runs a mediator agent whose only tool is our engine. It tries versions of a proposal
  (adding, removing or softening measures) and returns the one more groups accept; the server then
  re-simulates it before showing it. Closing the terraces at Ricard Vinyes square starts at 46%
  acceptance; after three to five simulated variants (a softer closing time, lighting, mediators and,
  sometimes, a youth space), the agent lands between 68% and 100%,
  depending on the run.

  [IMAGE: docs/captures/4-mediadora.png — the mediator's version: 68%, and now women, people with disabilities and neighbours of diverse origin gain]
- **ElevenLabs** (`eleven_v3`) gives each group a voice in Catalan reacting to the proposal. Every
  clip is cached, so a rehearsed demo works even if the Wi-Fi dies.

  [IMAGE: docs/captures/5-veus-collectius.png — each group reacts in its own words]

Because the engine is deterministic, every number on screen can be traced back to a formula. When
the AI says "Rosa loses sleep", the engine already knew why.

## Transparency in the conclusions, privacy in the people

- **Sign-in proves you are a person, not who you are.** Citizens can use an SMS code, idCAT/VÀLid
  (simulated) or **Auth0** passwordless email. The server verifies the Auth0 ID token and keeps only
  an HMAC fingerprint of the user id. No phone number or email is ever stored. Same person, same
  fingerprint: one person, one voice.
- **Complaints are only shown in aggregate**, from 10 people up ("20+ people from Universitat
  complained about noise"). A wave of 5+ identical complaints in 10 minutes goes to review instead of
  moving the indicators.
- **Groups with fewer than 10 responses** in a neighbourhood show as "not enough data".
- Proposals, votes, complaints and decisions are a shared **event log**, so every phone sees the same
  city and votes reach the council in seconds.

## Small things that bit us

- **Popups on iPhone.** Auth0's `loginWithPopup` opened the window *after* lazily loading the SDK,
  and Safari blocks popups that aren't opened inside the click. The fix: open an empty window
  synchronously in the click handler and hand it to `loginWithPopup({}, { popup })`.
- **Free voice plans.** ElevenLabs' free tier can't use Voice Library voices over the API, so the
  server detects the 402 and falls back to premade voices, which still speak Catalan with `eleven_v3`.
- **Adding groups changes the story.** With residents as their own group, the main conflict at Ricard
  Vinyes became "young people vs. residents" instead of "young vs. old", which is exactly the example
  in the council's brief. The model was telling us something.

## What we learned

- Writing the engine first made the AI trustworthy: the model explains and negotiates, it doesn't
  decide.
- Inclusion is a data decision before it is a design decision: a group that isn't in the model can't
  lose, so nobody notices when it does.
- Civic tools need anonymity by design, not as an afterthought.

## Try it / code

- Repo: https://github.com/Janbacer/MangalaAI
- Team: Dídac Mir, Mauri Crespo, Emma Leroux and Jan Balayla
