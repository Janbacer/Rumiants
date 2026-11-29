import {
  estatInicial,
  registraQueixa,
  resolRevisio,
  type EstatCiutat,
  type InformeSimulacio,
  type Queixa,
} from "@mangala/engine";
import { useState } from "react";
import { novaProposta, propostesExemple, tancaConsulta, type PropostaFormal } from "./consulta";
import { Participa, type PerfilCiutada } from "./components/Participa";
import { MenuCiutada, Portada, type Pantalla } from "./components/Portada";
import { Simulador } from "./components/Simulador";
import { Valorar } from "./components/Valorar";

/**
 * Navegació i estat compartit.
 *
 * - `real`: la ciutat real. Només la canvia la Paeria (decisions i propostes aprovades).
 * - `joc`: la còpia del ciutadà que juga. Comença igual que la real i no la toca.
 * - `propostes`: les propostes formals de la ciutadania i la seva consulta.
 *
 * En el prototip tot viu en memòria del navegador: si recarregues, es torna a començar.
 */
export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("portada");
  const [inicialReal, setInicialReal] = useState<EstatCiutat>(estatInicial);
  const [real, setReal] = useState<EstatCiutat>(inicialReal);
  const [inicialJoc, setInicialJoc] = useState<EstatCiutat>(inicialReal);
  const [joc, setJoc] = useState<EstatCiutat>(inicialReal);
  const [propostes, setPropostes] = useState<PropostaFormal[]>(propostesExemple);
  const [queixes, setQueixes] = useState<Queixa[]>([]);
  const [perfil, setPerfil] = useState<PerfilCiutada | null>(null);
  /** Identificador anònim d'aquesta persona (en la versió real vindria de l'idCAT, xifrat). */
  const [autor] = useState(() => `anon-${Math.random().toString(36).slice(2, 8)}`);

  /** Queixa moderada → regles de participació del motor (una veu per persona, onades). */
  function afegeixQueixa(nova: Omit<Queixa, "estat">): Queixa {
    const r = registraQueixa(real, queixes, nova);
    setReal(r.estat);
    setQueixes((qs) => [r.queixa, ...qs]);
    return r.queixa;
  }

  /** Revisa un grup de queixes d'una onada d'un sol cop (cada una aplica sobre l'estat anterior). */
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

  /** Per a la demo: arriben moltes queixes iguals de comptes nous en pocs minuts. */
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

  function entra(p: Pantalla) {
    if (p === "joc") {
      // Cada partida comença amb la ciutat real tal com està ara.
      const copia = structuredClone(real);
      setInicialJoc(copia);
      setJoc(copia);
    }
    setPantalla(p);
  }

  const presenta = (informe: InformeSimulacio) => setPropostes((ps) => [novaProposta(informe), ...ps]);

  function resol(id: string, aprovada: boolean) {
    setPropostes((ps) => ps.map((p) => (p.id === id ? { ...p, estat: aprovada ? "aprovada" : "rebutjada" } : p)));
  }

  const tancaConsultes = () => setPropostes((ps) => ps.map((p) => tancaConsulta(p, real)));

  function vota(id: string, vot: "favor" | "contra") {
    setPropostes((ps) => ps.map((p) => (p.id === id && !p.votUsuari ? { ...p, votUsuari: vot } : p)));
  }

  const surtCiutada = () => setPantalla("menu-ciutada");

  if (pantalla === "portada") return <Portada onTria={entra} />;
  if (pantalla === "menu-ciutada")
    return <MenuCiutada onTria={entra} enConsulta={propostes.filter((p) => p.estat === "consulta").length} />;
  if (pantalla === "valorar") return <Valorar propostes={propostes} onVota={vota} onTorna={surtCiutada} />;
  if (pantalla === "participa")
    return (
      <Participa
        estat={real}
        perfil={perfil}
        queixes={queixes}
        autor={autor}
        onPerfil={setPerfil}
        onQueixa={afegeixQueixa}
        onTorna={surtCiutada}
      />
    );

  if (pantalla === "paeria")
    return (
      <Simulador
        key="paeria"
        rol="paeria"
        estat={real}
        setEstat={setReal}
        inicial={inicialReal}
        propostes={propostes}
        onPresenta={presenta}
        onResol={resol}
        onTancaConsultes={tancaConsultes}
        queixes={queixes}
        onRevisaQueixes={revisaQueixes}
        onSimulaOnada={simulaOnada}
        onReinicia={() => {
          const e = estatInicial();
          setInicialReal(e);
          setReal(e);
          setPropostes(propostesExemple());
        }}
        onSurt={() => setPantalla("portada")}
      />
    );

  if (pantalla === "joc")
    return (
      <Simulador
        key="joc"
        rol="joc"
        estat={joc}
        setEstat={setJoc}
        inicial={inicialJoc}
        estatReal={real}
        propostes={propostes}
        onPresenta={presenta}
        onResol={resol}
        onTancaConsultes={tancaConsultes}
        queixes={queixes}
        onRevisaQueixes={revisaQueixes}
        onSimulaOnada={simulaOnada}
        onReinicia={() => entra("joc")}
        onSurt={surtCiutada}
      />
    );

  // Proposta formal: es calcula sobre la ciutat real, però no la canvia.
  return (
    <Simulador
      key="proposta"
      rol="ciutada"
      estat={real}
      setEstat={() => {}}
      inicial={inicialReal}
      propostes={propostes}
      onPresenta={presenta}
      onResol={resol}
      onTancaConsultes={tancaConsultes}
      queixes={queixes}
      onRevisaQueixes={revisaQueixes}
      onSimulaOnada={simulaOnada}
      onReinicia={() => {}}
      onSurt={surtCiutada}
    />
  );
}
