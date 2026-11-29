import {
  INDICADOR_DEFS,
  MIN_RESPOSTES,
  PERFILS_DATA,
  ZONES,
  ZONES_DATA,
  collectiusCiutat,
  diagnosiGeneral,
  temesBarri,
  temesCiutat,
  type EstatCiutat,
  type ZoneId,
} from "@mangala/engine";
import { colorConflicte, colorSatisfaccio } from "../colors";
import { paraulaConflicte, paraulaSatisfaccio } from "../text";
import { Barra, Xifra } from "./ui";

/**
 * Situació de la ciutat o d'un barri: per col·lectiu, per sector (tema) i, al barri,
 * el conflicte principal. Sense noms de persones: només col·lectius.
 * Amb `referencia`, mostra la diferència (p. ex. la teva partida respecte de la realitat).
 */
export function Situacio(props: {
  estat: EstatCiutat;
  referencia?: EstatCiutat;
  zonaSel: ZoneId | null;
  /** Vista de la ciutadania: amaga col·lectius amb poques respostes. */
  privat: boolean;
  onZona: (z: ZoneId | null) => void;
}) {
  const { estat, referencia: ref } = props;

  if (props.zonaSel) {
    const id = props.zonaSel;
    const d = diagnosiGeneral(estat, id);
    const dr = ref ? diagnosiGeneral(ref, id) : undefined;
    const c = d.conflictePrincipal;
    const temes = temesBarri(estat, id);
    const temesRef = ref ? temesBarri(ref, id) : undefined;
    return (
      <div className="space-y-4">
        <button onClick={() => props.onZona(null)} className="text-xs text-slate-400 hover:text-white">
          ← Tota la ciutat
        </button>
        <div>
          <h3 className="text-lg font-extrabold leading-tight">{ZONES_DATA[id].nom}</h3>
          <p className="mt-0.5 text-[13px] text-slate-400">{ZONES_DATA[id].descripcio}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Xifra
            valor={`${Math.round(d.satisfaccio)}`}
            sub={paraulaSatisfaccio(d.satisfaccio)}
            etiqueta="Satisfacció"
            color={colorSatisfaccio(d.satisfaccio)}
          />
          <Xifra
            valor={`${Math.round(d.conflicte)}`}
            sub={paraulaConflicte(d.conflicte)}
            etiqueta="Conflicte"
            color={colorConflicte(d.conflicte)}
          />
        </div>
        {c && (
          <div className="rounded-lg border border-pink-500/40 bg-pink-500/10 p-3 text-[13px]">
            <div className="titol-seccio mb-1 !text-pink-300">Conflicte principal</div>
            <b>{PERFILS_DATA[c.alt].collectiu}</b> vs <b>{PERFILS_DATA[c.baix].collectiu}</b>
            {c.tema && <> per {INDICADOR_DEFS[c.tema]?.nom.toLowerCase()}</>}.
          </div>
        )}
        <div className="space-y-2.5">
          <div className="titol-seccio">Per col·lectiu</div>
          {d.perfils.map((p) => {
            const respostes = Math.round(p.presencia * 40);
            if (props.privat && respostes < MIN_RESPOSTES)
              return (
                <div key={p.perfilId} className="text-[12px] text-slate-500">
                  {PERFILS_DATA[p.perfilId].collectiu}: dades insuficients (menys de {MIN_RESPOSTES} respostes)
                </div>
              );
            const pr = dr?.perfils.find((x) => x.perfilId === p.perfilId);
            return (
              <Barra
                key={p.perfilId}
                nom={PERFILS_DATA[p.perfilId].collectiu}
                valor={p.satisfaccio}
                delta={pr ? p.satisfaccio - pr.satisfaccio : undefined}
                apagat={p.presencia < 0.3}
                nota={
                  p.presencia < 0.3
                    ? "Hi passa poc"
                    : p.preocupacions.length
                      ? `Li preocupa: ${p.preocupacions
                          .slice(0, 2)
                          .map((i) => INDICADOR_DEFS[i]?.nom.toLowerCase())
                          .join(", ")}`
                      : undefined
                }
              />
            );
          })}
        </div>
        <div className="space-y-2.5">
          <div className="titol-seccio">Per sector</div>
          {temes.map((t) => (
            <Barra
              key={t.tema}
              nom={INDICADOR_DEFS[t.tema]?.nom ?? t.tema}
              valor={t.valor}
              delta={temesRef ? t.valor - (temesRef.find((x) => x.tema === t.tema)?.valor ?? t.valor) : undefined}
            />
          ))}
        </div>
      </div>
    );
  }

  const collectius = collectiusCiutat(estat);
  const collectiusRef = ref ? collectiusCiutat(ref) : undefined;
  const temes = temesCiutat(estat);
  const temesRef = ref ? temesCiutat(ref) : undefined;
  const barris = ZONES.map((z) => ({ id: z, d: diagnosiGeneral(estat, z), r: ref ? diagnosiGeneral(ref, z) : undefined })).sort(
    (a, b) => a.d.satisfaccio - b.d.satisfaccio,
  );

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="titol-seccio">Per col·lectiu · tota la ciutat</div>
        {collectius.map((c) => (
          <Barra
            key={c.perfilId}
            nom={PERFILS_DATA[c.perfilId].collectiu}
            valor={c.satisfaccio}
            delta={collectiusRef ? c.satisfaccio - collectiusRef.find((x) => x.perfilId === c.perfilId)!.satisfaccio : undefined}
          />
        ))}
      </div>
      <div className="space-y-2.5">
        <div className="titol-seccio">Per sector</div>
        {temes.map((t) => (
          <Barra
            key={t.tema}
            nom={INDICADOR_DEFS[t.tema]?.nom ?? t.tema}
            valor={t.valor}
            delta={temesRef ? t.valor - temesRef.find((x) => x.tema === t.tema)!.valor : undefined}
          />
        ))}
      </div>
      <div className="space-y-1.5">
        <div className="titol-seccio">Per barri</div>
        {barris.map(({ id, d, r }) => (
          <button key={id} onClick={() => props.onZona(id)} className="targeta flex w-full items-center gap-2 px-3 py-2 text-left text-[13px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorSatisfaccio(d.satisfaccio) }} />
            <span className="flex-1 truncate">{ZONES_DATA[id].nom}</span>
            {r && Math.abs(d.satisfaccio - r.satisfaccio) >= 0.1 && (
              <span className={`text-[11px] font-bold ${d.satisfaccio > r.satisfaccio ? "text-green-400" : "text-red-400"}`}>
                {d.satisfaccio > r.satisfaccio ? "+" : ""}
                {Math.round((d.satisfaccio - r.satisfaccio) * 10) / 10}
              </span>
            )}
            {d.conflictePrincipal && <span className="badge badge-conflicte">conflicte</span>}
            <b className="tabular-nums" style={{ color: colorSatisfaccio(d.satisfaccio) }}>
              {Math.round(d.satisfaccio)}
            </b>
          </button>
        ))}
      </div>
    </div>
  );
}
