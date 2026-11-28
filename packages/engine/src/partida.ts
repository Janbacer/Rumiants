import { LLOCS } from "./data/zones";
import { SITUACIONS } from "./data/situacions";
import { diagnosiZona, equitat, satisfaccioCiutat } from "./simulate";
import {
  FRANGES,
  PERFILS,
  ZONES,
  type EstatCiutat,
  type Franja,
  type IndicatorId,
  type Lloc,
  type ProfileId,
  type ZoneId,
} from "./types";

/** Pressupost de tot el mandat (k€). No es pot arreglar tot: cal triar. */
export const PRESSUPOST_MANDAT = 400;
/** Nombre de decisions (torns) d'un mandat. */
export const TORNS_MANDAT = 6;
/** Per sota d'aquesta satisfacció, un col·lectiu present genera una alerta. */
export const LLINDAR_MALESTAR = 40;
/** Per sobre d'aquest conflicte entre col·lectius, el barri genera una alerta. */
export const LLINDAR_CONFLICTE = 35;
/** Un perfil compta com a present si fa servir prou el barri en aquella franja. */
const PRESENCIA_MINIMA = 0.4;

export interface Alerta {
  /** Identificador estable: barri + franja. */
  id: string;
  zonaId: ZoneId;
  franja: Franja;
  tipus: "malestar" | "conflicte";
  /** Col·lectiu present més afectat. */
  perfilId: ProfileId;
  satisfaccio: number;
  preocupacio?: IndicatorId;
  conflicte: number;
  gravetat: number;
  lloc?: Lloc;
  /** Si hi ha un cas preparat per a aquest barri i franja (funciona sense IA). */
  situacioId?: string;
}

const idAlerta = (z: ZoneId, f: Franja) => `${z}:${f}`;

/**
 * Detecta on cal mirar: barris i franges on un col·lectiu present està malament
 * o on hi ha molt conflicte entre col·lectius. És un diagnòstic, no una recomanació.
 */
export function detectaAlertes(estat: EstatCiutat): Alerta[] {
  const out: Alerta[] = [];
  for (const zonaId of ZONES) {
    for (const franja of FRANGES) {
      const d = diagnosiZona(estat, zonaId, franja);
      const pitjor = d.perfils.find((p) => p.presencia >= PRESENCIA_MINIMA);
      if (!pitjor) continue;
      const malestar = pitjor.satisfaccio < LLINDAR_MALESTAR;
      const conflicte = d.conflicte >= LLINDAR_CONFLICTE;
      if (!malestar && !conflicte) continue;
      const lloc = Object.values(LLOCS).find((l) => l.zonaId === zonaId);
      out.push({
        id: idAlerta(zonaId, franja),
        zonaId,
        franja,
        tipus: conflicte ? "conflicte" : "malestar",
        perfilId: pitjor.perfilId,
        satisfaccio: pitjor.satisfaccio,
        preocupacio: pitjor.preocupacions[0],
        conflicte: d.conflicte,
        gravetat: Math.round((LLINDAR_MALESTAR + 5 - pitjor.satisfaccio + Math.max(0, d.conflicte - 30) * 0.5) * 10) / 10,
        lloc: lloc ? { nom: lloc.nom, coordenades: lloc.coordenades } : undefined,
        situacioId: SITUACIONS.find((s) => s.zonaId === zonaId && s.franja === franja)?.id,
      });
    }
  }
  return out.sort((a, b) => b.gravetat - a.gravetat);
}

/**
 * Alertes de la partida: primer els casos preparats que encara no s'han resolt
 * (fan que la demo sigui sempre igual), després les que detecta el motor.
 */
export function alertesPartida(estat: EstatCiutat, resoltes: readonly string[], max = 6): Alerta[] {
  const detectades = detectaAlertes(estat);
  const preparades: Alerta[] = SITUACIONS.filter((s) => !resoltes.includes(idAlerta(s.zonaId, s.franja))).map((s) => {
    const ja = detectades.find((a) => a.id === idAlerta(s.zonaId, s.franja));
    if (ja) return { ...ja, lloc: s.lloc, situacioId: s.id };
    const d = diagnosiZona(estat, s.zonaId, s.franja);
    const pitjor = d.perfils.find((p) => p.presencia >= PRESENCIA_MINIMA) ?? d.perfils[0]!;
    return {
      id: idAlerta(s.zonaId, s.franja),
      zonaId: s.zonaId,
      franja: s.franja,
      tipus: d.conflicte >= LLINDAR_CONFLICTE ? "conflicte" : "malestar",
      perfilId: pitjor.perfilId,
      satisfaccio: pitjor.satisfaccio,
      preocupacio: pitjor.preocupacions[0],
      conflicte: d.conflicte,
      gravetat: 0,
      lloc: s.lloc,
      situacioId: s.id,
    };
  });
  const idsPreparades = new Set(preparades.map((a) => a.id));
  // Varietat: entre les detectades, com a màxim una per tipus de problema (mateix col·lectiu i
  // mateixa preocupació), perquè el joc no parli sempre del mateix. Ens quedem la més greu
  // (ja venen ordenades). No es compara amb els casos preparats: una alerta greu sempre surt.
  const vist = new Set<string>();
  const resta = detectades.filter((a) => {
    if (idsPreparades.has(a.id) || resoltes.includes(a.id)) return false;
    const tipus = `${a.perfilId}:${a.preocupacio}`;
    if (vist.has(tipus)) return false;
    vist.add(tipus);
    return true;
  });
  return [...preparades, ...resta].slice(0, max);
}

export interface BalancPerfil {
  perfilId: ProfileId;
  abans: number;
  despres: number;
  delta: number;
}

export interface BalancMandat {
  perfils: BalancPerfil[];
  equitatAbans: number;
  equitatDespres: number;
  pressupostGastat: number;
  /** Col·lectiu que més ha guanyat i el que més ha perdut (o menys ha guanyat). */
  mesAjudat: ProfileId;
  mesOblidat: ProfileId;
}

/** Balanç del mandat: no és una nota, és a qui has ajudat i a qui has deixat enrere. */
export function balancMandat(inicial: EstatCiutat, final: EstatCiutat): BalancMandat {
  const perfils = PERFILS.map((p) => {
    const abans = satisfaccioCiutat(inicial, p);
    const despres = satisfaccioCiutat(final, p);
    return {
      perfilId: p,
      abans: Math.round(abans * 10) / 10,
      despres: Math.round(despres * 10) / 10,
      delta: Math.round((despres - abans) * 10) / 10,
    };
  }).sort((a, b) => b.delta - a.delta);
  return {
    perfils,
    equitatAbans: equitat(inicial),
    equitatDespres: equitat(final),
    pressupostGastat: Math.round(final.pressupostGastat),
    mesAjudat: perfils[0]!.perfilId,
    mesOblidat: perfils[perfils.length - 1]!.perfilId,
  };
}
