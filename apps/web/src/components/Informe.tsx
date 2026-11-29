import {
  ACCIONS_PER_ID,
  INDICADOR_DEFS,
  PERFILS_DATA,
  ZONES_DATA,
  type InformeSimulacio,
} from "@mangala/engine";
import type { Reaccio } from "../api";
import { colorSatisfaccio, signe } from "../colors";
import { useAssemblea } from "../useAssemblea";

const EMOJI: Record<Reaccio["emocio"], string> = {
  entusiasme: "😄",
  satisfaccio: "🙂",
  ambivalencia: "😐",
  preocupacio: "😟",
  rebuig: "😠",
};

export function Informe(props: {
  informe: InformeSimulacio;
  veus: Reaccio[] | null;
  carregantVeus: boolean;
}) {
  const { informe } = props;
  const zona = ZONES_DATA[informe.proposta.zonaId];
  const impactes = [...informe.impactes].sort((a, b) => a.delta - b.delta);
  const assemblea = useAssemblea(props.veus);

  return (
    <div className="space-y-4">
      <div>
        <div className="titol-seccio">
          {informe.proposta.lloc && `${informe.proposta.lloc.nom} · `}
          {zona.nom} · {informe.proposta.franja === "nit" ? "🌙 nit" : "☀️ dia"}
        </div>
        <h2 className="text-lg font-bold leading-tight">{informe.proposta.titol}</h2>
        <div className="mt-1 flex flex-wrap gap-1">
          {informe.proposta.accions.map((a) => (
            <span key={a.accioId} className="rounded-md bg-black/30 px-2 py-0.5 text-xs text-slate-300">
              {ACCIONS_PER_ID[a.accioId]?.nom} {a.intensitat !== 1 && `×${a.intensitat}`}
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Xifra etiqueta="Consens" valor={`${informe.consens}%`} color={colorSatisfaccio(informe.consens)} />
        <Xifra etiqueta="Equitat ciutat" valor={`${informe.equitatDespres}`} sub={signe(Math.round((informe.equitatDespres - informe.equitatAbans) * 10) / 10)} />
        <Xifra etiqueta="Cost" valor={`${informe.cost} k€`} />
      </div>

      {props.veus && (
        <button
          onClick={() =>
            assemblea.sonant || assemblea.carregant ? assemblea.atura() : assemblea.escolta(impactes.map((i) => i.perfilId))
          }
          className="btn-secundari w-full py-2.5"
        >
          {assemblea.carregant ? "Preparant les veus…" : assemblea.sonant ? "⏹ Atura l'assemblea" : "🔊 Escolta l'assemblea"}
        </button>
      )}
      {assemblea.error && <div className="text-xs text-rose-300">Veus: {assemblea.error}</div>}

      <div className="space-y-2">
        {impactes.map((i) => {
          const p = PERFILS_DATA[i.perfilId];
          const veu = props.veus?.find((v) => v.perfilId === i.perfilId);
          const amplada = Math.min(100, Math.abs(i.delta) * 2.5);
          return (
            <div
              key={i.perfilId}
              className={`targeta p-3 transition ${
                assemblea.sonant === i.perfilId ? "activa scale-[1.02] shadow-lg" : ""
              }`}
            >
              <div className="flex items-center gap-2">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-slate-950"
                  style={{ background: colorSatisfaccio(i.despres) }}
                  title={`Satisfacció ${i.abans} → ${i.despres}`}
                >
                  {p.persona.nom[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">
                      {p.persona.nom}, {p.persona.edat} <span className="font-normal text-slate-400">· {p.collectiu}</span>
                    </span>
                    <span className={`text-sm font-bold ${i.delta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {signe(i.delta)}
                    </span>
                  </div>
                  <div className="mt-1 flex h-1.5 overflow-hidden rounded bg-white/10">
                    <div className="w-1/2">
                      {i.delta < 0 && <div className="ml-auto h-full bg-rose-500" style={{ width: `${amplada}%` }} />}
                    </div>
                    <div className="w-1/2">
                      {i.delta > 0 && <div className="h-full bg-emerald-500" style={{ width: `${amplada}%` }} />}
                    </div>
                  </div>
                </div>
                <span title={i.accepta ? "L'accepta" : "No l'accepta"}>{i.accepta ? "✅" : "❌"}</span>
              </div>
              {veu ? (
                <p className="mt-2 text-sm italic text-slate-200">
                  <button
                    onClick={() => assemblea.escolta([i.perfilId])}
                    className="mr-1 not-italic opacity-70 hover:opacity-100"
                    title={`Escolta ${p.persona.nom}`}
                  >
                    {assemblea.sonant === i.perfilId ? "🔊" : "🔈"}
                  </button>
                  {EMOJI[veu.emocio]} “{veu.frase}”
                </p>
              ) : props.carregantVeus ? (
                <p className="mt-2 animate-pulse text-xs text-slate-500">{p.persona.nom} està pensant…</p>
              ) : null}
              <div className="mt-1 text-xs text-slate-400">
                {i.motius
                  .slice(0, 3)
                  .map((m) => `${m.font === "directe" ? "efecte directe" : INDICADOR_DEFS[m.font]?.nom} ${signe(m.punts)}`)
                  .join(" · ")}
              </div>
              {veu && !i.accepta && (
                <div className="mt-1 text-xs text-amber-300">Demana: {veu.que_canviaria}</div>
              )}
            </div>
          );
        })}
      </div>

      {informe.efectesRetardats.length > 0 && (
        <div className="rounded-lg border border-amber-700/50 bg-amber-950/40 p-3 text-sm">
          ⏳ <b>Efecte retardat:</b>{" "}
          {informe.efectesRetardats.map((e) => (
            <span key={e.origen}>
              el torn vinent part de l'activitat es desplaçarà a <b>{ZONES_DATA[e.zonaId].nom}</b>.
            </span>
          ))}
        </div>
      )}
      {informe.avisos.length > 0 && <div className="text-xs text-slate-500">{informe.avisos.join(" · ")}</div>}
    </div>
  );
}

function Xifra(props: { etiqueta: string; valor: string; sub?: string; color?: string }) {
  return (
    <div className="targeta p-2">
      <div className="text-lg font-bold" style={{ color: props.color }}>
        {props.valor}
        {props.sub && <span className="ml-1 text-xs text-slate-400">{props.sub}</span>}
      </div>
      <div className="text-[10px] uppercase tracking-wider text-slate-400">{props.etiqueta}</div>
    </div>
  );
}
