import {
  INDICADOR_DEFS,
  ZONES_DATA,
  aplicaProposta,
  simula,
  type EstatCiutat,
  type IndicatorId,
  type Proposta,
  type Queixa,
  type ZoneId,
} from "@mangala/engine";
import { useMemo, useState } from "react";
import { api } from "../api";
import { ORIGEN, arrodoneix, grupsQueixes, nombreVotsReals, onEs, votsTotals, type PropostaPendent, type VotsReals } from "../propostes";
import { Formulari } from "./Formulari";
import { Impacte } from "./Impacte";
import { Marc } from "./Marc";
import { Situacio } from "./Situacio";

/**
 * Pàgina de l'Ajuntament: situació, propostes pendents (simula / valida / rebutja) i
 * queixes agregades. En simular, el mapa es pinta amb la proposta aplicada; tornar a
 * prémer "Simula" (o tancar el panell) treu la simulació.
 */
export function PaginaAjuntament(props: {
  real: EstatCiutat;
  propostes: PropostaPendent[];
  queixes: Queixa[];
  vots: Record<string, VotsReals>;
  usuari: string;
  onAfegeix: (p: Omit<PropostaPendent, "id" | "estat">) => string;
  onValida: (id: string) => void;
  onRebutja: (id: string) => void;
  onDesfes: (id: string) => void;
  onRevisaQueixes: (ids: string[], valida: boolean) => void;
  onSimulaOnada: () => void;
  onSurt: () => void;
}) {
  const { real } = props;
  const [pestanya, setPestanya] = useState("situacio");
  const [zonaSel, setZonaSel] = useState<ZoneId | null>(null);
  const [simulant, setSimulant] = useState<string | null>(null);
  const [afegint, setAfegint] = useState(false);
  const [carregantIA, setCarregantIA] = useState<string | null>(null);
  const [avis, setAvis] = useState<string | null>(null);

  const pSim = props.propostes.find((p) => p.id === simulant && p.estat === "pendent") ?? null;
  const resultat = useMemo(() => (pSim ? simula(real, pSim.proposta) : null), [pSim, real]);
  const estatSimulat = useMemo(() => (pSim ? aplicaProposta(real, pSim.proposta) : null), [pSim, real]);

  const pendents = props.propostes.filter((p) => p.estat === "pendent");
  const historial = props.propostes.filter((p) => p.estat !== "pendent");
  const grups = useMemo(() => grupsQueixes(real, props.queixes), [real, props.queixes]);
  const onades = useMemo(() => {
    const m = new Map<string, { clau: string; zonaId: ZoneId; tema: IndicatorId; ids: string[] }>();
    for (const q of props.queixes) {
      if (q.estat !== "en_revisio") continue;
      const clau = `${q.zonaId}:${q.tema}`;
      if (!m.has(clau)) m.set(clau, { clau, zonaId: q.zonaId, tema: q.tema, ids: [] });
      m.get(clau)!.ids.push(q.id);
    }
    return [...m.values()];
  }, [props.queixes]);

  function commutaSimulacio(id: string) {
    if (simulant === id) return setSimulant(null);
    const p = props.propostes.find((x) => x.id === id);
    setSimulant(id);
    if (p && p.proposta.abast !== "ciutat") setZonaSel(p.proposta.zonaId);
  }

  function valida(p: PropostaPendent) {
    props.onValida(p.id);
    setSimulant(null);
    setAvis(`"${p.proposta.titol}" validada: la ciutat real ha canviat.`);
  }

  function rebutja(p: PropostaPendent) {
    props.onRebutja(p.id);
    if (simulant === p.id) setSimulant(null);
  }

  /** La mediadora (agent de Mastra) prova versions amb el motor i afegeix la millor com a proposta nova. */
  async function mediaAgent(p: PropostaPendent) {
    setCarregantIA("agent");
    setAvis(null);
    try {
      const r = await api.acord(real, p.proposta);
      const id = props.onAfegeix({
        proposta: { ...r.proposta, titol: `${r.proposta.titol} (acord)` },
        origen: "ia",
        perque: `${r.perque} Consens ${r.consensAbans}% → ${r.consensDespres}% (comprovat ${r.proves} vegades amb el motor).`,
      });
      setSimulant(id);
      setAvis(`La mediadora ha trobat una versió amb un ${r.consensDespres}% d'acord (abans ${r.consensAbans}%).`);
    } catch (e) {
      setAvis(`IA: ${(e as Error).message}`);
    } finally {
      setCarregantIA(null);
    }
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

  return (
    <Marc
      estat={estatSimulat ?? real}
      zonaSel={zonaSel}
      lloc={pSim?.proposta.lloc ?? null}
      onZona={(z) => {
        setZonaSel(z);
        if (!pSim) setPestanya("situacio");
      }}
      titol="🏛️ Ajuntament · Paeria"
      colorCap=""
      usuari={props.usuari}
      onSurt={props.onSurt}
      marcaLlegenda={pSim ? "simulant" : undefined}
      franja={
        <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-[18px] py-2 text-xs">
          <span>
            Pendents: <b className="text-[var(--groc-clar)]">{pendents.length}</b>
          </span>
          <span>
            Validades: <b className="text-[var(--groc-clar)]">{historial.filter((p) => p.estat === "validada").length}</b>
          </span>
          <span>
            Rebutjades: <b className="text-[var(--groc-clar)]">{historial.filter((p) => p.estat === "rebutjada").length}</b>
          </span>
        </div>
      }
      pestanyes={[
        { id: "situacio", etiqueta: "Situació" },
        { id: "propostes", etiqueta: `Propostes (${pendents.length})` },
        { id: "queixes", etiqueta: `Queixes${onades.length ? " ⚠" : ""}` },
      ]}
      pestanya={pestanya}
      onPestanya={setPestanya}
      dreta={
        pSim && resultat ? (
          <Impacte
            informe={resultat.informe}
            etiqueta={ORIGEN[pSim.origen]}
            perque={pSim.perque}
            vots={pSim.origen === "ia" ? undefined : votsTotals(pSim, props.vots[pSim.id])}
            onTanca={() => setSimulant(null)}
          >
            <button
              onClick={() => valida(pSim)}
              className="flex-1 rounded-lg bg-emerald-600 py-2.5 text-xs font-extrabold uppercase hover:bg-emerald-500"
            >
              Valida
            </button>
            <button onClick={() => rebutja(pSim)} className="btn-secundari flex-1 py-2.5">
              Rebutja
            </button>
            <button
              onClick={() => void mediaAgent(pSim)}
              disabled={carregantIA !== null}
              className="btn-secundari w-full basis-full py-2.5"
            >
              {carregantIA === "agent" ? "La mediadora prova versions amb el motor…" : "🤝 Busca un acord (mediadora IA)"}
            </button>
          </Impacte>
        ) : undefined
      }
      superposat={
        afegint && (
          <Formulari
            tipus="proposta"
            zonaInicial={zonaSel}
            onProposta={(p: Proposta) => {
              const id = props.onAfegeix({ proposta: p, origen: "paeria" });
              setPestanya("propostes");
              setSimulant(id);
            }}
            onTanca={() => setAfegint(false)}
          />
        )
      }
    >
      {avis && (
        <button
          key={avis}
          onClick={() => setAvis(null)}
          className="anim-amunt w-full rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-2.5 text-left text-[13px] text-emerald-200"
        >
          {avis}
        </button>
      )}

      {pestanya === "situacio" && <Situacio estat={real} zonaSel={zonaSel} privat={false} onZona={setZonaSel} />}

      {pestanya === "propostes" && (
        <>
          <div className="flex gap-2">
            <button onClick={() => setAfegint(true)} className="btn-primari flex-1 py-2">
              + Afegeix proposta
            </button>
            <button onClick={() => void recomana()} disabled={carregantIA !== null} className="btn-secundari flex-1 py-2">
              {carregantIA === "general" ? "Pensant…" : "✨ Recomanacions IA"}
            </button>
          </div>
          <div className="titol-seccio">Pendents</div>
          {pendents.length === 0 && <p className="text-sm text-slate-400">No hi ha propostes pendents.</p>}
          {pendents.map((p) => {
            const v = votsTotals(p, props.vots[p.id]);
            const reals = nombreVotsReals(props.vots[p.id]);
            const actiu = simulant === p.id;
            return (
              <div key={p.id} className={`targeta space-y-2 p-3 ${actiu ? "activa" : ""}`}>
                <div className="text-[13.5px] font-bold leading-snug">{p.proposta.titol}</div>
                <div className="flex flex-wrap gap-1">
                  <span className="badge badge-barri">{onEs(p.proposta)}</span>
                  {p.proposta.lloc && <span className="badge badge-barri">📍 {p.proposta.lloc.nom}</span>}
                  <span className="badge badge-autor">{ORIGEN[p.origen]}</span>
                  {p.origen !== "ia" && (
                    <span className="badge badge-hora">
                      👍 {v.favor} · 👎 {v.contra}
                    </span>
                  )}
                  {reals > 0 && (
                    <span key={reals} className="badge badge-barri anim-pop" title="Vots de persones verificades a l'app">
                      🗳️ {reals} en directe
                    </span>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => commutaSimulacio(p.id)}
                    className={`flex-1 py-1.5 ${actiu ? "btn-primari" : "btn-secundari"}`}
                  >
                    {actiu ? "✕ Treu simulació" : "Simula"}
                  </button>
                  <button
                    onClick={() => valida(p)}
                    className="flex-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-extrabold uppercase hover:bg-emerald-500"
                  >
                    Valida
                  </button>
                  <button onClick={() => rebutja(p)} className="btn-secundari flex-1 py-1.5">
                    Rebutja
                  </button>
                </div>
              </div>
            );
          })}
          {historial.length > 0 && (
            <div className="space-y-1 border-t border-white/10 pt-3">
              <div className="titol-seccio">Historial</div>
              {historial.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="min-w-0 flex-1 truncate">{p.proposta.titol}</span>
                  <span className={p.estat === "validada" ? "text-emerald-400" : "text-rose-300"}>
                    {p.estat === "validada" ? "Validada" : "Rebutjada"}
                  </span>
                  {p.ancoratge && (
                    <a
                      href={p.ancoratge.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Empremta pública de la decisió a Solana (devnet)"
                      className="anim-pop text-[11px] text-sky-300 hover:underline"
                    >
                      🔗
                    </a>
                  )}
                  <button
                    onClick={() => {
                      props.onDesfes(p.id);
                      setAvis(`"${p.proposta.titol}" torna a estar pendent.`);
                    }}
                    title="Desfés: torna-la a pendent"
                    className="xip hover:bg-black/50"
                  >
                    ↶ Desfés
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {pestanya === "queixes" && (
        <>
          <p className="text-[13px] text-slate-300">
            Queixes de la ciutadania agrupades per barri i tema. Mai es mostra qui les ha fet ni grups de menys de 10
            persones.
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
                <b className="text-[var(--groc-clar)]">{arrodoneix(g.total)} persones</b> de <b>{ZONES_DATA[g.zonaId].nom}</b>{" "}
                s'han queixat de <b>{INDICADOR_DEFS[g.tema]?.nom.toLowerCase()}</b>.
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
    </Marc>
  );
}
