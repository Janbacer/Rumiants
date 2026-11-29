import { serve } from "@hono/node-server";
import { createHmac, randomBytes } from "node:crypto";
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
import { VEUS, generaVeu } from "./veus";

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
/**
 * Verificació anònima: comprovem que ets una persona, però no guardem qui ets.
 * - SMS (simulat a la demo: el codi és sempre DEMO_CODI_SMS). Del mòbil només en queda
 *   una empremta HMAC amb una clau secreta: serveix per a "una persona, una veu" i no
 *   permet recuperar el número. El número no es desa ni s'escriu als registres.
 * - idCAT / VÀLid: simulat; en la versió real seria el servei oficial de la Generalitat.
 */
const SECRET_ANONIMAT = process.env.SECRET_ANONIMAT || randomBytes(32).toString("hex");
const CODI_SMS = process.env.DEMO_CODI_SMS || "123456";
const empremta = (valor: string) => createHmac("sha256", SECRET_ANONIMAT).update(valor).digest("hex");

app.post("/api/entra", async (c) => {
  const body = z
    .discriminatedUnion("metode", [
      z.object({ metode: z.literal("sms"), telefon: z.string(), codi: z.string().optional() }),
      z.object({ metode: z.literal("idcat") }),
    ])
    .parse(await c.req.json());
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

const port = Number(process.env.PORT || 8787);
serve({ fetch: app.fetch, port }, () => {
  console.log(`Servidor a http://localhost:${port} · IA ${PROVEIDOR} (${MODEL}, ràpid ${MODEL_RAPID})`);
  const clauIA = PROVEIDOR === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY";
  if (!process.env[clauIA]) console.warn(`⚠️  Falta ${clauIA} a .env (només funcionarà la cache).`);
  if (!process.env.ELEVENLABS_API_KEY) console.warn("⚠️  Falta ELEVENLABS_API_KEY a .env (sense veus).");
});
