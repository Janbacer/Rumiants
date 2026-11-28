import {
  ACCIONS,
  INDICADOR_DEFS,
  PERFILS_DATA,
  SITUACIONS,
  ZONES_DATA,
  type Alerta,
  type Proposta,
} from "@mangala/engine";
import { useState } from "react";
import type { SituacioIA } from "../api";

/**
 * Una alerta convertida en situació. Si hi ha un cas preparat, el fa servir
 * (funciona sense IA); si no, la IA escriu el context i tres opcions diferents.
 * La Paeria també pot muntar la seva pròpia actuació amb el catàleg.
 */
export function PanellSituacio(props: {
  alerta: Alerta;
  situacioIA: SituacioIA | null;
  carregant: boolean;
  pressupostRestant: number;
  onOpcio: (p: Proposta) => void;
  onTanca: () => void;
}) {
  const { alerta: a } = props;
  const preparada = a.situacioId ? SITUACIONS.find((s) => s.id === a.situacioId) : undefined;
  const z = ZONES_DATA[a.zonaId];
  const persona = PERFILS_DATA[a.perfilId].persona;
  const [propia, setPropia] = useState<Record<string, number>>({});

  const base = { zonaId: a.zonaId, franja: a.franja, lloc: a.lloc } as const;
  const titol = preparada?.titol ?? props.situacioIA?.titol ?? `${z.nom}, ${a.franja === "nit" ? "de nit" : "de dia"}`;
  const context = preparada?.context ?? props.situacioIA?.context;
  const opcions: { titol: string; perque?: string; proposta: Proposta }[] = preparada
    ? preparada.opcions.map((o) => ({ titol: o.titol, proposta: { ...o, lloc: a.lloc } }))
    : (props.situacioIA?.opcions ?? []).map((o) => ({
        titol: o.titol,
        perque: o.perque,
        proposta: { ...base, titol: o.titol, accions: o.accions },
      }));

  const triades = Object.entries(propia);
  const costPropia = triades.reduce((acc, [id, k]) => acc + (ACCIONS.find((x) => x.id === id)?.cost ?? 0) * k, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs uppercase tracking-wider text-slate-400">
            {a.lloc ? `${a.lloc.nom} · ` : ""}
            {z.nom} · {a.franja === "nit" ? "🌙 nit" : "☀️ dia"}
          </div>
          <h2 className="text-lg font-bold leading-tight">{titol}</h2>
        </div>
        <button onClick={props.onTanca} className="rounded px-2 text-slate-400 hover:text-white" title="Tanca">
          ✕
        </button>
      </div>

      <div
        className={`rounded-lg p-3 text-sm ${a.tipus === "conflicte" ? "bg-pink-950/60 text-pink-100" : "bg-red-950/60 text-red-100"}`}
      >
        {a.tipus === "conflicte" ? (
          <>
            <b>Conflicte entre col·lectius</b> ({Math.round(a.conflicte)} punts de distància). Qui ho passa pitjor:{" "}
            {persona.nom}, a {Math.round(a.satisfaccio)}
          </>
        ) : (
          <>
            <b>
              {persona.nom} ({PERFILS_DATA[a.perfilId].collectiu.toLowerCase()})
            </b>{" "}
            està a {Math.round(a.satisfaccio)}
          </>
        )}
        {a.preocupacio && <> per {INDICADOR_DEFS[a.preocupacio]?.nom.toLowerCase()}.</>}
      </div>

      {context ? (
        <p className="text-sm text-slate-200">{context}</p>
      ) : props.carregant ? (
        <p className="animate-pulse text-sm text-slate-400">La IA està escrivint la situació…</p>
      ) : (
        <p className="text-sm text-slate-400">
          Sense descripció de la IA. Pots muntar igualment la teva actuació a sota.
        </p>
      )}

      {opcions.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-wider text-slate-400">Opcions sobre la taula</div>
          {opcions.map((o) => (
            <button
              key={o.titol}
              onClick={() => props.onOpcio(o.proposta)}
              className="w-full rounded-lg bg-slate-800 px-3 py-2 text-left hover:bg-slate-700"
            >
              <div className="text-sm font-semibold">{o.titol}</div>
              {o.perque && <div className="mt-0.5 text-xs text-slate-400">{o.perque}</div>}
            </button>
          ))}
          {props.situacioIA?.font === "cache" && <p className="text-xs text-slate-500">(resposta desada)</p>}
        </div>
      )}

      <details className="rounded-lg border border-slate-800 p-3">
        <summary className="cursor-pointer text-sm font-semibold">Munta la teva actuació</summary>
        <div className="mt-3 space-y-1.5">
          {ACCIONS.filter((x) => x.efectes[a.franja] || x.modificadorsPerfil?.[a.franja]).map((x) => {
            const k = propia[x.id];
            return (
              <div key={x.id} className="flex items-center gap-2 text-sm">
                <input
                  id={`accio-${x.id}`}
                  type="checkbox"
                  checked={k !== undefined}
                  onChange={(e) =>
                    setPropia((p) => {
                      const n = { ...p };
                      if (e.target.checked) n[x.id] = 1;
                      else delete n[x.id];
                      return n;
                    })
                  }
                />
                <label htmlFor={`accio-${x.id}`} className="flex-1 truncate" title={x.descripcio}>
                  {x.nom} <span className="text-xs text-slate-500">{x.cost} k€</span>
                </label>
                {k !== undefined && (
                  <input
                    aria-label={`Intensitat de ${x.nom}`}
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.25}
                    value={k}
                    onChange={(e) => setPropia((p) => ({ ...p, [x.id]: Number(e.target.value) }))}
                    className="w-20"
                  />
                )}
              </div>
            );
          })}
          <button
            disabled={triades.length === 0}
            onClick={() =>
              props.onOpcio({
                ...base,
                titol: "Actuació pròpia",
                accions: triades.map(([accioId, intensitat]) => ({ accioId, intensitat })),
              })
            }
            className="mt-2 w-full rounded-lg bg-white py-2 text-sm font-semibold text-slate-950 disabled:opacity-40"
          >
            Simula-la ({Math.round(costPropia)} k€ · queden {Math.round(props.pressupostRestant)} k€)
          </button>
        </div>
      </details>
    </div>
  );
}
