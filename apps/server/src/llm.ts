import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { GoogleGenAI } from "@google/genai";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod/v4";

/**
 * Capa d'IA intercanviable. El motor i els prompts no saben quin proveïdor hi ha
 * darrere: només demanen "un JSON que compleixi aquest esquema".
 *
 * IA_PROVEIDOR=gemini (per defecte) o claude.
 */
export const PROVEIDOR = (process.env.IA_PROVEIDOR || "gemini") as "gemini" | "claude";

const MODELS = {
  gemini: {
    normal: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    rapid: process.env.GEMINI_MODEL_RAPID || process.env.GEMINI_MODEL || "gemini-3.8-flash",
  },
  claude: {
    normal: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    rapid: process.env.CLAUDE_MODEL_RAPID || process.env.CLAUDE_MODEL || "claude-opus-5-5",
  },
};
export const MODEL = MODELS[PROVEIDOR].normal;
export const MODEL_RAPID = MODELS[PROVEIDOR].rapid;

const OFFLINE = process.env.DEMO_OFFLINE === "1";

/**
 * Totes les respostes bones es desen a `cache/`. Com que el motor és determinista,
 * una demo assajada genera exactament les mateixes peticions i, si la xarxa cau,
 * es serveixen des d'aquí. Els fitxers de cache es poden pujar al repo.
 */
export const CACHE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "cache");

export type Font = "ia" | "cache";

export class ErrorIA extends Error {}

interface Peticio<S extends z.ZodType> {
  schema: S;
  system: string;
  user: string;
  model: string;
  effort: "low" | "medium" | "high";
}

let gemini: GoogleGenAI | null = null;
async function cridaGemini<S extends z.ZodType>(p: Peticio<S>): Promise<unknown> {
  if (!process.env.GEMINI_API_KEY) {
    throw new ErrorIA("Falta la clau de Gemini: posa GEMINI_API_KEY al fitxer .env i reinicia el servidor");
  }
  gemini ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  // Gemini accepta un subconjunt de JSON Schema: traiem la capçalera "$schema".
  const { $schema: _ignorat, ...esquema } = z.toJSONSchema(p.schema) as Record<string, unknown>;
  const client = gemini;
  const crida = (model: string) =>
    client.models.generateContent({
      model,
      contents: p.user,
      config: {
        systemInstruction: p.system,
        responseMimeType: "application/json",
        responseJsonSchema: esquema,
      },
    });

  // Quan Gemini està saturat (503) o ens limita (429), ho reintentem amb espera
  // creixent i, si cal, passem a un model de reserva (GEMINI_MODEL_RESERVA).
  const saturat = (e: unknown) => [429, 500, 503].includes((e as { status?: number }).status ?? 0);
  const reserva = process.env.GEMINI_MODEL_RESERVA;
  const intents = [p.model, p.model, p.model, ...(reserva && reserva !== p.model ? [reserva] : [])];
  let res: Awaited<ReturnType<typeof crida>> | undefined;
  for (let i = 0; i < intents.length; i++) {
    try {
      res = await crida(intents[i]!);
      break;
    } catch (e) {
      if (!saturat(e) || i === intents.length - 1) {
        if (saturat(e)) throw new ErrorIA("Gemini està saturat ara mateix. Torna-ho a provar d'aquí a uns segons.");
        throw e;
      }
      console.warn(`[gemini] ${intents[i]} saturat (${(e as { status?: number }).status}), reintent ${i + 1}…`);
      await new Promise((r) => setTimeout(r, 800 * 2 ** i));
    }
  }
  const text = res?.text;
  if (!text) throw new ErrorIA(`Gemini no ha retornat text (${res?.candidates?.[0]?.finishReason ?? "sense motiu"})`);
  return JSON.parse(text);
}

let claude: Anthropic | null = null;
async function cridaClaude<S extends z.ZodType>(p: Peticio<S>): Promise<unknown> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new ErrorIA("Falta la clau de Claude: posa ANTHROPIC_API_KEY al fitxer .env i reinicia el servidor");
  }
  claude ??= new Anthropic();
  const res = await claude.beta.messages.parse({
    model: p.model,
    max_tokens: 16000,
    // Si un classificador de seguretat rebutja la petició, l'API la reintenta amb un altre model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: p.effort, format: betaZodOutputFormat(p.schema) },
    system: p.system,
    messages: [{ role: "user", content: p.user }],
  });
  if (res.stop_reason === "refusal") throw new ErrorIA("El model ha rebutjat la petició");
  if (res.stop_reason === "max_tokens") throw new ErrorIA("Resposta tallada (max_tokens)");
  if (res.parsed_output == null) throw new ErrorIA("No s'ha pogut interpretar la resposta");
  return res.parsed_output;
}

export async function demanaJSON<S extends z.ZodType>(opts: {
  nom: string;
  schema: S;
  system: string;
  user: string;
  rapid?: boolean;
  effort?: "low" | "medium" | "high";
}): Promise<{ data: z.infer<S>; font: Font }> {
  const model = opts.rapid ? MODEL_RAPID : MODEL;
  const clau = createHash("sha256")
    .update(`${opts.nom}\n${PROVEIDOR}\n${model}\n${opts.system}\n${opts.user}`)
    .digest("hex")
    .slice(0, 16);
  const fitxer = join(CACHE_DIR, `${opts.nom}-${clau}.json`);

  const llegeixCache = async () => {
    try {
      return opts.schema.parse(JSON.parse(await readFile(fitxer, "utf8"))) as z.infer<S>;
    } catch {
      return null;
    }
  };

  if (OFFLINE) {
    const c = await llegeixCache();
    if (c) return { data: c, font: "cache" };
    throw new ErrorIA(`Mode offline i no hi ha resposta desada per a "${opts.nom}"`);
  }

  try {
    const peticio = { schema: opts.schema, system: opts.system, user: opts.user, model, effort: opts.effort ?? "low" };
    const cru = PROVEIDOR === "claude" ? await cridaClaude(peticio) : await cridaGemini(peticio);
    // Validem igualment: l'esquema és el contracte entre la IA i el motor.
    const data = opts.schema.parse(cru) as z.infer<S>;
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(fitxer, JSON.stringify(data, null, 2));
    return { data, font: "ia" };
  } catch (err) {
    const c = await llegeixCache();
    if (c) {
      console.warn(`[${opts.nom}] error de la IA, servint des de cache:`, (err as Error).message);
      return { data: c, font: "cache" };
    }
    throw err;
  }
}
