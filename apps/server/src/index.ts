import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHmac, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { ACCIONS, FRANGES, INDICADORS, LLOCS, PERFILS, ZONES, type Alerta, type EstatCiutat, type InformeSimulacio } from "@mangala/engine";
import { Hono } from "hono";
import { z } from "zod/v4";
import { ErrorIA, MODEL, MODEL_RAPID, PROVEIDOR, demanaJSON } from "./llm";
import {
  SYSTEM_INTERPRETA,
  SYSTEM_MEDIA,
  SYSTEM_QUEIXA,
  SYSTEM_RECOMANA,
  SYSTEM_SIMILAR,
  SYSTEM_SITUACIO,
  SYSTEM_VEUS,
  descriuAlerta,
  descriuCiutat,
  descriuInforme,
} from "./prompts";
import { VEUS, generaVeu, llegeix, transcriu } from "./veus";
import * as registre from "./registre";
import { buscaAcord } from "./mediadora";
import { SOLANA_ACTIU, ancora } from "./solana";

const accioIds = ACCIONS.map((a) => a.id) as [string, ...string[]];
const llocIds = Object.keys(LLOCS) as [string, ...string[]];

const SchemaModeracio = z.object({
  acceptable: z.boolean(),
  motiu: z.string().nullable(),
  suggeriment: z.string().nullable(),
});

const SchemaInterpretacio = z.object({
  moderacio: SchemaModeracio,
  dins_competencia: z.boolean(),
  motiu_si_no: z.string().nullable(),
  titol: z.string(),
  zonaId: z.enum(ZONES),
  llocId: z.enum(llocIds).nullable(),
  llocNom: z.string().nullable(),
  franja: z.enum(FRANGES),
  accions: z.array(
    z.object({
      accioId: z.enum(accioIds),
      intensitat: z.number(),
      justificacio: z.string(),
    }),
  ),
  suposits: z.array(z.string()),
});

const SchemaVeus = z.object({
  reaccions: z.array(
    z.object({
      perfilId: z.enum(PERFILS),
      frase: z.string(),
      emocio: z.enum(["entusiasme", "satisfaccio", "ambivalencia", "preocupacio", "rebuig"]),
      que_canviaria: z.string(),
    }),
  ),
});

const SchemaMediacio = z.object({
  diagnosi: z.string(),
  alternatives: z.array(
    z.object({
      titol: z.string(),
      explicacio: z.string(),
      canvis: z.array(
        z.object({
          tipus: z.enum(["afegir", "treure", "ajustar"]),
          accioId: z.enum(accioIds),
          intensitat: z.number().nullable(),
        }),
      ),
    }),
  ),
});

const SchemaQueixa = z.object({
  moderacio: SchemaModeracio,
  tema: z.enum(INDICADORS).nullable(),
  zonaId: z.enum(ZONES).nullable(),
  franja: z.enum(FRANGES).nullable(),
  textNet: z.string().nullable(),
});

const SchemaSituacio = z.object({
  titol: z.string(),
  context: z.string(),
  opcions: z.array(
    z.object({
      titol: z.string(),
      perque: z.string(),
      accions: z.array(z.object({ accioId: z.enum(accioIds), intensitat: z.number() })),
    }),
  ),
});

const SchemaRecomana = z.object({
  recomanacions: z.array(
    z.object({
      titol: z.string(),
      zonaId: z.enum(ZONES),
      franja: z.enum(FRANGES),
      perque: z.string(),
      accions: z.array(z.object({ accioId: z.enum(accioIds), intensitat: z.number() })),
    }),
  ),
});

const app = new Hono();

app.onError((err, c) => {
  console.error(err);
  const status = err instanceof ErrorIA ? 503 : 500;
  return c.json({ error: err.message }, status);
});

app.get("/api/salut", (c) =>
  c.json({
    ok: true,
    proveidor: PROVEIDOR,
    model: MODEL,
    modelRapid: MODEL_RAPID,
    veus: Boolean(process.env.ELEVENLABS_API_KEY),
  }),
);

/** Frase d'un perfil → àudio MP3 amb la seva veu (ElevenLabs). */
app.post("/api/veu", async (c) => {
  const body = z
    .object({ perfilId: z.enum(PERFILS), text: z.string().min(1).max(600) })
    .parse(await c.req.json());
  const { audio, font } = await generaVeu(body.perfilId, body.text);
  return c.body(new Uint8Array(audio), 200, {
    "content-type": "audio/mpeg",
    "x-font": font,
    "x-veu": encodeURIComponent(VEUS[body.perfilId].nom),
  });
});

/** Text → veu de la narradora (ElevenLabs): escoltar una proposta. */
app.post("/api/llegeix", async (c) => {
  const body = z.object({ text: z.string().min(1).max(500) }).parse(await c.req.json());
  const { audio, font } = await llegeix(body.text);
  return c.body(new Uint8Array(audio), 200, { "content-type": "audio/mpeg", "x-font": font });
});

/** Veu → text (ElevenLabs Scribe): dictar propostes i queixes. Màxim ~2 min d'àudio. */
app.post("/api/transcriu", async (c) => {
  const audio = await c.req.arrayBuffer();
  if (audio.byteLength < 1000) return c.json({ error: "No s'ha sentit res. Torna-ho a provar." }, 400);
  if (audio.byteLength > 5_000_000) return c.json({ error: "L'àudio és massa llarg." }, 413);
  const text = await transcriu(audio, c.req.header("content-type") ?? "audio/webm");
  return c.json({ text });
});

/** Text lliure → proposta en accions del motor. */
app.post("/api/interpreta", async (c) => {
  const body = z
    .object({ text: z.string().min(3).max(2000), zonaId: z.enum(ZONES).optional() })
    .parse(await c.req.json());
  const pista = body.zonaId ? `\n(La persona té seleccionat el barri ${body.zonaId} al mapa.)` : "";
  const { data, font } = await demanaJSON({
    nom: "interpreta",
    schema: SchemaInterpretacio,
    system: SYSTEM_INTERPRETA,
    user: `Proposta: """${body.text}"""${pista}`,
    rapid: true,
  });
  return c.json({ ...data, font });
});

/** Queixa d'un ciutadà → moderada i classificada (tema, barri, franja). */
app.post("/api/queixa", async (c) => {
  const body = z
    .object({ text: z.string().min(3).max(1500), zonaId: z.enum(ZONES).optional(), franja: z.enum(FRANGES).optional() })
    .parse(await c.req.json());
  const pistes = [body.zonaId && `barri on viu: ${body.zonaId}`, body.franja && `fa servir l'espai sobretot de ${body.franja}`]
    .filter(Boolean)
    .join("; ");
  const { data, font } = await demanaJSON({
    nom: "queixa",
    schema: SchemaQueixa,
    system: SYSTEM_QUEIXA,
    user: `Queixa: """${body.text}"""${pistes ? `\nPistes: ${pistes}` : ""}`,
    rapid: true,
  });
  return c.json({ ...data, font });
});

/** Estat de la ciutat (o un grup de queixes) → 3 recomanacions d'actuació per a la Paeria. */
app.post("/api/recomana", async (c) => {
  const body = (await c.req.json()) as { estat: EstatCiutat; focus?: { zonaId: string; tema: string; n: number } };
  const { data, font } = await demanaJSON({
    nom: "recomana",
    schema: SchemaRecomana,
    system: SYSTEM_RECOMANA,
    user: descriuCiutat(body.estat, body.focus),
    effort: "medium",
  });
  return c.json({ ...data, font });
});

/** Proposta nova vs propostes existents → n'hi ha alguna de pràcticament igual? */
app.post("/api/similar", async (c) => {
  const body = z
    .object({
      nova: z.object({ titol: z.string(), text: z.string(), zonaId: z.enum(ZONES), abast: z.string().optional(), accions: z.array(z.string()) }),
      existents: z.array(
        z.object({ id: z.string(), titol: z.string(), zonaId: z.enum(ZONES), abast: z.string().optional(), accions: z.array(z.string()) }),
      ),
    })
    .parse(await c.req.json());
  if (body.existents.length === 0) return c.json({ similar: false, id: null, motiu: null, font: "ia" });
  const ids = body.existents.map((e) => e.id) as [string, ...string[]];
  const schema = z.object({ similar: z.boolean(), id: z.enum(ids).nullable(), motiu: z.string().nullable() });
  const linia = (p: { titol: string; zonaId: string; abast?: string; accions: string[] }) =>
    `"${p.titol}" · barri ${p.zonaId}${p.abast === "ciutat" ? " (tota la ciutat)" : ""} · accions: ${p.accions.join(", ")}`;
  const { data, font } = await demanaJSON({
    nom: "similar",
    schema,
    system: SYSTEM_SIMILAR,
    user: `Nova: ${linia(body.nova)}\nText de la persona: """${body.nova.text}"""\n\nExistents:\n${body.existents
      .map((e) => `- id ${e.id}: ${linia(e)}`)
      .join("\n")}`,
    rapid: true,
  });
  return c.json({ ...data, font });
});

/** Alerta del motor → situació escrita amb 3 opcions diferents (no "la millor"). */
app.post("/api/situacio", async (c) => {
  const body = (await c.req.json()) as { estat: EstatCiutat; alerta: Alerta };
  const { data, font } = await demanaJSON({
    nom: "situacio",
    schema: SchemaSituacio,
    system: SYSTEM_SITUACIO,
    user: descriuAlerta(body.estat, body.alerta),
    effort: "medium",
  });
  return c.json({ ...data, font });
});

/** Informe del motor → veu de cada perfil. */
app.post("/api/veus", async (c) => {
  const informe = (await c.req.json()) as InformeSimulacio;
  const { data, font } = await demanaJSON({
    nom: "veus",
    schema: SchemaVeus,
    system: SYSTEM_VEUS,
    user: `${descriuInforme(informe)}\n\nGenera una reacció per a cadascun dels ${PERFILS.length} perfils.`,
    rapid: true,
  });
  return c.json({ ...data, font });
});

/** Informe del motor → alternatives de mediació (el client les verifica amb el motor). */
/** Mediadora com a agent (Mastra): prova versions de la proposta amb el motor i torna la millor. */
app.post("/api/acord", async (c) => {
  const body = (await c.req.json()) as { estat: EstatCiutat; proposta: Parameters<typeof buscaAcord>[1] };
  try {
    return c.json(await buscaAcord(body.estat, body.proposta));
  } catch (e) {
    return c.json({ error: `Mediadora: ${(e as Error).message}` }, 503);
  }
});

/** Registre compartit d'esdeveniments de la Lleida real (Tiger Data si hi ha DATABASE_URL). */
app.get("/api/esdeveniments", async (c) => {
  const despres = Number(c.req.query("despres") ?? 0) || 0;
  return c.json({ esdeveniments: await registre.llegeix(despres) });
});

app.post("/api/esdeveniments", async (c) => {
  const body = z
    .object({ uid: z.string().min(6).max(80), tipus: z.enum(["proposta", "decisio", "vot", "queixa", "revisio"]), dades: z.unknown() })
    .parse(await c.req.json());
  const json = JSON.stringify(body.dades ?? null);
  if (json.length > 20_000) return c.json({ error: "Esdeveniment massa gran." }, 413);
  const fila = await registre.afegeix(body.uid, body.tipus, body.dades);
  // Decisió de la Paeria → empremta pública a Solana (en segon pla; no fa esperar ningú).
  const d = body.dades as { id?: string; estat?: string };
  if (SOLANA_ACTIU && body.tipus === "decisio" && d.id && (d.estat === "validada" || d.estat === "rebutjada" || d.estat === "pendent")) {
    void (async () => {
      try {
        const totes = await registre.llegeix(0);
        const proposta = totes.find((f) => f.tipus === "proposta" && (f.dades as { id?: string }).id === d.id)?.dades;
        const vots = totes.filter((f) => f.tipus === "vot" && (f.dades as { id?: string }).id === d.id).length;
        // Desfer una decisió també queda registrat: és part de la transparència.
        const estat = d.estat === "pendent" ? "desfeta" : d.estat!;
        const a = await ancora({ id: d.id!, estat, contingut: { proposta: proposta ?? d.id, decisio: d.estat, vots } });
        await registre.afegeix(`solana-${a.signatura}`, "ancoratge", { id: d.id, estat, ...a });
        console.log(`Solana: ${estat} ${d.id} → ${a.url}`);
      } catch (e) {
        console.warn(`Solana: no s'ha pogut publicar (${(e as Error).message}).`);
      }
    })();
  }
  return c.json(fila);
});

app.get("/api/activitat", async (c) =>
  c.json({ hores: await registre.activitat(), baseDeDades: registre.ambBaseDeDades, timescale: registre.timescale }),
);

/**
 * Verificació anònima: comprovem que ets una persona, però no guardem qui ets.
 * - SMS (simulat a la demo: el codi és sempre DEMO_CODI_SMS). Del mòbil només en queda
 *   una empremta HMAC amb una clau secreta: serveix per a "una persona, una veu" i no
 *   permet recuperar el número. El número no es desa ni s'escriu als registres.
 * - idCAT / VÀLid: simulat; en la versió real seria el servei oficial de la Generalitat.
 */
const SECRET_ANONIMAT = process.env.SECRET_ANONIMAT || randomBytes(32).toString("hex");
const CODI_SMS = process.env.DEMO_CODI_SMS || "123456";
const AUTH0_DOMINI = process.env.VITE_AUTH0_DOMAIN;
const AUTH0_JWKS = AUTH0_DOMINI ? createRemoteJWKSet(new URL(`https://${AUTH0_DOMINI}/.well-known/jwks.json`)) : null;
const empremta = (valor: string) => createHmac("sha256", SECRET_ANONIMAT).update(valor).digest("hex");

app.post("/api/entra", async (c) => {
  const body = z
    .discriminatedUnion("metode", [
      z.object({ metode: z.literal("sms"), telefon: z.string(), codi: z.string().optional() }),
      z.object({ metode: z.literal("idcat") }),
      z.object({ metode: z.literal("auth0"), token: z.string() }),
    ])
    .parse(await c.req.json());
  if (body.metode === "auth0") {
    // Auth0 (correu sense contrasenya): verifiquem el token i en guardem només l'empremta del "sub".
    if (!AUTH0_JWKS || !AUTH0_DOMINI) return c.json({ error: "Auth0 no està configurat al servidor." }, 400);
    try {
      const { payload } = await jwtVerify(body.token, AUTH0_JWKS, {
        issuer: `https://${AUTH0_DOMINI}/`,
        audience: process.env.VITE_AUTH0_CLIENT_ID,
      });
      return c.json({ verificat: true, id: empremta(`auth0:${payload.sub}`).slice(0, 24) });
    } catch {
      return c.json({ error: "No s'ha pogut verificar l'inici de sessió." }, 401);
    }
  }
  if (body.metode === "idcat") {
    return c.json({ verificat: true, id: empremta(`idcat:${randomBytes(16).toString("hex")}`).slice(0, 24) });
  }
  const telefon = body.telefon.replace(/[\s.-]/g, "");
  if (!/^(\+34)?[67]\d{8}$/.test(telefon)) return c.json({ error: "Escriu un mòbil espanyol vàlid (9 xifres)." }, 400);
  // Pas 1: "enviem" el codi. A la demo no s'envia res: el mostrem a la pantalla.
  if (!body.codi) return c.json({ enviat: true, codiDemo: CODI_SMS });
  if (body.codi.trim() !== CODI_SMS) return c.json({ error: "El codi no és correcte." }, 400);
  return c.json({ verificat: true, id: empremta(`sms:${telefon.slice(-9)}`).slice(0, 24) });
});

app.post("/api/media", async (c) => {
  const informe = (await c.req.json()) as InformeSimulacio;
  const { data, font } = await demanaJSON({
    nom: "media",
    schema: SchemaMediacio,
    system: SYSTEM_MEDIA,
    user: descriuInforme(informe),
    effort: "medium",
  });
  return c.json({ ...data, font });
});

/**
 * En producció (Vultr) el mateix servidor serveix la web ja compilada (apps/web/dist):
 * una sola URL per a l'app i l'API. En desenvolupament ho fa Vite.
 */
const WEB_DIST = resolve(dirname(fileURLToPath(import.meta.url)), "../../web/dist");
if (existsSync(WEB_DIST)) {
  const arrel = relative(process.cwd(), WEB_DIST) || ".";
  app.use("/*", serveStatic({ root: arrel }));
  app.get("*", serveStatic({ path: `${arrel}/index.html` }));
  console.log(`Servint la web des de ${WEB_DIST}`);
}

const port = Number(process.env.PORT || 8787);
serve({ fetch: app.fetch, port }, () => {
  console.log(`Servidor a http://localhost:${port} · IA ${PROVEIDOR} (${MODEL}, ràpid ${MODEL_RAPID})`);
  const clauIA = PROVEIDOR === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY";
  if (!process.env[clauIA]) console.warn(`⚠️  Falta ${clauIA} a .env (només funcionarà la cache).`);
  if (!process.env.ELEVENLABS_API_KEY) console.warn("⚠️  Falta ELEVENLABS_API_KEY a .env (sense veus).");
});
