import type { Franja, InformeSimulacio, ProfileId, ZoneId } from "@mangala/engine";

export type Font = "ia" | "cache";

export interface Interpretacio {
  dins_competencia: boolean;
  motiu_si_no: string | null;
  titol: string;
  zonaId: ZoneId;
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

export const api = {
  interpreta: (text: string, zonaId?: ZoneId) => post<Interpretacio>("/api/interpreta", { text, zonaId }),
  veus: (informe: InformeSimulacio) => post<{ reaccions: Reaccio[]; font: Font }>("/api/veus", informe),
  media: (informe: InformeSimulacio) => post<Mediacio>("/api/media", informe),
};
