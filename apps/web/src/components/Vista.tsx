import {
  FRANGES,
  INDICADORS,
  INDICADOR_DEFS,
  ZONES,
  ZONES_DATA,
  aplicaPropostes,
  notaCiutat,
  queixesBase,
  simula,
  type EstatCiutat,
  type IndicatorId,
  type Proposta,
  type Queixa,
  type ZoneId,
} from "@mangala/engine";
import { useMemo, useState } from "react";
import { api } from "../api";
import { CONF_MAX, DELTA_MAX, SAT_MAX, SAT_MIN, colorConflicte, colorDelta, colorSatisfaccio, signe } from "../colors";
import { Escriu } from "./Escriu";
import { Impacte } from "./Impacte";
import { Mapa, type VistaMapa } from "./Mapa";
import { Situacio } from "./Situacio";

export type Rol = "paeria" | "joc";

export interface PropostaPendent {
  id: string;
  proposta: Proposta;
  origen: "ciutadania" | "ia" | "paeria";
  perque?: string;
  estat: "pendent" | "validada" | "rebutjada";
  /** Vots de la consulta ciutadana (es donen per fets; simulats en el prototip). */
  vots?: { favor: number; contra: number };
}

const ORIGEN: Record<PropostaPendent["origen"], string> = {
  ciutadania: "🙋 Ciutadania",
  ia: "✨ Recomanació IA",
  paeria: "🏛️ Paeria",
};

/** Queixes agregades: "10+ persones de Universitat s'han queixat del soroll". Mai per sota de 10. */
function grupsQueixes(estat: EstatCiutat, queixes: Queixa[]) {
  const out: { zonaId: ZoneId; tema: IndicatorId; total: number }[] = [];
  for (const zonaId of ZONES) {
    for (const tema of INDICADORS) {
      let total = 0;
      for (const f of FRANGES) total += queixesBase(estat, zonaId, f, tema);
      total += queixes.filter((q) => q.estat === "comptada" && q.zonaId === zonaId && q.tema === tema).length;
      if (total >= 10) out.push({ zonaId, tema, total });
    }
  }
  return out.sort((a, b) => b.total - a.total);
}

const arrodoneix = (n: number) => `${Math.floor(n / 10) * 10}+`;

export function Vista(props: {
  rol: Rol;
  real: EstatCiutat;
  propostes: PropostaPendent[];
  queixes: Queixa[];
  /** Joc: ids de propostes activades a la partida. */
  actives: string[];
  onAfegeix: (p: Omit<PropostaPendent, "id" | "estat">) => string;
  onValida: (id: string) => void;
  onRebutja: (id: string) => void;
  onCommuta: (id: string) => void;
  onComentari: (q: Omit<Queixa, "estat" | "id" | "autor" | "moment">) => Queixa["estat"];
  onRevisaQueixes: (ids: string[], valida: boolean) => void;
  onSimulaOnada: () => void;
  onSurt: () => void;
}) {
  const { rol, real } = props;
  const [pestanya, setPestanya] = useState<"situacio" | "propostes" | "queixes" | "escriu">("situacio");
  const [vista, setVista] = useState<VistaMapa>("satisfaccio");
  const [modeJoc, setModeJoc] = useState<"partida" | "comparacio" | "realitat">("partida");
  const [zonaSel, setZonaSel] = useState<ZoneId | null>(null);
  const [simulant, setSimulant] = useState<string | null>(null);
  const [afegint, setAfegint] = useState(false);
  const [carregantIA, setCarregantIA] = useState<string | null>(null);
  const [avis, setAvis] = useState<string | null>(null);

  // La ciutat del jugador: la real amb les propostes que té activades.
  const activesProp = props.propostes.filter((p) => props.actives.includes(p.id));
  const estatJoc = useMemo(
    () => aplicaPropostes(real, activesProp.map((p) => p.proposta)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [real, props.actives.join(","), props.propostes.length],
  );
  const base = rol === "joc" && modeJoc !== "realitat" ? estatJoc : real;

  const pSim = props.propostes.find((p) => p.id === simulant) ?? null;
  // Simulació: al joc, sobre la partida sense aquesta proposta; a la Paeria, sobre la ciutat real.
  const resultat = useMemo(() => {
    if (!pSim) return null;
    const punt =
      rol === "joc"
        ? aplicaPropostes(real, activesProp.filter((p) => p.id !== pSim.id).map((p) => p.proposta))
        : real;
    return simula(punt, pSim.proposta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pSim, real, rol, props.actives.join(",")]);

  // Què pinta el mapa: en simular a la Paeria, la ciutat amb la proposta aplicada.
  const estatMapa = rol === "paeria" && resultat && pSim?.estat === "pendent" ? resultat.estat : base;
  const vistaMapa: VistaMapa = rol === "joc" && modeJoc === "comparacio" ? "comparacio" : vista;

  const pendents = props.propostes.filter((p) => p.estat === "pendent" && (rol === "paeria" || p.origen !== "ia"));
  const historial = props.propostes.filter((p) => p.estat !== "pendent");
  const grups = useMemo(() => grupsQueixes(real, props.queixes), [real, props.queixes]);
  const onades = useMemo(() => {
    const m = new Map<string, { clau: string; zonaId: ZoneId; tema: IndicatorId; text: string; ids: string[] }>();
    for (const q of props.queixes) {
      if (q.estat !== "en_revisio") continue;
      const clau = `${q.zonaId}:${q.tema}`;
      if (!m.has(clau)) m.set(clau, { clau, zonaId: q.zonaId, tema: q.tema, text: q.text, ids: [] });
      m.get(clau)!.ids.push(q.id);
    }
    return [...m.values()];
  }, [props.queixes]);

  const notaJoc = notaCiutat(estatJoc);
  const notaReal = notaCiutat(real);

  function obre(id: string) {
    const p = props.propostes.find((x) => x.id === id);
    setSimulant(id);
    if (p) setZonaSel(p.proposta.zonaId);
  }

  async function recomana(focus?: { zonaId: ZoneId; tema: IndicatorId; n: number }) {
    setCarregantIA(focus ? `${focus.zonaId}:${focus.tema}` : "general");
    setAvis(null);
    try {
      const r = await api.recomana(real, focus);
      for (const rec of r.recomanacions) {
        props.onAfegeix({
          proposta: { titol: rec.titol, zonaId: rec.zonaId, franja: rec.franja, accions: rec.accions, proposant: "ia" },
          origen: "ia",
          perque: rec.perque,
        });
      }
      setPestanya("propostes");
      setAvis(
        focus
          ? `La IA proposa ${r.recomanacions.length} actuacions per a les queixes de ${INDICADOR_DEFS[focus.tema]?.nom.toLowerCase()} a ${ZONES_DATA[focus.zonaId].nom}.`
          : `La IA ha afegit ${r.recomanacions.length} recomanacions a les propostes pendents.`,
      );
    } catch (e) {
      setAvis(`IA: ${(e as Error).message}`);
    } finally {
      setCarregantIA(null);
    }
  }

  const pestanyes =
    rol === "paeria"
      ? ([
          ["situacio", "Situació"],
          ["propostes", `Propostes (${pendents.length})`],
          ["queixes", `Queixes${onades.length ? " ⚠" : ""}`],
        ] as const)
      : ([
          ["situacio", "Situació"],
          ["propostes", "Propostes"],
          ["escriu", "Escriu"],
        ] as const);

  const capClasse = rol === "joc" ? (modeJoc === "realitat" ? "realitat" : "joc") : "";

  return (
    <div className="relative h-full w-full overflow-hidden">
      <Mapa
        estat={estatMapa}
        referencia={rol === "joc" && modeJoc === "comparacio" ? real : undefined}
        vista={vistaMapa}
        zonaSel={zonaSel}
        lloc={pSim?.proposta.lloc ?? null}
        onZona={(z) => {
          setZonaSel(z);
          setPestanya("situacio");
        }}
      />

      {/* Controls del mapa */}
      <header className="pointer-events-none absolute left-[376px] right-4 top-4 flex flex-wrap items-start gap-2">
        <div className="pointer-events-auto flex flex-wrap gap-2">
          {rol === "joc" && (
            <div className="interruptor">
              {(
                [
                  ["partida", "🎮 La meva partida"],
                  ["comparacio", "⚖️ Comparació"],
                  ["realitat", "📊 Realitat"],
                ] as const
              ).map(([m, etiqueta]) => (
                <button
                  key={m}
                  onClick={() => setModeJoc(m)}
                  className={modeJoc === m ? (m === "realitat" ? "actiu-ambre" : "actiu-joc") : ""}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
          )}
          {!(rol === "joc" && modeJoc === "comparacio") && (
            <div className="interruptor">
              {(
                [
                  ["satisfaccio", "Satisfacció"],
                  ["conflicte", "Conflicte"],
                ] as const
              ).map(([v, etiqueta]) => (
                <button key={v} onClick={() => setVista(v)} className={vista === v ? "actiu" : ""}>
                  {etiqueta}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Llegenda */}
      <div className="panell pointer-events-none absolute bottom-6 left-[376px] rounded-xl px-3 py-2 text-xs">
        <div className="mb-1 text-slate-300">
          {vistaMapa === "comparacio"
            ? "La teva ciutat respecte de la real"
            : vistaMapa === "satisfaccio"
              ? "Satisfacció del barri"
              : "Conflicte entre col·lectius"}
          {rol === "paeria" && resultat && pSim?.estat === "pendent" && (
            <b className="ml-1 text-[var(--groc-clar)]">· simulant</b>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">
            {vistaMapa === "comparacio" ? `−${DELTA_MAX}` : vistaMapa === "satisfaccio" ? `≤${SAT_MIN}` : "0"}
          </span>
          <div
            className="h-2 w-40 rounded"
            style={{
              background:
                vistaMapa === "comparacio"
                  ? `linear-gradient(to right, ${colorDelta(-DELTA_MAX)}, ${colorDelta(0)}, ${colorDelta(DELTA_MAX)})`
                  : vistaMapa === "satisfaccio"
                    ? `linear-gradient(to right, ${colorSatisfaccio(SAT_MIN)}, ${colorSatisfaccio(50)}, ${colorSatisfaccio(SAT_MAX)})`
                    : `linear-gradient(to right, ${colorConflicte(0)}, ${colorConflicte(CONF_MAX / 2)}, ${colorConflicte(CONF_MAX)})`,
            }}
          />
          <span className="text-slate-400">
            {vistaMapa === "comparacio" ? `+${DELTA_MAX}` : vistaMapa === "satisfaccio" ? `≥${SAT_MAX}` : `≥${CONF_MAX}`}
          </span>
        </div>
      </div>

      {/* Panell esquerre */}
      <aside className="panell absolute bottom-0 left-0 top-0 flex w-[360px] flex-col overflow-hidden border-y-0 border-l-0">
        <div className={`cap-panell ${capClasse}`}>
          <div className="min-w-0">
            <h2 className="truncate">
              {rol === "paeria" ? "🏛️ Ajuntament · Paeria" : modeJoc === "realitat" ? "📊 Realitat" : "🎮 Jugador"}
            </h2>
            <div className="text-[11px] font-medium text-white/75">Convivència en Joc · Lleida</div>
          </div>
          <button onClick={props.onSurt} className="xip hover:bg-black/50">
            Surt
          </button>
        </div>
        {rol === "joc" ? (
          <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-[18px] py-2.5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Nota de convivència</div>
              <div className="text-2xl font-black tabular-nums text-green-400">{notaJoc.toFixed(1)}</div>
            </div>
            <div className="text-right text-xs text-slate-400">
              Ciutat real: <b className="text-slate-200">{notaReal.toFixed(1)}</b>
              <div
                className={`font-bold ${notaJoc - notaReal >= 0 ? "text-green-400" : "text-red-400"}`}
              >
                {signe(Math.round((notaJoc - notaReal) * 10) / 10)}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-[18px] py-2 text-xs">
            <span>
              Pressupost gastat: <b className="text-[var(--groc-clar)]">{Math.round(real.pressupostGastat)} k€</b>
            </span>
            <span>
              Validades: <b className="text-[var(--groc-clar)]">{historial.filter((p) => p.estat === "validada").length}</b>
            </span>
          </div>
        )}
        <div className="flex border-b border-white/10 px-2">
          {pestanyes.map(([p, etiqueta]) => (
            <button key={p} onClick={() => setPestanya(p)} className={`pestanya ${pestanya === p ? "activa" : ""}`}>
              {etiqueta}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-[18px] py-4">
          {avis && (
            <button onClick={() => setAvis(null)} className="w-full rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-2.5 text-left text-[13px] text-emerald-200">
              {avis}
            </button>
          )}

          {pestanya === "situacio" && (
            <Situacio
              estat={base}
              referencia={rol === "joc" && modeJoc === "comparacio" ? real : undefined}
              zonaSel={zonaSel}
              privat={rol === "joc"}
              onZona={setZonaSel}
            />
          )}

          {pestanya === "propostes" && (
            <>
              <div className="flex gap-2">
                <button onClick={() => setAfegint((v) => !v)} className={`btn-primari flex-1 py-2 ${rol === "joc" ? "joc" : ""}`}>
                  {afegint ? "✕ Tanca" : "+ Afegeix proposta"}
                </button>
                {rol === "paeria" && (
                  <button onClick={() => void recomana()} disabled={carregantIA !== null} className="btn-secundari flex-1 py-2">
                    {carregantIA === "general" ? "Pensant…" : "✨ Recomanacions IA"}
                  </button>
                )}
              </div>
              {afegint && (
                <div className="targeta p-3">
                  <Escriu
                    modes={["proposta"]}
                    onProposta={(p) => {
                      const id = props.onAfegeix({ proposta: p, origen: rol === "paeria" ? "paeria" : "ciutadania" });
                      if (rol === "joc") props.onCommuta(id);
                      setAfegint(false);
                      obre(id);
                    }}
                  />
                </div>
              )}
              {rol === "joc" && (
                <p className="text-[12px] text-slate-400">
                  Activa o desactiva propostes per veure com canvia la teva ciutat. Sense recomanacions: prova les teves
                  idees.
                </p>
              )}
              <div className="titol-seccio">Pendents</div>
              {pendents.length === 0 && <p className="text-sm text-slate-400">No hi ha propostes pendents.</p>}
              {pendents.map((p) => {
                const actiu = props.actives.includes(p.id);
                return (
                  <div key={p.id} className={`targeta space-y-2 p-3 ${simulant === p.id ? "activa" : ""}`}>
                    <div className="flex items-start gap-2">
                      <button onClick={() => obre(p.id)} className="min-w-0 flex-1 text-left">
                        <div className="text-[13.5px] font-bold leading-snug">{p.proposta.titol}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <span className="badge badge-barri">{ZONES_DATA[p.proposta.zonaId].nom}</span>
                          <span className="badge badge-autor">{ORIGEN[p.origen]}</span>
                          {rol === "paeria" && p.vots && (
                            <span className="badge badge-hora">
                              👍 {p.vots.favor} · 👎 {p.vots.contra}
                            </span>
                          )}
                        </div>
                      </button>
                      {rol === "joc" && (
                        <button
                          role="switch"
                          aria-checked={actiu}
                          aria-label={`Activa ${p.proposta.titol}`}
                          onClick={() => props.onCommuta(p.id)}
                          className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${actiu ? "bg-[var(--blau)]" : "bg-white/15"}`}
                        >
                          <span
                            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${actiu ? "left-[22px]" : "left-0.5"}`}
                          />
                        </button>
                      )}
                    </div>
                    {rol === "paeria" && (
                      <div className="flex gap-1.5">
                        <button onClick={() => obre(p.id)} className="btn-secundari flex-1 py-1.5">
                          Simula
                        </button>
                        <button
                          onClick={() => {
                            props.onValida(p.id);
                            setSimulant(null);
                            setAvis(`"${p.proposta.titol}" validada: la ciutat real ha canviat.`);
                          }}
                          className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-extrabold uppercase hover:bg-emerald-500"
                        >
                          Valida
                        </button>
                        <button
                          onClick={() => {
                            props.onRebutja(p.id);
                            if (simulant === p.id) setSimulant(null);
                          }}
                          className="btn-secundari flex-1 py-1.5"
                        >
                          Rebutja
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {rol === "paeria" && historial.length > 0 && (
                <div className="space-y-1 border-t border-white/10 pt-3">
                  <div className="titol-seccio">Historial</div>
                  {historial.map((p) => (
                    <div key={p.id} className="flex justify-between gap-2 text-[13px]">
                      <span className="truncate">{p.proposta.titol}</span>
                      <span className={p.estat === "validada" ? "text-emerald-400" : "text-rose-300"}>
                        {p.estat === "validada" ? "Validada" : "Rebutjada"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {pestanya === "queixes" && rol === "paeria" && (
            <>
              <p className="text-[13px] text-slate-300">
                Queixes de la ciutadania agrupades per barri i tema. Mai es mostra qui les ha fet ni grups de menys de
                10 persones.
              </p>
              {onades.map((g) => (
                <div key={g.clau} className="targeta space-y-1.5 !border-amber-500/60 !bg-amber-500/10 p-3 text-[13px]">
                  <div className="font-bold text-amber-200">
                    ⚠ {g.ids.length} queixes iguals en pocs minuts · {ZONES_DATA[g.zonaId].nom} ·{" "}
                    {INDICADOR_DEFS[g.tema]?.nom.toLowerCase()}
                  </div>
                  <p className="text-slate-300">Venen de comptes nous. No compten fins que les validis.</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => props.onRevisaQueixes(g.ids, true)}
                      className="flex-1 rounded-md bg-emerald-600 py-1.5 text-xs font-extrabold uppercase hover:bg-emerald-500"
                    >
                      Valida-les
                    </button>
                    <button onClick={() => props.onRevisaQueixes(g.ids, false)} className="btn-secundari flex-1 py-1.5 uppercase">
                      Descarta-les
                    </button>
                  </div>
                </div>
              ))}
              {grups.slice(0, 10).map((g) => (
                <div key={`${g.zonaId}:${g.tema}`} className="targeta space-y-2 p-3">
                  <p className="text-[13.5px]">
                    <b className="text-[var(--groc-clar)]">{arrodoneix(g.total)} persones</b> de{" "}
                    <b>{ZONES_DATA[g.zonaId].nom}</b> s'han queixat de{" "}
                    <b>{INDICADOR_DEFS[g.tema]?.nom.toLowerCase()}</b>.
                  </p>
                  <button
                    onClick={() => void recomana({ zonaId: g.zonaId, tema: g.tema, n: Math.floor(g.total / 10) * 10 })}
                    disabled={carregantIA !== null}
                    className="btn-secundari w-full py-1.5"
                  >
                    {carregantIA === `${g.zonaId}:${g.tema}` ? "Buscant…" : "🤝 Busca un acord"}
                  </button>
                </div>
              ))}
              <button
                onClick={props.onSimulaOnada}
                className="w-full rounded-lg border border-dashed border-white/20 py-2 text-xs text-slate-400 hover:border-white/40 hover:text-white"
              >
                Demo: simula una onada de queixes des de comptes nous
              </button>
            </>
          )}

          {pestanya === "escriu" && rol === "joc" && (
            <Escriu
              modes={["comentari", "proposta"]}
              onComentari={props.onComentari}
              onProposta={(p) => {
                const id = props.onAfegeix({ proposta: p, origen: "ciutadania" });
                props.onCommuta(id);
              }}
            />
          )}
        </div>
      </aside>

      {/* Panell dret: simulació */}
      {pSim && resultat && (
        <aside className="panell absolute bottom-0 right-0 top-0 w-[420px] overflow-hidden border-y-0 border-r-0">
          <Impacte
            informe={resultat.informe}
            etiqueta={ORIGEN[pSim.origen]}
            perque={pSim.perque}
            vots={rol === "paeria" ? pSim.vots : undefined}
            mostraCost={rol === "paeria"}
            onTanca={() => setSimulant(null)}
          >
            {rol === "paeria" && pSim.estat === "pendent" ? (
              <>
                <button
                  onClick={() => {
                    props.onValida(pSim.id);
                    setAvis(`"${pSim.proposta.titol}" validada: la ciutat real ha canviat.`);
                    setSimulant(null);
                  }}
                  className="flex-1 rounded-lg bg-emerald-600 py-2.5 text-xs font-extrabold uppercase hover:bg-emerald-500"
                >
                  Valida
                </button>
                <button
                  onClick={() => {
                    props.onRebutja(pSim.id);
                    setSimulant(null);
                  }}
                  className="btn-secundari flex-1 py-2.5"
                >
                  Rebutja
                </button>
              </>
            ) : rol === "joc" ? (
              <button onClick={() => props.onCommuta(pSim.id)} className="btn-primari joc flex-1 py-2.5">
                {props.actives.includes(pSim.id) ? "Desactiva-la a la meva ciutat" : "Activa-la a la meva ciutat"}
              </button>
            ) : null}
          </Impacte>
        </aside>
      )}
    </div>
  );
}
