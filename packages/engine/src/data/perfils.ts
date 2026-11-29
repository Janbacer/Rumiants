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
 * Col·lectius de la Lleida que comparteix l'espai públic.
 *
 * Regles de disseny:
 * - Cap col·lectiu és una caricatura ni un problema: tots tenen drets i interessos legítims.
 *   Cadascú defensa coses concretes (`defensa`) i té matisos que el sistema podria "no esperar".
 * - Un col·lectiu no és "el que molesta": les mateixes persones poden guanyar en una
 *   decisió i perdre en una altra.
 * - Les persones que en donen cara són personatges, no persones reals.
 * - El col·lectiu defineix interessos, no identitats: algú pot pertànyer a més d'un
 *   (una dona jove nouvinguda que torna de nit...). El motor els tracta per separat
 *   perquè es vegi on xoquen els interessos.
 */
export const PERFILS_DATA: Record<ProfileId, Perfil> = {
  veinat: {
    id: "veinat",
    collectiu: "Veïnat resident",
    persona: {
      nom: "Josep",
      edat: 48,
      descripcio: "Treballa a Mercolleida i s'aixeca a les 5 del matí. Fa 25 anys que viu al mateix pis.",
      matisos: [
        "Va a l'associació de veïns: li importa el barri, no només el seu replà.",
        "Prefereix parlar-ho amb els del bar que no pas trucar a la policia.",
      ],
    },
    defensa: [
      "Poder descansar a casa seva.",
      "Carrers nets i ben cuidats.",
      "Que se l'escolti abans de decidir què es fa al seu barri.",
    ],
    sensibilitat: { soroll: -0.8, neteja: 0.7, seguretat: 0.6, activitat: 0.15, accessibilitat: 0.3, comerc: 0.25 },
    sensibilitatNit: { soroll: -1.0, activitat: 0, comerc: 0 },
  },
  gent_gran: {
    id: "gent_gran",
    collectiu: "Gent gran",
    persona: {
      nom: "Rosa",
      edat: 74,
      descripcio: "Viu sola en un tercer sense ascensor prop de la plaça. Camina amb bastó.",
      matisos: [
        "Li agrada que la plaça tingui vida de dia: la fa sentir acompanyada i li treu la solitud.",
        "No té res contra els joves; el que no suporta és no poder dormir.",
      ],
    },
    defensa: [
      "Bancs i ombra per poder descansar quan camina.",
      "Voreres sense obstacles i passos de vianants segurs.",
      "No quedar-se sola: espais de trobada a prop de casa.",
    ],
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
        "També estudia de nit i entén que el soroll molesti.",
        "Amb la seva colla, on hi ha gent LGTBI, busca llocs on ningú els miri malament.",
      ],
    },
    defensa: [
      "Espais per trobar-se sense haver de gastar diners.",
      "Oci a la ciutat sense ser tractats com a sospitosos.",
      "Participar en les decisions, no només patir-les.",
    ],
    sensibilitat: { soroll: -0.15, neteja: 0.2, seguretat: 0.3, activitat: 0.9, accessibilitat: 0.1, comerc: 0.2 },
  },
  comerciants: {
    id: "comerciants",
    collectiu: "Comerç de proximitat i hostaleria",
    persona: {
      nom: "Jordi",
      edat: 52,
      descripcio: "Porta el bar familiar de la plaça des de fa 20 anys. Hi treballen la seva filla i dos cambrers.",
      matisos: [
        "Sap que si els veïns marxen del barri, ell també perd clients.",
        "Prefereix una plaça neta i tranquil·la a una plaça plena i conflictiva.",
      ],
    },
    defensa: [
      "Carrers amb vida i gent que passeja i compra.",
      "Mantenir els llocs de feina del barri.",
      "Normes clares i estables, no canvis cada temporada.",
    ],
    sensibilitat: { soroll: -0.2, neteja: 0.6, seguretat: 0.5, activitat: 0.6, accessibilitat: 0.3, comerc: 1.0 },
  },
  dones: {
    id: "dones",
    collectiu: "Dones",
    persona: {
      nom: "Laia",
      edat: 34,
      descripcio:
        "Infermera a l'Arnau de Vilanova. De dia porta la seva filla a l'escola i acompanya la seva mare al CAP; alguns dies torna a peu després del torn de nit.",
      matisos: [
        "Un carrer amb gent i llum li dona més seguretat que un carrer buit i silenciós.",
        "La presència policial no sempre la fa sentir més segura; la llum, la gent i els recorreguts oberts, sí.",
        "Li agrada córrer pel Segre i quedar a la plaça amb les amigues, sense haver d'estar pendent de qui la mira.",
      ],
    },
    defensa: [
      "Poder anar per la ciutat a qualsevol hora sense por ni assetjament.",
      "Un espai públic pensat per a les cures: voreres per a cotxets, bancs, lavabos i serveis a prop.",
      "Que la perspectiva de gènere compti quan es dissenya i es decideix sobre l'espai públic.",
    ],
    sensibilitat: { soroll: -0.2, neteja: 0.4, seguretat: 0.9, activitat: 0.5, accessibilitat: 0.5, comerc: 0.2 },
    // De nit la seguretat ho és gairebé tot: un carrer amb vida acompanya.
    sensibilitatNit: { soroll: -0.1, seguretat: 1.0, activitat: 0.6, accessibilitat: 0.2, comerc: 0.1 },
  },
  families: {
    id: "families",
    collectiu: "Famílies i infants",
    persona: {
      nom: "Marta",
      edat: 39,
      descripcio: "Mare sola amb dos fills de 4 i 8 anys. Baixa a la plaça cada tarda després de la feina.",
      matisos: [
        "Vol que els seus fills creixin en un barri viu, no en un barri dormitori.",
        "Li preocupa més el trànsit que el soroll de la gent.",
      ],
    },
    defensa: [
      "Espais de joc segurs i nets, gratuïts i a prop de casa.",
      "Camins escolars sense perill de cotxes.",
      "Que els infants també tinguin veu a la ciutat.",
    ],
    sensibilitat: { soroll: -0.5, neteja: 0.8, seguretat: 0.7, activitat: 0.4, accessibilitat: 0.5, comerc: 0.2 },
    // De nit els infants dormen.
    sensibilitatNit: { soroll: -0.9, activitat: 0.1, comerc: 0 },
  },
  mobilitat_reduida: {
    id: "mobilitat_reduida",
    collectiu: "Persones amb discapacitat",
    persona: {
      nom: "Àlex",
      edat: 45,
      descripcio: "Va en cadira de rodes des d'un accident. Treballa a l'Eix Comercial.",
      matisos: [
        "Les terrasses que ocupen la vorera li tallen el pas, però li agrada sortir a fer el vermut.",
        "No vol que el tractin com algú fràgil; vol poder anar sol a tot arreu.",
        "Pensa també en la seva amiga cega: un patinet o una cadira mal posada és un perill.",
      ],
    },
    defensa: [
      "Accessibilitat universal: voreres, rampes, lavabos i transport per a tothom.",
      "Autonomia: poder fer vida sense dependre de ningú.",
      "Informació clara i senyalització que tothom pugui entendre.",
    ],
    sensibilitat: { soroll: -0.2, neteja: 0.4, seguretat: 0.5, activitat: 0.3, accessibilitat: 1.0, comerc: 0.3 },
    sensibilitatNit: { soroll: -0.4, comerc: 0.1 },
  },
  nouvinguts: {
    id: "nouvinguts",
    collectiu: "Veïnat d'origen divers",
    persona: {
      nom: "Youssef",
      edat: 34,
      descripcio:
        "Va arribar a Lleida fa vuit anys i treballa en una central fructícola. Viu amb la seva dona i tres fills en un pis petit del Centre Històric.",
      matisos: [
        "Per a la seva família, la plaça és la sala d'estar: el pis no dona per a més.",
        "També vol el barri net i tranquil: hi viuen els seus fills. Fa de voluntari a l'associació de veïns.",
      ],
    },
    defensa: [
      "Fer servir la plaça i el carrer com qualsevol altre veí, sense ser assenyalat.",
      "Comerç de barri i espais de trobada oberts a tothom.",
      "Informació i serveis que arribin també a qui encara aprèn el català.",
    ],
    sensibilitat: { soroll: -0.25, neteja: 0.5, seguretat: 0.5, activitat: 0.8, accessibilitat: 0.3, comerc: 0.5 },
    // De nit els infants dormen.
    sensibilitatNit: { soroll: -0.6, activitat: 0.3 },
  },
  sense_llar: {
    id: "sense_llar",
    collectiu: "Persones sense llar i temporeres",
    persona: {
      nom: "Mamadou",
      edat: 29,
      descripcio:
        "Ve cada estiu per la campanya de la fruita. Quan no troba allotjament, dorm a prop de l'estació.",
      matisos: [
        "Té feina i contracte: el problema és que ningú li lloga una habitació per tres mesos.",
        "Li fa més por el carrer de nit que a ningú: és qui més agressions rep.",
      ],
    },
    defensa: [
      "Un lloc digne per dormir, dutxar-se i anar al lavabo.",
      "Que l'espai públic no l'expulsi: bancs, ombra i aigua per a tothom.",
      "Ser tractat com un veí més mentre treballa a la ciutat.",
    ],
    sensibilitat: { soroll: -0.2, neteja: 0.4, seguretat: 0.8, activitat: 0.4, accessibilitat: 0.5, comerc: 0.1 },
  },
};
