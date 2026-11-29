import { ACCIONS_PER_ID, ZONES_DATA } from "@mangala/engine";
import { autoria, type PropostaFormal } from "../consulta";

/**
 * Votar propostes en consulta. Sense condicionants: no es veuen els vots dels altres
 * ni l'impacte calculat, perquè cadascú opini pel seu compte.
 */
export function Valorar(props: {
  propostes: PropostaFormal[];
  onVota: (id: string, vot: "favor" | "contra") => void;
  onTorna: () => void;
}) {
  const enConsulta = props.propostes.filter((p) => p.estat === "consulta");
  return (
    <div className="h-full overflow-y-auto bg-slate-950 p-4 sm:p-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <button onClick={props.onTorna} className="text-sm text-slate-400 hover:text-white">
          ← Torna
        </button>
        <div className="space-y-1">
          <h1 className="text-3xl font-black tracking-tight">Vota propostes</h1>
          <p className="text-sm text-slate-300">
            Són propostes de veïns i veïnes que ja tenen prou suport per arribar a la Paeria. Estan 2 setmanes en
            consulta. No veuràs els resultats fins que es tanqui, perquè ningú voti seguint la majoria.
          </p>
        </div>
        {enConsulta.length === 0 && (
          <p className="rounded-xl border border-slate-800 p-4 text-sm text-slate-400">
            Ara mateix no hi ha cap proposta en consulta.
          </p>
        )}
        {enConsulta.map((p) => {
          const prop = p.informe.proposta;
          return (
            <div key={p.id} className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>📍 {prop.lloc ? `${prop.lloc.nom} · ` : ""}{ZONES_DATA[prop.zonaId].nom}</span>
                <span>{prop.franja === "nit" ? "🌙 de nit" : "☀️ de dia"}</span>
                <span>👤 {autoria(p)}</span>
                {p.exemple && <span className="rounded bg-slate-800 px-1.5">exemple</span>}
              </div>
              <div className="text-lg font-bold">{prop.titol}</div>
              <div className="flex flex-wrap gap-1">
                {prop.accions.map((a) => (
                  <span key={a.accioId} className="rounded bg-slate-800 px-2 py-0.5 text-xs">
                    {ACCIONS_PER_ID[a.accioId]?.nom}
                  </span>
                ))}
              </div>
              {p.votUsuari ? (
                <div className="text-sm font-semibold text-emerald-400">
                  ✓ Vot registrat ({p.votUsuari === "favor" ? "hi dones suport" : "no hi estàs d'acord"}). Els resultats
                  es veuran quan es tanqui la consulta.
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => props.onVota(p.id, "favor")}
                    className="flex-1 rounded-lg bg-emerald-600 py-2 text-sm font-semibold hover:bg-emerald-500"
                  >
                    👍 Hi dono suport
                  </button>
                  <button
                    onClick={() => props.onVota(p.id, "contra")}
                    className="flex-1 rounded-lg bg-slate-700 py-2 text-sm font-semibold hover:bg-slate-600"
                  >
                    👎 No hi estic d'acord
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
