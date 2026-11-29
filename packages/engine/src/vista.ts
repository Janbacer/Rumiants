import { INDICADOR_DEFS } from "./data/perfils";
import { equitat, presenciaProposta, satisfaccioCiutat, satisfaccioZona, sensibilitat, simula } from "./simulate";
import {
  INDICADORS,
  PERFILS,
  ZONES,
  type EstatCiutat,
  type IndicatorId,
  type ProfileId,
  type Proposta,
  type ZoneId,
} from "./types";

/**
 * Vista general (sense dia/nit): el que es mostra al mapa i als panells.
 * Cada perfil es pondera per quan fa servir el barri (de dia o de nit).
 * El motor continua calculant per franja per dins (un concert de nit no és un de dia).
 */
const round1 = (v: number) => Math.round(v * 10) / 10;
const PRESENT = 0.3;

export interface PerfilGeneral {
  perfilId: ProfileId;
  satisfaccio: number;
  /** Presència mitjana al barri (0–1). */
  presencia: number;
  /** Temes que més li resten, del pitjor al menys dolent. */
  preocupacions: IndicatorId[];
}

export interface ConflictePrincipal {
  /** Col·lectiu més satisfet i el menys satisfet del barri. */
  alt: ProfileId;
  baix: ProfileId;
  /** Tema que més pesa en el malestar del col·lectiu menys satisfet. */
  tema?: IndicatorId;
}

export interface DiagnosiGeneral {
  zonaId: ZoneId;
  satisfaccio: number;
  conflicte: number;
  perfils: PerfilGeneral[];
  conflictePrincipal?: ConflictePrincipal;
}

export function diagnosiGeneral(estat: EstatCiutat, zonaId: ZoneId): DiagnosiGeneral {
  const z = estat.zones[zonaId];
  const perfils = PERFILS.map((p): PerfilGeneral => {
    const wd = z.presencia.dia[p];
    const wn = z.presencia.nit[p];
    const w = wd + wn || 2;
    const kd = wd + wn ? wd : 1;
    const kn = wd + wn ? wn : 1;
    const sat = (satisfaccioZona(estat, p, zonaId, "dia") * kd + satisfaccioZona(estat, p, zonaId, "nit") * kn) / w;
    const sd = sensibilitat(p, "dia");
    const sn = sensibilitat(p, "nit");
    const preocupacions = INDICADORS.map((i) => ({
      i,
      v: (sd[i] * (z.indicadors.dia[i] - 50) * kd + sn[i] * (z.indicadors.nit[i] - 50) * kn) / w,
    }))
      .filter((x) => x.v < -2)
      .sort((a, b) => a.v - b.v)
      .map((x) => x.i);
    return { perfilId: p, satisfaccio: round1(sat), presencia: (wd + wn) / 2, preocupacions };
  }).sort((a, b) => a.satisfaccio - b.satisfaccio);

  const pes = perfils.reduce((a, p) => a + p.presencia, 0) || 1;
  const presents = perfils.filter((p) => p.presencia >= PRESENT);
  const conflicte = presents.length >= 2 ? presents[presents.length - 1]!.satisfaccio - presents[0]!.satisfaccio : 0;
  const baix = presents[0];
  const alt = presents[presents.length - 1];
  return {
    zonaId,
    satisfaccio: round1(perfils.reduce((a, p) => a + p.satisfaccio * p.presencia, 0) / pes),
    conflicte: round1(conflicte),
    perfils,
    conflictePrincipal:
      baix && alt && conflicte >= 15 ? { alt: alt.perfilId, baix: baix.perfilId, tema: baix.preocupacions[0] } : undefined,
  };
}

/** Com està cada tema ("sector") a tota la ciutat, de 0 (malament) a 100 (bé). */
export function temesCiutat(estat: EstatCiutat): { tema: IndicatorId; valor: number }[] {
  return INDICADORS.map((tema) => {
    let suma = 0;
    let n = 0;
    for (const z of ZONES) {
      for (const f of ["dia", "nit"] as const) {
        const v = estat.zones[z].indicadors[f][tema];
        suma += INDICADOR_DEFS[tema]?.invers ? 100 - v : v;
        n++;
      }
    }
    return { tema, valor: round1(suma / n) };
  }).sort((a, b) => a.valor - b.valor);
}

/** Com està cada tema en un barri, de 0 (malament) a 100 (bé). */
export function temesBarri(estat: EstatCiutat, zonaId: ZoneId): { tema: IndicatorId; valor: number }[] {
  const z = estat.zones[zonaId];
  return INDICADORS.map((tema) => {
    const v = (z.indicadors.dia[tema] + z.indicadors.nit[tema]) / 2;
    return { tema, valor: round1(INDICADOR_DEFS[tema]?.invers ? 100 - v : v) };
  }).sort((a, b) => a.valor - b.valor);
}

/** Satisfacció de cada col·lectiu a tota la ciutat. */
export function collectiusCiutat(estat: EstatCiutat): { perfilId: ProfileId; satisfaccio: number }[] {
  return PERFILS.map((p) => ({ perfilId: p, satisfaccio: round1(satisfaccioCiutat(estat, p)) })).sort(
    (a, b) => a.satisfaccio - b.satisfaccio,
  );
}

/**
 * Nota de convivència de la ciutat (0–100) per al joc: barreja la satisfacció mitjana (60%)
 * i l'equitat entre col·lectius (40%). Ajudar només uns quants no puntua tant.
 */
export function notaCiutat(estat: EstatCiutat): number {
  const sats = PERFILS.map((p) => satisfaccioCiutat(estat, p));
  const mitjana = sats.reduce((a, b) => a + b, 0) / sats.length;
  return round1(0.6 * mitjana + 0.4 * equitat(estat));
}

/** Aplica una proposta. Si té abast "ciutat", s'aplica a cada barri. */
export function aplicaProposta(estat: EstatCiutat, p: Proposta): EstatCiutat {
  if (p.abast !== "ciutat") return simula(estat, p).estat;
  return ZONES.reduce((e, zonaId) => simula(e, { ...p, zonaId, lloc: undefined }).estat, estat);
}

/** Aplica una llista de propostes en ordre (el joc: les que el jugador té activades). */
export function aplicaPropostes(estat: EstatCiutat, propostes: readonly Proposta[]): EstatCiutat {
  return propostes.reduce((e, p) => aplicaProposta(e, p), estat);
}

/**
 * Vots de la consulta ciutadana. En el prototip es donen per fets i es simulen a partir
 * dels col·lectius del barri: qui accepta la proposta segons el motor, pel seu pes.
 */
export function votsSimulats(estat: EstatCiutat, proposta: Proposta): { favor: number; contra: number } {
  const zones = proposta.abast === "ciutat" ? ZONES : [proposta.zonaId];
  let favor = 0;
  let contra = 0;
  for (const zonaId of zones) {
    const { informe } = simula(estat, { ...proposta, zonaId });
    const pres = presenciaProposta(estat, { ...proposta, zonaId });
    for (const i of informe.impactes) {
      const n = Math.round(pres[i.perfilId] * (proposta.abast === "ciutat" ? 8 : 30));
      if (i.accepta) favor += n;
      else contra += n;
    }
  }
  return { favor, contra };
}
