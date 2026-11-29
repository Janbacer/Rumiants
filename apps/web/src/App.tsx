import {
  LLOCS,
  aplicaPropostes,
  registraQueixa,
  votsSimulats,
  type EstatCiutat,
  type Proposta,
  type Queixa,
} from "@mangala/engine";
import { useMemo, useState } from "react";
import { PaginaAjuntament } from "./components/PaginaAjuntament";
import { PaginaCiutada } from "./components/PaginaCiutada";
import { PaginaJoc } from "./components/PaginaJoc";
import { Entrada, alies, type Sessio } from "./components/Entrada";
import { MenuCiutada, Portada } from "./components/Portada";
import { nouUid, useCompartit } from "./compartit";
import { pesQueixa, pesVot, type PropostaJoc, type PropostaPendent, type Vot } from "./propostes";

/**
 * Navegació i estat compartit.
 *
 * - `base`: la Lleida de partida amb les queixes comptades.
 * - `real`: `base` + les propostes validades, en l'ordre en què es van validar. Així desfer una
 *   validació (o un rebuig) és tornar-la a pendent i la ciutat es recalcula sola.
 * - `propostes`: propostes reals (ciutadania, IA o Paeria), que la ciutadania vota.
 * - `vots`: el vot d'aquesta persona a cada proposta (un per proposta, es pot canviar).
 * - `propostesJoc`: les de la partida del joc; viuen apart i no toquen la ciutat real.
 *
 * En el prototip tot viu en memòria del navegador: si recarregues, es torna a començar.
 */
type Pantalla = "portada" | "entrada-paeria" | "entrada-ciutada" | "paeria" | "menu" | "real" | "joc";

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

const propostesJocInicials = (): PropostaJoc[] => EXEMPLES_JOC.map((p) => ({ id: nouId(), proposta: p, activa: false }));

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("portada");
  // Lleida real compartida entre dispositius (registre d'esdeveniments al servidor).
  const { estat: compartit, envia } = useCompartit();
  const { base, propostes, queixes, vots } = compartit;
  const real = useMemo(
    () =>
      aplicaPropostes(
        base,
        propostes
          .filter((p) => p.estat === "validada")
          .sort((a, b) => (a.validadaEn ?? 0) - (b.validadaEn ?? 0))
          .map((p) => p.proposta),
      ),
    [base, propostes],
  );
  const [propostesJoc, setPropostesJoc] = useState<PropostaJoc[]>(propostesJocInicials);
  /** Situació inicial del joc: la Lleida real en el moment d'entrar-hi. */
  const [inicialJoc, setInicialJoc] = useState<EstatCiutat>(real);
  /** Sessions anònimes (una per rol). L'id és una empremta: serveix per a "una persona, una veu". */
  const [sessioPaeria, setSessioPaeria] = useState<Sessio | null>(null);
  const [sessioCiutada, setSessioCiutada] = useState<Sessio | null>(null);
  const autor = sessioCiutada?.id ?? "anonim";
  const barri = sessioCiutada?.barri ?? null;
  const usuariCiutada = sessioCiutada
    ? `Veí/veïna anònim ${alies(sessioCiutada)}${barri ? ` · ${real.zones[barri].nom}` : ""}`
    : "";

  function afegeix(p: Omit<PropostaPendent, "id" | "estat">): string {
    const id = `p-${nouUid()}`;
    const vots = p.origen === "ia" ? undefined : votsSimulats(real, p.proposta);
    envia({ tipus: "proposta", dades: { ...p, id, estat: "pendent", vots } });
    return id;
  }

  function valida(id: string) {
    const p = propostes.find((x) => x.id === id);
    if (!p || p.estat !== "pendent") return;
    envia({ tipus: "decisio", dades: { id, estat: "validada", validadaEn: Date.now() } });
  }

  /** Desfà una validació o un rebuig (per si s'ha premut sense voler): torna a pendent. */
  const desfes = (id: string) => envia({ tipus: "decisio", dades: { id, estat: "pendent" } });

  const rebutja = (id: string) => envia({ tipus: "decisio", dades: { id, estat: "rebutjada" } });

  /** Un vot per proposta i persona; tornar a prémer el mateix el retira. Al teu barri pesa el doble. */
  function vota(id: string, v: Vot) {
    const p = propostes.find((x) => x.id === id);
    if (!p) return;
    const actual = vots[id]?.[autor]?.vot;
    envia({ tipus: "vot", dades: { id, autor, vot: actual === v ? null : v, pes: pesVot(p, barri) } });
  }

  function queixa(q: Omit<Queixa, "estat" | "id" | "autor" | "moment">): Queixa["estat"] {
    const nova = { ...q, pes: pesQueixa(q.zonaId, barri), id: `q-${nouUid()}`, autor, moment: Date.now() };
    // L'estat (comptada, repetida, en revisió) es calcula igual aquí que a tots els dispositius.
    const r = registraQueixa(base, queixes, nova);
    envia({ tipus: "queixa", dades: nova });
    return r.queixa.estat;
  }

  /** Revisa un grup de queixes d'una onada d'un sol cop. */
  const revisaQueixes = (ids: string[], valida: boolean) => envia({ tipus: "revisio", dades: { ids, valida } });

  /** Per a la demo: moltes queixes iguals de comptes nous en pocs minuts. */
  function simulaOnada() {
    const ara = Date.now();
    for (let i = 0; i < 7; i++) {
      envia({
        tipus: "queixa",
        dades: {
          id: `onada-${nouUid()}`,
          autor: `nou-${ara}-${i}`,
          zonaId: "pardinyes",
          franja: "dia",
          tema: "neteja",
          text: "El parc està ple de brutícia i ningú no fa res.",
          moment: ara + i * 1000,
        },
      });
    }
  }

  switch (pantalla) {
    case "portada":
      return (
        <Portada
          estat={real}
          onTria={(r) =>
            setPantalla(r === "paeria" ? (sessioPaeria ? "paeria" : "entrada-paeria") : sessioCiutada ? "menu" : "entrada-ciutada")
          }
        />
      );
    case "entrada-paeria":
    case "entrada-ciutada": {
      const rol = pantalla === "entrada-paeria" ? "paeria" : "ciutada";
      return (
        <Entrada
          key={rol}
          rol={rol}
          estat={real}
          onEntra={(s) => {
            if (rol === "paeria") {
              setSessioPaeria(s);
              setPantalla("paeria");
            } else {
              setSessioCiutada(s);
              setPantalla("menu");
            }
          }}
          onTorna={() => setPantalla("portada")}
        />
      );
    }
    case "menu":
      return (
        <MenuCiutada
          estat={real}
          usuari={usuariCiutada}
          onTancaSessio={() => {
            setSessioCiutada(null);
            setPantalla("portada");
          }}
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
          usuari={sessioPaeria ? `Personal de la Paeria ${alies(sessioPaeria)}` : ""}
          onAfegeix={afegeix}
          onValida={valida}
          onRebutja={rebutja}
          onDesfes={desfes}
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
          jo={autor}
          barri={barri}
          usuari={usuariCiutada}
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
          usuari={usuariCiutada}
          barri={barri}
          onSurt={() => setPantalla("menu")}
        />
      );
  }
}
