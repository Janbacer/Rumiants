import {
  LLOCS,
  ZONES_DATA,
  estatInicial,
  simula,
  type EstatCiutat,
  type InformeSimulacio,
  type Proposta,
} from "@mangala/engine";

/**
 * Propostes formals de la ciutadania (idea de l'Emma):
 * 1. Un ciutadà la presenta quan té prou suport i un cost assumible.
 * 2. Queda 2 setmanes en consulta: tothom pot votar, però els resultats
 *    estan ocults fins que es tanca (evita l'efecte arrossegament).
 * 3. La Paeria la revisa amb el resultat de la consulta i l'aprova o la rebutja.
 *
 * Privacitat: mai es mostra qui l'ha escrit, només "un veí o veïna" i el barri.
 */
export type EstatProposta = "consulta" | "tancada" | "aprovada" | "rebutjada";

export interface PropostaFormal {
  id: string;
  informe: InformeSimulacio;
  estat: EstatProposta;
  /** Vot de la persona que fa servir l'app (només un per proposta). */
  votUsuari?: "favor" | "contra";
  resultat?: { favor: number; contra: number; simulats: boolean };
  exemple?: boolean;
}

let comptador = 0;
export function novaProposta(informe: InformeSimulacio, exemple = false): PropostaFormal {
  return { id: `p${++comptador}`, informe, estat: "consulta", exemple };
}

export const autoria = (p: PropostaFormal) => `Un veí o veïna · ${ZONES_DATA[p.informe.proposta.zonaId].nom}`;

/**
 * Tanca la consulta. Com que en el prototip no hi ha ciutadans reals, els vots de la
 * resta es SIMULEN a partir dels perfils del barri (qui accepta la proposta segons el
 * motor, ponderat per quanta gent d'aquell perfil hi ha). Es marca com a simulat.
 */
export function tancaConsulta(p: PropostaFormal, estat: EstatCiutat): PropostaFormal {
  if (p.estat !== "consulta") return p;
  const pres = estat.zones[p.informe.proposta.zonaId].presencia[p.informe.proposta.franja];
  let favor = p.votUsuari === "favor" ? 1 : 0;
  let contra = p.votUsuari === "contra" ? 1 : 0;
  for (const i of p.informe.impactes) {
    const n = Math.round(pres[i.perfilId] * 30);
    if (i.accepta) favor += n;
    else contra += n;
  }
  return { ...p, estat: "tancada", resultat: { favor, contra, simulats: true } };
}

/** Dues propostes d'exemple perquè les pantalles no comencin buides. */
export function propostesExemple(): PropostaFormal[] {
  const e = estatInicial();
  const llista: Proposta[] = [
    {
      titol: "Il·luminar el camí dels Camps Elisis",
      zonaId: "cappont",
      franja: "nit",
      lloc: LLOCS.camps_elisis,
      accions: [{ accioId: "il_luminacio", intensitat: 1 }],
      proposant: "ciutadania",
    },
    {
      titol: "Mercat de food trucks els dissabtes a Sant Joan",
      zonaId: "centre_historic",
      franja: "dia",
      lloc: LLOCS.sant_joan,
      accions: [{ accioId: "mercat_food_trucks", intensitat: 1 }],
      proposant: "ciutadania",
    },
  ];
  return llista.map((p) => novaProposta(simula(e, p).informe, true));
}
