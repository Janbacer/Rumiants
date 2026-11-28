import {
  SITUACIONS,
  ZONES_DATA,
  aplicaCanvis,
  avancaTorn,
  estatInicial,
  simula,
  type EstatCiutat,
  type Franja,
  type InformeSimulacio,
  type Proposta,
  type ZoneId,
} from "@mangala/engine";
import { useMemo, useRef, useState } from "react";
import { api, type Interpretacio, type Mediacio, type Reaccio } from "./api";
import { signe } from "./colors";
import { Informe } from "./components/Informe";
import { Mapa } from "./components/Mapa";

type Mode = "apren" | "proposa";

export default function App() {
  const [estat, setEstat] = useState<EstatCiutat>(estatInicial);
  const [franja, setFranja] = useState<Franja>("nit");
  const [zonaSel, setZonaSel] = useState<ZoneId | null>(null);
  const [mode, setMode] = useState<Mode>("apren");

  const [proposta, setProposta] = useState<Proposta | null>(null);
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

  function provaProposta(p: Proposta) {
    setError(null);
    setMediacio(null);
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
          franja: r.franja,
          accions: r.accions.map((a) => ({ accioId: a.accioId, intensitat: a.intensitat })),
          proposant: "ciutadania",
        });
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

  function aprova() {
    if (!resultat) return;
    const { estat: seguent } = avancaTorn(resultat.estat);
    setEstat(seguent);
    setProposta(null);
    setVeus(null);
    setMediacio(null);
    setInterpretacio(null);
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
      <Mapa estat={estat} franja={franja} zonaSel={zonaSel} onZona={setZonaSel} />

      {/* Barra superior */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
        <div className="pointer-events-auto rounded-xl bg-slate-950/80 px-4 py-2 backdrop-blur">
          <div className="text-lg font-black tracking-tight">Convivència en joc</div>
          <div className="text-xs text-slate-400">
            Lleida · torn {estat.torn} · pressupost gastat {Math.round(estat.pressupostGastat)} k€
          </div>
        </div>
        <div className="pointer-events-auto flex gap-1 rounded-xl bg-slate-950/80 p-1 backdrop-blur">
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
      </header>

      {/* Panell esquerre: entrada */}
      <aside className="absolute bottom-4 left-4 top-24 flex w-[340px] flex-col overflow-hidden rounded-2xl bg-slate-950/85 backdrop-blur">
        <div className="flex border-b border-slate-800">
          {(
            [
              ["apren", "1 · Aprèn"],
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
            SITUACIONS.map((s) => (
              <div key={s.id} className="rounded-xl border border-slate-800 p-3">
                <div className="text-xs text-slate-400">
                  {ZONES_DATA[s.zonaId].nom} · {s.franja === "nit" ? "🌙" : "☀️"}
                </div>
                <div className="font-semibold">{s.titol}</div>
                <p className="mt-1 text-sm text-slate-300">{s.context}</p>
                <div className="mt-2 space-y-1">
                  {s.opcions.map((o) => (
                    <button
                      key={o.titol}
                      onClick={() => provaProposta(o)}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                        proposta?.titol === o.titol ? "bg-white text-slate-950" : "bg-slate-800 hover:bg-slate-700"
                      }`}
                    >
                      {o.titol}
                    </button>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-300">
                Escriu una proposta per a Lleida, com a ciutadà, entitat o empresa. La IA la tradueix a accions, el
                motor en calcula l'impacte i cada col·lectiu hi reacciona.
              </p>
              {zonaSel && (
                <div className="text-xs text-slate-400">
                  Zona seleccionada: <b>{ZONES_DATA[zonaSel].nom}</b>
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
            </div>
          )}
        </div>
      </aside>

      {/* Panell dret: resultat */}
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
                    onClick={() => provaProposta(p)}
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
          <div className="flex gap-2 border-t border-slate-800 p-3">
            <button
              onClick={media}
              disabled={carregant !== null}
              className="flex-1 rounded-lg bg-slate-800 py-2 text-sm font-semibold hover:bg-slate-700 disabled:opacity-40"
            >
              {carregant === "media" ? "Mediant…" : "🤝 Busca un acord"}
            </button>
            <button
              onClick={aprova}
              className="flex-1 rounded-lg bg-white py-2 text-sm font-semibold text-slate-950"
            >
              Aprova i avança
            </button>
          </div>
        </aside>
      )}

      {error && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-rose-900/90 px-4 py-2 text-sm">
          {error}
        </div>
      )}
    </div>
  );
}
