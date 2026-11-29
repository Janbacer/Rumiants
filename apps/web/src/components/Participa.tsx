import {
  INDICADOR_DEFS,
  MIN_RESPOSTES,
  PERFILS,
  PERFILS_DATA,
  ZONES,
  ZONES_DATA,
  resumQueixes,
  type EstatCiutat,
  type Franja,
  type ProfileId,
  type Queixa,
  type ZoneId,
} from "@mangala/engine";
import { useState } from "react";
import { api, type RespostaQueixa } from "../api";

/** El que sabem de la persona: només com fa servir la ciutat, res sensible. */
export interface PerfilCiutada {
  zonaId: ZoneId;
  franja: Franja;
  perfilId: ProfileId | null;
}

/**
 * Onboarding curt + "Explica què et preocupa".
 * No demanem nom, edat exacta, origen, gènere ni ingressos: només barri, franja i
 * com fas servir l'espai. La IA modera el text abans que compti.
 */
export function Participa(props: {
  estat: EstatCiutat;
  perfil: PerfilCiutada | null;
  queixes: Queixa[];
  autor: string;
  onPerfil: (p: PerfilCiutada) => void;
  onQueixa: (q: Omit<Queixa, "estat">) => Queixa;
  onTorna: () => void;
}) {
  const [zonaId, setZonaId] = useState<ZoneId>(props.perfil?.zonaId ?? "centre_historic");
  const [franja, setFranja] = useState<Franja>(props.perfil?.franja ?? "nit");
  const [perfilId, setPerfilId] = useState<ProfileId | null>(props.perfil?.perfilId ?? null);
  const [text, setText] = useState("");
  const [carregant, setCarregant] = useState(false);
  const [resposta, setResposta] = useState<RespostaQueixa | null>(null);
  const [registrada, setRegistrada] = useState<Queixa | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function envia() {
    if (!props.perfil || text.trim().length < 3) return;
    setCarregant(true);
    setError(null);
    setResposta(null);
    setRegistrada(null);
    try {
      const r = await api.queixa(text, props.perfil.zonaId, props.perfil.franja);
      setResposta(r);
      if (r.moderacio.acceptable && r.tema && r.zonaId && r.franja) {
        const q = props.onQueixa({
          id: `q${Date.now()}`,
          autor: props.autor,
          zonaId: r.zonaId,
          franja: r.franja,
          tema: r.tema,
          perfilId: props.perfil.perfilId ?? undefined,
          text: r.textNet ?? text,
          moment: Date.now(),
        });
        setRegistrada(q);
        setText("");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCarregant(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto bg-slate-950 p-4 sm:p-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <button onClick={props.onTorna} className="text-sm text-slate-400 hover:text-white">
          ← Torna
        </button>

        {!props.perfil ? (
          <div className="space-y-4">
            <h1 className="text-3xl font-black tracking-tight">Abans de començar</h1>
            <p className="text-sm text-slate-300">
              Tres preguntes per saber com fas servir la ciutat. <b>No et demanem el nom, l'edat exacta, l'origen, el
              gènere ni els ingressos.</b> Les respostes s'agrupen per barri i col·lectiu, i mai es mostren per
              separat.
            </p>
            <label className="block space-y-1 text-sm">
              <span className="text-slate-300">On vius o fas més vida?</span>
              <select
                id="onb-barri"
                value={zonaId}
                onChange={(e) => setZonaId(e.target.value as ZoneId)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2"
              >
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {ZONES_DATA[z].nom}
                  </option>
                ))}
              </select>
            </label>
            <div className="space-y-1 text-sm">
              <span className="text-slate-300">Quan fas servir més el carrer?</span>
              <div className="flex gap-2">
                {(["dia", "nit"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFranja(f)}
                    className={`flex-1 rounded-lg py-2 ${franja === f ? "bg-white text-slate-950" : "bg-slate-800"}`}
                  >
                    {f === "dia" ? "☀️ De dia" : "🌙 De nit"}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1 text-sm">
              <span className="text-slate-300">Què et descriu millor? (opcional)</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {PERFILS.map((p) => (
                  <button
                    key={p}
                    onClick={() => setPerfilId(perfilId === p ? null : p)}
                    className={`rounded-lg p-2 text-left ${perfilId === p ? "bg-white text-slate-950" : "bg-slate-800"}`}
                  >
                    {PERFILS_DATA[p].collectiu}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => props.onPerfil({ zonaId, franja, perfilId })}
              className="w-full rounded-lg bg-white py-2 font-semibold text-slate-950"
            >
              Continua
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <h1 className="text-3xl font-black tracking-tight">Què et preocupa?</h1>
            <p className="text-sm text-slate-300">
              Explica un problema concret del teu barri: què passa, on i quan. Parla del problema, no de grups de
              persones. Cada persona compta una vegada per tema.
            </p>
            <div className="text-xs text-slate-400">
              {ZONES_DATA[props.perfil.zonaId].nom} · {props.perfil.franja === "nit" ? "🌙 de nit" : "☀️ de dia"}
              {props.perfil.perfilId ? ` · ${PERFILS_DATA[props.perfil.perfilId].collectiu}` : ""}
            </div>
            <textarea
              id="queixa-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              placeholder="Ex.: Al carrer de darrere la plaça no hi ha llum i de nit fa por tornar a casa."
              className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm outline-none focus:border-slate-400"
            />
            <button
              onClick={envia}
              disabled={carregant || text.trim().length < 3}
              className="w-full rounded-lg bg-white py-2 font-semibold text-slate-950 disabled:opacity-40"
            >
              {carregant ? "Revisant…" : "Envia"}
            </button>

            {error && <p className="text-sm text-rose-300">{error}</p>}

            {resposta && !resposta.moderacio.acceptable && (
              <div className="space-y-1 rounded-lg bg-rose-950/50 p-3 text-sm">
                <p className="text-rose-200">🛑 No la podem publicar així. {resposta.moderacio.motiu}</p>
                {resposta.moderacio.suggeriment && <p className="text-slate-200">💡 {resposta.moderacio.suggeriment}</p>}
              </div>
            )}

            {registrada && (
              <ResultatQueixa estat={props.estat} queixes={props.queixes} q={registrada} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ResultatQueixa(props: { estat: EstatCiutat; queixes: Queixa[]; q: Queixa }) {
  const { q } = props;
  const resum = resumQueixes(props.estat, props.queixes, q.zonaId, q.franja);
  const mateix = resum.find((r) => r.tema === q.tema)?.total ?? 0;
  const tema = INDICADOR_DEFS[q.tema]?.nom.toLowerCase();
  const missatge: Record<Queixa["estat"], string> = {
    comptada: `Gràcies. Compta com a queixa de ${tema} a ${ZONES_DATA[q.zonaId].nom} (${q.franja === "nit" ? "de nit" : "de dia"}).`,
    repetida: `Ja ens havies dit això mateix. Cada persona compta una vegada per tema, així que no s'hi suma.`,
    en_revisio: `Hem rebut moltes queixes iguals en poc temps. La teva queda en revisió i comptarà quan la Paeria la validi.`,
    descartada: `Aquesta queixa s'ha descartat.`,
  };
  return (
    <div className="space-y-2 rounded-lg bg-emerald-950/40 p-3 text-sm">
      <p className="text-emerald-200">✓ {missatge[q.estat]}</p>
      <p className="text-slate-300">
        {mateix >= MIN_RESPOSTES
          ? `Al barri, ${mateix} veïns i veïnes han assenyalat el mateix tema.`
          : `Encara hi ha poques respostes sobre aquest tema al barri (menys de ${MIN_RESPOSTES}): no es mostren per protegir qui les ha fet.`}
      </p>
    </div>
  );
}
