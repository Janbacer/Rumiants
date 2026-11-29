import { INDICADOR_DEFS } from "./data/perfils";
import {
  INDICADORS,
  type EstatCiutat,
  type Franja,
  type FranjaProposta,
  type IndicatorId,
  type ProfileId,
  type ZoneId,
} from "./types";

/**
 * Participació i transparència: "transparència en les conclusions, privacitat en les persones".
 *
 * - Una persona, una veu: cada persona compta una sola vegada per barri, franja i tema.
 * - Ningú mou un barri tot sol: una queixa mou l'indicador només PES_QUEIXA punts.
 * - Onades: moltes queixes iguals en poc temps queden en revisió i no compten fins que la
 *   Paeria les valida.
 * - Mínim de respostes: per sota de MIN_RESPOSTES, a la ciutadania es mostra "dades insuficients".
 */
export const MIN_RESPOSTES = 10;
export const PES_QUEIXA = 1;
export const ONADA_LLINDAR = 5;
export const ONADA_FINESTRA_MS = 10 * 60 * 1000;

export type EstatQueixa = "comptada" | "repetida" | "en_revisio" | "descartada";

export interface Queixa {
  id: string;
  /** Identificador anònim de qui l'ha feta (mai el nom ni el DNI). */
  autor: string;
  zonaId: ZoneId;
  /** "sempre": el problema hi és de dia i de nit (mig punt a cada franja). */
  franja: FranjaProposta;
  tema: IndicatorId;
  /** Pes de la queixa (1 al barri on vius; menys fora). Per defecte, 1. */
  pes?: number;
  perfilId?: ProfileId;
  /** Text ja moderat. Només el veu la Paeria. */
  text: string;
  moment: number;
  estat: EstatQueixa;
}

/**
 * Respostes que tindríem de cada col·lectiu en un barri. En el prototip són
 * simulades a partir de la presència (sense dades reals encara).
 */
export function respostesSimulades(estat: EstatCiutat, zonaId: ZoneId, franja: Franja, perfilId: ProfileId): number {
  return Math.round(estat.zones[zonaId].presencia[franja][perfilId] * 40);
}

export const dadesSuficients = (respostes: number) => respostes >= MIN_RESPOSTES;

/** Quan pitjor està un indicador, més queixes de base hi ha (simulades) sobre aquell tema. */
export function queixesBase(estat: EstatCiutat, zonaId: ZoneId, franja: Franja, tema: IndicatorId): number {
  const v = estat.zones[zonaId].indicadors[franja][tema];
  const dolent = INDICADOR_DEFS[tema]?.invers ? v : 100 - v;
  return Math.max(0, Math.round((dolent - 45) * 0.8));
}

/** Efecte d'una queixa comptada: empeny l'indicador una mica cap a "pitjor" (és percepció veïnal). */
function aplicaQueixa(estat: EstatCiutat, q: Pick<Queixa, "zonaId" | "franja" | "tema" | "pes">): EstatCiutat {
  const nou = structuredClone(estat);
  const franges: Franja[] = q.franja === "sempre" ? ["dia", "nit"] : [q.franja];
  const signe = INDICADOR_DEFS[q.tema]?.invers ? 1 : -1;
  for (const f of franges) {
    const ind = nou.zones[q.zonaId].indicadors[f];
    ind[q.tema] = Math.max(0, Math.min(100, ind[q.tema] + (signe * PES_QUEIXA * (q.pes ?? 1)) / franges.length));
  }
  return nou;
}

/**
 * Registra una queixa ja moderada i decideix si compta:
 * 1. Si aquesta persona ja s'ha queixat del mateix (barri, franja, tema) → "repetida", no compta.
 * 2. Si n'hi ha moltes d'iguals en poc temps → "en_revisio", no compta fins que es validi.
 * 3. Si no → "comptada" i mou l'indicador PES_QUEIXA punts.
 */
export function registraQueixa(
  estat: EstatCiutat,
  queixes: readonly Queixa[],
  nova: Omit<Queixa, "estat">,
): { estat: EstatCiutat; queixa: Queixa } {
  const mateixTema = (q: Queixa) => q.zonaId === nova.zonaId && q.franja === nova.franja && q.tema === nova.tema;
  if (queixes.some((q) => mateixTema(q) && q.autor === nova.autor && q.estat !== "descartada")) {
    return { estat, queixa: { ...nova, estat: "repetida" } };
  }
  const recents = queixes.filter((q) => mateixTema(q) && nova.moment - q.moment < ONADA_FINESTRA_MS).length;
  if (recents + 1 >= ONADA_LLINDAR) {
    return { estat, queixa: { ...nova, estat: "en_revisio" } };
  }
  return { estat: aplicaQueixa(estat, nova), queixa: { ...nova, estat: "comptada" } };
}

/** La Paeria revisa una queixa d'una onada: si la valida, compta; si no, es descarta. */
export function resolRevisio(estat: EstatCiutat, q: Queixa, valida: boolean): { estat: EstatCiutat; queixa: Queixa } {
  if (q.estat !== "en_revisio") return { estat, queixa: q };
  return valida
    ? { estat: aplicaQueixa(estat, q), queixa: { ...q, estat: "comptada" } }
    : { estat, queixa: { ...q, estat: "descartada" } };
}

/** Resum de queixes d'un barri i franja per tema (base simulada + queixes comptades). */
export function resumQueixes(
  estat: EstatCiutat,
  queixes: readonly Queixa[],
  zonaId: ZoneId,
  franja: Franja,
): { tema: IndicatorId; total: number }[] {
  return INDICADORS.map((tema) => ({
    tema,
    total:
      queixesBase(estat, zonaId, franja, tema) +
      queixes.filter((q) => q.estat === "comptada" && q.zonaId === zonaId && (q.franja === franja || q.franja === "sempre") && q.tema === tema)
        .length,
  }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);
}
