import { Agent } from "@mastra/core/agent";
import { createTool } from "@mastra/core/tools";
import { ACCIONS, PERFILS_DATA, ZONES, simula, type EstatCiutat, type Proposta } from "@mangala/engine";
import { z } from "zod";
import { CATALEG } from "./prompts";

/**
 * Mediadora com a agent (Mastra + Gemini).
 *
 * L'agent no inventa xifres: té una eina, `simula_proposta`, que crida el nostre motor
 * determinista. Prova versions de la proposta (afegir, treure o ajustar accions), mira qui
 * hi guanya i qui hi perd, i torna la versió amb més acord. El servidor la torna a simular
 * per comprovar-ho abans d'ensenyar-la.
 */
const accioIds = ACCIONS.map((a) => a.id) as [string, ...string[]];

const SchemaAccions = z.array(z.object({ accioId: z.enum(accioIds), intensitat: z.number().min(0.5).max(1.5) })).min(1).max(4);

const INSTRUCCIONS = `Ets la mediadora de "Convivència en Joc", a Lleida. Parles en català.
Et donen una proposta i el seu impacte. La teva feina és trobar una versió que més col·lectius acceptin
sense que cap hi perdi gaire. No hi ha solucions perfectes.

Com treballes:
1. Mira qui no l'accepta i per què.
2. Prova variacions amb l'eina simula_proposta (afegir una acció del catàleg, treure'n una o ajustar-ne la intensitat entre 0.5 i 1.5).
   Prova com a mínim 3 versions diferents.
3. Queda't amb la de més consens. Si cap millora, torna la més semblant a l'original i digues-ho.

Mai inventis números: només els que et torna l'eina. Mai parlis de persones concretes ni de grups per origen, religió, gènere o edat.
"perque" ha de ser una o dues frases planeres, com ho diria una mediadora de barri.

Catàleg d'accions:
${CATALEG}`;

export async function buscaAcord(estat: EstatCiutat, original: Proposta) {
  let proves = 0;
  const simulaProposta = createTool({
    id: "simula_proposta",
    description:
      "Simula una versió de la proposta amb el motor de Convivència en Joc i torna el consens (% que l'accepta), el canvi d'equitat i, per a cada col·lectiu, quant hi guanya o hi perd.",
    inputSchema: z.object({ accions: SchemaAccions }),
    outputSchema: z.object({
      consens: z.number(),
      equitat: z.number(),
      collectius: z.array(z.object({ collectiu: z.string(), canvi: z.number(), accepta: z.boolean() })),
    }),
    execute: async ({ accions }) => {
      proves++;
      const { informe } = simula(estat, { ...original, accions });
      return {
        consens: informe.consens,
        equitat: Math.round((informe.equitatDespres - informe.equitatAbans) * 10) / 10,
        collectius: informe.impactes.map((i) => ({
          collectiu: PERFILS_DATA[i.perfilId].collectiu,
          canvi: i.delta,
          accepta: i.accepta,
        })),
      };
    },
  });

  const model = process.env.GEMINI_MODEL_RAPID || process.env.GEMINI_MODEL || "gemini-3.8-flash";
  // El router de models de Mastra llegeix la clau de Google d'aquesta variable.
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.GEMINI_API_KEY) {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = process.env.GEMINI_API_KEY;
  }
  const agent = new Agent({
    id: "mediadora",
    name: "Mediadora",
    instructions: INSTRUCCIONS,
    model: `google/${model}`,
    tools: { simulaProposta },
  });

  const abans = simula(estat, original).informe;
  const res = await agent.generate(
    `Proposta: "${original.titol}" a ${original.abast === "ciutat" ? "tota la ciutat" : original.zonaId} (${original.franja}).
Accions actuals: ${JSON.stringify(original.accions)}
Consens actual: ${abans.consens}%.
Qui no l'accepta: ${abans.impactes.filter((i) => !i.accepta).map((i) => `${PERFILS_DATA[i.perfilId].collectiu} (${i.delta})`).join(", ") || "ningú"}.
Barris vàlids: ${ZONES.join(", ")}.`,
    {
      maxSteps: 8,
      structuredOutput: {
        schema: z.object({ titol: z.string(), accions: SchemaAccions, perque: z.string() }),
      },
    },
  );
  const o = res.object;
  if (!o) throw new Error("La mediadora no ha tornat cap proposta.");

  // Mai ens refiem de les xifres de la IA: el motor torna a simular la versió final.
  const proposta: Proposta = { ...original, titol: o.titol, accions: o.accions, proposant: "ia" };
  const despres = simula(estat, proposta).informe;
  return {
    proposta,
    perque: o.perque,
    consensAbans: abans.consens,
    consensDespres: despres.consens,
    proves,
  };
}
