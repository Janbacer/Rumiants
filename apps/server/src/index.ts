import { serve } from "@hono/node-server";
import { ACCIONS, FRANGES, PERFILS, ZONES, type InformeSimulacio } from "@mangala/engine";
import { Hono } from "hono";
import { z } from "zod/v4";
import { ErrorIA, MODEL, MODEL_RAPID, demanaJSON } from "./llm";
import { SYSTEM_INTERPRETA, SYSTEM_MEDIA, SYSTEM_VEUS, descriuInforme } from "./prompts";

const accioIds = ACCIONS.map((a) => a.id) as [string, ...string[]];

const SchemaInterpretacio = z.object({
  dins_competencia: z.boolean(),
  motiu_si_no: z.string().nullable(),
  titol: z.string(),
  zonaId: z.enum(ZONES),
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

const app = new Hono();

app.onError((err, c) => {
  console.error(err);
  const status = err instanceof ErrorIA ? 503 : 500;
  return c.json({ error: err.message }, status);
});

app.get("/api/salut", (c) => c.json({ ok: true, model: MODEL, modelRapid: MODEL_RAPID }));

/** Text lliure → proposta en accions del motor. */
app.post("/api/interpreta", async (c) => {
  const body = z
    .object({ text: z.string().min(3).max(2000), zonaId: z.enum(ZONES).optional() })
    .parse(await c.req.json());
  const pista = body.zonaId ? `\n(La persona té seleccionada la zona ${body.zonaId} al mapa.)` : "";
  const { data, font } = await demanaJSON({
    nom: "interpreta",
    schema: SchemaInterpretacio,
    system: SYSTEM_INTERPRETA,
    user: `Proposta: """${body.text}"""${pista}`,
    rapid: true,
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
  console.log(`Servidor a http://localhost:${port} · model ${MODEL} · ràpid ${MODEL_RAPID}`);
  if (!process.env.ANTHROPIC_API_KEY) console.warn("⚠️  Falta ANTHROPIC_API_KEY a .env (només funcionarà la cache).");
});
