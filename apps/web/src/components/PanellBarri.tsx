import {
  INDICADOR_DEFS,
  MIN_RESPOSTES,
  PERFILS_DATA,
  ZONES_DATA,
  dadesSuficients,
  diagnosiZona,
  respostesSimulades,
  resumQueixes,
  type Alerta,
  type Queixa,
  type EstatCiutat,
  type Franja,
  type ZoneId,
} from "@mangala/engine";
import { colorConflicte, colorSatisfaccio } from "../colors";
import { paraulaConflicte, paraulaSatisfaccio } from "../text";

/**
 * Retrat d'un barri: com està cada col·lectiu i què li preocupa.
 * No recomana solucions; serveix per decidir on mirar i què proposar.
 */
export function PanellBarri(props: {
  estat: EstatCiutat;
  /** Vista de la ciutadania: amaga col·lectius amb poques respostes. */
  privat: boolean;
  queixes: Queixa[];
  zonaId: ZoneId;
  franja: Franja;
  alertes: Alerta[];
  onTanca: () => void;
  onAlerta: (a: Alerta) => void;
  onProposa: () => void;
}) {
  const z = ZONES_DATA[props.zonaId];
  const d = diagnosiZona(props.estat, props.zonaId, props.franja);
  const altra = diagnosiZona(props.estat, props.zonaId, props.franja === "nit" ? "dia" : "nit");
  const alertes = props.alertes.filter((a) => a.zonaId === props.zonaId);
  const ind = props.estat.zones[props.zonaId].indicadors[props.franja];
  const temes = resumQueixes(props.estat, props.queixes, props.zonaId, props.franja).slice(0, 3);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs uppercase tracking-wider text-slate-400">
            Barri · {props.franja === "nit" ? "🌙 nit" : "☀️ dia"}
          </div>
          <h2 className="text-lg font-bold leading-tight">{z.nom}</h2>
          <p className="mt-1 text-sm text-slate-300">{z.descripcio}</p>
        </div>
        <button onClick={props.onTanca} className="rounded px-2 text-slate-400 hover:text-white" title="Tanca">
          ✕
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-slate-900 p-2">
          <div className="text-lg font-bold" style={{ color: colorSatisfaccio(d.satisfaccio) }}>
            {Math.round(d.satisfaccio)}
            <span className="text-xs font-normal text-slate-500">/100</span>
          </div>
          <div className="text-xs text-slate-200">{paraulaSatisfaccio(d.satisfaccio)}</div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Satisfacció</div>
        </div>
        <div className="rounded-lg bg-slate-900 p-2">
          <div className="text-lg font-bold" style={{ color: colorConflicte(d.conflicte) }}>
            {Math.round(d.conflicte)}
          </div>
          <div className="text-xs text-slate-200">{paraulaConflicte(d.conflicte)}</div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Conflicte</div>
        </div>
        <div className="rounded-lg bg-slate-900 p-2">
          <div className="text-lg font-bold" style={{ color: colorSatisfaccio(altra.satisfaccio) }}>
            {Math.round(altra.satisfaccio)}
            <span className="text-xs font-normal text-slate-500">/100</span>
          </div>
          <div className="text-xs text-slate-200">{paraulaSatisfaccio(altra.satisfaccio)}</div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            {props.franja === "nit" ? "De dia" : "De nit"}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs uppercase tracking-wider text-slate-400">Com hi estan els veïns</div>
        {d.perfils.map((p) => {
          const pf = PERFILS_DATA[p.perfilId];
          const n = respostesSimulades(props.estat, props.zonaId, props.franja, p.perfilId);
          if (props.privat && !dadesSuficients(n)) {
            return (
              <div key={p.perfilId} className="rounded-lg border border-dashed border-slate-800 p-2.5 text-sm text-slate-500">
                <b className="text-slate-400">{pf.persona.nom}</b> · {pf.collectiu}
                <div className="text-xs">
                  Dades insuficients (menys de {MIN_RESPOSTES} respostes): no es mostren per protegir qui ha opinat.
                </div>
              </div>
            );
          }
          return (
            <div
              key={p.perfilId}
              className={`rounded-lg border border-slate-800 bg-slate-900/80 p-2.5 ${p.presencia < 0.3 ? "opacity-50" : ""}`}
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">
                  <b>{pf.persona.nom}</b> <span className="text-slate-400">· {pf.collectiu}</span>
                </span>
                <span className="whitespace-nowrap text-xs text-slate-400">
                  {paraulaSatisfaccio(p.satisfaccio)}{" "}
                  <b className="text-sm" style={{ color: colorSatisfaccio(p.satisfaccio) }}>
                    {Math.round(p.satisfaccio)}
                  </b>
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-800">
                <div
                  className="h-full"
                  style={{ width: `${p.satisfaccio}%`, background: colorSatisfaccio(p.satisfaccio) }}
                />
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {p.presencia < 0.3
                  ? "Hi passa poc en aquesta franja"
                  : p.preocupacions.length
                    ? `Li preocupa: ${p.preocupacions
                        .slice(0, 2)
                        .map((i) => INDICADOR_DEFS[i]?.nom.toLowerCase())
                        .join(", ")}`
                    : "Res greu"}
              </div>
            </div>
          );
        })}
      </div>

      {temes.length > 0 && (
        <div className="space-y-1 text-sm">
          <div className="text-xs uppercase tracking-wider text-slate-400">De què es queixen més</div>
          {temes.map((t) => (
            <div key={t.tema} className="flex justify-between">
              <span>{INDICADOR_DEFS[t.tema]?.nom}</span>
              <span className="tabular-nums text-slate-300">
                {props.privat && t.total < MIN_RESPOSTES ? `menys de ${MIN_RESPOSTES}` : `${t.total} queixes`}
              </span>
            </div>
          ))}
          <div className="text-[11px] text-slate-500">Inclou una base de queixes simulades (prototip).</div>
        </div>
      )}

      <div className="space-y-1 text-xs text-slate-400">
        <div className="uppercase tracking-wider">Indicadors</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
          {Object.entries(ind).map(([k, v]) => (
            <div key={k} className="flex justify-between">
              <span>{INDICADOR_DEFS[k]?.nom}</span>
              <span className="tabular-nums text-slate-200">{Math.round(v)}</span>
            </div>
          ))}
        </div>
      </div>

      {alertes.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs uppercase tracking-wider text-slate-400">Alertes en aquest barri</div>
          {alertes.map((a) => (
            <button
              key={a.id}
              onClick={() => props.onAlerta(a)}
              className="w-full rounded-lg bg-slate-800 px-3 py-2 text-left text-sm hover:bg-slate-700"
            >
              {a.franja === "nit" ? "🌙" : "☀️"} {PERFILS_DATA[a.perfilId].persona.nom} a {Math.round(a.satisfaccio)}
              {a.tipus === "conflicte" ? " · conflicte" : ""}
            </button>
          ))}
        </div>
      )}

      <button
        onClick={props.onProposa}
        className="w-full rounded-lg bg-white py-2 text-sm font-semibold text-slate-950"
      >
        Proposa alguna cosa per a {z.nom}
      </button>
    </div>
  );
}
