import { ZONES_DATA, type EstatCiutat, type Lloc, type Proposta, type Queixa, type ZoneId } from "@mangala/engine";
import { useRef, useState } from "react";
import { api } from "../api";
import { ORIGEN, onEs, pesVot, votsTotals, type PropostaPendent, type Vot, type VotsReals } from "../propostes";
import { Formulari } from "./Formulari";
import { Marc } from "./Marc";
import { Situacio } from "./Situacio";

/**
 * Lleida real per a la ciutadania: la situació (com la veu l'Ajuntament, però sense
 * col·lectius amb poques respostes) i les propostes, que es poden votar. Clicar un barri
 * filtra les propostes d'aquella zona; les de tota la ciutat surten sempre.
 */
export function PaginaCiutada(props: {
  real: EstatCiutat;
  propostes: PropostaPendent[];
  vots: Record<string, VotsReals>;
  /** Empremta anònima d'aquesta persona (per saber quin és el seu vot). */
  jo: string;
  barri: ZoneId | null;
  usuari: string;
  onVota: (id: string, v: Vot) => void;
  onAfegeix: (p: Omit<PropostaPendent, "id" | "estat">) => string;
  onQueixa: (q: Omit<Queixa, "estat" | "id" | "autor" | "moment">) => Queixa["estat"];
  onSurt: () => void;
}) {
  const [pestanya, setPestanya] = useState("situacio");
  // Si has dit on vius, comencem pel teu barri.
  const [zonaSel, setZonaSel] = useState<ZoneId | null>(props.barri);
  const [lloc, setLloc] = useState<Lloc | null>(null);
  const [obert, setObert] = useState<"proposta" | "queixa" | null>(null);
  const [destacada, setDestacada] = useState<string | null>(null);

  // La ciutadania no veu les recomanacions internes de la IA fins que la Paeria les fa seves.
  const visibles = props.propostes.filter((p) => p.origen !== "ia" && p.estat !== "rebutjada");
  const filtrades = visibles.filter(
    (p) => !zonaSel || p.proposta.zonaId === zonaSel || p.proposta.abast === "ciutat",
  );
  const pendents = filtrades.filter((p) => p.estat === "pendent");
  const aprovades = filtrades.filter((p) => p.estat === "validada");

  // ElevenLabs: la narradora llegeix la proposta (accessibilitat).
  const [sonant, setSonant] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  async function escolta(p: PropostaPendent) {
    audio.current?.pause();
    if (sonant === p.id) return setSonant(null);
    setSonant(p.id);
    const v = votsTotals(p, props.vots[p.id]);
    const on = p.proposta.abast === "ciutat" ? "a tota la ciutat" : `a ${ZONES_DATA[p.proposta.zonaId].nom}`;
    try {
      const url = await api.llegeix(`${p.proposta.titol}, ${on}. ${v.favor} vots a favor i ${v.contra} en contra.`);
      const a = new Audio(url);
      audio.current = a;
      a.onended = () => setSonant(null);
      await a.play();
    } catch {
      setSonant(null);
    }
  }

  function seleccionaZona(z: ZoneId | null) {
    setZonaSel(z);
    setLloc(null);
  }

  function Targeta({ p }: { p: PropostaPendent }) {
    const vot = props.vots[p.id]?.[props.jo]?.vot;
    const v = votsTotals(p, props.vots[p.id]);
    const doble = pesVot(p, props.barri) > 1;
    const total = v.favor + v.contra || 1;
    return (
      <div id={`proposta-${p.id}`} className={`targeta space-y-2 p-3 ${destacada === p.id ? "activa" : ""}`}>
        <button
          onClick={() => {
            setDestacada(p.id);
            if (p.proposta.abast !== "ciutat") setZonaSel(p.proposta.zonaId);
            setLloc(p.proposta.lloc ?? null);
          }}
          className="w-full text-left"
        >
          <div className="text-[13.5px] font-bold leading-snug">{p.proposta.titol}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                void escolta(p);
              }}
              className="badge badge-hora cursor-pointer"
              title="Escolta-la (ElevenLabs)"
            >
              {sonant === p.id ? "🔊 Sonant…" : "🔊 Escolta-la"}
            </span>
            <span className="badge badge-barri">{onEs(p.proposta)}</span>
            {p.proposta.lloc && <span className="badge badge-barri">📍 {p.proposta.lloc.nom}</span>}
            <span className="badge badge-autor">{ORIGEN[p.origen]}</span>
          </div>
        </button>
        {p.estat === "pendent" ? (
          <>
            {doble && <div className="text-[11.5px] font-semibold text-[var(--groc-clar)]">🏠 Hi vius: el teu vot compta doble</div>}
            <div className="flex h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="bg-emerald-500" style={{ width: `${(v.favor / total) * 100}%` }} />
              <div className="bg-rose-500" style={{ width: `${(v.contra / total) * 100}%` }} />
            </div>
            <div className="flex gap-1.5">
              {(["favor", "contra"] as const).map((tipus) => (
                <button
                  key={tipus}
                  onClick={() => props.onVota(p.id, tipus)}
                  aria-pressed={vot === tipus}
                  className={`flex-1 rounded-lg border py-1.5 text-xs font-bold transition ${
                    vot === tipus
                      ? tipus === "favor"
                        ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                        : "border-rose-400 bg-rose-500/25 text-rose-100"
                      : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                >
                  {tipus === "favor" ? `👍 A favor · ${v.favor}` : `👎 En contra · ${v.contra}`}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex items-center justify-between gap-2 text-[12px] font-bold text-emerald-400">
            <span>✓ Aprovada per la Paeria</span>
            {p.ancoratge && (
              <a href={p.ancoratge.url} target="_blank" rel="noreferrer" className="font-semibold text-sky-300 hover:underline">
                🔗 Verificable a Solana
              </a>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <Marc
      estat={props.real}
      zonaSel={zonaSel}
      lloc={lloc}
      onZona={seleccionaZona}
      titol="📊 Lleida real"
      colorCap="realitat"
      usuari={props.usuari}
      onSurt={props.onSurt}
      pestanyes={[
        { id: "situacio", etiqueta: "Situació" },
        { id: "propostes", etiqueta: `Propostes (${visibles.filter((p) => p.estat === "pendent").length})` },
      ]}
      pestanya={pestanya}
      onPestanya={setPestanya}
      superposat={
        obert && (
          <Formulari
            tipus={obert}
            zonaInicial={zonaSel}
            barriUsuari={props.barri}
            existents={visibles.filter((p) => p.estat === "pendent")}
            onProposta={(p: Proposta) => {
              const id = props.onAfegeix({ proposta: p, origen: "ciutadania" });
              setPestanya("propostes");
              setDestacada(id);
              if (p.abast !== "ciutat") setZonaSel(p.zonaId);
              setLloc(p.lloc ?? null);
            }}
            onQueixa={props.onQueixa}
            onVesA={(id) => {
              setPestanya("propostes");
              setDestacada(id);
              const p = visibles.find((x) => x.id === id);
              if (p && p.proposta.abast !== "ciutat") setZonaSel(p.proposta.zonaId);
            }}
            onTanca={() => setObert(null)}
          />
        )
      }
    >
      <div className="flex gap-2">
        <button onClick={() => setObert("proposta")} className="btn-primari flex-1 py-2">
          + Proposta
        </button>
        <button onClick={() => setObert("queixa")} className="btn-secundari flex-1 py-2">
          + Queixa
        </button>
      </div>

      {zonaSel && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2 text-[13px]">
          <span>
            Mostrant <b>{ZONES_DATA[zonaSel].nom}</b>
          </span>
          <button onClick={() => seleccionaZona(null)} className="xip hover:bg-black/50">
            ← Tota la ciutat
          </button>
        </div>
      )}

      {pestanya === "situacio" && (
        <Situacio estat={props.real} zonaSel={zonaSel} privat onZona={seleccionaZona} />
      )}

      {pestanya === "propostes" && (
        <>
          <p className="text-[12px] text-slate-400">
            Vota les propostes que t'afecten. Una persona, un vot per proposta; no guardem qui ets.
            {zonaSel ? " També surten les propostes per a tota la ciutat." : " Clica un barri per filtrar."}
          </p>
          <div className="titol-seccio">En votació</div>
          {pendents.length === 0 && <p className="text-sm text-slate-400">Encara no hi ha propostes aquí. Fes-ne una!</p>}
          {pendents.map((p) => (
            <Targeta key={p.id} p={p} />
          ))}
          {aprovades.length > 0 && (
            <>
              <div className="titol-seccio pt-2">Aprovades</div>
              {aprovades.map((p) => (
                <Targeta key={p.id} p={p} />
              ))}
            </>
          )}
        </>
      )}
    </Marc>
  );
}
