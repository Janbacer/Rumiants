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
    // La vorera ocupada fa baixar a la calçada qui va a peu o amb cotxet.
    modificadorsPerfil: { dia: { mobilitat_activa: -4 } },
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
    // alguns joves ho viuen com a control. Els mediadors interculturals, en canvi,
    // acosten l'Ajuntament a qui encara no hi té interlocutor.
    modificadorsPerfil: { dia: { nouvinguts: 3, sense_llar: 3, entitats: 5 }, nit: { joves: -3, sense_llar: 2, entitats: 5 } },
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
    // Més seguretat per a uns; per a qui ja rep identificacions als carrers, més control.
    modificadorsPerfil: {
      dia: { nouvinguts: -3, sense_llar: -6 },
      // Les entitats hi veuen el símptoma tapat, no el conflicte resolt.
      nit: { joves: -8, dones: -2, nouvinguts: -5, sense_llar: -10, veinat: 2, adolescents: -2, entitats: -3 },
    },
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
    // Un banc a l'ombra és on descansa la gent gran i on s'asseu qui no té on anar.
    modificadorsPerfil: { dia: { gent_gran: 4, sense_llar: 6, nouvinguts: 3 }, nit: { sense_llar: 4 } },
  },
  {
    id: "espai_joves",
    nom: "Espai per a joves",
    descripcio: "Local o espai cobert autogestionat per a joves, obert fins tard.",
    cost: 80,
    efectes: { nit: { activitat: 10, soroll: 5 } },
    modificadorsPerfil: { nit: { joves: 15, adolescents: 3 }, dia: { joves: 5, adolescents: 6 } },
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
    modificadorsPerfil: { dia: { mobilitat_activa: 8, families: 2 }, nit: { mobilitat_activa: 3 } },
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
    modificadorsPerfil: { dia: { families: 12, adolescents: 2 } },
  },
  {
    id: "cameres_videovigilancia",
    nom: "Càmeres de videovigilància",
    descripcio: "Càmeres als accessos de la plaça.",
    cost: 40,
    efectes: { dia: { seguretat: 4 }, nit: { seguretat: 8 } },
    modificadorsPerfil: {
      nit: { joves: -12, gent_gran: 3, veinat: 2, nouvinguts: -3, sense_llar: -5 },
      dia: { joves: -6, sense_llar: -3 },
    },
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
    modificadorsPerfil: { dia: { sense_llar: 10, gent_gran: 3 }, nit: { sense_llar: 12 } },
  },
  {
    id: "retirar_bancs",
    nom: "Retirar bancs i posar mobiliari antiacampada",
    descripcio: "Treure bancs, posar reposabraços i jardineres perquè ningú s'hi pugui estirar o quedar-s'hi.",
    cost: 8,
    efectes: {
      dia: { activitat: -8, accessibilitat: -8, neteja: 3 },
      nit: { activitat: -6, soroll: -5, seguretat: 2 },
    },
    // Arquitectura hostil: allunya qui molesta... i també qui necessita seure.
    modificadorsPerfil: {
      dia: { sense_llar: -15, gent_gran: -6, nouvinguts: -4, mobilitat_reduida: -4 },
      nit: { sense_llar: -18, joves: -4, veinat: 3 },
    },
  },
  {
    id: "punt_acollida",
    nom: "Punt d'acollida per a persones sense llar i temporeres",
    descripcio: "Allotjament temporal amb dutxes, consigna i acompanyament social, sobretot durant la campanya de la fruita.",
    cost: 90,
    efectes: {
      dia: { neteja: 6, seguretat: 2 },
      nit: { neteja: 8, seguretat: 4 },
    },
    // Una part del veïnat tem l'"efecte crida" al seu carrer encara que la ciutat hi guanyi.
    modificadorsPerfil: { dia: { sense_llar: 16, veinat: -2 }, nit: { sense_llar: 20, veinat: -2, dones: 2 } },
  },
  {
    id: "informacio_multilingue",
    nom: "Informació i senyalització per a tothom",
    descripcio: "Senyals en lectura fàcil, braille i diverses llengües, i un punt d'informació al barri.",
    cost: 15,
    efectes: { dia: { accessibilitat: 6 }, nit: { accessibilitat: 4 } },
    modificadorsPerfil: { dia: { nouvinguts: 8, mobilitat_reduida: 5, gent_gran: 2 }, nit: { nouvinguts: 3 } },
  },
  {
    id: "espai_comunitari",
    nom: "Espai comunitari obert",
    descripcio: "Casal gratuït per a totes les edats i orígens: deures, català, gent gran i entitats del barri.",
    cost: 60,
    efectes: {
      dia: { activitat: 8, seguretat: 3 },
      nit: { activitat: 2 },
    },
    // Un lloc on estar sense haver de pagar, i on els veïns es coneixen.
    modificadorsPerfil: { dia: { nouvinguts: 8, adolescents: 6, gent_gran: 4, sense_llar: 3, entitats: 8 } },
  },
  {
    id: "pista_esportiva",
    nom: "Pista esportiva oberta",
    descripcio: "Pista de bàsquet o futbol d'accés lliure, amb llum fins a les 22h.",
    cost: 50,
    efectes: {
      dia: { activitat: 10, soroll: 6 },
      nit: { activitat: 6, soroll: 5, seguretat: 3 },
    },
    modificadorsPerfil: { dia: { adolescents: 10, joves: 4 }, nit: { adolescents: 3 } },
  },
  {
    id: "carril_bici_bus",
    nom: "Carril bici i parades de bus segures",
    descripcio: "Carril bici connectat i parades de bus il·luminades i accessibles; es perden places d'aparcament.",
    cost: 55,
    efectes: {
      dia: { accessibilitat: 8, soroll: -4, comerc: -3 },
      nit: { accessibilitat: 4, seguretat: 3 },
    },
    // Menys aparcament i càrrega i descàrrega més lluny per al comerç.
    modificadorsPerfil: {
      dia: { mobilitat_activa: 10, comerciants: -4, adolescents: 3 },
      nit: { mobilitat_activa: 5, dones: 2 },
    },
  },
  {
    id: "taula_convivencia",
    nom: "Taula de convivència del barri",
    descripcio: "Trobada periòdica amb mediadora on veïns, locals, joves i entitats pacten normes d'ús de la plaça.",
    cost: 15,
    efectes: {
      dia: { soroll: -2, neteja: 3 },
      nit: { soroll: -4, seguretat: 2 },
    },
    // Funciona si tothom hi va: els efectes són petits però ningú queda fora de la conversa.
    modificadorsPerfil: {
      dia: { entitats: 10, veinat: 3, comerciants: 2, nouvinguts: 2, adolescents: 2 },
      nit: { joves: 2, entitats: 4 },
    },
  },
];

export const ACCIONS_PER_ID: Record<string, AccioDef> = Object.fromEntries(ACCIONS.map((a) => [a.id, a]));
