import {
  LLOCS,
  estatInicial,
  registraQueixa,
  resolRevisio,
  simula,
  votsSimulats,
  type EstatCiutat,
  type Proposta,
  type Queixa,
} from "@mangala/engine";
import { useState } from "react";
import { Portada } from "./components/Portada";
import { Vista, type PropostaPendent, type Rol } from "./components/Vista";

/**
 * Navegació i estat compartit entre els dos rols.
 *
 * - `real`: la ciutat real. Només la canvia l'Ajuntament quan valida una proposta.
 * - `propostes`: totes les propostes (de la ciutadania, de la IA o de la Paeria).
 * - `actives`: les que el jugador té activades a la seva partida (la seva ciutat = real + actives).
 * - `queixes`: comentaris de la ciutadania, ja moderats.
 *
 * En el prototip tot viu en memòria del navegador: si recarregues, es torna a començar.
 */
let comptador = 0;
const nouId = () => `p${++comptador}`;

function propostesExemple(estat: EstatCiutat): PropostaPendent[] {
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
    {
      titol: "Tancar les terrasses de Ricard Vinyes a les 23h",
      zonaId: "universitat",
      franja: "nit",
      lloc: LLOCS.ricard_vinyes,
      accions: [{ accioId: "limitar_horari_terrasses", intensitat: 1 }],
      proposant: "ciutadania",
    },
  ];
  return llista.map((p) => ({ id: nouId(), proposta: p, origen: "ciutadania", estat: "pendent", vots: votsSimulats(estat, p) }));
}

export default function App() {
  const [rol, setRol] = useState<Rol | null>(null);
  const [real, setReal] = useState<EstatCiutat>(estatInicial);
  const [propostes, setPropostes] = useState<PropostaPendent[]>(() => propostesExemple(estatInicial()));
  const [actives, setActives] = useState<string[]>([]);
  const [queixes, setQueixes] = useState<Queixa[]>([]);
  /** Identificador anònim d'aquesta persona: només serveix per a "una persona, una veu". */
  const [autor] = useState(() => `anon-${Math.random().toString(36).slice(2, 8)}`);

  function afegeix(p: Omit<PropostaPendent, "id" | "estat">): string {
    const id = nouId();
    const vots = p.origen === "ciutadania" ? votsSimulats(real, p.proposta) : undefined;
    setPropostes((ps) => [{ ...p, id, estat: "pendent", vots }, ...ps]);
    return id;
  }

  function valida(id: string) {
    const p = propostes.find((x) => x.id === id);
    if (!p || p.estat !== "pendent") return;
    setReal((e) => simula(e, p.proposta).estat);
    setPropostes((ps) => ps.map((x) => (x.id === id ? { ...x, estat: "validada" } : x)));
    // Si ja és a la ciutat real, deixa de tenir sentit com a proposta activable al joc.
    setActives((a) => a.filter((x) => x !== id));
  }

  const rebutja = (id: string) =>
    setPropostes((ps) => ps.map((x) => (x.id === id ? { ...x, estat: "rebutjada" } : x)));

  const commuta = (id: string) => setActives((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  function comentari(q: Omit<Queixa, "estat" | "id" | "autor" | "moment">): Queixa["estat"] {
    const r = registraQueixa(real, queixes, { ...q, id: `q${Date.now()}`, autor, moment: Date.now() });
    setReal(r.estat);
    setQueixes((qs) => [r.queixa, ...qs]);
    return r.queixa.estat;
  }

  /** Revisa un grup de queixes d'una onada d'un sol cop (cada una sobre l'estat anterior). */
  function revisaQueixes(ids: string[], valida: boolean) {
    let e = real;
    const noves = new Map<string, Queixa>();
    for (const id of ids) {
      const q = queixes.find((x) => x.id === id);
      if (!q) continue;
      const r = resolRevisio(e, q, valida);
      e = r.estat;
      noves.set(id, r.queixa);
    }
    setReal(e);
    setQueixes((qs) => qs.map((x) => noves.get(x.id) ?? x));
  }

  /** Per a la demo: moltes queixes iguals de comptes nous en pocs minuts. */
  function simulaOnada() {
    let e = real;
    let qs = queixes;
    const ara = Date.now();
    for (let i = 0; i < 7; i++) {
      const r = registraQueixa(e, qs, {
        id: `onada${ara}-${i}`,
        autor: `nou-${ara}-${i}`,
        zonaId: "pardinyes",
        franja: "dia",
        tema: "neteja",
        text: "El parc està ple de brutícia i ningú no fa res.",
        moment: ara + i * 1000,
      });
      e = r.estat;
      qs = [r.queixa, ...qs];
    }
    setReal(e);
    setQueixes(qs);
  }

  if (!rol) return <Portada onTria={setRol} />;

  return (
    <Vista
      key={rol}
      rol={rol}
      real={real}
      propostes={propostes}
      queixes={queixes}
      actives={actives}
      onAfegeix={afegeix}
      onValida={valida}
      onRebutja={rebutja}
      onCommuta={commuta}
      onComentari={comentari}
      onRevisaQueixes={revisaQueixes}
      onSimulaOnada={simulaOnada}
      onSurt={() => setRol(null)}
    />
  );
}
