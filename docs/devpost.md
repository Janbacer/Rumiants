## Inspiration

Lleida's city council (La Paeria) brought an unusual challenge to HackEPS 2026: not an app that finds *the right answer*, but an experience that helps people understand that **living together means making decisions that never please everyone**.

We all know the examples. Closing bar terraces at 11 pm lets the neighbours sleep, but it also empties the square where young people meet and costs the bar its best hours. Adding police patrols makes some people feel safer and others feel watched. Removing benches "to stop people sleeping there" also leaves a 74-year-old with nowhere to rest.

We wanted a game where you *feel* those trade-offs, because the numbers move in front of you and the people affected answer back.

## What it does

**Convivència en Joc** ("Living together, in play") is a 3D map of Lleida's ten neighbourhoods with two roles:

- **City council.** See how satisfied each group of citizens is, by neighbourhood and topic, where the gaps between groups are largest, and which complaints are piling up. Simulate a pending proposal (the map recolours itself), hear how each group reacts, ask an AI mediator for a version more people can accept, and then validate, reject or undo it.
- **Citizens.** Sign in anonymously, vote on proposals, and write new proposals or complaints in plain language. Then play the **sandbox**: switch proposals on and off in a simulated Lleida and watch the indicators and a 0–100 "living together" score move.

The city is shared by **twelve groups**, each with a character, the interests they defend, and nuances that keep them from becoming stereotypes:

| Group | Character | Defends |
|---|---|---|
| Residents | Josep, 48 | Rest, clean streets, being asked before decisions |
| Older people | Rosa, 74 | Benches, shade, step-free streets, company |
| Young people | Pau, 20 | Places to meet without spending money |
| Teenagers | Nora, 14 | Somewhere to be in the afternoon, a voice of their own |
| Families and children | Marta, 39 | Free, safe play areas and safe routes to school |
| Women | Laia, 34 | Moving around at any hour without fear, a city designed for care work |
| People with disabilities | Àlex, 45 | Universal accessibility and autonomy |
| Pedestrians, cyclists and bus users | Sara, 33 | Clear pavements, bike lanes, lit bus stops |
| Local shops and bars | Jordi, 52 | Streets with life and local jobs |
| Neighbours of diverse origin | Youssef, 34 | Using public space like anyone else, without being singled out |
| Homeless people and seasonal workers | Mamadou, 29 | A dignified place to sleep and wash |
| Community organisations and mediation | Dolors, 56 | Talking before fining |

No group is "the problem". Everyone wins in some decisions and loses in others.

## How we built it

### The rule that shaped everything: the AI never invents numbers

A **deterministic engine** in pure TypeScript (no dependencies, 46 unit tests) computes every effect. Each neighbourhood $z$ has six indicators (noise, cleanliness, perceived safety, street life, accessibility, local business), separately for day and night. Each group $p$ has a sensitivity $s_{p,i} \in [-1, 1]$ to each indicator $I_i$, which can change at night (at 2 am Rosa wants silence, not street life).

A group's raw score combines the indicators with a direct effect $m_p$ from specific measures:

$$x_p = \frac{\sum_i s_{p,i}\,(I_i - 50)}{\sum_i |s_{p,i}|} + m_p$$

and satisfaction follows a smooth curve, so changes matter most near neutral:

$$S_p = 50 + 50\,\tanh\!\left(\frac{2\,x_p}{50}\right)$$

When reacting to a proposal, **losses weigh twice as much as gains** (loss aversion, after Kahneman and Tversky):

$$\Delta x_p^{\text{perceived}} = \sum_k \begin{cases} c_k & c_k \ge 0 \\ \lambda\, c_k & c_k < 0 \end{cases}, \qquad \lambda = 2$$

A group accepts a proposal if its perceived loss is at most 3 points. **Consensus** is the share of people who accept, weighted by how much each group uses that place at that time:

$$\text{consensus} = \frac{\sum_p w_{p,z,t}\;\mathbb{1}[\Delta S_p \ge -3]}{\sum_p w_{p,z,t}}$$

and **equity** is $100 - (\max_p \bar S_p - \min_p \bar S_p)$ across the whole city. Some measures also **push the problem next door**: close the terraces and part of the noise reappears in the neighbouring district the next turn. There are 22 measures in the catalogue, from terrace curfews and CCTV to an open sports court or a neighbourhood mediation table.

### Where the AI comes in

The AI works *around* the engine. Every output is JSON validated with Zod.

- **Google Gemini** moderates complaints and proposals (issues with spaces, services or behaviour, never with groups of people), turns free text into measures from the catalogue, warns when a similar proposal already exists, recommends actions for the council, and writes each group's reaction based on the engine's results.
- **Mastra** runs the mediator: an agent whose only tool is our engine. It tries versions of a proposal (adding, removing or softening measures) and returns the one more groups accept. The server then **re-simulates** the result before showing it. Closing the terraces at Ricard Vinyes square starts at 46% agreement; the mediator usually lands between 68% and 100%.
- **ElevenLabs** (`eleven_v3`) gives each group a voice in Catalan. Every AI answer and every audio clip is cached, so a rehearsed demo works even without Wi-Fi.

### Privacy by design

- **Auth0** passwordless email (plus a simulated SMS code and idCAT/VÀLid) proves you are a person, not who you are. The server verifies the token and keeps only an HMAC fingerprint: same person, same fingerprint, one voice. No email or phone number is stored.
- Complaints are only shown in aggregate, from 10 people up. A wave of 5+ identical complaints in 10 minutes goes to review instead of moving the indicators. Groups with fewer than 10 responses in a neighbourhood show as "not enough data".
- No real names anywhere: only groups.

**Stack:** TypeScript monorepo · React + Vite + Tailwind · Mapbox GL / MapLibre (3D map of Lleida) · Hono · Zod · Vitest · Gemini · Mastra · ElevenLabs · Auth0.

## Challenges we ran into

- **Keeping the AI honest.** Early on, the model happily "estimated" impacts. Moving every number into the engine, and making the AI translate, explain and negotiate instead, was the key design decision. The mediator is non-deterministic, so we never trust its claims: the server re-runs the engine on whatever it proposes.
- **Not drawing caricatures.** It is easy to model "young people = noise" or "homeless people = problem". Each group got interests it *defends* and nuances that cut against the cliché (Rosa likes a lively square during the day; Youssef wants the street quiet because his kids sleep there). The AI is told to argue for each group without ever blaming another.
- **More groups changed the story.** When we added residents as their own group, the main conflict at Ricard Vinyes became "young people vs. residents" instead of "young vs. old", exactly the example in the council's brief.
- **Popups on iPhone.** Auth0's popup login opened *after* lazily loading the SDK, and Safari blocked it. The fix was opening the window synchronously in the click handler and handing it to the SDK.
- **Free tiers.** Gemini's free tier allows 15 requests per minute, and one mediation uses several. ElevenLabs' free tier can't use Voice Library voices over the API, so the server detects the error and falls back to premade voices that still speak Catalan.

## Accomplishments that we're proud of

- Every number on screen can be traced back to a formula.
- The most telling measure turned out to be *removing benches and adding anti-sleeping furniture*: a few residents gain a little, while homeless people, older people and wheelchair users all lose. Nobody had to explain hostile architecture; the bars on the screen did.
- A sandbox that a 14-year-old and a council officer can both use.

## What we learned

- Writing the engine first made the AI trustworthy: the model explains and negotiates, it doesn't decide.
- Loss aversion was the single change that made results feel *real*.
- Inclusion is a data decision before it is a design decision: a group that isn't in the model can't lose, so nobody notices when it does.
- Civic tools need anonymity by design, not as an afterthought.

## What's next for Convivència en Joc

- Replace the simulated starting values with open data from the city council and real citizen feedback.
- Bring the sandbox to schools and neighbourhood associations as a mediation tool.
- Let groups debate each other, not just react to the council.
