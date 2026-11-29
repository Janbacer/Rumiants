import type { Franja, Lloc, ProfileId, Zona, ZoneId } from "../types";
import { BARRIS_GEO } from "./barris.geo";

/**
 * Els 10 barris de Lleida. Polígons de l'Emma (data/barris.geo.ts).
 *
 * ⚠️ Els valors dels indicadors i de presència són SIMULATS i plausibles,
 * no dades oficials. En la versió real sortirien de l'onboarding i de les
 * queixes i valoracions dels ciutadans.
 */
type Ind = [soroll: number, neteja: number, seguretat: number, activitat: number, accessibilitat: number, comerc: number];
type Pres = [
  gentGran: number, joves: number, comerciants: number, dones: number, families: number, mobilitat: number,
  veinat: number, nouvinguts: number, senseLlar: number,
  adolescents: number, mobilitatActiva: number, entitats: number,
];

const ind = ([soroll, neteja, seguretat, activitat, accessibilitat, comerc]: Ind) => ({
  soroll, neteja, seguretat, activitat, accessibilitat, comerc,
});
const pres = ([
  gent_gran, joves, comerciants, dones, families, mobilitat_reduida, veinat, nouvinguts, sense_llar,
  adolescents, mobilitat_activa, entitats,
]: Pres): Record<ProfileId, number> => ({
  gent_gran, joves, comerciants, dones, families, mobilitat_reduida, veinat, nouvinguts, sense_llar,
  adolescents, mobilitat_activa, entitats,
});

function barri(
  id: ZoneId,
  descripcio: string,
  dades: { dia: Ind; nit: Ind },
  presencia: { dia: Pres; nit: Pres },
  zonaDesplacament: ZoneId,
): Zona {
  const geo = BARRIS_GEO[id];
  return {
    id,
    nom: geo.nom,
    descripcio,
    coordenades: [geo.centre[0], geo.centre[1]],
    poligon: geo.poligon.map(([x, y]) => [x, y] as [number, number]),
    indicadors: { dia: ind(dades.dia), nit: ind(dades.nit) } as Record<Franja, ReturnType<typeof ind>>,
    presencia: { dia: pres(presencia.dia), nit: pres(presencia.nit) },
    zonaDesplacament,
  };
}

//                         soroll neteja segur activ access comerç
export const ZONES_DATA: Record<ZoneId, Zona> = {
  centre_historic: barri(
    "centre_historic",
    "Seu Vella, Eix Comercial i Plaça del Dipòsit. Molt comerç de dia; carrers estrets, costeruts i població envellida.",
    { dia: [55, 45, 50, 65, 35, 70], nit: [55, 35, 35, 45, 35, 30] },
    { dia: [0.8, 0.5, 1.0, 0.8, 0.5, 0.5, 0.7, 0.7, 0.3, 0.4, 0.8, 0.6], nit: [0.6, 0.6, 0.3, 0.7, 0.2, 0.2, 0.9, 0.6, 0.4, 0.1, 0.4, 0.2] },
    "rambla_ferran_estacio",
  ),
  universitat: barri(
    "universitat",
    "Plaça de Ricard Vinyes i rodalia: terrasses, comerç i molt pas d'estudiants. Molta vida nocturna els caps de setmana.",
    { dia: [45, 60, 70, 65, 60, 70], nit: [75, 45, 55, 80, 55, 75] },
    { dia: [0.7, 0.5, 0.8, 0.7, 0.6, 0.4, 0.6, 0.3, 0.1, 0.3, 0.7, 0.3], nit: [0.5, 0.9, 0.7, 0.7, 0.2, 0.2, 0.8, 0.2, 0.1, 0.1, 0.5, 0.1] },
    "cappont",
  ),
  cappont: barri(
    "cappont",
    "Campus universitari i Camps Elisis vora el Segre. Famílies de dia; trobades de joves i poca llum de nit.",
    { dia: [40, 60, 62, 60, 60, 35], nit: [55, 35, 38, 50, 50, 15] },
    { dia: [0.4, 1.0, 0.2, 0.6, 0.7, 0.4, 0.5, 0.3, 0.2, 0.5, 0.8, 0.3], nit: [0.1, 0.9, 0.05, 0.5, 0.05, 0.1, 0.6, 0.2, 0.3, 0.1, 0.4, 0.1] },
    "universitat",
  ),
  rambla_ferran_estacio: barri(
    "rambla_ferran_estacio",
    "Eix de l'estació i la Rambla Ferran. Molt trànsit de dia; carrers buits i poc il·luminats de nit.",
    { dia: [65, 50, 55, 60, 55, 55], nit: [45, 40, 35, 30, 50, 25] },
    { dia: [0.5, 0.5, 0.6, 0.6, 0.4, 0.5, 0.5, 0.6, 0.4, 0.3, 0.9, 0.3], nit: [0.2, 0.4, 0.2, 0.7, 0.1, 0.2, 0.7, 0.5, 0.5, 0.05, 0.4, 0.1] },
    "centre_historic",
  ),
  princep_viana_clot: barri(
    "princep_viana_clot",
    "Barri residencial i comercial amb activitat constant al llarg del dia.",
    { dia: [50, 55, 62, 60, 55, 65], nit: [40, 50, 50, 40, 55, 35] },
    { dia: [0.7, 0.4, 0.7, 0.7, 0.7, 0.5, 0.7, 0.6, 0.1, 0.5, 0.6, 0.4], nit: [0.6, 0.4, 0.3, 0.5, 0.4, 0.3, 0.9, 0.5, 0.1, 0.2, 0.3, 0.1] },
    "pardinyes",
  ),
  pardinyes: barri(
    "pardinyes",
    "Zona residencial amb parcs urbans i molta vida de família.",
    { dia: [35, 65, 70, 45, 65, 40], nit: [30, 60, 58, 30, 60, 20] },
    { dia: [0.7, 0.4, 0.3, 0.7, 0.9, 0.5, 0.7, 0.4, 0.05, 0.6, 0.5, 0.4], nit: [0.7, 0.4, 0.1, 0.4, 0.6, 0.4, 0.9, 0.4, 0.05, 0.3, 0.2, 0.1] },
    "balafia",
  ),
  balafia: barri(
    "balafia",
    "Barri residencial familiar amb convivència estable i poc comerç.",
    { dia: [35, 60, 65, 40, 60, 35], nit: [30, 55, 55, 25, 55, 20] },
    { dia: [0.7, 0.4, 0.3, 0.7, 0.8, 0.5, 0.7, 0.5, 0.05, 0.6, 0.4, 0.4], nit: [0.7, 0.4, 0.1, 0.4, 0.6, 0.4, 0.9, 0.5, 0.05, 0.3, 0.2, 0.1] },
    "pardinyes",
  ),
  camp_esports: barri(
    "camp_esports",
    "Camp d'Esports i Joc de la Bola: zona esportiva i residencial amb pics d'afluència els dies de partit.",
    { dia: [45, 60, 65, 55, 60, 40], nit: [40, 55, 55, 35, 55, 25] },
    { dia: [0.5, 0.6, 0.3, 0.6, 0.7, 0.4, 0.6, 0.3, 0.05, 0.7, 0.5, 0.3], nit: [0.4, 0.5, 0.1, 0.4, 0.3, 0.2, 0.8, 0.3, 0.05, 0.2, 0.3, 0.1] },
    "mariola",
  ),
  mariola: barri(
    "mariola",
    "Barri amb prioritat d'intervenció social: cal millorar la il·luminació i l'espai públic.",
    { dia: [45, 40, 40, 45, 40, 35], nit: [45, 35, 25, 35, 40, 20] },
    { dia: [0.6, 0.6, 0.4, 0.7, 0.8, 0.4, 0.7, 0.8, 0.2, 0.6, 0.4, 0.8], nit: [0.5, 0.6, 0.2, 0.7, 0.4, 0.2, 0.9, 0.7, 0.2, 0.3, 0.2, 0.3] },
    "instituts",
  ),
  instituts: barri(
    "instituts",
    "Zona educativa i residencial tranquil·la; el moviment es concentra en horari escolar.",
    { dia: [40, 60, 65, 55, 60, 40], nit: [30, 55, 50, 25, 55, 20] },
    { dia: [0.5, 0.8, 0.3, 0.7, 0.8, 0.4, 0.6, 0.4, 0.05, 0.9, 0.6, 0.3], nit: [0.5, 0.4, 0.1, 0.5, 0.5, 0.3, 0.8, 0.4, 0.05, 0.2, 0.2, 0.1] },
    "mariola",
  ),
};

/** Llocs concrets coneguts (coordenades d'OpenStreetMap). La IA els pot citar a les propostes. */
export const LLOCS: Record<string, Lloc & { zonaId: ZoneId }> = {
  ricard_vinyes: { nom: "Plaça de Ricard Vinyes", coordenades: [0.6191, 41.619], zonaId: "universitat" },
  camps_elisis: { nom: "Camps Elisis", coordenades: [0.6303, 41.6135], zonaId: "cappont" },
  sant_joan: { nom: "Plaça de Sant Joan", coordenades: [0.6276, 41.6158], zonaId: "centre_historic" },
  diposit: { nom: "Plaça del Dipòsit", coordenades: [0.6224, 41.6163], zonaId: "centre_historic" },
  campus_cappont: { nom: "Campus de Cappont", coordenades: [0.624, 41.6078], zonaId: "cappont" },
};

/** Punt de càmera inicial: la Seu Vella. */
export const LLEIDA_CENTRE: [number, number] = [0.6266, 41.6186];
