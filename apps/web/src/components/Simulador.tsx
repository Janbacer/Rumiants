import {
  CONSENS_MINIM_PRESENTAR,
  COST_MAXIM_PROPOSTA,
  INDICADOR_DEFS,
  LLOCS,
  PERFILS_DATA,
  PRESSUPOST_MANDAT,
  TORNS_MANDAT,
  ZONES_DATA,
  alertesPartida,
  aplicaCanvis,
  avaluaPresentacio,
  avancaTorn,
  balancMandat,
  simula,
  type Alerta,
  type EstatCiutat,
  type Queixa,
  type Franja,
  type InformeSimulacio,
  type Lloc,
  type Proposta,
  type ZoneId,
} from "@mangala/engine";
import { useMemo, useRef, useState } from "react";
import { api, type Interpretacio, type Mediacio, type Reaccio, type SituacioIA } from "../api";
import { Balanc } from "./Balanc";
import { PanellSituacio } from "./PanellSituacio";
import { signe } from "../colors";
import { Informe } from "./Informe";
import { MAPBOX_TOKEN, Mapa, type VistaMapa } from "./Mapa";
import { PanellBarri } from "./PanellBarri";
import { CONF_MAX, SAT_MAX, SAT_MIN, colorConflicte, colorSatisfaccio } from "../colors";
import { autoria, type PropostaFormal } from "../consulta";
import { amb, paraulaSatisfaccio } from "../text";

/**
 * On és el lloc que esmenta la proposta. Primer els llocs coneguts; si no hi és,
 * el busquem amb el geocodificador de Mapbox dins dels límits de Lleida.
 */
async function resolLloc(r: Interpretacio): Promise<Lloc | undefined> {
  const conegut = r.llocId ? LLOCS[r.llocId] : undefined;
  if (conegut) return { nom: conegut.nom, coordenades: conegut.coordenades };
  if (!r.llocNom || !MAPBOX_TOKEN) return undefined;
  try {
    const url =
      "https://api.mapbox.com/search/geocode/v6/forward?limit=1&language=ca&bbox=0.58,41.585,0.665,41.648" +
      `&q=${encodeURIComponent(`${r.llocNom}, Lleida`)}&access_token=${MAPBOX_TOKEN}`;
    const d = (await fetch(url).then((x) => x.json())) as { features?: { geometry: { coordinates: [number, number] } }[] };
    const c = d.features?.[0]?.geometry.coordinates;
    return c ? { nom: r.llocNom, coordenades: c } : undefined;
  } catch {
    return undefined;
  }
}

type Mode = "apren" | "proposa" | "propostes" | "queixes";

/**
 * Qui fa servir el simulador:
 * - "paeria": la ciutat real. Decideix, revisa propostes ciutadanes i tanca consultes.
 * - "joc": una còpia de la ciutat per jugar a governar. Es pot comparar amb la realitat.
 * - "ciutada": escriure una proposta formal i enviar-la a consulta.
 */
export type Rol = "paeria" | "joc" | "ciutada";

const ROL_ETIQUETA: Record<Rol, string> = {
  paeria: "🏛️ Paeria · ciutat real",
  joc: "🎮 Joc · ciutat simulada",
  ciutada: "📝 Proposta ciutadana",
};
/**
 * Qui fa la proposta determina què pot fer el jugador:
 * - "situacio": jugues com a Paeria i decideixes.
 * - "ciutada": jugues com a ciutadà/entitat/empresa i només pots presentar-la.
 */
type Origen = "situacio" | "ciutada";

export function Simulador(props: {
  rol: Rol;
  estat: EstatCiutat;
  setEstat: (e: EstatCiutat) => void;
  /** Estat al començament del mandat o de la partida, per al balanç. */
  inicial: EstatCiutat;
  /** Només al joc: la ciutat real, per comparar-la. */
  estatReal?: EstatCiutat;
  propostes: PropostaFormal[];
  onPresenta: (inf: InformeSimulacio) => void;
  onResol: (id: string, aprovada: boolean) => void;
  onTancaConsultes: () => void;
  queixes: Queixa[];
  onRevisaQueixa: (id: string, valida: boolean) => void;
  onSimulaOnada: () => void;
  onReinicia: () => void;
  onSurt: () => void;
}) {
  const { rol, estat, setEstat, inicial } = props;
  /** Alertes ja tractades (barri:franja). */
  const [resoltes, setResoltes] = useState<string[]>([]);
  const [alertaSel, setAlertaSel] = useState<Alerta | null>(null);
  const [situacioIA, setSituacioIA] = useState<SituacioIA | null>(null);
  /** Proposta ciutadana que la Paeria està revisant (id). */
  const [revisant, setRevisant] = useState<string | null>(null);
  /** Al joc: mirar la ciutat real en lloc de la simulada (només lectura). */
  const [realitat, setRealitat] = useState(false);
  const [acabat, setAcabat] = useState(false);
  const [franja, setFranja] = useState<Franja>("nit");
  const [zonaSel, setZonaSel] = useState<ZoneId | null>(null);
  const [vista, setVista] = useState<VistaMapa>("satisfaccio");
  const [mode, setMode] = useState<Mode>(rol === "ciutada" ? "proposa" : "apren");

  const [proposta, setProposta] = useState<Proposta | null>(null);
  const [origen, setOrigen] = useState<Origen>("situacio");
  const [avis, setAvis] = useState<string | null>(null);
  const [interpretacio, setInterpretacio] = useState<Interpretacio | null>(null);
  const [veus, setVeus] = useState<Reaccio[] | null>(null);
  const [mediacio, setMediacio] = useState<Mediacio | null>(null);
  const [carregant, setCarregant] = useState<null | "interpreta" | "veus" | "media" | "situacio">(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const peticio = useRef(0);

  // El motor és instantani: la simulació es recalcula sempre que canvia la proposta.
  const resultat = useMemo(() => (proposta ? simula(estat, proposta) : null), [estat, proposta]);
  const informe = resultat?.informe ?? null;
  const alertes = useMemo(() => alertesPartida(estat, resoltes), [estat, resoltes]);
  const estatMapa = realitat && props.estatReal ? props.estatReal : estat;
  const pendents = props.propostes.filter((p) => p.estat === "consulta" || p.estat === "tancada");
  const resoltesCiutadanes = props.propostes.filter((p) => p.estat === "aprovada" || p.estat === "rebutjada");
  const enRevisio = props.queixes.filter((q) => q.estat === "en_revisio").length;
  const pressupostRestant = PRESSUPOST_MANDAT - estat.pressupostGastat;
  const presentabilitat = useMemo(
    () => (informe && origen === "ciutada" ? avaluaPresentacio(estat, informe) : null),
    [estat, informe, origen],
  );

  async function demanaVeus(inf: InformeSimulacio) {
    const id = ++peticio.current;
    setVeus(null);
    setCarregant("veus");
    try {
      const r = await api.veus(inf);
      if (id === peticio.current) setVeus(r.reaccions);
    } catch (e) {
      if (id === peticio.current) setError(`Veus: ${(e as Error).message}`);
    } finally {
      if (id === peticio.current) setCarregant(null);
    }
  }

  function provaProposta(p: Proposta, o: Origen) {
    setError(null);
    setAvis(null);
    setMediacio(null);
    setOrigen(o);
    setProposta(p);
    setZonaSel(p.zonaId);
    setFranja(p.franja);
    void demanaVeus(simula(estat, p).informe);
  }

  async function interpreta() {
    if (text.trim().length < 3) return;
    setError(null);
    setInterpretacio(null);
    setCarregant("interpreta");
    try {
      const r = await api.interpreta(text, zonaSel ?? undefined);
      setInterpretacio(r);
      if (r.moderacio.acceptable && r.dins_competencia && r.accions.length > 0) {
        provaProposta({
          titol: r.titol,
          zonaId: r.zonaId,
          lloc: await resolLloc(r),
          franja: r.franja,
          accions: r.accions.map((a) => ({ accioId: a.accioId, intensitat: a.intensitat })),
          proposant: "ciutadania",
        }, "ciutada");
      } else {
        setCarregant(null);
      }
    } catch (e) {
      setError(`Interpretació: ${(e as Error).message}`);
      setCarregant(null);
    }
  }

  async function media() {
    if (!informe) return;
    setCarregant("media");
    setError(null);
    try {
      setMediacio(await api.media(informe));
    } catch (e) {
      setError(`Mediació: ${(e as Error).message}`);
    } finally {
      setCarregant(null);
    }
  }

  function tanca() {
    setProposta(null);
    setVeus(null);
    setMediacio(null);
    setInterpretacio(null);
  }

  /** Obre una alerta: la converteix en situació (preparada o escrita per la IA). */
  async function obreAlerta(a: Alerta) {
    tanca();
    setRevisant(null);
    setMode("apren");
    setAlertaSel(a);
    setZonaSel(a.zonaId);
    if (a.franja !== franja) {
      setAvis(a.franja === "nit" ? "🌙 Ara mires la ciutat de nit: aquesta alerta passa de nit." : "☀️ Ara mires la ciutat de dia: aquesta alerta passa de dia.");
    }
    setFranja(a.franja);
    setSituacioIA(null);
    setError(null);
    if (a.situacioId) return;
    const id = ++peticio.current;
    setCarregant("situacio");
    try {
      const r = await api.situacio(estat, a);
      if (id === peticio.current) setSituacioIA(r);
    } catch (e) {
      if (id === peticio.current) setError(`Situació: ${(e as Error).message}`);
    } finally {
      if (id === peticio.current) setCarregant(null);
    }
  }

  /** Mode Paeria: la decisió s'aplica a la ciutat i consumeix pressupost i un torn. */
  function decideix() {
    if (!resultat || !informe) return;
    if (informe.cost > pressupostRestant) {
      setError(`No hi ha prou pressupost: costa ${informe.cost} k€ i en queden ${Math.round(pressupostRestant)}.`);
      return;
    }
    const { estat: seguent, aplicats } = avancaTorn(resultat.estat);
    const clau = alertaSel?.id ?? `${informe.proposta.zonaId}:${informe.proposta.franja}`;
    setResoltes((r) => [...r, clau]);
    if (revisant !== null) props.onResol(revisant, true);
    setRevisant(null);
    setAlertaSel(null);
    setEstat(seguent);
    // Què ha canviat, en concret: qui hi guanya més i qui hi perd més.
    const ordenats = [...informe.impactes].sort((x, y) => y.delta - x.delta);
    const guanya = ordenats[0]!;
    const perd = ordenats[ordenats.length - 1]!;
    const fmt = (i: typeof guanya) =>
      `${amb(PERFILS_DATA[i.perfilId].persona.nom)} passa de ${Math.round(i.abans)} a ${Math.round(i.despres)}`;
    const lloc = `${ZONES_DATA[informe.proposta.zonaId].nom} ${informe.proposta.franja === "nit" ? "de nit" : "de dia"}`;
    const canvis = [guanya.delta > 0 ? fmt(guanya) : null, perd.delta < 0 ? fmt(perd) : null].filter(Boolean).join("; ");
    const retard = aplicats.length
      ? ` Efecte retardat: ${aplicats.map((a) => ZONES_DATA[a.zonaId].nom).join(", ")} rep part de l'activitat desplaçada.`
      : "";
    setAvis(`${lloc}: ${canvis || "pocs canvis"}.${retard}`);
    tanca();
    if (seguent.torn >= TORNS_MANDAT || seguent.pressupostGastat >= PRESSUPOST_MANDAT) setAcabat(true);
  }

  /** La Paeria rebutja una proposta ciutadana: no canvia la ciutat. */
  function rebutja() {
    if (revisant === null || !informe) return;
    props.onResol(revisant, false);
    setAvis(`"${informe.proposta.titol}" rebutjada. Queda a l'historial amb el resultat de la consulta.`);
    setRevisant(null);
    tanca();
  }

  function reinicia() {
    props.onReinicia();
    setResoltes([]);
    setAlertaSel(null);
    setZonaSel(null);
    setAcabat(false);
    tanca();
  }

  /** Mode Proposa: el jugador és ciutadà; la proposta arriba a la Paeria, que és qui decideix. */
  function presenta() {
    if (!informe || !presentabilitat?.presentable) return;
    props.onPresenta(informe);
    setAvis(`"${informe.proposta.titol}" enviada a consulta: 2 setmanes perquè la ciutadania la voti. Després la revisarà la Paeria.`);
    tanca();
  }

  // Les alternatives de la IA es verifiquen amb el motor abans de mostrar-les.
  const alternatives = useMemo(() => {
    if (!mediacio || !proposta || !informe) return [];
    return mediacio.alternatives.map((alt) => {
      const p = aplicaCanvis(proposta, alt.canvis.map((c) => ({ ...c, intensitat: c.intensitat ?? undefined })));
      const inf = simula(estat, { ...p, titol: alt.titol }).informe;
      return { alt, proposta: { ...p, titol: alt.titol }, inf, millora: inf.consens - informe.consens };
    });
  }, [mediacio, proposta, informe, estat]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <Mapa
        estat={estatMapa}
        franja={franja}
        zonaSel={zonaSel}
        lloc={proposta?.lloc ?? alertaSel?.lloc ?? null}
        vista={vista}
        alertes={realitat || rol === "ciutada" ? [] : alertes}
        onAlerta={(a) => void obreAlerta(a)}
        onZona={(z) => {
          // Clicar un barri tanca el que hi hagi obert i n'obre el retrat.
          if (proposta) tanca();
          setAlertaSel(null);
          setZonaSel(z);
        }}
      />

      {/* Llegenda */}
      <div className="pointer-events-none absolute bottom-4 left-[372px] rounded-xl bg-slate-950/80 px-3 py-2 text-xs backdrop-blur">
        <div className="mb-1 text-slate-300">
          <b className="text-white">{franja === "nit" ? "🌙 De nit" : "☀️ De dia"}</b> ·{" "}
          {vista === "satisfaccio" ? "Satisfacció mitjana del barri" : "Conflicte entre col·lectius"}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">{vista === "satisfaccio" ? `≤${SAT_MIN}` : "0"}</span>
          <div
            className="h-2 w-40 rounded"
            style={{
              background:
                vista === "satisfaccio"
                  ? `linear-gradient(to right, ${colorSatisfaccio(SAT_MIN)}, ${colorSatisfaccio(50)}, ${colorSatisfaccio(SAT_MAX)})`
                  : `linear-gradient(to right, ${colorConflicte(0)}, ${colorConflicte(CONF_MAX / 2)}, ${colorConflicte(CONF_MAX)})`,
            }}
          />
          <span className="text-slate-400">{vista === "satisfaccio" ? `≥${SAT_MAX}` : `≥${CONF_MAX}`}</span>
        </div>
      </div>

      {/* Barra superior */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
        <div className="pointer-events-auto rounded-xl bg-slate-950/80 px-4 py-2 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="text-lg font-black tracking-tight">Convivència en joc</div>
            <button onClick={props.onSurt} className="text-xs text-slate-400 hover:text-white">
              Surt
            </button>
          </div>
          <div className="text-xs text-slate-400">
            {ROL_ETIQUETA[rol]}
            {rol !== "ciutada" && (
              <>
                {" "}
                · decisió {Math.min(estat.torn + 1, TORNS_MANDAT)} de {TORNS_MANDAT} · queden{" "}
                {Math.round(pressupostRestant)} k€
              </>
            )}
          </div>
        </div>
        <div className="pointer-events-auto flex gap-2">
        {rol === "joc" && props.estatReal && (
          <div className="flex gap-1 rounded-xl bg-slate-950/80 p-1 backdrop-blur">
            {(
              [
                [false, "🎮 La meva ciutat"],
                [true, "📊 Realitat"],
              ] as const
            ).map(([v, etiqueta]) => (
              <button
                key={String(v)}
                onClick={() => {
                  setRealitat(v);
                  if (v) {
                    tanca();
                    setAlertaSel(null);
                  }
                }}
                className={`rounded-lg px-3 py-1 text-sm ${realitat === v ? "bg-amber-300 text-slate-950" : "text-slate-300"}`}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-1 rounded-xl bg-slate-950/80 p-1 backdrop-blur">
          {(
            [
              ["satisfaccio", "Com estan"],
              ["conflicte", "On hi ha conflicte"],
            ] as const
          ).map(([v, etiqueta]) => (
            <button
              key={v}
              onClick={() => setVista(v)}
              className={`rounded-lg px-3 py-1 text-sm ${vista === v ? "bg-slate-100 text-slate-950" : "text-slate-300"}`}
            >
              {etiqueta}
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-950/80 p-1 backdrop-blur">
          {(["dia", "nit"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFranja(f)}
              className={`rounded-lg px-3 py-1 text-sm ${franja === f ? "bg-slate-100 text-slate-950" : "text-slate-300"}`}
            >
              {f === "dia" ? "☀️ Dia" : "🌙 Nit"}
            </button>
          ))}
        </div>
        </div>
      </header>

      {/* Panell esquerre: entrada */}
      <aside className="absolute bottom-4 left-4 top-24 flex w-[340px] flex-col overflow-hidden rounded-2xl bg-slate-950/85 backdrop-blur">
        <div className="flex border-b border-slate-800">
          {(rol === "paeria"
            ? ([
                ["apren", "Alertes"],
                ["propostes", `Propostes (${pendents.length})`],
                ["queixes", `Queixes${enRevisio ? ` (${enRevisio} ⚠)` : ""}`],
              ] as const)
            : rol === "joc"
              ? ([["apren", "Decideix"]] as const)
              : ([["proposa", "La teva proposta"]] as const)
          ).map(([m, etiqueta]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 py-3 text-sm font-semibold ${mode === m ? "border-b-2 border-white" : "text-slate-400"}`}
            >
              {etiqueta}
            </button>
          ))}
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {mode === "apren" ? (
            <>
              <p className="text-sm text-slate-300">
                <b>{rol === "joc" ? "Jugues a ser la Paeria" : "Ets la Paeria"}.</b> Tens {TORNS_MANDAT} decisions i{" "}
                {PRESSUPOST_MANDAT} k€ per a tot el mandat. No ho podràs arreglar tot: tria on actues.
                {rol === "joc" && " És una còpia de la ciutat: el que facis aquí no canvia la real."}
              </p>
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Pressupost</span>
                  <span className="tabular-nums">
                    {Math.round(pressupostRestant)} / {PRESSUPOST_MANDAT} k€
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded bg-slate-800">
                  <div
                    className="h-full bg-sky-400"
                    style={{ width: `${Math.max(0, (pressupostRestant / PRESSUPOST_MANDAT) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="text-xs uppercase tracking-wider text-slate-400">Alertes a la ciutat</div>
              {alertes.length === 0 && <p className="text-sm text-slate-400">Cap barri en alerta ara mateix.</p>}
              {alertes.map((a) => (
                <button
                  key={a.id}
                  onClick={() => void obreAlerta(a)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    alertaSel?.id === a.id ? "border-white bg-slate-800" : "border-slate-800 hover:bg-slate-900"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {a.lloc ? `${a.lloc.nom} · ` : ""}
                      {ZONES_DATA[a.zonaId].nom} · {a.franja === "nit" ? "🌙" : "☀️"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold text-white ${
                        a.tipus === "conflicte" ? "bg-pink-600" : "bg-red-600"
                      }`}
                    >
                      {a.tipus === "conflicte" ? "Conflicte" : "Malestar"}
                    </span>
                  </div>
                  <div className="mt-1 text-sm">
                    <b>{PERFILS_DATA[a.perfilId].persona.nom}</b> a {Math.round(a.satisfaccio)} (
                    {paraulaSatisfaccio(a.satisfaccio).toLowerCase()})
                    {a.preocupacio ? ` per ${INDICADOR_DEFS[a.preocupacio]?.nom.toLowerCase()}` : ""}
                  </div>
                </button>
              ))}
            </>
          ) : mode === "queixes" ? (
            <>
              <p className="text-sm text-slate-300">
                Queixes de la ciutadania, ja moderades per la IA. Ni la Paeria veu qui les ha fet. Cada persona compta
                una vegada per tema; les onades queden en revisió fins que les valides.
              </p>
              <button
                onClick={props.onSimulaOnada}
                className="w-full rounded-lg border border-dashed border-slate-600 py-2 text-xs text-slate-400 hover:border-slate-400 hover:text-white"
              >
                Demo: simula una onada de queixes des de comptes nous
              </button>
              {props.queixes.length === 0 && (
                <p className="text-sm text-slate-400">
                  Encara no ha arribat cap queixa. (El mapa ja inclou una base de queixes simulades per barri.)
                </p>
              )}
              {props.queixes.map((q) => (
                <div
                  key={q.id}
                  className={`space-y-1 rounded-xl border p-3 text-sm ${
                    q.estat === "en_revisio" ? "border-amber-600 bg-amber-950/30" : "border-slate-800"
                  }`}
                >
                  <div className="flex justify-between gap-2 text-xs text-slate-400">
                    <span>
                      {ZONES_DATA[q.zonaId].nom} · {q.franja === "nit" ? "🌙" : "☀️"} ·{" "}
                      {INDICADOR_DEFS[q.tema]?.nom.toLowerCase()}
                    </span>
                    <span
                      className={
                        q.estat === "comptada"
                          ? "text-emerald-400"
                          : q.estat === "en_revisio"
                            ? "text-amber-300"
                            : "text-slate-500"
                      }
                    >
                      {{ comptada: "Compta", repetida: "Repetida", en_revisio: "En revisió", descartada: "Descartada" }[q.estat]}
                    </span>
                  </div>
                  <p className="text-slate-200">“{q.text}”</p>
                  {q.estat === "en_revisio" && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => props.onRevisaQueixa(q.id, true)}
                        className="flex-1 rounded bg-emerald-700 py-1 text-xs font-semibold hover:bg-emerald-600"
                      >
                        Valida
                      </button>
                      <button
                        onClick={() => props.onRevisaQueixa(q.id, false)}
                        className="flex-1 rounded bg-slate-700 py-1 text-xs font-semibold hover:bg-slate-600"
                      >
                        Descarta
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </>
          ) : mode === "propostes" ? (
            <>
              <p className="text-sm text-slate-300">
                Propostes de la ciutadania. Primer passen 2 setmanes en consulta amb els vots ocults; després les pots
                revisar amb el resultat i aprovar-les o rebutjar-les.
              </p>
              {pendents.some((p) => p.estat === "consulta") && (
                <button
                  onClick={props.onTancaConsultes}
                  className="w-full rounded-lg border border-slate-700 py-2 text-sm hover:border-slate-400"
                >
                  ⏩ Avança 2 setmanes (tanca les consultes)
                </button>
              )}
              {pendents.length === 0 && <p className="text-sm text-slate-400">No hi ha propostes pendents.</p>}
              {pendents.map((p) => {
                const r = p.resultat;
                const pct = r ? Math.round((100 * r.favor) / Math.max(1, r.favor + r.contra)) : null;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setAlertaSel(null);
                      provaProposta(p.informe.proposta, "situacio");
                      setRevisant(p.id);
                    }}
                    className={`w-full rounded-xl border p-3 text-left text-sm transition ${
                      revisant === p.id ? "border-white bg-slate-800" : "border-sky-900 bg-sky-950/40 hover:bg-sky-950"
                    }`}
                  >
                    <div className="font-semibold">{p.informe.proposta.titol}</div>
                    <div className="text-xs text-slate-400">
                      {autoria(p)} · {p.informe.cost} k€
                    </div>
                    <div className="mt-1 text-xs">
                      {r ? (
                        <span className={pct! >= 50 ? "text-emerald-400" : "text-rose-300"}>
                          Consulta tancada: {pct}% a favor ({r.favor} sí · {r.contra} no
                          {r.simulats ? ", vots simulats" : ""})
                        </span>
                      ) : (
                        <span className="text-amber-300">En consulta · resultats ocults</span>
                      )}
                    </div>
                  </button>
                );
              })}
              {resoltesCiutadanes.length > 0 && (
                <div className="space-y-1 border-t border-slate-800 pt-3">
                  <div className="text-xs uppercase tracking-wider text-slate-400">Historial</div>
                  {resoltesCiutadanes.map((p) => (
                    <div key={p.id} className="flex justify-between gap-2 text-sm">
                      <span className="truncate">{p.informe.proposta.titol}</span>
                      <span className={p.estat === "aprovada" ? "text-emerald-400" : "text-rose-300"}>
                        {p.estat === "aprovada" ? "Aprovada" : "Rebutjada"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-300">
                <b>Ets un ciutadà, una entitat o una empresa.</b> Escriu una proposta per a Lleida. No la pots aprovar
                tu: per presentar-la a la Paeria necessites com a mínim un {CONSENS_MINIM_PRESENTAR}% de suport del
                veïnat i un cost de {COST_MAXIM_PROPOSTA} k€ o menys.
              </p>
              {zonaSel && (
                <div className="text-xs text-slate-400">
                  Barri seleccionat: <b>{ZONES_DATA[zonaSel].nom}</b>
                </div>
              )}
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                placeholder="Ex.: Vull fer un mercat de food trucks els dissabtes a la nit a la Plaça de Sant Joan"
                className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm outline-none focus:border-slate-400"
              />
              <button
                onClick={interpreta}
                disabled={carregant !== null || text.trim().length < 3}
                className="w-full rounded-lg bg-white py-2 font-semibold text-slate-950 disabled:opacity-40"
              >
                {carregant === "interpreta" ? "Interpretant…" : "Posa-la a prova"}
              </button>
              {interpretacio && (
                <div className="rounded-lg bg-slate-900 p-3 text-sm">
                  {!interpretacio.moderacio.acceptable ? (
                    <div className="space-y-1">
                      <p className="text-rose-300">🛑 No la podem publicar així. {interpretacio.moderacio.motiu}</p>
                      {interpretacio.moderacio.suggeriment && (
                        <p className="text-slate-300">💡 {interpretacio.moderacio.suggeriment}</p>
                      )}
                    </div>
                  ) : !interpretacio.dins_competencia ? (
                    <p className="text-amber-300">⚠️ {interpretacio.motiu_si_no}</p>
                  ) : (
                    <ul className="space-y-1 text-slate-300">
                      {interpretacio.accions.map((a) => (
                        <li key={a.accioId}>• {a.justificacio}</li>
                      ))}
                      {interpretacio.suposits.map((s) => (
                        <li key={s} className="text-slate-500">
                          ↳ {s}
                        </li>
                      ))}
                    </ul>
                  )}
                  {interpretacio.font === "cache" && <p className="mt-1 text-xs text-slate-500">(resposta desada)</p>}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Panell dret: resultat */}
      {!informe && alertaSel && (
        <aside className="absolute bottom-4 right-4 top-24 w-[400px] overflow-y-auto rounded-2xl bg-slate-950/85 p-4 backdrop-blur">
          <PanellSituacio
            key={alertaSel.id}
            alerta={alertaSel}
            situacioIA={situacioIA}
            carregant={carregant === "situacio"}
            pressupostRestant={pressupostRestant}
            onOpcio={(p) => provaProposta(p, "situacio")}
            onTanca={() => setAlertaSel(null)}
          />
        </aside>
      )}

      {!informe && !alertaSel && zonaSel && (
        <aside className="absolute bottom-4 right-4 top-24 w-[400px] overflow-y-auto rounded-2xl bg-slate-950/85 p-4 backdrop-blur">
          <PanellBarri
            estat={estatMapa}
            privat={rol !== "paeria"}
            queixes={props.queixes}
            zonaId={zonaSel}
            franja={franja}
            alertes={alertes}
            onTanca={() => setZonaSel(null)}
            onAlerta={(a) => void obreAlerta(a)}
            onProposa={() => setMode("proposa")}
          />
        </aside>
      )}

      {informe && (
        <aside className="absolute bottom-4 right-4 top-24 flex w-[400px] flex-col overflow-hidden rounded-2xl bg-slate-950/85 backdrop-blur">
          <div className="flex-1 overflow-y-auto p-4">
            <Informe informe={informe} veus={veus} carregantVeus={carregant === "veus"} />

            {mediacio && (
              <div className="mt-4 space-y-2">
                <div className="text-sm font-semibold">🤝 Mediació</div>
                <p className="text-sm text-slate-300">{mediacio.diagnosi}</p>
                {alternatives.map(({ alt, proposta: p, inf, millora }) => (
                  <button
                    key={alt.titol}
                    onClick={() => provaProposta(p, origen)}
                    className="w-full rounded-lg border border-slate-700 p-3 text-left hover:border-slate-400"
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{alt.titol}</span>
                      <span className={`text-sm font-bold ${millora >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        consens {inf.consens}% ({signe(millora)})
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-300">{alt.explicacio}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Cost {inf.cost} k€ · verificat pel motor
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
          {presentabilitat && (
            <div className="space-y-1 border-t border-slate-800 px-4 py-3 text-sm">
              <div className={presentabilitat.consensOk ? "text-emerald-400" : "text-rose-300"}>
                {presentabilitat.consensOk ? "✓" : "✗"} Suport del veïnat: {informe.consens}% (mínim{" "}
                {CONSENS_MINIM_PRESENTAR}%)
              </div>
              <div className={presentabilitat.costOk ? "text-emerald-400" : "text-rose-300"}>
                {presentabilitat.costOk ? "✓" : "✗"} Cost: {informe.cost} k€ (màxim {COST_MAXIM_PROPOSTA} k€)
              </div>
              {!presentabilitat.consensOk && presentabilitat.faltaConvencer.length > 0 && (
                <div className="text-slate-300">
                  Falta convèncer:{" "}
                  {presentabilitat.faltaConvencer.map((id) => PERFILS_DATA[id].persona.nom).join(", ")}
                </div>
              )}
            </div>
          )}
          <div className="flex gap-2 border-t border-slate-800 p-3">
            <button
              onClick={media}
              disabled={carregant !== null}
              className="flex-1 rounded-lg bg-slate-800 py-2 text-sm font-semibold hover:bg-slate-700 disabled:opacity-40"
            >
              {carregant === "media" ? "Mediant…" : "🤝 Busca un acord"}
            </button>
            {origen === "situacio" ? (
              <>
              <button
                onClick={decideix}
                disabled={informe.cost > pressupostRestant}
                title={informe.cost > pressupostRestant ? "No hi ha prou pressupost" : ""}
                className="flex-1 rounded-lg bg-white py-2 text-sm font-semibold text-slate-950 disabled:opacity-40"
              >
                {revisant !== null ? "Aprova-la" : rol === "joc" ? "Decideix" : "Decideix com a Paeria"}
              </button>
              {revisant !== null && (
                <button
                  onClick={rebutja}
                  className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-semibold hover:bg-slate-700"
                >
                  Rebutja-la
                </button>
              )}
              </>
            ) : (
              <button
                onClick={presenta}
                disabled={!presentabilitat?.presentable}
                title={presentabilitat?.presentable ? "" : "Encara no té prou suport o és massa cara"}
                className="flex-1 rounded-lg bg-white py-2 text-sm font-semibold text-slate-950 disabled:opacity-40"
              >
                Envia-la a consulta
              </button>
            )}
          </div>
        </aside>
      )}

      {alertaSel && informe && (
        <button
          onClick={tanca}
          className="absolute right-[428px] top-24 rounded-lg bg-slate-950/85 px-3 py-1.5 text-xs text-slate-300 backdrop-blur hover:text-white"
        >
          ← Torna a les opcions
        </button>
      )}

      {acabat && <Balanc balanc={balancMandat(inicial, estat)} onReinicia={reinicia} />}

      {avis && !error && (
        <button
          onClick={() => setAvis(null)}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-emerald-900/90 px-4 py-2 text-sm"
        >
          {avis}
        </button>
      )}
      {error && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-rose-900/90 px-4 py-2 text-sm">
          {error}
        </div>
      )}
    </div>
  );
}
