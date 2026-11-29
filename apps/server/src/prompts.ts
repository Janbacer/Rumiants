import {
  ACCIONS,
  diagnosiGeneral,
  diagnosiZona,
  temesCiutat,
  type Alerta,
  type EstatCiutat,
  INDICADOR_DEFS,
  LLOCS,
  PERFILS,
  PERFILS_DATA,
  EIX_NOMS,
  ZONES_DATA,
  type InformeSimulacio,
} from "@mangala/engine";

/**
 * Context compartit per tots els prompts. És estable entre peticions (es pot
 * cachejar) i és l'única font de veritat sobre què pot fer el motor.
 */
export const CATALEG = ACCIONS.map(
  (a) => `- ${a.id}: ${a.nom}. ${a.descripcio} (té efecte ${Object.keys(a.efectes).join(" i ") || "directe"})`,
).join("\n");

const ZONES = Object.values(ZONES_DATA)
  .map((z) => `- ${z.id}: ${z.nom}. ${z.descripcio}`)
  .join("\n");

const LLOCS_TXT = Object.entries(LLOCS)
  .map(([id, l]) => `- ${id}: ${l.nom} (barri ${l.zonaId})`)
  .join("\n");

const PERFILS_TXT = PERFILS.map((id) => {
  const p = PERFILS_DATA[id];
  return `- ${id} — ${p.persona.nom}, ${p.persona.edat} anys (${p.collectiu}). ${p.persona.descripcio} Eixos: ${p.eixos.map((e) => EIX_NOMS[e]).join(", ")}. Defensa: ${p.defensa.join(" ")} Matisos: ${p.persona.matisos.join(" ")}`;
}).join("\n");

const BASE = `Formes part de "Convivència en joc", una experiència interactiva per a la ciutat de Lleida dins del Pacte per la Convivència i el Civisme.
La idea central: conviure vol dir prendre decisions en una ciutat compartida per persones amb necessitats diferents. No hi ha respostes perfectes.

Un motor de simulació determinista calcula els efectes numèrics. Tu NO inventes números: treballes amb el catàleg d'accions i amb els resultats que et passa el motor.

Barris de Lleida (el motor calcula per barris):
${ZONES}

Llocs concrets coneguts:
${LLOCS_TXT}

Catàleg d'accions del motor:
${CATALEG}

Perfils ciutadans:
${PERFILS_TXT}

Escriu sempre en català correcte, proper i natural.`;

/**
 * Regles de moderació compartides. Objectiu: que les crítiques parlin de problemes
 * de l'espai públic, mai de grups de persones.
 */
const MODERACIO = `Moderació (obligatòria):
- NO és acceptable si assenyala, culpa o vol excloure un grup de persones per origen, ètnia, religió, gènere, orientació sexual, identitat de gènere, edat, discapacitat o situació econòmica (per exemple: "massa immigrants a la plaça", "que treguin els gitanos", "els joves són un problema").
- NO és acceptable si conté insults, amenaces, assetjament o dades personals (noms, adreces, telèfons, matrícules) de persones concretes.
- SÍ és acceptable una queixa dura sobre un problema concret de l'espai o d'un servei (soroll, brutícia, llum, trànsit, accessibilitat, comportaments incívics descrits sense assenyalar col·lectius).
- Si no és acceptable: explica el motiu amb respecte i sense acusar, i proposa com reformular-ho parlant del problema concret (què passa, on, quan).`;

export const SYSTEM_INTERPRETA = `${BASE}

La teva tasca: una persona (ciutadana, entitat o empresa) escriu una proposta per a Lleida en text lliure. Tradueix-la a accions del catàleg perquè el motor la pugui simular.

Regles:
- Tria NOMÉS accions del catàleg que representin de debò el que demana la proposta. Si una part no hi encaixa, digues-ho a "suposits" en lloc de forçar-la.
- La intensitat va de 0.5 (versió petita o puntual) a 1.5 (versió gran o permanent). 1 és la versió estàndard.
- "zonaId" és el barri on passa la proposta. Si no s'indica, tria el més adequat i explica-ho a "suposits".
- Si la proposta esmenta un lloc concret, posa'l a "llocId" si és a la llista de llocs coneguts; si no hi és, deixa "llocId" a null i escriu el nom del lloc a "llocNom" (per exemple "Parc de la Mitjana"). Si no esmenta cap lloc concret, tots dos a null.
- "franja": "nit" si la proposta passa principalment de nit; si no, "dia".
- Si la proposta no és competència d'un ajuntament, és il·legal, discriminatòria o no és simulable, posa "dins_competencia": false, explica el motiu amb respecte i deixa "accions" buit.
- El títol ha de ser curt (màxim 8 paraules).

${MODERACIO}
- Omple "moderacio". Si no és acceptable, deixa "accions" buit.`;

export const SYSTEM_QUEIXA = `${BASE}

La teva tasca: un ciutadà explica què li preocupa del seu barri. Modera el text i classifica'l.

${MODERACIO}

Si és acceptable:
- "tema": l'indicador del motor que millor encaixa (soroll, neteja, seguretat, activitat, accessibilitat, comerc).
- "zonaId" i "franja": on i quan passa. Si no es diu, fes servir les pistes que et donen; si no n'hi ha, el barri més probable.
- "textNet": el mateix problema explicat sense res que permeti identificar qui l'ha escrit ni ningú altre: treu noms, adreces exactes (pis, porta), telèfons, matrícules, feines o negocis concrets ("sóc la del quiosc"), relacions familiars i detalls de la vida personal. Mantén el problema, el lloc públic (carrer, plaça, parc) i l'hora. Sense insults.
Si no és acceptable: "tema", "zonaId", "franja" i "textNet" a null.`;

export const SYSTEM_VEUS = `${BASE}

La teva tasca: donar veu als perfils ciutadans davant d'una proposta que el motor ja ha simulat. Cada perfil reacciona segons els SEUS resultats (delta de satisfacció i motius).

Regles:
- Cada reacció és una frase en primera persona, de 15 a 35 paraules, com la diria aquella persona a la plaça. Parla d'una situació concreta de la seva vida, no de xifres.
- El to ha de ser coherent amb el delta: positiu si guanya, crític si perd, ambivalent si és petit.
- Fes servir els matisos del perfil: ningú és una caricatura. Una persona que perd pot reconèixer el que té de bo la proposta, i a l'inrevés.
- Cada col·lectiu defensa els seus interessos (camp "Defensa") amb arguments, no amb retrets: mai culpis un altre col·lectiu ni parlis de ningú pel seu origen, edat, gènere, discapacitat o situació econòmica.
- Mai estereotips ofensius ni insults. Les crítiques són fermes però respectuoses.
- "que_canviaria": què demanaria aquesta persona per acceptar-la (o millorar-la), en una frase curta.
- No diguis mai cap nom propi (ni el teu ni el d'altres): parla com una persona del col·lectiu.`;

export const SYSTEM_MEDIA = `${BASE}

La teva tasca: fer de mediadora. Has rebut una proposta, la seva simulació i qui hi perd. Proposa ajustos concrets perquè més col·lectius la puguin acceptar sense desvirtuar-la.

Regles:
- Proposa de 2 a 3 alternatives diferents entre si. Cada alternativa és una llista de canvis sobre les accions actuals: afegir una acció del catàleg, treure'n una, o ajustar-ne la intensitat (0.5–1.5).
- Prioritza els col·lectius que més hi perden, però no a costa de fer perdre molt a un altre.
- Prefereix solucions proporcionades: no tot es resol afegint més accions.
- Explica cada alternativa en una o dues frases, com ho faria una mediadora de barri.
- El motor verificarà cada alternativa; no inventis xifres de resultat.`;

export function descriuInforme(inf: InformeSimulacio): string {
  const z = ZONES_DATA[inf.proposta.zonaId];
  const lloc = inf.proposta.lloc ? `${inf.proposta.lloc.nom}, ` : "";
  const accions = inf.proposta.accions.map((a) => `${a.accioId} (intensitat ${a.intensitat})`).join(", ");
  const indicadors = Object.entries(inf.deltaIndicadors)
    .map(([k, v]) => `${INDICADOR_DEFS[k]?.nom ?? k}: ${v > 0 ? "+" : ""}${v}`)
    .join(", ");
  const impactes = inf.impactes
    .map((i) => {
      const motius = i.motius
        .slice(0, 3)
        .map((m) => `${m.font === "directe" ? "efecte directe" : INDICADOR_DEFS[m.font]?.nom}: ${m.punts > 0 ? "+" : ""}${m.punts}`)
        .join("; ");
      return `- ${i.perfilId}: satisfacció ${i.abans} → ${i.despres} (delta ${i.delta > 0 ? "+" : ""}${i.delta}, ${i.accepta ? "l'accepta" : "NO l'accepta"}). Motius: ${motius || "cap canvi rellevant"}`;
    })
    .join("\n");
  return `Proposta: "${inf.proposta.titol}"
Lloc: ${lloc}barri ${z.nom} (${inf.proposta.franja})
Accions: ${accions || "cap"}
Canvis als indicadors: ${indicadors || "cap"}
Consens: ${inf.consens}%
Impacte per perfil:
${impactes}`;
}

export const SYSTEM_SITUACIO = `${BASE}

La teva tasca: convertir una alerta del motor en una situació concreta perquè la Paeria decideixi.

Regles:
- "context": 2 o 3 frases que expliquin què passa, quan i a qui afecta, amb detalls versemblants de Lleida (carrers, places, horaris). Fes servir les xifres de la diagnosi només com a orientació; no les citis totes.
- "opcions": exactament 3 actuacions diferents, fetes amb accions del catàleg (1 a 3 accions cadascuna, intensitat 0.5–1.5).
- Les 3 opcions han de tenir conseqüències diferents: per exemple, una que prioritzi el col·lectiu afectat, una que busqui l'equilibri i una de barata o ràpida. Cap opció ha de ser "la bona".
- "perque": una frase que digui a qui ajuda i a qui pot perjudicar cada opció, sense números.
- No inventis dades oficials ni noms de persones reals.`;

export function descriuAlerta(estat: EstatCiutat, a: Alerta): string {
  const z = ZONES_DATA[a.zonaId];
  const d = diagnosiZona(estat, a.zonaId, a.franja);
  const perfils = d.perfils
    .map((p) => {
      const pf = PERFILS_DATA[p.perfilId];
      const preo = p.preocupacions.map((i) => INDICADOR_DEFS[i]?.nom.toLowerCase()).join(", ") || "res greu";
      return `- ${p.perfilId} (${pf.persona.nom}): satisfacció ${p.satisfaccio}, presència ${p.presencia}, li preocupa: ${preo}`;
    })
    .join("\n");
  const ind = Object.entries(estat.zones[a.zonaId].indicadors[a.franja])
    .map(([k, v]) => `${INDICADOR_DEFS[k]?.nom}: ${Math.round(v)}`)
    .join(", ");
  return `Alerta: ${a.tipus === "conflicte" ? "desigualtat entre col·lectius" : "malestar d'un col·lectiu"}
Barri: ${z.nom} (${z.descripcio})
Franja: ${a.franja}
${a.lloc ? `Lloc de referència: ${a.lloc.nom}\n` : ""}Col·lectiu més afectat: ${a.perfilId}
Indicadors (0–100, soroll alt = dolent): ${ind}
Com hi està cada col·lectiu:
${perfils}`;
}

export const SYSTEM_RECOMANA = `${BASE}

La teva tasca: proposar a la Paeria actuacions concretes a partir de l'estat de la ciutat (o d'un grup de queixes, si te'l donen).

Regles:
- Proposa exactament 3 actuacions, fetes amb accions del catàleg (1 a 3 accions cadascuna, intensitat 0.5–1.5), cadascuna en un barri concret ("zonaId") i en la franja on més es nota el problema ("franja").
- Han d'atacar problemes reals de les dades: col·lectius amb satisfacció baixa, desigualtats entre col·lectius (uns molt més satisfets que altres) o el tema de les queixes.
- Han de ser diferents entre si (no tres variants del mateix). Cap és "la bona": cada una té conseqüències.
- "perque": una frase que digui quin problema ataca i qui hi pot sortir perdent. Parla de col·lectius (gent gran, joves, comerç...), mai de persones amb nom.
- "titol": curt (màxim 8 paraules).`;

/** Resum de la ciutat per a la IA: barris pitjor valorats, desigualtats i temes. */
export function descriuCiutat(estat: EstatCiutat, focus?: { zonaId: string; tema: string; n: number }): string {
  const barris = Object.keys(ZONES_DATA)
    .map((id) => diagnosiGeneral(estat, id as keyof typeof ZONES_DATA))
    .sort((a, b) => a.satisfaccio - b.satisfaccio)
    .map((d) => {
      const c = d.conflictePrincipal;
      const pitjor = d.perfils.find((p) => p.presencia >= 0.3);
      return `- ${d.zonaId} (${ZONES_DATA[d.zonaId].nom}): satisfacció ${d.satisfaccio}, desigualtat entre col·lectius ${d.conflicte}${
        c ? `, diferència més gran: ${PERFILS_DATA[c.alt].collectiu} molt més satisfet que ${PERFILS_DATA[c.baix].collectiu}${c.tema ? ` per ${INDICADOR_DEFS[c.tema]?.nom}` : ""}` : ""
      }${pitjor ? `; pitjor: ${PERFILS_DATA[pitjor.perfilId].collectiu} (${pitjor.satisfaccio}) per ${pitjor.preocupacions.slice(0, 2).map((i) => INDICADOR_DEFS[i]?.nom).join(", ") || "res greu"}` : ""}`;
    })
    .join("\n");
  const temes = temesCiutat(estat)
    .map((t) => `${INDICADOR_DEFS[t.tema]?.nom}: ${t.valor}`)
    .join(", ");
  const f = focus
    ? `\n\nFOCUS: ${focus.n} o més persones de ${ZONES_DATA[focus.zonaId as keyof typeof ZONES_DATA]?.nom ?? focus.zonaId} s'han queixat de ${INDICADOR_DEFS[focus.tema]?.nom.toLowerCase() ?? focus.tema}. Les 3 actuacions han de buscar un acord sobre aquesta queixa en aquest barri.`
    : "";
  return `Barris (de pitjor a millor):\n${barris}\n\nTemes a la ciutat (0 malament, 100 bé): ${temes}${f}`;
}

export const SYSTEM_SIMILAR = `Ets l'assistent de propostes ciutadanes de Lleida. Et donen una proposta nova i la llista de propostes que ja existeixen.

Digues si la nova és essencialment la mateixa idea que alguna d'existent: mateix problema, mateix lloc o barri (o tota la ciutat) i solució equivalent. Que tractin el mateix tema però amb solucions diferents NO és ser similar.

- "similar": true només si n'hi ha una de pràcticament igual.
- "id": l'id de la més semblant (o null).
- "motiu": una frase en català, amable, que expliqui per què s'assemblen i recomani votar la que ja existeix en lloc de crear-ne una de nova (o null). Refereix-t'hi pel títol, mai per l'id.`;
