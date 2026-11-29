import { INDICADOR_DEFS, LLOCS, ZONES_DATA, type Lloc, type Proposta, type Queixa } from "@mangala/engine";
import { useState } from "react";
import { api, type Interpretacio, type Moderacio } from "../api";
import { MAPBOX_TOKEN } from "./Mapa";

/** On és el lloc que esmenta la proposta: primer els llocs coneguts, si no, el geocodificador. */
async function resolLloc(r: Interpretacio): Promise<Lloc | undefined> {
  const conegut = r.llocId ? LLOCS[r.llocId] : undefined;
  if (conegut) return { nom: conegut.nom, coordenades: conegut.coordenades };
  if (!r.llocNom || !MAPBOX_TOKEN) return undefined;
  try {
    const url =
      "https://api.mapbox.com/search/geocode/v6/forward?limit=1&language=ca&bbox=0.58,41.585,0.665,41.648" +
      `&q=${encodeURIComponent(`${r.llocNom}, Lleida`)}&access_token=${MAPBOX_TOKEN}`;
    const d = (await fetch(url).then((x) => x.json())) as { features?: { geometry: { coordinates: [number, number] } }[] };
    const c = d.features?.[0]?.geometry.coordinates;
    return c ? { nom: r.llocNom, coordenades: c } : undefined;
  } catch {
    return undefined;
  }
}

function AvisModeracio(props: { m: Moderacio }) {
  return (
    <div className="space-y-1 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-[13px]">
      <p className="text-rose-200">🛑 No es pot publicar així. {props.m.motiu}</p>
      {props.m.suggeriment && <p className="text-slate-200">💡 {props.m.suggeriment}</p>}
    </div>
  );
}

/**
 * Escriure en text (sense mapa). Un comentari és una queixa; una proposta és una solució.
 * La IA ho revisa: modera, classifica i, si és una proposta, la tradueix a mesures.
 */
export function Escriu(props: {
  modes: ("comentari" | "proposta")[];
  modeInicial?: "comentari" | "proposta";
  onProposta: (p: Proposta, text: string) => void;
  onComentari?: (q: Omit<Queixa, "estat" | "id" | "autor" | "moment">) => Queixa["estat"];
}) {
  const [mode, setMode] = useState(props.modeInicial ?? props.modes[0]!);
  const [text, setText] = useState("");
  const [carregant, setCarregant] = useState(false);
  const [avis, setAvis] = useState<{ tipus: "ok" | "error"; text: string } | null>(null);
  const [moderacio, setModeracio] = useState<Moderacio | null>(null);

  async function envia() {
    if (text.trim().length < 3) return;
    setCarregant(true);
    setAvis(null);
    setModeracio(null);
    try {
      if (mode === "proposta") {
        const r = await api.interpreta(text);
        if (!r.moderacio.acceptable) return setModeracio(r.moderacio);
        if (!r.dins_competencia || r.accions.length === 0) {
          return setAvis({ tipus: "error", text: r.motiu_si_no ?? "No l'hem pogut convertir en mesures concretes." });
        }
        props.onProposta(
          {
            titol: r.titol,
            zonaId: r.zonaId,
            franja: r.franja,
            lloc: await resolLloc(r),
            accions: r.accions.map((a) => ({ accioId: a.accioId, intensitat: a.intensitat })),
            proposant: "ciutadania",
          },
          text,
        );
        setAvis({ tipus: "ok", text: `Afegida: "${r.titol}" (${ZONES_DATA[r.zonaId].nom}).` });
        setText("");
      } else {
        const r = await api.queixa(text);
        if (!r.moderacio.acceptable) return setModeracio(r.moderacio);
        if (!r.tema || !r.zonaId || !r.franja || !props.onComentari) return;
        const estat = props.onComentari({ zonaId: r.zonaId, franja: r.franja, tema: r.tema, text: r.textNet ?? text });
        const tema = INDICADOR_DEFS[r.tema]?.nom.toLowerCase();
        setAvis({
          tipus: "ok",
          text:
            estat === "comptada"
              ? `Gràcies. Compta com a queixa de ${tema} a ${ZONES_DATA[r.zonaId].nom}.`
              : estat === "repetida"
                ? "Ja ens havies dit això mateix: cada persona compta una vegada per tema."
                : "Arriben moltes queixes iguals: la teva queda en revisió fins que la Paeria la validi.",
        });
        setText("");
      }
    } catch (e) {
      setAvis({ tipus: "error", text: (e as Error).message });
    } finally {
      setCarregant(false);
    }
  }

  return (
    <div className="space-y-3">
      {props.modes.length > 1 && (
        <div className="interruptor w-full">
          {props.modes.map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`flex-1 ${mode === m ? "actiu" : ""}`}>
              {m === "comentari" ? "💬 Comentari" : "💡 Proposta"}
            </button>
          ))}
        </div>
      )}
      <p className="text-[13px] text-slate-300">
        {mode === "comentari"
          ? "Explica un problema concret: què passa, on i quan. Parla del problema, no de grups de persones."
          : "Explica la teva solució amb les teves paraules: què faries, on i quan. La IA la revisa i la tradueix a mesures."}
      </p>
      <textarea
        id={`escriu-${mode}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder={
          mode === "comentari"
            ? "Ex.: Al carrer de darrere la plaça no hi ha llum i de nit fa por tornar a casa."
            : "Ex.: Posaria més llum i mediadors al camí dels Camps Elisis de nit."
        }
        className="camp resize-none"
      />
      <button onClick={() => void envia()} disabled={carregant || text.trim().length < 3} className="btn-primari w-full py-2.5">
        {carregant ? "Revisant…" : mode === "comentari" ? "Envia el comentari" : "Afegeix la proposta"}
      </button>
      {moderacio && <AvisModeracio m={moderacio} />}
      {avis && (
        <p className={`text-[13px] ${avis.tipus === "ok" ? "text-emerald-300" : "text-rose-300"}`}>
          {avis.tipus === "ok" ? "✓ " : ""}
          {avis.text}
        </p>
      )}
    </div>
  );
}
