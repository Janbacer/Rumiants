# Premis de MLH: què hi ha fet i què ha de fer l'equip

Cada premi és independent del de la Paeria. El codi ja està preparat; els comptes els ha de crear
l'equip (ningú de fora pot crear-los per vosaltres). Tot el que és opcional s'activa amb el `.env`:
si una clau no hi és, l'app continua funcionant igual.

| Premi | Què fa a l'app | Estat |
|---|---|---|
| Gemini API | Tota la IA: moderar, interpretar propostes, detectar propostes semblants, recomanacions i la mediadora | ✅ Fet |
| ElevenLabs | Veu de cada col·lectiu (Ajuntament), **🔊 Escolta-la** a cada proposta i **🎙️ Dicta-ho** (Speech-to-Text) al formulari | ✅ Fet · cal el permís Speech to Text a la clau · reclamar el codi a MLH |
| Mastra | La mediadora és un agent que prova versions amb el motor (`apps/server/src/mediadora.ts`) | ✅ Fet · provat amb Gemini |
| Tiger Data | Registre d'esdeveniments (propostes, vots, queixes, decisions) com a sèrie temporal (`registre.ts`) | 🔑 Cal `DATABASE_URL` |
| Auth0 | Entrada amb el correu, sense contrasenya (`Entrada.tsx`) | 🔑 Cal crear l'aplicació |
| Solana | Registre públic de decisions a la devnet (`solana.ts`) | 🔑 Cal SOL de prova |
| Vultr | Una sola imatge Docker amb l'app i l'API (`Dockerfile`) | 🔑 Cal el servidor |
| Entire | Mirall del repositori a Entire | 🔑 Cal iniciar sessió |
| DEV Writing Challenge | Esborrany de l'article (`docs/article-dev.md`) | ✍️ Publicar després del hackató |

---

## Mastra (fet)
- Al panell de simulació de l'Ajuntament: **🤝 Busca un acord (mediadora IA)**.
- L'agent té una eina, `simula_proposta`, que crida el nostre motor. Prova versions (afegir, treure o
  ajustar accions) i torna la de més consens. El servidor la torna a simular abans d'ensenyar-la.
- Provat: tancar les terrasses de Ricard Vinyes passa del 28% al 100% d'acord amb 3 simulacions.

## Tiger Data
1. Crea un compte a https://console.cloud.timescale.com (Tiger Cloud) i un servei gratuït.
2. Copia la *connection string* (comença per `postgres://…`).
3. Al `.env`: `DATABASE_URL=postgres://…?sslmode=require`
4. Reinicia el servidor. La taula `esdeveniments` es crea sola i, amb TimescaleDB, és una *hypertable*.
5. Comprova-ho: `curl localhost:8787/api/activitat` ha de dir `"baseDeDades":true,"timescale":true`.

Sense `DATABASE_URL` el registre és en memòria: funciona igual, però es perd en reiniciar.

## Auth0
1. Crea un compte a https://auth0.com i una aplicació de tipus **Single Page Application**.
2. A *Settings*, posa `http://localhost:5173` (i la URL de Vultr) a *Allowed Callback URLs*,
   *Allowed Logout URLs* i *Allowed Web Origins*.
3. A *Authentication → Passwordless*, activa **Email** i habilita-ho per a l'aplicació.
4. Al `.env`:
   ```
   VITE_AUTH0_DOMAIN=el-teu-tenant.eu.auth0.com
   VITE_AUTH0_CLIENT_ID=…
   ```
5. Reinicia. A la pantalla d'entrada surt **✉️ Entra amb el correu (Auth0)**. El servidor verifica el
   token i només en guarda l'empremta: l'app continua sent anònima.

## Solana (devnet)
1. `npm run solana:clau -w @mangala/server`: crea la clau del servidor, la desa al `.env` i t'ensenya
   l'adreça pública (la privada no surt per pantalla).
2. Ves a https://faucet.solana.com, tria **Devnet** i demana SOL de prova per a aquesta adreça.
   És diner de prova, sense valor.
3. Reinicia el servidor. Quan la Paeria valida, rebutja o desfà una proposta, se'n publica una
   empremta (hash) amb el Memo Program. A l'historial i a les propostes aprovades surt un enllaç
   🔗 a l'explorador de Solana. No s'hi publica cap dada personal.

## Vultr
1. Crea un compte a https://www.vultr.com (amb els crèdits de MLH si en donen) i un servidor
   **Docker** (Marketplace → Docker, Ubuntu). N'hi ha prou amb el més petit.
2. Entra-hi per SSH i:
   ```bash
   git clone https://github.com/Janbacer/MangalaAI.git && cd MangalaAI
   git checkout feat/base-motor-mapa
   nano .env   # posa-hi les mateixes claus que en local
   docker build --build-arg MAPBOX_TOKEN=pk.… -t convivencia .
   docker run -d --restart unless-stopped --env-file .env -p 80:8787 convivencia
   ```
3. Obre `http://IP-DEL-SERVIDOR`. Afegeix aquesta URL a Auth0 i a Mapbox si cal.
4. Genera un QR amb la URL perquè el jurat hi entri amb el mòbil: tots veuen la mateixa ciutat i els
   vots arriben en directe a l'Ajuntament.

## Entire
1. Instal·la l'app de GitHub d'Entire al repositori `Janbacer/MangalaAI` des de https://entire.io.
2. Instal·la la CLI d'Entire i inicia sessió quan t'ho demani.
3. Crea el mirall del repositori (tria una regió d'Europa) seguint la guia de la documentació, i
   després afegeix el remot i puja-hi la branca:
   ```bash
   entire repo remote add
   git push -u entire feat/base-motor-mapa
   ```
   Documentació: https://docs.entire.io/guides/repositories/mirrors-in-cli

## DEV Writing Challenge
L'esborrany és a `docs/article-dev.md`. Després del hackató, publiqueu-lo a https://dev.to amb les
captures de la demo i les etiquetes que demani el repte.
