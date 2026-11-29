import {
  INDICADORS,
  INDICADOR_DEFS,
  LLOCS,
  ZONES,
  ZONES_DATA,
  type FranjaProposta,
  type IndicatorId,
  type Lloc,
  type Proposta,
  type Queixa,
  type ZoneId,
} from "@mangala/engine";
import { useRef, useState } from "react";
import { api, type Moderacio } from "../api";
import { Finestra } from "./Marc";
import { MAPBOX_TOKEN } from "./Mapa";

type Abast = "barri" | "lloc" | "ciutat";

/** Busca un lloc pel nom: primer entre els coneguts, després amb el geocodificador de Mapbox. */
async function cercaLloc(nom: string): Promise<Lloc | undefined> {
  const conegut = Object.values(LLOCS).find((l) => l.nom.toLowerCase().includes(nom.trim().toLowerCase()));
  if (conegut) return { nom: conegut.nom, coordenades: conegut.coordenades };
  if (!MAPBOX_TOKEN) return undefined;
  try {
    const url =
      "https://api.mapbox.com/search/geocode/v6/forward?limit=1&language=ca&bbox=0.58,41.585,0.665,41.648" +
      `&q=${encodeURIComponent(`${nom}, Lleida`)}&access_token=${MAPBOX_TOKEN}`;
    const d = (await fetch(url).then((x) => x.json())) as { features?: { geometry: { coordinates: [number, number] } }[] };
    const c = d.features?.[0]?.geometry.coordinates;
    return c ? { nom, coordenades: c } : undefined;
  } catch {
    return undefined;
  }
}

export interface Existent {
  id: string;
  proposta: Proposta;
}

/**
 * Finestra per crear una proposta (solució) o una queixa (problema) amb camps guiats,
 * perquè la informació arribi uniforme. La IA modera, tradueix a mesures i (si es demana)
 * avisa si ja n'hi ha una de molt semblant.
 */
export function Formulari(props: {
  tipus: "proposta" | "queixa";
  zonaInicial: ZoneId | null;
  /** Barri on viu la persona (si l'ha dit): és el barri per defecte. */
  barriUsuari?: ZoneId | null;
  /** Propostes existents per comprovar si n'hi ha una de semblant (només a la Lleida real). */
  existents?: Existent[];
  onProposta?: (p: Proposta, text: string) => void;
  onQueixa?: (q: Omit<Queixa, "estat" | "id" | "autor" | "moment">) => Queixa["estat"];
  onVesA?: (id: string) => void;
  onTanca: () => void;
}) {
  const esProposta = props.tipus === "proposta";
  // Les queixes s'agrupen per barri: no tenen opció "tota la ciutat".
  const abasts = (
    [
      ["barri", "🏘️ Un barri"],
      ["lloc", "📍 Un lloc concret"],
      ["ciutat", "🏙️ Tota la ciutat"],
    ] as const
  ).filter(([a]) => esProposta || a !== "ciutat");
  const [titol, setTitol] = useState("");
  const [text, setText] = useState("");
  const [zonaId, setZonaId] = useState<ZoneId>(props.zonaInicial ?? props.barriUsuari ?? "centre_historic");
  // Si la persona no toca el barri, mana el que la IA detecta al text ("…de Cappont").
  const [barriTocat, setBarriTocat] = useState(false);
  const [abast, setAbast] = useState<Abast>("barri");
  const [nomLloc, setNomLloc] = useState("");
  const [franja, setFranja] = useState<FranjaProposta>("sempre");
  const [tema, setTema] = useState<IndicatorId | "">("");
  const [carregant, setCarregant] = useState(false);
  const [moderacio, setModeracio] = useState<Moderacio | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fet, setFet] = useState<string | null>(null);
  const [semblant, setSemblant] = useState<{ id: string; motiu: string; proposta: Proposta } | null>(null);

  // Dictat amb ElevenLabs (Scribe): grava, transcriu i afegeix el text al camp.
  const [gravant, setGravant] = useState(false);
  const [transcrivint, setTranscrivint] = useState(false);
  const gravadora = useRef<MediaRecorder | null>(null);
  async function commutaDictat() {
    if (gravant) {
      gravadora.current?.stop();
      return;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const trossos: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && trossos.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setGravant(false);
        setTranscrivint(true);
        try {
          const dictat = await api.transcriu(new Blob(trossos, { type: rec.mimeType || "audio/webm" }));
          if (dictat) setText((t) => (t.trim() ? `${t.trim()} ${dictat}` : dictat));
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setTranscrivint(false);
        }
      };
      gravadora.current = rec;
      rec.start();
      setGravant(true);
    } catch {
      setError("No es pot fer servir el micròfon en aquest navegador.");
    }
  }

  const context = () =>
    [
      abast === "ciutat"
        ? "Abast: tota la ciutat."
        : barriTocat
          ? `Barri: ${ZONES_DATA[zonaId].nom}.`
          : `Barri per defecte (si el text no en diu cap altre): ${ZONES_DATA[zonaId].nom}.`,
      abast === "lloc" && nomLloc ? `Lloc concret: ${nomLloc}.` : "",
      `Quan: ${franja === "nit" ? "de nit" : franja === "dia" ? "de dia" : "a qualsevol hora"}.`,
      tema ? `Tema: ${INDICADOR_DEFS[tema]?.nom}.` : "",
    ].join(" ");

  async function envia() {
    setCarregant(true);
    setModeracio(null);
    setError(null);
    try {
      if (esProposta) {
        const r = await api.interpreta(`${titol ? `${titol}. ` : ""}${text}\n(${context()})`, zonaId);
        if (!r.moderacio.acceptable) return setModeracio(r.moderacio);
        if (!r.dins_competencia || r.accions.length === 0)
          return setError(r.motiu_si_no ?? "No l'hem pogut convertir en mesures concretes. Prova d'explicar què faries.");
        const zonaFinal = !barriTocat && r.zonaId ? r.zonaId : zonaId;
        const p: Proposta = {
          titol: titol.trim() || r.titol,
          zonaId: zonaFinal,
          franja,
          abast,
          lloc: abast === "lloc" && nomLloc.trim() ? await cercaLloc(nomLloc) : undefined,
          accions: r.accions.map((a) => ({ accioId: a.accioId, intensitat: a.intensitat })),
          proposant: "ciutadania",
        };
        if (props.existents?.length) {
          const s = await api.similar(
            { titol: p.titol, text, zonaId: zonaFinal, abast, accions: p.accions.map((a) => a.accioId) },
            props.existents.map((e) => ({
              id: e.id,
              titol: e.proposta.titol,
              zonaId: e.proposta.zonaId,
              abast: e.proposta.abast,
              accions: e.proposta.accions.map((a) => a.accioId),
            })),
          );
          if (s.similar && s.id) {
            return setSemblant({ id: s.id, motiu: s.motiu ?? "Ja hi ha una proposta molt semblant.", proposta: p });
          }
        }
        props.onProposta?.(p, text);
        props.onTanca();
      } else {
        const r = await api.queixa(`${text}\n(${context()})`, zonaId, franja === "sempre" ? undefined : franja);
        if (!r.moderacio.acceptable) return setModeracio(r.moderacio);
        const temaFinal = tema || r.tema;
        if (!temaFinal) return setError("No hem pogut saber de què es tracta. Tria el tema.");
        const zonaQueixa = !barriTocat && r.zonaId ? r.zonaId : zonaId;
        const estat = props.onQueixa?.({ zonaId: zonaQueixa, franja, tema: temaFinal, text: r.textNet ?? text });
        setFet(
          estat === "comptada"
            ? `Gràcies. Compta com a queixa de ${INDICADOR_DEFS[temaFinal]?.nom.toLowerCase()} a ${ZONES_DATA[zonaQueixa].nom}.`
            : estat === "repetida"
              ? "Ja ens havies dit això mateix: cada persona compta una vegada per tema."
              : "Arriben moltes queixes iguals: la teva queda en revisió fins que la Paeria la validi.",
        );
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCarregant(false);
    }
  }

  if (fet)
    return (
      <Finestra titol="💬 Queixa enviada" onTanca={props.onTanca}>
        <p className="text-[14px] text-emerald-200">✓ {fet}</p>
        <button onClick={props.onTanca} className="btn-primari w-full py-2.5">
          D'acord
        </button>
      </Finestra>
    );

  if (semblant)
    return (
      <Finestra titol="🔁 Ja n'hi ha una de semblant" onTanca={props.onTanca}>
        <p className="text-[14px] text-slate-200">{semblant.motiu}</p>
        <div className="targeta p-3 text-[13px]">
          <div className="titol-seccio mb-1">Proposta existent</div>
          <b>{props.existents?.find((e) => e.id === semblant.id)?.proposta.titol}</b>
        </div>
        <p className="text-[13px] text-slate-400">
          Et recomanem votar-la en lloc de crear-ne una de nova, perquè els suports no es divideixin.
        </p>
        <div className="flex flex-wrap gap-2">
          {props.onVesA && (
            <button
              onClick={() => {
                props.onVesA?.(semblant.id);
                props.onTanca();
              }}
              className="btn-primari flex-1 py-2.5"
            >
              Vés a la proposta
            </button>
          )}
          <button
            onClick={() => {
              props.onProposta?.(semblant.proposta, text);
              props.onTanca();
            }}
            className="btn-secundari flex-1 py-2.5"
          >
            Crea-la igualment
          </button>
          <button onClick={props.onTanca} className="btn-secundari flex-1 py-2.5">
            Cancel·la
          </button>
        </div>
      </Finestra>
    );

  return (
    <Finestra titol={esProposta ? "💡 Nova proposta" : "💬 Nova queixa"} onTanca={props.onTanca} ample>
      <p className="text-[13px] text-slate-300">
        {esProposta
          ? "Una proposta és una solució. Explica què faries; la IA la revisa i la tradueix a mesures."
          : "Una queixa és un problema concret. Parla del problema, no de grups de persones."}
      </p>
      {esProposta && (
        <label className="block space-y-1 text-[13px]">
          <span className="text-slate-300">Títol</span>
          <input id="f-titol" value={titol} onChange={(e) => setTitol(e.target.value)} placeholder="Ex.: Més llum al camí del parc" className="camp" />
        </label>
      )}
      <div className="space-y-1 text-[13px]">
        <span className="text-slate-300">Abast</span>
        <div className="interruptor w-full">
          {abasts.map(([a, etiqueta]) => (
            <button key={a} onClick={() => setAbast(a)} className={`flex-1 ${abast === a ? "actiu" : ""}`}>
              {etiqueta}
            </button>
          ))}
        </div>
      </div>
      {abast !== "ciutat" && (
        <div className={`grid gap-3 ${abast === "lloc" ? "sm:grid-cols-2" : ""}`}>
          <label className="block space-y-1 text-[13px]">
            <span className="text-slate-300">Barri</span>
            <select id="f-barri" value={zonaId} onChange={(e) => {
                setZonaId(e.target.value as ZoneId);
                setBarriTocat(true);
              }} className="camp">
              {ZONES.map((z) => (
                <option key={z} value={z}>
                  {ZONES_DATA[z].nom}
                </option>
              ))}
            </select>
          </label>
          {abast === "lloc" && (
            <label className="block space-y-1 text-[13px]">
              <span className="text-slate-300">Lloc concret</span>
              <input
                id="f-lloc"
                value={nomLloc}
                onChange={(e) => setNomLloc(e.target.value)}
                placeholder="Ex.: Plaça de Ricard Vinyes"
                className="camp"
              />
            </label>
          )}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1 text-[13px]">
          <span className="text-slate-300">Tema</span>
          <select id="f-tema" value={tema} onChange={(e) => setTema(e.target.value as IndicatorId | "")} className="camp">
            <option value="">{esProposta ? "Diversos / no ho sé" : "Que ho decideixi la IA"}</option>
            {INDICADORS.map((i) => (
              <option key={i} value={i}>
                {INDICADOR_DEFS[i]?.nom}
              </option>
            ))}
          </select>
        </label>
        <div className="space-y-1 text-[13px]">
          <span className="text-slate-300">Quan?</span>
          <div className="interruptor w-full">
            {(
              [
                ["sempre", "🕐 Sempre"],
                ["dia", "☀️ Dia"],
                ["nit", "🌙 Nit"],
              ] as const
            ).map(([f, etiqueta]) => (
              <button key={f} onClick={() => setFranja(f)} className={`flex-1 ${franja === f ? "actiu-ambre" : ""}`}>
                {etiqueta}
              </button>
            ))}
          </div>
        </div>
      </div>
      <label className="block space-y-1 text-[13px]">
        <span className="flex items-center justify-between text-slate-300">
          {esProposta ? "Què proposes?" : "Què passa?"}
          <button
            type="button"
            onClick={() => void commutaDictat()}
            disabled={transcrivint}
            className={`rounded-full px-3 py-1 text-[12px] font-bold transition ${
              gravant ? "anim-respira bg-rose-600 text-white" : "bg-white/10 text-slate-200 hover:bg-white/20"
            }`}
          >
            {transcrivint ? "Transcrivint…" : gravant ? "⏹ Atura i transcriu" : "🎙️ Dicta-ho"}
          </button>
        </span>
        <textarea
          id="f-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder={
            esProposta
              ? "Ex.: Posaria fanals nous i un equip de mediació els caps de setmana."
              : "Ex.: No hi ha llum al carrer de darrere la plaça i fa por tornar a casa."
          }
          className="camp resize-none"
        />
      </label>
      {moderacio && (
        <div className="space-y-1 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-[13px]">
          <p className="text-rose-200">🛑 No es pot publicar així. {moderacio.motiu}</p>
          {moderacio.suggeriment && <p className="text-slate-200">💡 {moderacio.suggeriment}</p>}
        </div>
      )}
      {error && <p className="text-[13px] text-rose-300">{error}</p>}
      <button onClick={() => void envia()} disabled={carregant || text.trim().length < 5} className="btn-primari w-full py-2.5">
        {carregant ? "La IA ho està revisant…" : esProposta ? "Revisa i crea la proposta" : "Envia la queixa"}
      </button>
    </Finestra>
  );
}
