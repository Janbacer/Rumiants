import { PERFILS_DATA, PRESSUPOST_MANDAT, type BalancMandat } from "@mangala/engine";
import { signe } from "../colors";

/** Article personal en català: la Rosa, el Pau, l'Àlex. */
const FEMENINS = new Set(["Rosa", "Laia", "Marta"]);
const amb = (nom: string) => (/^[AEIOUÀÈÉÍÒÓÚ]/i.test(nom) ? `l'${nom}` : FEMENINS.has(nom) ? `la ${nom}` : `el ${nom}`);

/** Final del mandat. No hi ha nota: hi ha a qui has ajudat i a qui has deixat enrere. */
export function Balanc(props: { balanc: BalancMandat; onReinicia: () => void }) {
  const b = props.balanc;
  const ajudat = PERFILS_DATA[b.mesAjudat];
  const oblidat = PERFILS_DATA[b.mesOblidat];
  const maxAbs = Math.max(1, ...b.perfils.map((p) => Math.abs(p.delta)));
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg space-y-4 rounded-2xl bg-slate-900 p-6 shadow-2xl">
        <div className="text-xs uppercase tracking-wider text-slate-400">Final del mandat</div>
        <h2 className="text-2xl font-black leading-tight">
          Has ajudat sobretot {amb(ajudat.persona.nom)}. Qui més s'ha quedat enrere és {amb(oblidat.persona.nom)}.
        </h2>
        <div className="space-y-2">
          {b.perfils.map((p) => {
            const pf = PERFILS_DATA[p.perfilId];
            const w = (Math.abs(p.delta) / maxAbs) * 50;
            return (
              <div key={p.perfilId} className="text-sm">
                <div className="flex justify-between">
                  <span>
                    {pf.persona.nom} <span className="text-slate-400">· {pf.collectiu}</span>
                  </span>
                  <span className={`font-bold tabular-nums ${p.delta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {signe(p.delta)}
                  </span>
                </div>
                <div className="mt-1 flex h-1.5 overflow-hidden rounded bg-slate-800">
                  <div className="w-1/2">
                    {p.delta < 0 && <div className="ml-auto h-full bg-rose-500" style={{ width: `${w * 2}%` }} />}
                  </div>
                  <div className="w-1/2">
                    {p.delta > 0 && <div className="h-full bg-emerald-500" style={{ width: `${w * 2}%` }} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2 text-center text-sm">
          <div className="rounded-lg bg-slate-800 p-2">
            <div className="text-lg font-bold">
              {b.equitatAbans} → {b.equitatDespres}
            </div>
            <div className="text-xs text-slate-400">Equitat a la ciutat</div>
          </div>
          <div className="rounded-lg bg-slate-800 p-2">
            <div className="text-lg font-bold">
              {b.pressupostGastat} / {PRESSUPOST_MANDAT} k€
            </div>
            <div className="text-xs text-slate-400">Pressupost gastat</div>
          </div>
        </div>
        <p className="text-sm text-slate-300">
          Conviure és decidir amb recursos limitats. Cada decisió ha ajudat algú i n'ha deixat un altre per a més
          endavant.
        </p>
        <button onClick={props.onReinicia} className="w-full rounded-lg bg-white py-2 font-semibold text-slate-950">
          Torna a començar
        </button>
      </div>
    </div>
  );
}
