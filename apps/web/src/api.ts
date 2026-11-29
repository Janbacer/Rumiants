import type { Alerta, EstatCiutat, Franja, IndicatorId, InformeSimulacio, ProfileId, Proposta, ZoneId } from "@mangala/engine";

export type Font = "ia" | "cache";

export interface Moderacio {
  acceptable: boolean;
  motiu: string | null;
  suggeriment: string | null;
}

export interface RespostaQueixa {
  moderacio: Moderacio;
  tema: IndicatorId | null;
  zonaId: ZoneId | null;
  franja: Franja | null;
  textNet: string | null;
  font: Font;
}

export interface Recomanacio {
  titol: string;
  zonaId: ZoneId;
  franja: Franja;
  perque: string;
  accions: { accioId: string; intensitat: number }[];
}

export interface Interpretacio {
  moderacio: Moderacio;
  dins_competencia: boolean;
  motiu_si_no: string | null;
  titol: string;
  zonaId: ZoneId;
  llocId: string | null;
  llocNom: string | null;
  franja: Franja;
  accions: { accioId: string; intensitat: number; justificacio: string }[];
  suposits: string[];
  font: Font;
}

export interface Reaccio {
  perfilId: ProfileId;
  frase: string;
  emocio: "entusiasme" | "satisfaccio" | "ambivalencia" | "preocupacio" | "rebuig";
  que_canviaria: string;
}

export interface Mediacio {
  diagnosi: string;
  alternatives: {
    titol: string;
    explicacio: string;
    canvis: { tipus: "afegir" | "treure" | "ajustar"; accioId: string; intensitat: number | null }[];
  }[];
  font: Font;
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error ?? `Error ${r.status}`);
  return data as T;
}

export interface SituacioIA {
  titol: string;
  context: string;
  opcions: { titol: string; perque: string; accions: { accioId: string; intensitat: number }[] }[];
  font: Font;
}

const audios = new Map<string, Promise<string>>();

/** Àudio MP3 d'una frase. Es memoritza per no gastar crèdits dues vegades. */
function veu(perfilId: ProfileId, text: string): Promise<string> {
  const clau = `${perfilId}|${text}`;
  let p = audios.get(clau);
  if (!p) {
    p = fetch("/api/veu", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ perfilId, text }),
    }).then(async (r) => {
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `Error ${r.status}`);
      return URL.createObjectURL(await r.blob());
    });
    p.catch(() => audios.delete(clau));
    audios.set(clau, p);
  }
  return p;
}

export const api = {
  veu,
  interpreta: (text: string, zonaId?: ZoneId) => post<Interpretacio>("/api/interpreta", { text, zonaId }),
  veus: (informe: InformeSimulacio) => post<{ reaccions: Reaccio[]; font: Font }>("/api/veus", informe),
  media: (informe: InformeSimulacio) => post<Mediacio>("/api/media", informe),
  situacio: (estat: EstatCiutat, alerta: Alerta) => post<SituacioIA>("/api/situacio", { estat, alerta }),
  queixa: (text: string, zonaId?: ZoneId, franja?: Franja) => post<RespostaQueixa>("/api/queixa", { text, zonaId, franja }),
  /** ElevenLabs: la narradora llegeix un text (torna una URL d'àudio). */
  llegeix: async (text: string) => {
    const r = await fetch("/api/llegeix", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
    if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? `Error ${r.status}`);
    return URL.createObjectURL(await r.blob());
  },
  /** ElevenLabs Scribe: àudio dictat → text. */
  transcriu: async (audio: Blob) => {
    const r = await fetch("/api/transcriu", { method: "POST", headers: { "content-type": audio.type || "audio/webm" }, body: audio });
    const d = (await r.json().catch(() => ({}))) as { text?: string; error?: string };
    if (!r.ok) throw new Error(d.error ?? `Error ${r.status}`);
    return d.text ?? "";
  },
  /** Verificació anònima: torna una empremta, mai el número. */
  entra: (
    cos: { metode: "sms"; telefon: string; codi?: string } | { metode: "idcat" } | { metode: "auth0"; token: string },
  ) =>
    post<{ enviat?: boolean; codiDemo?: string; verificat?: boolean; id?: string }>("/api/entra", cos),
  similar: (
    nova: { titol: string; text: string; zonaId: ZoneId; abast?: string; accions: string[] },
    existents: { id: string; titol: string; zonaId: ZoneId; abast?: string; accions: string[] }[],
  ) => post<{ similar: boolean; id: string | null; motiu: string | null }>("/api/similar", { nova, existents }),
  /** Mediadora com a agent (Mastra): prova versions amb el motor i torna la de més acord. */
  acord: (estat: EstatCiutat, proposta: Proposta) =>
    post<{ proposta: Proposta; perque: string; consensAbans: number; consensDespres: number; proves: number }>(
      "/api/acord",
      { estat, proposta },
    ),
  recomana: (estat: EstatCiutat, focus?: { zonaId: ZoneId; tema: string; n: number }) =>
    post<{ recomanacions: Recomanacio[]; font: Font }>("/api/recomana", { estat, focus }),
};
