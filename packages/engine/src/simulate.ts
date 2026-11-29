import { ACCIONS_PER_ID } from "./data/accions";
import { PERFILS_DATA } from "./data/perfils";
import { ZONES_DATA } from "./data/zones";
import {
  FRANGES,
  INDICADORS,
  PERFILS,
  ZONES,
  type AccioAplicada,
  type Contribucio,
  type DeltaIndicadors,
  type DeltaPerfils,
  type EfectePendent,
  type EstatCiutat,
  type Franja,
  type ImpactePerfil,
  type IndicatorId,
  type Indicadors,
  type InformeSimulacio,
  type ProfileId,
  type Proposta,
  type ZoneId,
} from "./types";

/** Guany de la corba de satisfacció. Més alt = reaccions més extremes. */
const GUANY = 2;
/**
 * Aversió a la pèrdua (Kahneman i Tversky): una pèrdua es percep amb més
 * intensitat que un guany equivalent. S'aplica a la reacció a una proposta,
 * no a l'estat objectiu de la ciutat.
 */
export const AVERSIO_PERDUA = 2;
/** Un perfil accepta una proposta si la pèrdua que percep no supera aquests punts. */
export const PERDUA_TOLERADA = 3;
export const INTENSITAT_MIN = 0.5;
export const INTENSITAT_MAX = 1.5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

export function estatInicial(): EstatCiutat {
  const zones = structuredClone(ZONES_DATA);
  const modificadors = Object.fromEntries(
    ZONES.map((z) => [z, { dia: {}, nit: {} }]),
  ) as EstatCiutat["modificadors"];
  return { torn: 0, zones, modificadors, pendents: [], pressupostGastat: 0 };
}

/**
 * Satisfacció d'un perfil en una zona i franja (0–100).
 *
 * x = Σ sensibilitat_i · (indicador_i − 50) / Σ|sensibilitat| + modificador directe
 * satisfacció = 50 + 50 · tanh(GUANY · x / 50)
 *
 * La tanh evita talls bruscos a 0 i 100 i fa que els canvis siguin més
 * notables a prop de la neutralitat que als extrems.
 */
export function satisfaccio(
  perfilId: ProfileId,
  indicadors: Indicadors,
  modificador = 0,
  franja: Franja = "dia",
): number {
  return corba(puntuacioCrua(perfilId, indicadors, modificador, franja));
}

/**
 * El que importa a cada perfil pot canviar de nit: a les 2 de la matinada
 * la Rosa vol dormir, no vida al carrer. `sensibilitatNit` sobreescriu els valors de dia.
 */
export function sensibilitat(perfilId: ProfileId, franja: Franja): Indicadors {
  const p = PERFILS_DATA[perfilId];
  return franja === "nit" ? { ...p.sensibilitat, ...p.sensibilitatNit } : p.sensibilitat;
}

const corba = (x: number) => 50 + 50 * Math.tanh((GUANY * x) / 50);

function puntuacioCrua(perfilId: ProfileId, ind: Indicadors, modificador: number, franja: Franja): number {
  const s = sensibilitat(perfilId, franja);
  let num = 0;
  let den = 0;
  for (const i of INDICADORS) {
    num += s[i] * (ind[i] - 50);
    den += Math.abs(s[i]);
  }
  return num / den + modificador;
}

export function satisfaccioZona(estat: EstatCiutat, perfilId: ProfileId, zonaId: ZoneId, franja: Franja) {
  return satisfaccio(
    perfilId,
    estat.zones[zonaId].indicadors[franja],
    estat.modificadors[zonaId][franja][perfilId] ?? 0,
    franja,
  );
}

/** Satisfacció d'un perfil a tota la ciutat, ponderada per on i quan fa servir l'espai. */
export function satisfaccioCiutat(estat: EstatCiutat, perfilId: ProfileId): number {
  let num = 0;
  let den = 0;
  for (const z of ZONES) {
    for (const f of FRANGES) {
      const w = estat.zones[z].presencia[f][perfilId];
      num += w * satisfaccioZona(estat, perfilId, z, f);
      den += w;
    }
  }
  return den === 0 ? 50 : num / den;
}

/** 100 si tots els perfils estan igual de satisfets; baixa amb la distància entre el millor i el pitjor. */
export function equitat(estat: EstatCiutat): number {
  const vals = PERFILS.map((p) => satisfaccioCiutat(estat, p));
  return round1(100 - (Math.max(...vals) - Math.min(...vals)));
}

export function normalitzaIntensitat(v: number): number {
  return Number.isFinite(v) ? clamp(v, INTENSITAT_MIN, INTENSITAT_MAX) : 1;
}

function sumaDelta(a: DeltaIndicadors, b: DeltaIndicadors, factor = 1): DeltaIndicadors {
  const out: DeltaIndicadors = { ...a };
  for (const [k, v] of Object.entries(b) as [IndicatorId, number][]) {
    out[k] = (out[k] ?? 0) + v * factor;
  }
  return out;
}

function aplicaDelta(ind: Indicadors, delta: DeltaIndicadors): Indicadors {
  const out = { ...ind };
  for (const [k, v] of Object.entries(delta) as [IndicatorId, number][]) {
    out[k] = clamp(out[k] + v, 0, 100);
  }
  return out;
}

/**
 * Simula una proposta sobre l'estat actual. És una funció pura: no modifica
 * `estat`; retorna l'estat nou i un informe explicable.
 */
export function simula(
  estat: EstatCiutat,
  proposta: Proposta,
): { estat: EstatCiutat; informe: InformeSimulacio } {
  if (proposta.franja !== "sempre") return simulaFranja(estat, { ...proposta, franja: proposta.franja });
  // "Sempre": s'aplica de dia i després de nit; l'informe fa la mitjana de les dues franges.
  const d = simulaFranja(estat, { ...proposta, franja: "dia" });
  const n = simulaFranja(d.estat, { ...proposta, franja: "nit" });
  n.estat.pressupostGastat -= n.informe.cost; // el cost es paga una sola vegada
  const presencia = presenciaProposta(estat, proposta);
  const impactes: ImpactePerfil[] = d.informe.impactes.map((id) => {
    const inn = n.informe.impactes.find((x) => x.perfilId === id.perfilId)!;
    const fonts = new Map<Contribucio["font"], number>();
    for (const c of [...id.motius, ...inn.motius]) fonts.set(c.font, (fonts.get(c.font) ?? 0) + c.punts / 2);
    const delta = round1((id.delta + inn.delta) / 2);
    return {
      perfilId: id.perfilId,
      abans: round1((id.abans + inn.abans) / 2),
      despres: round1((id.despres + inn.despres) / 2),
      delta,
      ciutatAbans: id.ciutatAbans,
      ciutatDespres: inn.ciutatDespres,
      motius: [...fonts]
        .map(([font, punts]) => ({ font, punts: round1(punts) }))
        .filter((c) => Math.abs(c.punts) >= 0.1)
        .sort((a, b) => Math.abs(b.punts) - Math.abs(a.punts)),
      accepta: delta >= -PERDUA_TOLERADA,
    };
  });
  const deltaIndicadors: DeltaIndicadors = {};
  for (const i of INDICADORS) {
    const v = round1(((d.informe.deltaIndicadors[i] ?? 0) + (n.informe.deltaIndicadors[i] ?? 0)) / 2);
    if (Math.abs(v) > 0.05) deltaIndicadors[i] = v;
  }
  return {
    estat: n.estat,
    informe: {
      proposta: { ...n.informe.proposta, franja: "sempre" },
      impactes,
      deltaIndicadors,
      cost: d.informe.cost,
      consens: calculaConsens(impactes, presencia),
      equitatAbans: d.informe.equitatAbans,
      equitatDespres: n.informe.equitatDespres,
      efectesRetardats: [...d.informe.efectesRetardats, ...n.informe.efectesRetardats],
      avisos: [...new Set([...d.informe.avisos, ...n.informe.avisos])],
    },
  };
}

/** Presència dels col·lectius on i quan s'aplica la proposta ("sempre": mitjana de dia i nit). */
export function presenciaProposta(estat: EstatCiutat, proposta: Proposta): Record<ProfileId, number> {
  const pr = estat.zones[proposta.zonaId].presencia;
  if (proposta.franja !== "sempre") return pr[proposta.franja];
  return Object.fromEntries(PERFILS.map((p) => [p, (pr.dia[p] + pr.nit[p]) / 2])) as Record<ProfileId, number>;
}

function simulaFranja(
  estat: EstatCiutat,
  proposta: Proposta & { franja: Franja },
): { estat: EstatCiutat; informe: InformeSimulacio } {
  const avisos: string[] = [];
  const nou = structuredClone(estat);
  const { zonaId, franja } = proposta;
  const zona = nou.zones[zonaId];

  let delta: DeltaIndicadors = {};
  const deltaMods: DeltaPerfils = {};
  let cost = 0;
  const efectesRetardats: EfectePendent[] = [];
  const accionsNetes: AccioAplicada[] = [];

  for (const a of proposta.accions) {
    const def = ACCIONS_PER_ID[a.accioId];
    if (!def) {
      avisos.push(`Acció desconeguda ignorada: ${a.accioId}`);
      continue;
    }
    const k = normalitzaIntensitat(a.intensitat);
    if (k !== a.intensitat) avisos.push(`Intensitat de "${def.nom}" ajustada a ${k}`);
    accionsNetes.push({ accioId: a.accioId, intensitat: k });

    const ef = def.efectes[franja];
    if (ef) delta = sumaDelta(delta, ef, k);
    else avisos.push(`"${def.nom}" no té efecte de ${franja}`);

    for (const [p, v] of Object.entries(def.modificadorsPerfil?.[franja] ?? {}) as [ProfileId, number][]) {
      deltaMods[p] = (deltaMods[p] ?? 0) + v * k;
    }
    cost += def.cost * k;

    const desp = def.desplacament?.[franja];
    if (desp) {
      efectesRetardats.push({
        tornAplicacio: estat.torn + 1,
        zonaId: zona.zonaDesplacament,
        franja,
        delta: Object.fromEntries(Object.entries(desp).map(([i, v]) => [i, v * k])),
        origen: `${def.nom} a ${zona.nom}`,
      });
    }
  }

  const indAbans = estat.zones[zonaId].indicadors[franja];
  const indDespres = aplicaDelta(indAbans, delta);
  zona.indicadors[franja] = indDespres;
  const modsZona = nou.modificadors[zonaId][franja];
  for (const [p, v] of Object.entries(deltaMods) as [ProfileId, number][]) {
    modsZona[p] = (modsZona[p] ?? 0) + v;
  }
  nou.pendents.push(...efectesRetardats);
  nou.pressupostGastat += cost;

  // Delta real (després del clamp) per explicar bé els motius.
  const deltaReal = Object.fromEntries(
    INDICADORS.map((i) => [i, indDespres[i] - indAbans[i]]),
  ) as Indicadors;

  const impactes: ImpactePerfil[] = PERFILS.map((p) => {
    const xAbans = puntuacioCrua(
      p,
      estat.zones[zonaId].indicadors[franja],
      estat.modificadors[zonaId][franja][p] ?? 0,
      franja,
    );
    const fonts = contribucionsCrues(p, deltaReal, deltaMods[p] ?? 0, franja);
    const xPercebut = fonts.reduce((acc, c) => acc + (c.punts < 0 ? c.punts * AVERSIO_PERDUA : c.punts), 0);
    const abans = corba(xAbans);
    const despres = corba(xAbans + xPercebut);
    const d = despres - abans;
    const motius = explica(fonts, d);
    return {
      perfilId: p,
      abans: round1(abans),
      despres: round1(despres),
      delta: round1(d),
      ciutatAbans: round1(satisfaccioCiutat(estat, p)),
      ciutatDespres: round1(satisfaccioCiutat(nou, p)),
      motius,
      accepta: d >= -PERDUA_TOLERADA,
    };
  });

  const consens = calculaConsens(impactes, zona.presencia[franja]);

  return {
    estat: nou,
    informe: {
      proposta: { ...proposta, accions: accionsNetes },
      impactes,
      deltaIndicadors: Object.fromEntries(
        Object.entries(deltaReal).filter(([, v]) => Math.abs(v) > 0.05).map(([k, v]) => [k, round1(v)]),
      ),
      cost: round1(cost),
      consens,
      equitatAbans: equitat(estat),
      equitatDespres: equitat(nou),
      efectesRetardats,
      avisos,
    },
  };
}

/** Aportació de cada font (indicador o efecte directe) a la puntuació crua, abans de l'aversió a la pèrdua. */
function contribucionsCrues(p: ProfileId, deltaInd: Indicadors, deltaMod: number, franja: Franja): Contribucio[] {
  const s = sensibilitat(p, franja);
  const den = INDICADORS.reduce((acc, i) => acc + Math.abs(s[i]), 0);
  const crues: Contribucio[] = INDICADORS.map((i) => ({ font: i, punts: (s[i] * deltaInd[i]) / den }));
  if (deltaMod) crues.push({ font: "directe", punts: deltaMod });
  return crues;
}

/**
 * Reparteix el canvi de satisfacció percebut entre les fonts que l'han provocat,
 * amb les pèrdues ponderades per l'aversió a la pèrdua.
 */
function explica(fonts: Contribucio[], deltaSat: number): Contribucio[] {
  const crues = fonts.map((c) => ({ font: c.font, punts: c.punts < 0 ? c.punts * AVERSIO_PERDUA : c.punts }));
  const total = crues.reduce((acc, c) => acc + c.punts, 0);
  const escala = Math.abs(total) < 1e-9 ? 0 : deltaSat / total;
  return crues
    .map((c) => ({ font: c.font, punts: round1(c.punts * escala) }))
    .filter((c) => Math.abs(c.punts) >= 0.1)
    .sort((a, b) => Math.abs(b.punts) - Math.abs(a.punts));
}

function calculaConsens(impactes: ImpactePerfil[], presencia: Record<ProfileId, number>): number {
  let si = 0;
  let total = 0;
  for (const i of impactes) {
    const w = presencia[i.perfilId];
    total += w;
    if (i.accepta) si += w;
  }
  return total === 0 ? 0 : Math.round((100 * si) / total);
}

/** Passa al torn següent i aplica els efectes retardats que toquen. */
export function avancaTorn(estat: EstatCiutat): { estat: EstatCiutat; aplicats: EfectePendent[] } {
  const nou = structuredClone(estat);
  nou.torn += 1;
  const aplicats = nou.pendents.filter((e) => e.tornAplicacio <= nou.torn);
  nou.pendents = nou.pendents.filter((e) => e.tornAplicacio > nou.torn);
  for (const e of aplicats) {
    const z = nou.zones[e.zonaId];
    z.indicadors[e.franja] = aplicaDelta(z.indicadors[e.franja], e.delta);
  }
  return { estat: nou, aplicats };
}

export interface CanviProposta {
  tipus: "afegir" | "treure" | "ajustar";
  accioId: string;
  intensitat?: number;
}

/**
 * Aplica els canvis que proposa la mediadora (IA) a una proposta. El resultat
 * s'ha de tornar a simular: és el motor qui verifica si la mediació funciona.
 */
export function aplicaCanvis(proposta: Proposta, canvis: CanviProposta[]): Proposta {
  let accions = proposta.accions.map((a) => ({ ...a }));
  for (const c of canvis) {
    if (!ACCIONS_PER_ID[c.accioId]) continue;
    const i = accions.findIndex((a) => a.accioId === c.accioId);
    if (c.tipus === "treure") {
      accions = accions.filter((a) => a.accioId !== c.accioId);
    } else if (i >= 0) {
      accions[i]!.intensitat = normalitzaIntensitat(c.intensitat ?? accions[i]!.intensitat);
    } else if (c.tipus === "afegir" || c.tipus === "ajustar") {
      accions.push({ accioId: c.accioId, intensitat: normalitzaIntensitat(c.intensitat ?? 1) });
    }
  }
  return { ...proposta, accions };
}

/** Suport mínim del veïnat (consens ponderat) per poder presentar una proposta ciutadana. */
export const CONSENS_MINIM_PRESENTAR = 60;
/** Cost màxim d'una proposta ciutadana (k€). Per sobre, la Paeria no la pot assumir. */
export const COST_MAXIM_PROPOSTA = 150;

export interface Presentabilitat {
  presentable: boolean;
  consensOk: boolean;
  costOk: boolean;
  /** Perfils que no l'accepten, del més present al menys present a la zona. */
  faltaConvencer: ProfileId[];
}

/**
 * Una proposta ciutadana no s'aprova al joc: s'ha de fer prou bona per
 * presentar-la a la Paeria, que és qui decideix.
 */
export function avaluaPresentacio(estat: EstatCiutat, informe: InformeSimulacio): Presentabilitat {
  const presencia = presenciaProposta(estat, informe.proposta);
  const consensOk = informe.consens >= CONSENS_MINIM_PRESENTAR;
  const costOk = informe.cost <= COST_MAXIM_PROPOSTA;
  const faltaConvencer = informe.impactes
    .filter((i) => !i.accepta)
    .sort((a, b) => presencia[b.perfilId] - presencia[a.perfilId])
    .map((i) => i.perfilId);
  return { presentable: consensOk && costOk && informe.proposta.accions.length > 0, consensOk, costOk, faltaConvencer };
}

export interface DiagnosiPerfil {
  perfilId: ProfileId;
  satisfaccio: number;
  /** Quanta gent d'aquest perfil fa servir el barri en aquesta franja (0–1). */
  presencia: number;
  /** Indicadors que més li resten satisfacció, del pitjor al menys dolent. */
  preocupacions: IndicatorId[];
}

export interface DiagnosiZona {
  zonaId: ZoneId;
  franja: Franja;
  /** Mitjana ponderada per la presència de cada perfil. */
  satisfaccio: number;
  /** Distància entre el perfil més satisfet i el menys (només perfils presents). */
  conflicte: number;
  perfils: DiagnosiPerfil[];
}

/** Retrat d'un barri: com està cada col·lectiu i què li preocupa. No proposa solucions. */
export function diagnosiZona(estat: EstatCiutat, zonaId: ZoneId, franja: Franja): DiagnosiZona {
  const z = estat.zones[zonaId];
  const ind = z.indicadors[franja];
  const perfils = PERFILS.map((p): DiagnosiPerfil => {
    const s = sensibilitat(p, franja);
    const preocupacions = INDICADORS.map((i) => ({ i, v: s[i] * (ind[i] - 50) }))
      .filter((x) => x.v < -2)
      .sort((a, b) => a.v - b.v)
      .map((x) => x.i);
    return {
      perfilId: p,
      satisfaccio: round1(satisfaccioZona(estat, p, zonaId, franja)),
      presencia: z.presencia[franja][p],
      preocupacions,
    };
  }).sort((a, b) => a.satisfaccio - b.satisfaccio);
  const pes = perfils.reduce((a, p) => a + p.presencia, 0);
  const presents = perfils.filter((p) => p.presencia >= 0.3).map((p) => p.satisfaccio);
  return {
    zonaId,
    franja,
    satisfaccio: round1(perfils.reduce((a, p) => a + p.satisfaccio * p.presencia, 0) / (pes || 1)),
    conflicte: presents.length ? round1(Math.max(...presents) - Math.min(...presents)) : 0,
    perfils,
  };
}
