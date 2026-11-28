import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { z } from "zod/v4";

const client = new Anthropic();

export const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
export const MODEL_RAPID = process.env.CLAUDE_MODEL_RAPID || MODEL;
const OFFLINE = process.env.DEMO_OFFLINE === "1";

/**
 * Totes les respostes bones es desen a `cache/`. Com que el motor és determinista,
 * una demo assajada genera exactament les mateixes peticions i, si la xarxa cau,
 * es serveixen des d'aquí. Els fitxers de cache es poden pujar al repo.
 */
const CACHE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "cache");

export type Font = "ia" | "cache";

export class ErrorIA extends Error {}

export async function demanaJSON<S extends z.ZodType>(opts: {
  nom: string;
  schema: S;
  system: string;
  user: string;
  rapid?: boolean;
  effort?: "low" | "medium" | "high";
}): Promise<{ data: z.infer<S>; font: Font }> {
  const model = opts.rapid ? MODEL_RAPID : MODEL;
  const clau = createHash("sha256").update(`${opts.nom}\n${model}\n${opts.system}\n${opts.user}`).digest("hex").slice(0, 16);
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
    const res = await client.beta.messages.parse({
      model,
      max_tokens: 16000,
      // Si un classificador de seguretat rebutja la petició, l'API la reintenta amb un altre model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: opts.effort ?? "low", format: betaZodOutputFormat(opts.schema) },
      system: opts.system,
      messages: [{ role: "user", content: opts.user }],
    });
    if (res.stop_reason === "refusal") throw new ErrorIA("El model ha rebutjat la petició");
    if (res.stop_reason === "max_tokens") throw new ErrorIA("Resposta tallada (max_tokens)");
    const data = res.parsed_output;
    if (data == null) throw new ErrorIA("No s'ha pogut interpretar la resposta");
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(fitxer, JSON.stringify(data, null, 2));
    return { data: data as z.infer<S>, font: "ia" };
  } catch (err) {
    if (err instanceof Error && /authentication|apiKey/i.test(err.message)) {
      err = new ErrorIA("Falta la clau de Claude: posa ANTHROPIC_API_KEY al fitxer .env i reinicia el servidor");
    }
    const c = await llegeixCache();
    if (c) {
      console.warn(`[${opts.nom}] error de l'API, servint des de cache:`, (err as Error).message);
      return { data: c, font: "cache" };
    }
    throw err;
  }
}
