import {
  CONSENS_MINIM_PRESENTAR,
  COST_MAXIM_PROPOSTA,
  LLOCS,
  PERFILS_DATA,
  SITUACIONS,
  ZONES_DATA,
  aplicaCanvis,
  avaluaPresentacio,
  avancaTorn,
  estatInicial,
  simula,
  type EstatCiutat,
  type Franja,
  type InformeSimulacio,
  type Lloc,
  type Proposta,
  type ZoneId,
} from "@mangala/engine";
import { useMemo, useRef, useState } from "react";
import { api, type Interpretacio, type Mediacio, type Reaccio } from "./api";
import { signe } from "./colors";
import { Informe } from "./components/Informe";
import { MAPBOX_TOKEN, Mapa, type VistaMapa } from "./components/Mapa";
import { PanellBarri } from "./components/PanellBarri";
import { CONF_MAX, SAT_MAX, SAT_MIN, colorConflicte, colorSatisfaccio } from "./colors";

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

type Mode = "apren" | "proposa";
/**
 * Qui fa la proposta determina què pot fer el jugador:
 * - "situacio": jugues com a Paeria i decideixes.
 * - "ciutada": jugues com a ciutadà/entitat/empresa i només pots presentar-la.
 */
type Origen = "situacio" | "ciutada";

interface Presentada {
  informe: InformeSimulacio;
  torn: number;
}

export default function App() {
  const [estat, setEstat] = useState<EstatCiutat>(estatInicial);
  const [franja, setFranja] = useState<Franja>("nit");
  const [zonaSel, setZonaSel] = useState<ZoneId | null>(null);
  const [vista, setVista] = useState<VistaMapa>("satisfaccio");
  const [mode, setMode] = useState<Mode>("apren");

  const [proposta, setProposta] = useState<Proposta | null>(null);
  const [origen, setOrigen] = useState<Origen>("situacio");
  const [presentades, setPresentades] = useState<Presentada[]>([]);
  const [avis, setAvis] = useState<string | null>(null);
  const [interpretacio, setInterpretacio] = useState<Interpretacio | null>(null);
  const [veus, setVeus] = useState<Reaccio[] | null>(null);
  const [mediacio, setMediacio] = useState<Mediacio | null>(null);
  const [carregant, setCarregant] = useState<null | "interpreta" | "veus" | "media">(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const peticio = useRef(0);

  // El motor és instantani: la simulació es recalcula sempre que canvia la proposta.
  const resultat = useMemo(() => (proposta ? simula(estat, proposta) : null), [estat, proposta]);
  const informe = resultat?.informe ?? null;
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
      if (r.dins_competencia && r.accions.length > 0) {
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

  /** Mode Aprèn: el jugador és la Paeria i la decisió s'aplica a la ciutat. */
  function decideix() {
    if (!resultat) return;
    const { estat: seguent, aplicats } = avancaTorn(resultat.estat);
    setEstat(seguent);
    setAvis(
      aplicats.length
        ? `Decisió aplicada. Efecte retardat: ${aplicats.map((a) => ZONES_DATA[a.zonaId].nom).join(", ")} rep part de l'activitat desplaçada.`
        : "Decisió aplicada a la ciutat.",
    );
    tanca();
  }

  /** Mode Proposa: el jugador és ciutadà; la proposta arriba a la Paeria, que és qui decideix. */
  function presenta() {
    if (!informe || !presentabilitat?.presentable) return;
    setPresentades((ps) => [{ informe, torn: estat.torn }, ...ps]);
    setAvis(`"${informe.proposta.titol}" presentada a la Paeria amb un ${informe.consens}% de suport veïnal.`);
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
        estat={estat}
        franja={franja}
        zonaSel={zonaSel}
        lloc={proposta?.lloc ?? null}
        vista={vista}
        onZona={(z) => {
          // Clicar un barri tanca la proposta oberta i n'obre el retrat.
          if (proposta) tanca();
          setZonaSel(z);
        }}
      />

      {/* Llegenda */}
      <div className="pointer-events-none absolute bottom-4 left-[372px] rounded-xl bg-slate-950/80 px-3 py-2 text-xs backdrop-blur">
        <div className="mb-1 text-slate-300">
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
          <div className="text-lg font-black tracking-tight">Convivència en joc</div>
          <div className="text-xs text-slate-400">
            Lleida · torn {estat.torn} · pressupost gastat {Math.round(estat.pressupostGastat)} k€
          </div>
        </div>
        <div className="pointer-events-auto flex gap-2">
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
          {(
            [
              ["apren", "1 · Decideix"],
              ["proposa", "2 · Proposa"],
            ] as const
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
              <b>Ets la Paeria.</b> Tens un conflicte sobre la taula i has de decidir. Cap opció deixa tothom content.
            </p>
            {SITUACIONS.map((s) => (
              <div key={s.id} className="rounded-xl border border-slate-800 p-3">
                <div className="text-xs text-slate-400">
                  {s.lloc.nom} · {ZONES_DATA[s.zonaId].nom} · {s.franja === "nit" ? "🌙" : "☀️"}
                </div>
                <div className="font-semibold">{s.titol}</div>
                <p className="mt-1 text-sm text-slate-300">{s.context}</p>
                <div className="mt-2 space-y-1">
                  {s.opcions.map((o) => (
                    <button
                      key={o.titol}
                      onClick={() => provaProposta(o, "situacio")}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                        proposta?.titol === o.titol ? "bg-white text-slate-950" : "bg-slate-800 hover:bg-slate-700"
                      }`}
                    >
                      {o.titol}
                    </button>
                  ))}
                </div>
              </div>
            ))}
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
                  {!interpretacio.dins_competencia ? (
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
              {presentades.length > 0 && (
                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <div className="text-xs uppercase tracking-wider text-slate-400">
                    Presentades a la Paeria ({presentades.length})
                  </div>
                  {presentades.map((p, idx) => (
                    <div key={idx} className="rounded-lg bg-slate-900 p-2 text-sm">
                      <div className="font-semibold">{p.informe.proposta.titol}</div>
                      <div className="text-xs text-slate-400">
                        {ZONES_DATA[p.informe.proposta.zonaId].nom} · suport {p.informe.consens}% · {p.informe.cost} k€
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Panell dret: resultat */}
      {!informe && zonaSel && (
        <aside className="absolute bottom-4 right-4 top-24 w-[400px] overflow-y-auto rounded-2xl bg-slate-950/85 p-4 backdrop-blur">
          <PanellBarri
            estat={estat}
            zonaId={zonaSel}
            franja={franja}
            onTanca={() => setZonaSel(null)}
            onSituacio={(s) => {
              setMode("apren");
              setFranja(s.franja);
            }}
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
              <button onClick={decideix} className="flex-1 rounded-lg bg-white py-2 text-sm font-semibold text-slate-950">
                Decideix com a Paeria
              </button>
            ) : (
              <button
                onClick={presenta}
                disabled={!presentabilitat?.presentable}
                title={presentabilitat?.presentable ? "" : "Encara no té prou suport o és massa cara"}
                className="flex-1 rounded-lg bg-white py-2 text-sm font-semibold text-slate-950 disabled:opacity-40"
              >
                Presenta-la a la Paeria
              </button>
            )}
          </div>
        </aside>
      )}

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
