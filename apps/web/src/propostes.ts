import {
  FRANGES,
  INDICADORS,
  ZONES,
  ZONES_DATA,
  queixesBase,
  type EstatCiutat,
  type IndicatorId,
  type Proposta,
  type Queixa,
  type ZoneId,
} from "@mangala/engine";

/** Proposta de la Lleida real (la ciutadania la vota; l'Ajuntament la valida o la rebutja). */
export interface PropostaPendent {
  id: string;
  proposta: Proposta;
  origen: "ciutadania" | "ia" | "paeria";
  perque?: string;
  estat: "pendent" | "validada" | "rebutjada";
  /** Moment de la validació: les validades s'apliquen en aquest ordre. */
  validadaEn?: number;
  /** Vots de la resta de la ciutadania (simulats en el prototip). */
  vots?: { favor: number; contra: number };
}

/** Proposta d'una partida del joc: viu només a la partida. */
export interface PropostaJoc {
  id: string;
  proposta: Proposta;
  activa: boolean;
}

export type Vot = "favor" | "contra";

export const ORIGEN: Record<PropostaPendent["origen"], string> = {
  ciutadania: "🙋 Ciutadania",
  ia: "✨ Recomanació IA",
  paeria: "🏛️ Paeria",
};

/** Vots totals: els de la resta de la ciutadania més el teu. */
export function votsTotals(p: PropostaPendent, vot?: Vot) {
  const v = p.vots ?? { favor: 0, contra: 0 };
  return { favor: v.favor + (vot === "favor" ? 1 : 0), contra: v.contra + (vot === "contra" ? 1 : 0) };
}

/** On és: "Tota la ciutat", "📍 Plaça..." o el barri. */
export function onEs(p: Proposta): string {
  if (p.abast === "ciutat") return "🏙️ Tota la ciutat";
  return ZONES_DATA[p.zonaId].nom;
}

/** Queixes agregades: "10+ persones de Universitat s'han queixat del soroll". Mai per sota de 10. */
export function grupsQueixes(estat: EstatCiutat, queixes: Queixa[]) {
  const out: { zonaId: ZoneId; tema: IndicatorId; total: number }[] = [];
  for (const zonaId of ZONES) {
    for (const tema of INDICADORS) {
      let total = 0;
      for (const f of FRANGES) total += queixesBase(estat, zonaId, f, tema);
      total += queixes.filter((q) => q.estat === "comptada" && q.zonaId === zonaId && q.tema === tema).length;
      if (total >= 10) out.push({ zonaId, tema, total });
    }
  }
  return out.sort((a, b) => b.total - a.total);
}

export const arrodoneix = (n: number) => `${Math.floor(n / 10) * 10}+`;
