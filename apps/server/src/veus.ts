import type { ProfileId } from "@mangala/engine";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CACHE_DIR, ErrorIA } from "./llm";

/**
 * Text a veu amb ElevenLabs. Cada perfil té una veu catalana pròpia.
 *
 * Les veus són de la Voice Library d'ElevenLabs. Si l'API retorna
 * "voice not found", cal afegir-les a "My Voices" des de la web
 * (Voices → Library → cerca el nom → Add) o canviar l'id a .env.
 */
export const VEUS: Record<ProfileId, { voiceId: string; nom: string }> = {
  gent_gran: { voiceId: process.env.VEU_GENT_GRAN || "WDbZGJe5xYJHI4UYxghP", nom: "Neus Blanc" },
  joves: { voiceId: process.env.VEU_JOVES || "q4qwq5jNxjDi8UoNUCsM", nom: "Àlex (jove)" },
  comerciants: { voiceId: process.env.VEU_COMERCIANTS || "W7tMyslkhD9s24SbbJiM", nom: "Joan Ferrer" },
  dones_nit: { voiceId: process.env.VEU_DONES_NIT || "wwjcRqvD8HTFsOs1fkFm", nom: "Ona" },
  families: { voiceId: process.env.VEU_FAMILIES || "RX8mZNc4GFknROLlNmXp", nom: "Montserrat" },
  mobilitat_reduida: { voiceId: process.env.VEU_MOBILITAT || "jJXybUn5IrBneAMGBRxv", nom: "Roger" },
};

/** eleven_v3 és el model més expressiu i el que cobreix més idiomes (català inclòs). */
const MODEL_VEU = process.env.ELEVENLABS_MODEL || "eleven_v3";
const DIR_AUDIO = join(CACHE_DIR, "audio");

export async function generaVeu(perfilId: ProfileId, text: string): Promise<{ audio: Buffer; font: "ia" | "cache" }> {
  const veu = VEUS[perfilId];
  const clau = createHash("sha256").update(`${veu.voiceId}\n${MODEL_VEU}\n${text}`).digest("hex").slice(0, 16);
  const fitxer = join(DIR_AUDIO, `${perfilId}-${clau}.mp3`);

  try {
    return { audio: await readFile(fitxer), font: "cache" };
  } catch {
    // no hi és: el generem
  }
  if (process.env.DEMO_OFFLINE === "1") throw new ErrorIA("Mode offline i no hi ha àudio desat");
  if (!process.env.ELEVENLABS_API_KEY) {
    throw new ErrorIA("Falta la clau d'ElevenLabs: posa ELEVENLABS_API_KEY al fitxer .env i reinicia el servidor");
  }

  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${veu.voiceId}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: MODEL_VEU }),
    },
  );
  if (!r.ok) {
    const detall = await r.text().catch(() => "");
    throw new ErrorIA(`ElevenLabs ${r.status} amb la veu ${veu.nom}: ${detall.slice(0, 300)}`);
  }
  const audio = Buffer.from(await r.arrayBuffer());
  await mkdir(DIR_AUDIO, { recursive: true });
  await writeFile(fitxer, audio);
  return { audio, font: "ia" };
}
