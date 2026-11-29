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
  dones: { voiceId: process.env.VEU_DONES || process.env.VEU_DONES_NIT || "wwjcRqvD8HTFsOs1fkFm", nom: "Ona" },
  families: { voiceId: process.env.VEU_FAMILIES || "RX8mZNc4GFknROLlNmXp", nom: "Montserrat" },
  mobilitat_reduida: { voiceId: process.env.VEU_MOBILITAT || "jJXybUn5IrBneAMGBRxv", nom: "Roger" },
  // Sense veu catalana triada encara: veus "premade" fins que l'equip en triï una a la Voice Library.
  veinat: { voiceId: process.env.VEU_VEINAT || "nPczCjzI2devNBz1zQrb", nom: "Brian" },
  nouvinguts: { voiceId: process.env.VEU_NOUVINGUTS || "onwK4e9ZLuTAKqWW03F9", nom: "Daniel" },
  sense_llar: { voiceId: process.env.VEU_SENSE_LLAR || "N2lVS1w4EtoT3dr4eOWO", nom: "Callum" },
  adolescents: { voiceId: process.env.VEU_ADOLESCENTS || "FGY2WhTYpPnrIDTdsKH5", nom: "Laura" },
  mobilitat_activa: { voiceId: process.env.VEU_MOBILITAT_ACTIVA || "SAz9YHcvj6GT2YYXdXww", nom: "River" },
  entitats: { voiceId: process.env.VEU_ENTITATS || "EXAVITQu4vr4xnSDxMaL", nom: "Sarah" },
};

/**
 * Veus "premade" d'ElevenLabs: són les úniques que el pla gratuït pot fer servir
 * per API. Parlen català amb eleven_v3, amb una mica d'accent. S'usen
 * automàticament quan la veu catalana retorna 402 (cal pla de pagament).
 */
const VEUS_GRATUITES: Record<ProfileId, { voiceId: string; nom: string }> = {
  gent_gran: { voiceId: "XrExE9yKIg1WjnnlVkGX", nom: "Matilda" },
  joves: { voiceId: "bIHbv24MWmeRgasZH58o", nom: "Will" },
  comerciants: { voiceId: "iP95p4xoKVk53GoZ742B", nom: "Chris" },
  dones: { voiceId: "cgSgspJ2msm6clMCkdW9", nom: "Jessica" },
  families: { voiceId: "hpp4J3VqNfWAUOO0d1Us", nom: "Bella" },
  mobilitat_reduida: { voiceId: "cjVigY5qzO86Huf0OWal", nom: "Eric" },
  veinat: { voiceId: "nPczCjzI2devNBz1zQrb", nom: "Brian" },
  nouvinguts: { voiceId: "onwK4e9ZLuTAKqWW03F9", nom: "Daniel" },
  sense_llar: { voiceId: "N2lVS1w4EtoT3dr4eOWO", nom: "Callum" },
  adolescents: { voiceId: "FGY2WhTYpPnrIDTdsKH5", nom: "Laura" },
  mobilitat_activa: { voiceId: "SAz9YHcvj6GT2YYXdXww", nom: "River" },
  entitats: { voiceId: "EXAVITQu4vr4xnSDxMaL", nom: "Sarah" },
};

/** eleven_v3 és el model més expressiu i el que cobreix més idiomes (català inclòs). */
const MODEL_VEU = process.env.ELEVENLABS_MODEL || "eleven_v3";
const DIR_AUDIO = join(CACHE_DIR, "audio");
let avisat402 = false;

/**
 * Cua: el pla d'ElevenLabs limita les peticions simultànies (2 al pla gratuït/estudiant).
 * Amb 12 col·lectius l'app en demana 12 de cop, així que les passem de N en N.
 */
const MAX_SIMULTANIES = Math.max(1, Number(process.env.ELEVENLABS_CONCURRENCIA) || 2);
let actives = 0;
const espera: (() => void)[] = [];
async function enCua<T>(feina: () => Promise<T>): Promise<T> {
  if (actives >= MAX_SIMULTANIES) await new Promise<void>((r) => espera.push(r));
  actives++;
  try {
    return await feina();
  } finally {
    actives--;
    espera.shift()?.();
  }
}
const dorm = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

  const clauApi = process.env.ELEVENLABS_API_KEY;
  const tts = (voiceId: string) =>
    enCua(async () => {
      // Si encara topem amb el límit (429), esperem i ho tornem a provar.
      for (let intent = 0; ; intent++) {
        const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
          method: "POST",
          headers: { "xi-api-key": clauApi, "content-type": "application/json" },
          body: JSON.stringify({ text, model_id: MODEL_VEU }),
        });
        if (r.status !== 429 || intent >= 3) return r;
        await dorm(800 * (intent + 1));
      }
    });

  let r = await tts(veu.voiceId);
  if (r.status === 402) {
    // Pla gratuït: les veus de la biblioteca no es poden fer servir per API.
    const alt = VEUS_GRATUITES[perfilId];
    if (!avisat402) {
      console.warn(`[veus] El pla d'ElevenLabs no permet veus de la biblioteca per API: faig servir veus premade (${alt.nom}...).`);
      avisat402 = true;
    }
    r = await tts(alt.voiceId);
  }
  if (!r.ok) {
    const detall = await r.text().catch(() => "");
    throw new ErrorIA(`ElevenLabs ${r.status} amb la veu de ${perfilId}: ${detall.slice(0, 300)}`);
  }
  const audio = Buffer.from(await r.arrayBuffer());
  await mkdir(DIR_AUDIO, { recursive: true });
  await writeFile(fitxer, audio);
  return { audio, font: "ia" };
}

/**
 * Veu → text amb ElevenLabs Speech-to-Text (Scribe): la ciutadania pot dictar la proposta
 * o la queixa en lloc d'escriure-la. L'àudio no es desa enlloc.
 */
export async function transcriu(audio: ArrayBuffer, tipus: string): Promise<string> {
  const clauApi = process.env.ELEVENLABS_API_KEY;
  if (!clauApi) throw new ErrorIA("Falta la clau d'ElevenLabs: posa ELEVENLABS_API_KEY al fitxer .env i reinicia el servidor");
  const model = process.env.ELEVENLABS_STT_MODEL || "scribe_v2";
  const envia = (model_id: string) => {
    const form = new FormData();
    form.append("model_id", model_id);
    form.append("language_code", "cat");
    form.append("tag_audio_events", "false");
    form.append("file", new Blob([audio], { type: tipus || "audio/webm" }), "dictat.webm");
    return enCua(() =>
      fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": clauApi }, body: form }),
    );
  };
  let r = await envia(model);
  if (!r.ok && model !== "scribe_v1") r = await envia("scribe_v1");
  if (r.status === 401) {
    throw new ErrorIA("La clau d'ElevenLabs no té el permís de Speech to Text. Activa'l a elevenlabs.io → Developers → API Keys.");
  }
  if (!r.ok) throw new ErrorIA(`ElevenLabs STT ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
  const d = (await r.json()) as { text?: string };
  return (d.text ?? "").trim();
}

/** Narradora de l'app: llegeix en veu alta les propostes (accessibilitat). */
const VEU_NARRADORA = process.env.VEU_NARRADORA || "Xb7hH8MSUJpSbSDYk0k2";

export async function llegeix(text: string): Promise<{ audio: Buffer; font: "ia" | "cache" }> {
  const clau = createHash("sha256").update(`narradora\n${VEU_NARRADORA}\n${MODEL_VEU}\n${text}`).digest("hex").slice(0, 16);
  const fitxer = join(DIR_AUDIO, `narradora-${clau}.mp3`);
  try {
    return { audio: await readFile(fitxer), font: "cache" };
  } catch {
    // no hi és
  }
  const clauApi = process.env.ELEVENLABS_API_KEY;
  if (process.env.DEMO_OFFLINE === "1") throw new ErrorIA("Mode offline i no hi ha àudio desat");
  if (!clauApi) throw new ErrorIA("Falta la clau d'ElevenLabs: posa ELEVENLABS_API_KEY al fitxer .env i reinicia el servidor");
  const r = await enCua(() =>
    fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VEU_NARRADORA}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": clauApi, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: MODEL_VEU }),
    }),
  );
  if (!r.ok) throw new ErrorIA(`ElevenLabs ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
  const audio = Buffer.from(await r.arrayBuffer());
  await mkdir(DIR_AUDIO, { recursive: true });
  await writeFile(fitxer, audio);
  return { audio, font: "ia" };
}
