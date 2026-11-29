import {
  LLOCS,
  aplicaProposta,
  estatInicial,
  registraQueixa,
  resolRevisio,
  votsSimulats,
  type EstatCiutat,
  type Proposta,
  type Queixa,
} from "@mangala/engine";
import { useState } from "react";
import { PaginaAjuntament } from "./components/PaginaAjuntament";
import { PaginaCiutada } from "./components/PaginaCiutada";
import { PaginaJoc } from "./components/PaginaJoc";
import { MenuCiutada, Portada } from "./components/Portada";
import type { PropostaJoc, PropostaPendent, Vot } from "./propostes";

/**
 * Navegació i estat compartit.
 *
 * - `real`: la Lleida real. Només la canvia l'Ajuntament (validant) o les queixes comptades.
 * - `propostes`: propostes reals (ciutadania, IA o Paeria), que la ciutadania vota.
 * - `vots`: el vot d'aquesta persona a cada proposta (un per proposta, es pot canviar).
 * - `propostesJoc`: les de la partida del joc; viuen apart i no toquen la ciutat real.
 *
 * En el prototip tot viu en memòria del navegador: si recarregues, es torna a començar.
 */
type Pantalla = "portada" | "paeria" | "menu" | "real" | "joc";

let comptador = 0;
const nouId = () => `p${++comptador}`;

const EXEMPLES: Proposta[] = [
  {
    titol: "Il·luminar el camí dels Camps Elisis",
    zonaId: "cappont",
    franja: "nit",
    abast: "lloc",
    lloc: LLOCS.camps_elisis,
    accions: [{ accioId: "il_luminacio", intensitat: 1 }],
    proposant: "ciutadania",
  },
  {
    titol: "Mercat de food trucks els dissabtes a Sant Joan",
    zonaId: "centre_historic",
    franja: "dia",
    abast: "lloc",
    lloc: LLOCS.sant_joan,
    accions: [{ accioId: "mercat_food_trucks", intensitat: 1 }],
    proposant: "ciutadania",
  },
  {
    titol: "Tancar les terrasses de Ricard Vinyes a les 23h",
    zonaId: "universitat",
    franja: "nit",
    abast: "lloc",
    lloc: LLOCS.ricard_vinyes,
    accions: [{ accioId: "limitar_horari_terrasses", intensitat: 1 }],
    proposant: "ciutadania",
  },
];

/** Al joc, a més, una de tota la ciutat per veure com afecta a tots els barris. */
const EXEMPLES_JOC: Proposta[] = [
  ...EXEMPLES,
  {
    titol: "Pla de neteja intensiva a tota la ciutat",
    zonaId: "centre_historic",
    franja: "dia",
    abast: "ciutat",
    accions: [{ accioId: "neteja_intensiva", intensitat: 1 }],
    proposant: "ciutadania",
  },
];

const propostesExemple = (estat: EstatCiutat): PropostaPendent[] =>
  EXEMPLES.map((p) => ({ id: nouId(), proposta: p, origen: "ciutadania", estat: "pendent", vots: votsSimulats(estat, p) }));

const propostesJocInicials = (): PropostaJoc[] => EXEMPLES_JOC.map((p) => ({ id: nouId(), proposta: p, activa: false }));

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("portada");
  const [real, setReal] = useState<EstatCiutat>(estatInicial);
  const [propostes, setPropostes] = useState<PropostaPendent[]>(() => propostesExemple(estatInicial()));
  const [vots, setVots] = useState<Record<string, Vot>>({});
  const [queixes, setQueixes] = useState<Queixa[]>([]);
  const [propostesJoc, setPropostesJoc] = useState<PropostaJoc[]>(propostesJocInicials);
  /** Situació inicial del joc: la Lleida real en el moment d'entrar-hi. */
  const [inicialJoc, setInicialJoc] = useState<EstatCiutat>(real);
  /** Identificador anònim d'aquesta persona: només serveix per a "una persona, una veu". */
  const [autor] = useState(() => `anon-${Math.random().toString(36).slice(2, 8)}`);

  function afegeix(p: Omit<PropostaPendent, "id" | "estat">): string {
    const id = nouId();
    const vots = p.origen === "ia" ? undefined : votsSimulats(real, p.proposta);
    setPropostes((ps) => [{ ...p, id, estat: "pendent", vots }, ...ps]);
    return id;
  }

  function valida(id: string) {
    const p = propostes.find((x) => x.id === id);
    if (!p || p.estat !== "pendent") return;
    setReal((e) => aplicaProposta(e, p.proposta));
    setPropostes((ps) => ps.map((x) => (x.id === id ? { ...x, estat: "validada" } : x)));
  }

  const rebutja = (id: string) =>
    setPropostes((ps) => ps.map((x) => (x.id === id ? { ...x, estat: "rebutjada" } : x)));

  /** Un vot per proposta; tornar a prémer el mateix el retira. */
  const vota = (id: string, v: Vot) =>
    setVots((vs) => {
      const nous = { ...vs };
      if (nous[id] === v) delete nous[id];
      else nous[id] = v;
      return nous;
    });

  function queixa(q: Omit<Queixa, "estat" | "id" | "autor" | "moment">): Queixa["estat"] {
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

  switch (pantalla) {
    case "portada":
      return <Portada onTria={(r) => setPantalla(r === "paeria" ? "paeria" : "menu")} />;
    case "menu":
      return (
        <MenuCiutada
          onTria={(p) => {
            if (p === "joc") setInicialJoc(real);
            setPantalla(p);
          }}
          onTorna={() => setPantalla("portada")}
        />
      );
    case "paeria":
      return (
        <PaginaAjuntament
          real={real}
          propostes={propostes}
          queixes={queixes}
          vots={vots}
          onAfegeix={afegeix}
          onValida={valida}
          onRebutja={rebutja}
          onRevisaQueixes={revisaQueixes}
          onSimulaOnada={simulaOnada}
          onSurt={() => setPantalla("portada")}
        />
      );
    case "real":
      return (
        <PaginaCiutada
          real={real}
          propostes={propostes}
          vots={vots}
          onVota={vota}
          onAfegeix={afegeix}
          onQueixa={queixa}
          onSurt={() => setPantalla("menu")}
        />
      );
    case "joc":
      return (
        <PaginaJoc
          inicial={inicialJoc}
          propostes={propostesJoc}
          onCommuta={(id) => setPropostesJoc((ps) => ps.map((p) => (p.id === id ? { ...p, activa: !p.activa } : p)))}
          onEsborra={(id) => setPropostesJoc((ps) => ps.filter((p) => p.id !== id))}
          onAfegeix={(p) => setPropostesJoc((ps) => [{ id: nouId(), proposta: p, activa: true }, ...ps])}
          onRestaura={() => setPropostesJoc(propostesJocInicials())}
          onSurt={() => setPantalla("menu")}
        />
      );
  }
}
