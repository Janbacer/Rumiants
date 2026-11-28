import type { IndicatorDef, Perfil, ProfileId } from "../types";

export const INDICADOR_DEFS: Record<string, IndicatorDef> = {
  soroll: { id: "soroll", nom: "Soroll", invers: true },
  neteja: { id: "neteja", nom: "Neteja", invers: false },
  seguretat: { id: "seguretat", nom: "Seguretat percebuda", invers: false },
  activitat: { id: "activitat", nom: "Vida i activitat", invers: false },
  accessibilitat: { id: "accessibilitat", nom: "Accessibilitat", invers: false },
  comerc: { id: "comerc", nom: "Activitat econòmica", invers: false },
};

/**
 * Perfils amb matisos. Regla de disseny: cap perfil és una caricatura.
 * Cadascú té interessos que el sistema podria "no esperar" (vegeu `matisos`),
 * i la IA els ha de fer servir quan els dona veu.
 */
export const PERFILS_DATA: Record<ProfileId, Perfil> = {
  gent_gran: {
    id: "gent_gran",
    collectiu: "Gent gran",
    persona: {
      nom: "Rosa",
      edat: 74,
      descripcio: "Viu sola en un tercer sense ascensor prop de la plaça. Camina amb bastó.",
      matisos: [
        "Li agrada que la plaça tingui vida de dia: la fa sentir acompanyada.",
        "No té res contra els joves; el que no suporta és no poder dormir.",
      ],
    },
    sensibilitat: { soroll: -0.9, neteja: 0.5, seguretat: 0.7, activitat: 0.2, accessibilitat: 0.8, comerc: 0.15 },
    // De nit vol dormir: el soroll pesa més i la vida al carrer gairebé no compta.
    sensibilitatNit: { soroll: -1.0, activitat: 0.05, comerc: 0 },
  },
  joves: {
    id: "joves",
    collectiu: "Joves",
    persona: {
      nom: "Pau",
      edat: 20,
      descripcio: "Estudia a Cappont i treballa caps de setmana de cambrer.",
      matisos: [
        "Vol espais per trobar-se sense haver de gastar diners.",
        "També estudia de nit i entén que el soroll molesti.",
      ],
    },
    sensibilitat: { soroll: -0.15, neteja: 0.2, seguretat: 0.3, activitat: 0.9, accessibilitat: 0.1, comerc: 0.2 },
  },
  comerciants: {
    id: "comerciants",
    collectiu: "Comerç i hostaleria",
    persona: {
      nom: "Jordi",
      edat: 52,
      descripcio: "Porta el bar familiar de la plaça des de fa 20 anys.",
      matisos: [
        "Sap que si els veïns marxen del barri, ell també perd clients.",
        "Prefereix una plaça neta i tranquil·la a una plaça plena i conflictiva.",
      ],
    },
    sensibilitat: { soroll: -0.2, neteja: 0.6, seguretat: 0.5, activitat: 0.6, accessibilitat: 0.3, comerc: 1.0 },
  },
  dones_nit: {
    id: "dones_nit",
    collectiu: "Dones que fan servir l'espai de nit",
    persona: {
      nom: "Laia",
      edat: 28,
      descripcio: "Infermera a l'Arnau de Vilanova. Torna a peu a casa després del torn de nit.",
      matisos: [
        "Un carrer amb gent i llum li dona més seguretat que un carrer buit i silenciós.",
        "La presència policial no sempre la fa sentir més segura; la llum i la gent, sí.",
      ],
    },
    sensibilitat: { soroll: -0.1, neteja: 0.3, seguretat: 1.0, activitat: 0.5, accessibilitat: 0.2, comerc: 0.1 },
  },
  families: {
    id: "families",
    collectiu: "Famílies amb infants",
    persona: {
      nom: "Marta",
      edat: 39,
      descripcio: "Mare de dos fills de 4 i 8 anys. Baixa a la plaça cada tarda.",
      matisos: [
        "Vol que els seus fills creixin en un barri viu, no en un barri dormitori.",
        "Li preocupa més el trànsit que el soroll de la gent.",
      ],
    },
    sensibilitat: { soroll: -0.5, neteja: 0.8, seguretat: 0.7, activitat: 0.4, accessibilitat: 0.5, comerc: 0.2 },
    // De nit els infants dormen.
    sensibilitatNit: { soroll: -0.9, activitat: 0.1, comerc: 0 },
  },
  mobilitat_reduida: {
    id: "mobilitat_reduida",
    collectiu: "Persones amb mobilitat reduïda",
    persona: {
      nom: "Àlex",
      edat: 45,
      descripcio: "Va en cadira de rodes des d'un accident. Treballa a l'Eix Comercial.",
      matisos: [
        "Les terrasses que ocupen la vorera li tallen el pas, però li agrada sortir a fer el vermut.",
        "No vol que el tractin com algú fràgil; vol poder anar sol a tot arreu.",
      ],
    },
    sensibilitat: { soroll: -0.2, neteja: 0.4, seguretat: 0.5, activitat: 0.3, accessibilitat: 1.0, comerc: 0.3 },
    sensibilitatNit: { soroll: -0.4, comerc: 0.1 },
  },
};
