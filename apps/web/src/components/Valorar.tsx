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
    <div className="pantalla-vermella h-full overflow-y-auto p-4 sm:p-8">
      <div className="panell mx-auto max-w-2xl overflow-hidden rounded-2xl">
        <div className="cap-panell">
          <h2>🗳️ Valora propostes ciutadanes</h2>
          <button onClick={props.onTorna} className="xip hover:bg-black/50">
            ← Torna
          </button>
        </div>
        <div className="space-y-4 p-5">
        <div className="space-y-1">
          <p className="text-sm text-slate-300">
            Són propostes de veïns i veïnes que ja tenen prou suport per arribar a la Paeria. Estan 2 setmanes en
            consulta. No veuràs els resultats fins que es tanqui, perquè ningú voti seguint la majoria.
          </p>
        </div>
        {enConsulta.length === 0 && (
          <p className="targeta p-4 text-sm text-slate-400">
            Ara mateix no hi ha cap proposta en consulta.
          </p>
        )}
        {enConsulta.map((p) => {
          const prop = p.informe.proposta;
          return (
            <div key={p.id} className="targeta space-y-3 p-4">
              <div className="text-base font-bold">{prop.titol}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="badge badge-barri">📍 {prop.lloc ? `${prop.lloc.nom} · ` : ""}{ZONES_DATA[prop.zonaId].nom}</span>
                <span className="badge badge-hora">{prop.franja === "nit" ? "🌙 de nit" : "☀️ de dia"}</span>
                <span className="badge badge-autor">👤 {autoria(p)}</span>
                {p.exemple && <span className="badge border-slate-600 text-slate-400">exemple</span>}
              </div>
              <div className="flex flex-wrap gap-1">
                {prop.accions.map((a) => (
                  <span key={a.accioId} className="rounded-md bg-black/30 px-2 py-0.5 text-xs text-slate-300">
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
                    className="flex-1 rounded-lg bg-emerald-600 py-2 text-xs font-extrabold uppercase tracking-wide hover:bg-emerald-500"
                  >
                    👍 Hi dono suport
                  </button>
                  <button
                    onClick={() => props.onVota(p.id, "contra")}
                    className="btn-secundari flex-1 py-2 uppercase"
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
    </div>
  );
}
