---
title: "Convivència en Joc: a city game where every decision helps someone and leaves someone else behind"
published: false
tags: hackathon, ai, civictech, gemini
---

> Draft for the DEV Writing Challenge. Publish after the hackathon, add screenshots/GIFs of the demo
> and fill in the team names.

## The challenge

At HackEPS 2026 in Lleida, the city council (La Paeria) asked for something unusual: not an app that
finds *the right answer*, but an interactive experience that helps people understand that **living
together means making decisions that never please everyone**. Closing bar terraces at 11 pm lets
older neighbours sleep — and empties the square that young people use as a meeting point.

## What we built

**Convivència en Joc** is a 3D map of Lleida's ten neighbourhoods with two sides:

- **The city council** sees how satisfied each group is (older people, young people, shop owners,
  women coming home at night, families, people with reduced mobility), where the biggest gaps between
  groups are, and the pending proposals. It can simulate a proposal — the map recolours itself — and
  validate, reject or undo it.
- **Citizens** sign in anonymously, vote on proposals, write new proposals or complaints, and play
  a **sandbox game**: switch proposals on and off in a simulated Lleida and watch the KPIs move.

## The one rule that shaped everything: the AI never invents numbers

A deterministic engine computes every effect. Each neighbourhood has six indicators (noise,
cleanliness, perceived safety, street life, accessibility, local business) and each group has its
own sensitivities. Satisfaction is a smooth `tanh` curve, losses weigh twice as much as gains (loss
aversion), and some measures push the problem to the next neighbourhood.

The AI works *around* the engine:

- **Gemini** moderates complaints (no targeting people by origin, religion, gender…), turns free text
  into concrete measures, warns when a proposal already exists, and recommends actions.
- **Mastra** runs a mediator agent whose only tool is our engine: it tries versions of a proposal
  and returns the one more groups accept. Closing the terraces at 11 pm went from 28% to 100%
  acceptance after three simulated variants — and the server re-simulates the result before showing it.
- **ElevenLabs** gives each group a Catalan voice reacting to the proposal.

## Transparency in the conclusions, privacy in the people

- Sign-in verifies you are a person (SMS code, idCAT/VÀLid or **Auth0** passwordless email) but we
  only keep an HMAC fingerprint — never your phone or email.
- Complaints are only shown aggregated, from 10 people up ("20+ people from Universitat complained
  about noise"). Waves of identical complaints from new accounts go to review.
- Every city decision is anchored on **Solana devnet** as a hash in a memo transaction: anyone can
  check that it happened and was not changed later.
- Proposals, votes and complaints are an event log stored as a time series in **Tiger Data**, so
  every phone sees the same city in real time. The app runs as a single Docker image on **Vultr**.

## What we learned

- Writing the engine first made the AI trustworthy: every number on screen can be explained.
- Loss aversion was the change that made results feel *real*.
- Civic tools need anonymity by design, not as an afterthought.

## Try it / code

- Repo: https://github.com/Janbacer/MangalaAI
- Team: _(names)_
