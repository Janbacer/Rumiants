import type { Zona, ZoneId } from "../types";

/**
 * Zones de Lleida. Coordenades verificades amb OpenStreetMap (Nominatim).
 *
 * ⚠️ Els valors dels indicadors i de presència són SIMULATS i plausibles,
 * no dades oficials. Si trobem dades obertes de la Paeria (incidències,
 * padró per barris...), s'han de substituir aquí i dir-ho a la demo.
 */
export const ZONES_DATA: Record<ZoneId, Zona> = {
  ricard_vinyes: {
    id: "ricard_vinyes",
    nom: "Plaça de Ricard Vinyes",
    barri: "Zona Alta",
    descripcio: "Plaça residencial amb moltes terrasses. Molta vida nocturna els caps de setmana.",
    coordenades: [0.6191, 41.619],
    indicadors: {
      dia: { soroll: 45, neteja: 60, seguretat: 70, activitat: 65, accessibilitat: 60, comerc: 70 },
      nit: { soroll: 75, neteja: 45, seguretat: 55, activitat: 80, accessibilitat: 55, comerc: 75 },
    },
    presencia: {
      dia: { gent_gran: 0.7, joves: 0.4, comerciants: 0.8, dones_nit: 0.4, families: 0.6, mobilitat_reduida: 0.4 },
      nit: { gent_gran: 0.5, joves: 0.9, comerciants: 0.7, dones_nit: 0.7, families: 0.2, mobilitat_reduida: 0.2 },
    },
    zonaDesplacament: "camps_elisis",
  },
  camps_elisis: {
    id: "camps_elisis",
    nom: "Camps Elisis",
    barri: "Cappont",
    descripcio: "El gran parc de la ciutat. Famílies de dia; trobades de joves i poca llum de nit.",
    coordenades: [0.6303, 41.6135],
    indicadors: {
      dia: { soroll: 30, neteja: 55, seguretat: 60, activitat: 50, accessibilitat: 55, comerc: 20 },
      nit: { soroll: 60, neteja: 30, seguretat: 35, activitat: 55, accessibilitat: 40, comerc: 10 },
    },
    presencia: {
      dia: { gent_gran: 0.6, joves: 0.5, comerciants: 0.1, dones_nit: 0.4, families: 0.8, mobilitat_reduida: 0.4 },
      nit: { gent_gran: 0.1, joves: 0.9, comerciants: 0.05, dones_nit: 0.5, families: 0.05, mobilitat_reduida: 0.1 },
    },
    zonaDesplacament: "cappont",
  },
  sant_joan: {
    id: "sant_joan",
    nom: "Plaça de Sant Joan",
    barri: "Centre / Eix Comercial",
    descripcio: "Cor de l'Eix Comercial. Molt de pas de dia, buida de nit quan tanquen les botigues.",
    coordenades: [0.6276, 41.6158],
    indicadors: {
      dia: { soroll: 55, neteja: 60, seguretat: 70, activitat: 75, accessibilitat: 50, comerc: 80 },
      nit: { soroll: 40, neteja: 50, seguretat: 45, activitat: 35, accessibilitat: 50, comerc: 30 },
    },
    presencia: {
      dia: { gent_gran: 0.7, joves: 0.5, comerciants: 1.0, dones_nit: 0.5, families: 0.6, mobilitat_reduida: 0.5 },
      nit: { gent_gran: 0.2, joves: 0.5, comerciants: 0.3, dones_nit: 0.6, families: 0.1, mobilitat_reduida: 0.1 },
    },
    zonaDesplacament: "diposit",
  },
  diposit: {
    id: "diposit",
    nom: "Plaça del Dipòsit",
    barri: "Centre Històric",
    descripcio: "Barri amb carrers estrets i costeruts, població envellida i comerç en retrocés.",
    coordenades: [0.6224, 41.6163],
    indicadors: {
      dia: { soroll: 40, neteja: 40, seguretat: 45, activitat: 40, accessibilitat: 30, comerc: 35 },
      nit: { soroll: 45, neteja: 35, seguretat: 30, activitat: 30, accessibilitat: 30, comerc: 20 },
    },
    presencia: {
      dia: { gent_gran: 0.9, joves: 0.3, comerciants: 0.5, dones_nit: 0.5, families: 0.5, mobilitat_reduida: 0.4 },
      nit: { gent_gran: 0.6, joves: 0.3, comerciants: 0.2, dones_nit: 0.6, families: 0.2, mobilitat_reduida: 0.2 },
    },
    zonaDesplacament: "sant_joan",
  },
  cappont: {
    id: "cappont",
    nom: "Campus de Cappont",
    barri: "Cappont",
    descripcio: "Campus universitari. Ple de dia en període lectiu; carrers buits de nit.",
    coordenades: [0.624, 41.6078],
    indicadors: {
      dia: { soroll: 45, neteja: 65, seguretat: 65, activitat: 70, accessibilitat: 70, comerc: 45 },
      nit: { soroll: 40, neteja: 55, seguretat: 40, activitat: 35, accessibilitat: 65, comerc: 25 },
    },
    presencia: {
      dia: { gent_gran: 0.3, joves: 1.0, comerciants: 0.3, dones_nit: 0.5, families: 0.4, mobilitat_reduida: 0.3 },
      nit: { gent_gran: 0.2, joves: 0.7, comerciants: 0.1, dones_nit: 0.6, families: 0.1, mobilitat_reduida: 0.1 },
    },
    zonaDesplacament: "camps_elisis",
  },
};

/** Punt de càmera inicial: la Seu Vella. */
export const LLEIDA_CENTRE: [number, number] = [0.6266, 41.6186];
