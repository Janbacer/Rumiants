# Convivència en joc · HackEPS 2026

🏆 **Guanyador del premi [MLH] Best Use of Mastra** a la HackEPS 2026, per la mediadora IA: un agent de Mastra que negocia propostes fent servir només el nostre motor.

🎮 **Prova-la:** https://convivencia-en-joc.onrender.com *(si fa estona que ningú no hi entra, triga uns 30 s a despertar-se)*

🎤 **Presentació:** https://convivencia-en-joc.onrender.com/presentacio.html

🏆 **Devpost:** https://devpost.com/software/convivencia-en-joc

Repte de la Paeria (Ajuntament de Lleida): una experiència interactiva amb mecàniques de joc per entendre que **conviure és prendre decisions** en una ciutat compartida per persones amb necessitats diferents.

**Concepte:** el jugador fa dos papers, com a la realitat.

1. **Decideix (ets la Paeria):** conflictes reals de Lleida amb tres opcions. La decisió s'aplica a la ciutat.
2. **Proposa (ets un ciutadà, una entitat o una empresa):** escrius una idea, la IA la interpreta, el motor en calcula l'impacte, els veïns hi reaccionen amb veu pròpia i una mediadora proposa ajustos. No la pots aprovar: només la pots **presentar a la Paeria** quan té com a mínim un 60% de suport del veïnat i costa 150 k€ o menys (`avaluaPresentacio` al motor).

## Pantalles

- **Portada**: dos rols, **Ajuntament** i **Ciutadà**.
- **Inici de sessió en 2 passos** (després de triar el rol): 1) **verifica't** amb codi per SMS (a la demo no s'envia res: el codi, `123456`, surt a la pantalla) o amb **idCAT / VÀLid** (simulat); 2) **tria el teu barri** (opcional, només ciutadania). El servidor no desa el mòbil: només una empremta HMAC (`SECRET_ANONIMAT`) per a "una persona, una veu". Al barri on vius el teu vot compta doble i les teves queixes compten sencer (fora, la meitat); la Lleida real s'obre directament al teu barri. El ciutadà tria després entre **Lleida real** i **Joc**, que van per separat.
- **Vista general**: la satisfacció i els problemes són generals (dia i nit ponderats). Mapa per barris amb vistes **Satisfacció** i **Desigualtat** (diferència de satisfacció entre el col·lectiu més i el menys satisfet; abans en dèiem "conflicte"). A la portada, el mapa gira de fons.
- **Ajuntament**:
  - **Situació** per col·lectiu, per sector (tema) i per barri; al barri, **on és la diferència més gran** entre col·lectius. A la ciutat, KPIs generals (satisfacció, desigualtat, barris en alerta) i cada bloc (col·lectiu, sector, barri) és desplegable.
  - **Propostes pendents**: **Simula** repinta el mapa i els indicadors amb la proposta aplicada; tornar-hi a prémer (**✕ Treu simulació**) la treu. **Valida** (canvia la ciutat real) o **Rebutja**; a l'historial, **↶ Desfés** torna qualsevol decisió a pendent i la ciutat es recalcula. Sense pressupost. Botó per afegir-ne i **✨ Recomanacions IA**. Es veuen els vots a favor i en contra de la ciutadania.
  - **Queixes** agregades ("20+ persones de Universitat s'han queixat del soroll") amb **🤝 Busca un acord**. Onades en revisió.
- **Ciutadà · Lleida real** (informació real):
  - **Situació** amb tots els indicadors; clicar un barri els canvia al d'aquell barri.
  - **Propostes** en votació (👍/👎, un vot per proposta). Clicar un barri filtra les d'aquella zona (les de tota la ciutat surten sempre); "← Tota la ciutat" les torna a mostrar totes.
  - **+ Proposta** i **+ Queixa** obren una finestra amb camps fixos: títol, barri, tema, **abast** (un barri, un lloc concret o tota la ciutat; amb tota la ciutat no es tria barri), quan (sempre, de dia o de nit) i descripció. Les queixes no tenen abast de ciutat: s'agrupen per barri. La IA modera i tradueix a mesures.
  - Si la proposta s'assembla molt a una d'existent, la IA ho avisa i recomana votar aquella; el ciutadà pot crear-la igualment o cancel·lar.
- **Ciutadà · Joc** (simulació):
  - En entrar, un missatge recorda que tot és una simulació i no representa necessàriament la realitat.
  - Propostes de la partida amb **on/off**, **🗑 esborrar**, **+ afegir** i **↺ Restaura les inicials**. No toquen la ciutat real ni compten com a vot.
  - A la dreta, la **variació dels indicadors** respecte de la situació inicial (de la ciutat o del barri seleccionat) i la **nota de convivència** (0–100: 60% satisfacció mitjana + 40% equitat).
- Mai es mostren noms de persones: només col·lectius.

### Multidispositiu i premis de MLH
- La Lleida real és un **registre d'esdeveniments compartit** (propostes, vots, queixes, decisions): tots els mòbils veuen la mateixa ciutat i els vots arriben a l'Ajuntament en pocs segons ("🗳️ N en directe").
- **🤝 Busca un acord (mediadora IA)**: agent de Mastra que prova versions de la proposta amb el motor.
- Integracions opcionals (Tiger Data, Auth0, Solana, Vultr, Entire) i què ha de fer l'equip: vegeu [PREMIS-MLH.md](PREMIS-MLH.md).

### Transparència: en les conclusions, no en les persones

- Tothom veu el mateix mapa, les alertes i l'impacte de les propostes. Les veus són personatges que representen un col·lectiu, no persones reals.
- **Moderació amb IA** (queixes i propostes): només problemes d'espais, serveis o comportaments; mai assenyalar grups de persones per origen, ètnia, religió, gènere, orientació, edat, discapacitat o situació econòmica, ni dades personals. Si no passa, s'explica per què i com reformular-ho.
- **Una persona, una veu**: cada persona compta una vegada per barri, franja i tema. Una queixa mou l'indicador només 1 punt.
- **Onades**: 5 o més queixes iguals en 10 minuts queden en revisió i no compten fins que la Paeria les valida.
- **Mínim de respostes**: a la ciutadania, un col·lectiu amb menys de 10 respostes en un barri surt com a "dades insuficients".
- Propostes sense autor visible; queixes només agregades a partir de 10 persones.
- Regles al motor: `packages/engine/src/participacio.ts` (amb tests).

Disseny de pantalles basat en el prototip de l'Emma (`lleida-3d.html`, que queda com a referència).

## Arrencar

```bash
npm install
cp .env.example .env   # i posa-hi GEMINI_API_KEY i ELEVENLABS_API_KEY
npm run dev            # servidor :8787 + web :5173
npm test               # tests del motor
curl localhost:8787/api/salut   # diu quin proveïdor d'IA i si hi ha veus
```

- **Gemini** (per defecte): clau gratuïta a https://aistudio.google.com/apikey
- **ElevenLabs**: clau a elevenlabs.io → Developers → API Keys
- **Claude** (opcional): `IA_PROVEIDOR=claude` + `ANTHROPIC_API_KEY`
- **Mapbox** (opcional): `MAPBOX_TOKEN` (clau pública `pk.`). Sense clau, mapa gratuït amb MapLibre.

Sense claus, el mode **Aprèn** funciona sencer (el motor és local). La interpretació, les frases dels perfils, la mediació i les veus necessiten les claus o respostes desades a `apps/server/cache/`.

## Arquitectura

```
packages/engine   Motor determinista en TypeScript pur (sense dependències). Font de veritat.
apps/server       Hono + IA (Gemini o Claude) + ElevenLabs. Tradueix text → accions, escriu i posa veu a les reaccions dels perfils, fa de mediadora.
apps/web          React + Vite + Tailwind + MapLibre (mapa 3D de Lleida amb OpenFreeMap).
```

### Regla d'or: la IA no calcula números

| Motor (determinista, testejat) | IA (Gemini o Claude, sortida JSON validada amb Zod) |
|---|---|
| Indicadors per zona i franja (dia/nit) | Interpretar la proposta en text lliure → accions del catàleg |
| Satisfacció de cada perfil i per què ha canviat | Veu de cada perfil, coherent amb els seus resultats |
| Consens, equitat, cost, efectes retardats | Alternatives de mediació (que el motor torna a simular) |

Així cada número de la pantalla es pot explicar i la demo és reproduïble.

### El model

- **6 indicadors** (0–100): soroll, neteja, seguretat percebuda, vida i activitat, accessibilitat, activitat econòmica.
- **12 col·lectius** (`packages/engine/src/data/perfils.ts`), cadascun amb una persona, els interessos que **defensa**, els **eixos del repte** que cobreix i matisos que eviten estereotips. Cap col·lectiu és "el problema": tots tenen interessos legítims i guanyen o perden segons la decisió. Cada perfil té una sensibilitat a cada indicador entre −1 i 1.

  | Eix del repte | Col·lectius que el defensen |
  |---|---|
  | Civisme i convivència | Veïnat resident (Josep), comerç i hostaleria (Jordi), veïnat d'origen divers (Youssef), entitats (Dolors) |
  | Neteja i soroll | Veïnat resident, gent gran (Rosa), comerç i hostaleria, famílies i infants (Marta) |
  | Mobilitat | Vianants, ciclistes i usuaris del bus (Sara), famílies, persones amb discapacitat (Àlex), adolescents (Nora) |
  | Ús de l'espai públic | Joves (Pau), comerç, dones (Laia), veïnat d'origen divers, persones sense llar (Mamadou), adolescents |
  | Seguretat i percepció de seguretat | Dones, persones sense llar, vianants i ciclistes |
  | Perspectiva de gènere | Dones (amb matisos LGTBI també a joves) |
  | Accessibilitat | Persones amb discapacitat, gent gran, vianants i ciclistes |
  | Inclusió | Veïnat d'origen divers, persones sense llar, joves, persones amb discapacitat, entitats |
  | Diversitat generacional | Gent gran, joves, famílies i infants, adolescents |
  | Mediació i resolució de conflictes | Entitats i mediació comunitària, veïnat resident |

  Un test comprova que cap eix es queda sense qui el defensi i que cap col·lectiu és invisible (tots tenen prou respostes en algun barri).
- **10 barris** de Lleida (polígons de l'Emma), cadascun amb indicadors de dia i de nit i la presència de cada perfil. Les propostes poden tenir a més un **lloc concret** dins del barri (xinxeta al mapa); el càlcul es fa per barris.
- **22 accions** al catàleg (entre d'altres, retirar bancs antiacampada, punt d'acollida per a temporers, informació per a tothom, espai comunitari, pista esportiva oberta, carril bici i bus, i taula de convivència) (`packages/engine/src/data/accions.ts`). Ampliar el catàleg enriqueix el joc sense tocar el motor.
- **Satisfacció** = `50 + 50·tanh(2·x/50)`, amb `x` = mitjana ponderada per sensibilitat de (indicador − 50) + efectes directes.
- **Aversió a la pèrdua** (Kahneman i Tversky): en la reacció a una proposta, les pèrdues pesen ×2. La satisfacció a escala ciutat és l'objectiva.
- **Acceptació**: un perfil accepta si la pèrdua percebuda no supera 3 punts. **Consens** = % ponderat per presència a la zona.
- **Equitat**: 100 − (millor perfil − pitjor perfil) a escala ciutat.
- **Efectes retardats**: tancar terrasses desplaça part de l'activitat a una altra zona el torn següent.
- **Mapa**: cada barri es pinta amb la satisfacció mitjana (vermell → groc → verd); el gruix de la vora és el conflicte entre perfils.

⚠️ Els valors inicials dels indicadors són **simulats i plausibles**, no dades oficials. Si trobem dades obertes de la Paeria, es substitueixen a `zones.ts`.

### Veus

Cada perfil té una veu catalana de la Voice Library d'ElevenLabs (`apps/server/src/veus.ts`), amb el model `eleven_v3`. L'àudio només es genera quan algú prem 🔊 i es desa a `apps/server/cache/audio/`: cada frase costa crèdits una sola vegada. Si ElevenLabs respon "voice not found", afegiu la veu a *My Voices* des de la web o canvieu-la amb `VEU_*` al `.env`.

### Mode demo sense xarxa

Cada resposta bona de la IA i cada àudio es desen a `apps/server/cache/`. Com que el motor és determinista, una demo assajada repeteix exactament les mateixes peticions: si la xarxa cau, el servidor les serveix des de la cache. Amb `DEMO_OFFLINE=1` només fa servir la cache.

## Línies de treball (equip de 4)

- **A · Mapa i experiència**: cicle dia/nit, animacions de càmera, so ambiental lligat al soroll, ciutadans caminant.
- **B · Motor**: afinar pesos, més accions, situacions noves. Tot amb tests.
- **C · IA**: prompts, assemblea de veïns (debat entre perfils), veu (TTS), proposta per veu.
- **D · Contingut i pitch**: situacions reals de Lleida, dades obertes, guió de la demo, mode jurat amb mòbils.
