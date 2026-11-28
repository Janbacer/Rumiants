import type { AccioDef } from "../types";

/**
 * Catàleg d'accions. Qualsevol proposta (escrita a mà o interpretada per la IA)
 * s'ha d'expressar com una combinació d'aquestes accions.
 *
 * Deltes en punts d'indicador (escala 0–100) a intensitat 1.0.
 * Ampliar el catàleg és la manera de fer el joc més ric sense tocar el motor.
 */
export const ACCIONS: AccioDef[] = [
  {
    id: "il_luminacio",
    nom: "Millorar la il·luminació",
    descripcio: "Fanals nous i llum càlida als punts foscos.",
    cost: 40,
    efectes: { nit: { seguretat: 15, activitat: 3 } },
  },
  {
    id: "limitar_horari_terrasses",
    nom: "Limitar l'horari de les terrasses",
    descripcio: "Tancament de terrasses a les 23h.",
    cost: 2,
    efectes: { nit: { soroll: -18, activitat: -12, comerc: -10 } },
    desplacament: { nit: { soroll: 10, activitat: 8, seguretat: -3 } },
  },
  {
    id: "ampliar_terrasses",
    nom: "Ampliar les terrasses",
    descripcio: "Més espai a la via pública per a bars i restaurants.",
    cost: 1,
    efectes: {
      dia: { activitat: 8, comerc: 12, accessibilitat: -10 },
      nit: { soroll: 12, activitat: 10, comerc: 12, accessibilitat: -8 },
    },
  },
  {
    id: "concert",
    nom: "Concert o festival",
    descripcio: "Escenari i música en directe a l'espai públic.",
    cost: 60,
    efectes: {
      dia: { soroll: 20, activitat: 20, comerc: 10, neteja: -12 },
      nit: { soroll: 30, activitat: 25, comerc: 15, neteja: -20, seguretat: -5 },
    },
  },
  {
    id: "mercat_food_trucks",
    nom: "Mercat de food trucks",
    descripcio: "Parades de menjar ambulant amb taules a la plaça.",
    cost: 10,
    efectes: {
      dia: { activitat: 15, comerc: 8, neteja: -8, soroll: 6 },
      nit: { activitat: 12, comerc: 6, neteja: -10, soroll: 8 },
    },
    // Competència amb el comerç i l'hostaleria ja instal·lats.
    modificadorsPerfil: { dia: { comerciants: -8 }, nit: { comerciants: -8 } },
  },
  {
    id: "agents_civics",
    nom: "Agents cívics i mediadors",
    descripcio: "Equip de mediació que dialoga amb veïns, locals i joves.",
    cost: 30,
    efectes: {
      dia: { soroll: -4, seguretat: 5, neteja: 4 },
      nit: { soroll: -8, seguretat: 8, neteja: 5, activitat: -4 },
    },
    // Mediar vol dir demanar que baixi la música i que la gent marxi abans:
    // alguns joves ho viuen com a control.
    modificadorsPerfil: { nit: { joves: -3 } },
  },
  {
    id: "patrulla_policial",
    nom: "Més presència policial",
    descripcio: "Patrulles de la Guàrdia Urbana a peu.",
    cost: 50,
    efectes: {
      dia: { seguretat: 6, activitat: -2 },
      nit: { seguretat: 12, soroll: -6, activitat: -4 },
    },
    modificadorsPerfil: { nit: { joves: -8, dones_nit: -2 } },
  },
  {
    id: "neteja_intensiva",
    nom: "Neteja intensiva",
    descripcio: "Més freqüència de neteja i més papereres.",
    cost: 25,
    efectes: { dia: { neteja: 15 }, nit: { neteja: 20 } },
  },
  {
    id: "mobiliari_urba",
    nom: "Bancs, ombra i verd",
    descripcio: "Bancs, arbres i pèrgoles per quedar-s'hi.",
    cost: 20,
    efectes: {
      dia: { activitat: 8, accessibilitat: 6 },
      nit: { activitat: 4, soroll: 3 },
    },
  },
  {
    id: "espai_joves",
    nom: "Espai per a joves",
    descripcio: "Local o espai cobert autogestionat per a joves, obert fins tard.",
    cost: 80,
    efectes: { nit: { activitat: 10, soroll: 5 } },
    modificadorsPerfil: { nit: { joves: 15 }, dia: { joves: 5 } },
  },
  {
    id: "pacificar_transit",
    nom: "Pacificar el trànsit",
    descripcio: "Prioritat per a vianants i menys cotxes.",
    cost: 70,
    efectes: {
      dia: { soroll: -10, accessibilitat: 12, activitat: 8, comerc: 6 },
      nit: { soroll: -6, activitat: 3 },
    },
  },
  {
    id: "accessibilitat_rampes",
    nom: "Eliminar barreres arquitectòniques",
    descripcio: "Rampes, voreres amples i paviment sense desnivells.",
    cost: 35,
    efectes: { dia: { accessibilitat: 25 }, nit: { accessibilitat: 20 } },
  },
  {
    id: "zona_jocs_infantil",
    nom: "Zona de jocs infantil",
    descripcio: "Gronxadors i jocs per a infants.",
    cost: 45,
    efectes: { dia: { activitat: 10, soroll: 6 } },
    modificadorsPerfil: { dia: { families: 12 } },
  },
  {
    id: "cameres_videovigilancia",
    nom: "Càmeres de videovigilància",
    descripcio: "Càmeres als accessos de la plaça.",
    cost: 40,
    efectes: { dia: { seguretat: 4 }, nit: { seguretat: 8 } },
    modificadorsPerfil: { nit: { joves: -12, gent_gran: 3 }, dia: { joves: -6 } },
  },
  {
    id: "lavabos_publics",
    nom: "Lavabos públics",
    descripcio: "Lavabos públics nets i accessibles.",
    cost: 30,
    efectes: {
      dia: { neteja: 10, accessibilitat: 5 },
      nit: { neteja: 12, accessibilitat: 5 },
    },
  },
];

export const ACCIONS_PER_ID: Record<string, AccioDef> = Object.fromEntries(ACCIONS.map((a) => [a.id, a]));
