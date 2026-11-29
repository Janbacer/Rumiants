import { estatInicial, type EstatCiutat, type InformeSimulacio } from "@mangala/engine";
import { useState } from "react";
import { novaProposta, propostesExemple, tancaConsulta, type PropostaFormal } from "./consulta";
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
      onReinicia={() => {}}
      onSurt={surtCiutada}
    />
  );
}
