import type { Franja, Lloc, Proposta, ZoneId } from "../types";
import { LLOCS } from "./zones";

export interface Situacio {
  id: string;
  titol: string;
  zonaId: ZoneId;
  lloc: Lloc;
  franja: Franja;
  /** Text de context. La IA el pot reescriure i adaptar a l'estat de la ciutat. */
  context: string;
  opcions: Proposta[];
}

/**
 * Situacions preparades: el mode "Aprèn". Funcionen sense IA, cosa que fa
 * la demo robusta encara que caigui la xarxa.
 */
export const SITUACIONS: Situacio[] = [
  {
    id: "terrasses_ricard_vinyes",
    titol: "Divendres a la nit a Ricard Vinyes",
    zonaId: "universitat",
    lloc: LLOCS.ricard_vinyes!,
    franja: "nit",
    context:
      "Són les 00:30. Les terrasses són plenes i la música surt dels bars. Els veïns han fet 40 queixes aquest mes. El bar del Jordi factura el 60% del cap de setmana aquestes hores.",
    opcions: [
      {
        titol: "Tancar les terrasses a les 23h",
        zonaId: "universitat",
        lloc: LLOCS.ricard_vinyes!,
        franja: "nit",
        accions: [{ accioId: "limitar_horari_terrasses", intensitat: 1 }],
      },
      {
        titol: "Mediadors i més llum, sense tancar",
        zonaId: "universitat",
        lloc: LLOCS.ricard_vinyes!,
        franja: "nit",
        accions: [
          { accioId: "agents_civics", intensitat: 1 },
          { accioId: "il_luminacio", intensitat: 0.8 },
        ],
      },
      {
        titol: "Ampliar terrasses i cobrar una taxa per a neteja",
        zonaId: "universitat",
        lloc: LLOCS.ricard_vinyes!,
        franja: "nit",
        accions: [
          { accioId: "ampliar_terrasses", intensitat: 1 },
          { accioId: "neteja_intensiva", intensitat: 1 },
        ],
      },
    ],
  },
  {
    id: "trobades_camps_elisis",
    titol: "Trobades nocturnes als Camps Elisis",
    zonaId: "cappont",
    lloc: LLOCS.camps_elisis!,
    franja: "nit",
    context:
      "Cada dissabte centenars de joves es troben al parc. Al matí hi ha ampolles i brutícia a la zona de jocs. Algunes noies diuen que eviten el camí del parc de nit.",
    opcions: [
      {
        titol: "Patrulles i càmeres",
        zonaId: "cappont",
        lloc: LLOCS.camps_elisis!,
        franja: "nit",
        accions: [
          { accioId: "patrulla_policial", intensitat: 1 },
          { accioId: "cameres_videovigilancia", intensitat: 1 },
        ],
      },
      {
        titol: "Espai per a joves, lavabos i neteja",
        zonaId: "cappont",
        lloc: LLOCS.camps_elisis!,
        franja: "nit",
        accions: [
          { accioId: "espai_joves", intensitat: 1 },
          { accioId: "lavabos_publics", intensitat: 1 },
          { accioId: "neteja_intensiva", intensitat: 1 },
        ],
      },
      {
        titol: "Il·luminar els camins i posar mediadors",
        zonaId: "cappont",
        lloc: LLOCS.camps_elisis!,
        franja: "nit",
        accions: [
          { accioId: "il_luminacio", intensitat: 1.2 },
          { accioId: "agents_civics", intensitat: 1 },
        ],
      },
    ],
  },
  {
    id: "diposit_oblidat",
    titol: "El Centre Històric es buida",
    zonaId: "centre_historic",
    lloc: LLOCS.diposit!,
    franja: "dia",
    context:
      "A la Plaça del Dipòsit hi viu molta gent gran. Hi ha botigues tancades, voreres estretes i costes. Els joves no hi passen mai.",
    opcions: [
      {
        titol: "Rampes i pacificar el trànsit",
        zonaId: "centre_historic",
        lloc: LLOCS.diposit!,
        franja: "dia",
        accions: [
          { accioId: "accessibilitat_rampes", intensitat: 1 },
          { accioId: "pacificar_transit", intensitat: 1 },
        ],
      },
      {
        titol: "Mercat de food trucks els dissabtes",
        zonaId: "centre_historic",
        lloc: LLOCS.diposit!,
        franja: "dia",
        accions: [{ accioId: "mercat_food_trucks", intensitat: 1 }],
      },
      {
        titol: "Zona de jocs, bancs i ombra",
        zonaId: "centre_historic",
        lloc: LLOCS.diposit!,
        franja: "dia",
        accions: [
          { accioId: "zona_jocs_infantil", intensitat: 1 },
          { accioId: "mobiliari_urba", intensitat: 1 },
        ],
      },
    ],
  },
];
