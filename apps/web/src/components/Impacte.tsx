import { ACCIONS_PER_ID, INDICADOR_DEFS, PERFILS_DATA, ZONES_DATA, type InformeSimulacio } from "@mangala/engine";
import { useState, type ReactNode } from "react";
import { api, type Reaccio } from "../api";
import { colorSatisfaccio, signe } from "../colors";
import { useAssemblea } from "../useAssemblea";
import { Xifra } from "./ui";

/**
 * Què passa si s'aplica una proposta: abans → després per a cada col·lectiu del barri,
 * amb el motiu. Sense noms de persones. Les veus (IA + ElevenLabs) són opcionals.
 */
export function Impacte(props: {
  informe: InformeSimulacio;
  etiqueta?: string;
  perque?: string;
  vots?: { favor: number; contra: number };
  mostraCost: boolean;
  onTanca: () => void;
  children?: ReactNode;
}) {
  const inf = props.informe;
  const p = inf.proposta;
  const [veus, setVeus] = useState<Reaccio[] | null>(null);
  const [carregantVeus, setCarregantVeus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const assemblea = useAssemblea(veus);
  const ordenats = [...inf.impactes].sort((a, b) => a.delta - b.delta);

  async function escolta() {
    setError(null);
    if (veus) return assemblea.escolta(ordenats.map((i) => i.perfilId));
    setCarregantVeus(true);
    try {
      const r = await api.veus(inf);
      setVeus(r.reaccions);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCarregantVeus(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="cap-panell">
        <h2>🔎 Simulació</h2>
        <button onClick={props.onTanca} className="xip hover:bg-black/50">
          ✕ Tanca
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div>
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            <span className="badge badge-barri">
              📍 {p.lloc ? `${p.lloc.nom} · ` : ""}
              {ZONES_DATA[p.zonaId].nom}
            </span>
            <span className="badge badge-hora">{p.franja === "nit" ? "🌙 de nit" : "☀️ de dia"}</span>
            {props.etiqueta && <span className="badge badge-autor">{props.etiqueta}</span>}
          </div>
          <h3 className="text-lg font-extrabold leading-tight">{p.titol}</h3>
          {props.perque && <p className="mt-1 text-[13px] text-slate-300">{props.perque}</p>}
          <div className="mt-2 flex flex-wrap gap-1">
            {p.accions.map((a) => (
              <span key={a.accioId} className="rounded-md bg-black/30 px-2 py-0.5 text-xs text-slate-300">
                {ACCIONS_PER_ID[a.accioId]?.nom}
              </span>
            ))}
          </div>
        </div>

        <div className={`grid gap-2 ${props.mostraCost ? "grid-cols-3" : "grid-cols-2"}`}>
          <Xifra valor={`${inf.consens}%`} etiqueta="Hi estan d'acord" color={colorSatisfaccio(inf.consens)} />
          <Xifra
            valor={signe(Math.round((inf.equitatDespres - inf.equitatAbans) * 10) / 10)}
            etiqueta="Equitat ciutat"
            color={inf.equitatDespres >= inf.equitatAbans ? "#4ade80" : "#f87171"}
          />
          {props.mostraCost && <Xifra valor={`${inf.cost} k€`} etiqueta="Cost" />}
        </div>

        {props.vots && (
          <div className="targeta p-3 text-[13px]">
            <div className="titol-seccio mb-1.5">Consulta ciutadana</div>
            <div className="flex h-2 overflow-hidden rounded bg-white/10">
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${(100 * props.vots.favor) / Math.max(1, props.vots.favor + props.vots.contra)}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between text-xs">
              <span className="text-emerald-400">👍 {props.vots.favor} a favor</span>
              <span className="text-rose-300">👎 {props.vots.contra} en contra</span>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="titol-seccio">Impacte per col·lectiu al barri</div>
          {ordenats.map((i) => {
            const veu = veus?.find((v) => v.perfilId === i.perfilId);
            const sona = assemblea.sonant === i.perfilId;
            return (
              <div key={i.perfilId} className={`targeta p-2.5 ${sona ? "activa" : ""}`}>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="truncate font-semibold">{PERFILS_DATA[i.perfilId].collectiu}</span>
                  <span className="flex items-center gap-1.5 whitespace-nowrap tabular-nums">
                    <span className="text-slate-400">{Math.round(i.abans)}</span>
                    <span className="text-slate-500">→</span>
                    <b style={{ color: colorSatisfaccio(i.despres) }}>{Math.round(i.despres)}</b>
                    <span
                      className={`rounded px-1.5 text-[11px] font-extrabold ${
                        i.delta >= 0 ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
                      }`}
                    >
                      {signe(Math.round(i.delta))}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 flex h-1.5 overflow-hidden rounded bg-white/10">
                  <div className="w-1/2">
                    {i.delta < 0 && (
                      <div className="ml-auto h-full bg-red-500" style={{ width: `${Math.min(100, -i.delta * 3)}%` }} />
                    )}
                  </div>
                  <div className="w-1/2">
                    {i.delta > 0 && <div className="h-full bg-green-500" style={{ width: `${Math.min(100, i.delta * 3)}%` }} />}
                  </div>
                </div>
                {i.motius.length > 0 && (
                  <div className="mt-1 text-[11px] text-slate-400">
                    {i.motius
                      .slice(0, 2)
                      .map((m) => `${m.font === "directe" ? "efecte directe" : INDICADOR_DEFS[m.font]?.nom.toLowerCase()} ${signe(m.punts)}`)
                      .join(" · ")}
                  </div>
                )}
                {veu && <p className="mt-1.5 text-[13px] italic text-slate-200">“{veu.frase}”</p>}
              </div>
            );
          })}
        </div>

        <button onClick={() => void escolta()} disabled={carregantVeus} className="btn-secundari w-full py-2">
          {carregantVeus ? "Preparant les veus…" : veus ? (assemblea.sonant ? "🔊 Sonant…" : "🔊 Escolta-les") : "💬 Què en diuen els col·lectius?"}
        </button>
        {(error || assemblea.error) && <p className="text-xs text-rose-300">{error ?? assemblea.error}</p>}
      </div>
      {props.children && <div className="flex gap-2 border-t border-white/10 bg-black/20 p-3">{props.children}</div>}
    </div>
  );
}
