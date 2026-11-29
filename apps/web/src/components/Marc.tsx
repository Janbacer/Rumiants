import type { EstatCiutat, Lloc, ZoneId } from "@mangala/engine";
import { useState, type ReactNode } from "react";
import { CONF_MAX, SAT_MAX, SAT_MIN, colorConflicte, colorSatisfaccio } from "../colors";
import { Logo } from "./Logo";
import { Mapa, type VistaMapa } from "./Mapa";

/**
 * Marc comú de les pàgines amb mapa: mapa a tota la pantalla, panell esquerre amb
 * capçalera de color i pestanyes, panell dret opcional, controls i llegenda.
 */
export function Marc(props: {
  estat: EstatCiutat;
  zonaSel: ZoneId | null;
  lloc: Lloc | null;
  onZona: (z: ZoneId) => void;
  titol: string;
  /** "" (vermell Paeria), "joc" (blau) o "realitat" (ambre). */
  colorCap: "" | "joc" | "realitat";
  onSurt: () => void;
  /** Qui ha entrat (anònim): substitueix el subtítol. */
  usuari?: string;
  /** Franja sota la capçalera (nota, recomptes...). */
  franja?: ReactNode;
  pestanyes?: { id: string; etiqueta: string }[];
  pestanya?: string;
  onPestanya?: (id: string) => void;
  children: ReactNode;
  dreta?: ReactNode;
  /** Text extra a la llegenda (p. ex. "simulant"). */
  marcaLlegenda?: string;
  /** Capa per sobre de tot (missatges, finestres). */
  superposat?: ReactNode;
}) {
  const [vista, setVista] = useState<VistaMapa>("satisfaccio");
  return (
    <div className="relative h-full w-full overflow-hidden">
      <Mapa estat={props.estat} vista={vista} zonaSel={props.zonaSel} lloc={props.lloc} onZona={props.onZona} />

      <header className="anim-fos pointer-events-none absolute left-[376px] top-4 flex gap-2">
        <div className="interruptor pointer-events-auto">
          {(
            [
              ["satisfaccio", "Satisfacció"],
              ["conflicte", "Desigualtat"],
            ] as const
          ).map(([v, etiqueta]) => (
            <button key={v} onClick={() => setVista(v)} className={vista === v ? "actiu" : ""}>
              {etiqueta}
            </button>
          ))}
        </div>
      </header>

      <div className="panell pointer-events-none absolute bottom-6 left-[376px] rounded-xl px-3 py-2 text-xs">
        <div className="mb-1 text-slate-300">
          {vista === "satisfaccio" ? "Satisfacció del barri" : "Desigualtat entre col·lectius"}
          {props.marcaLlegenda && <b className="ml-1 text-[var(--groc-clar)]">· {props.marcaLlegenda}</b>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">{vista === "satisfaccio" ? `≤${SAT_MIN}` : "0"}</span>
          <div
            className="h-2 w-40 rounded"
            style={{
              background:
                vista === "satisfaccio"
                  ? `linear-gradient(to right, ${colorSatisfaccio(SAT_MIN)}, ${colorSatisfaccio(50)}, ${colorSatisfaccio(SAT_MAX)})`
                  : `linear-gradient(to right, ${colorConflicte(0)}, ${colorConflicte(CONF_MAX / 2)}, ${colorConflicte(CONF_MAX)})`,
            }}
          />
          <span className="text-slate-400">{vista === "satisfaccio" ? `≥${SAT_MAX}` : `≥${CONF_MAX}`}</span>
        </div>
      </div>

      <aside className="panell anim-esq absolute bottom-0 left-0 top-0 flex w-[360px] flex-col overflow-hidden border-y-0 border-l-0">
        <div className={`cap-panell ${props.colorCap}`}>
          <div className="grid h-10 w-12 shrink-0 place-items-center rounded-lg bg-white/95 shadow">
            <Logo className="h-7 w-auto" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate">{props.titol}</h2>
            <div className="truncate text-[11px] font-medium text-white/80">{props.usuari ? `✓ ${props.usuari}` : "Convivència en Joc · Lleida"}</div>
          </div>
          <button onClick={props.onSurt} className="xip hover:bg-black/50">
            Surt
          </button>
        </div>
        {props.franja}
        {props.pestanyes && props.pestanyes.length > 1 && (
          <div className="flex border-b border-white/10 px-2">
            {props.pestanyes.map((p) => (
              <button
                key={p.id}
                onClick={() => props.onPestanya?.(p.id)}
                className={`pestanya ${props.pestanya === p.id ? "activa" : ""}`}
              >
                {p.etiqueta}
              </button>
            ))}
          </div>
        )}
        <div key={props.pestanya} className="anim-fos flex-1 space-y-3 overflow-y-auto px-[18px] py-4">
          {props.children}
        </div>
      </aside>

      {props.dreta && (
        <aside className="panell anim-dreta absolute bottom-0 right-0 top-0 flex w-[420px] flex-col overflow-hidden border-y-0 border-r-0">
          {props.dreta}
        </aside>
      )}

      {props.superposat}
    </div>
  );
}

/** Interruptor on/off. */
export function Commutador(props: { actiu: boolean; etiqueta: string; onClick: () => void }) {
  return (
    <button
      role="switch"
      aria-checked={props.actiu}
      aria-label={props.etiqueta}
      onClick={props.onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${props.actiu ? "bg-[var(--blau)]" : "bg-white/15"}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${props.actiu ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

/** Finestra emergent centrada. */
export function Finestra(props: { titol: string; onTanca?: () => void; children: ReactNode; ample?: boolean }) {
  return (
    <div className="anim-fos absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className={`panell anim-modal max-h-full w-full overflow-hidden rounded-2xl ${props.ample ? "max-w-xl" : "max-w-md"} flex flex-col`}>
        <div className="cap-panell">
          <h2>{props.titol}</h2>
          {props.onTanca && (
            <button onClick={props.onTanca} className="xip hover:bg-black/50">
              ✕
            </button>
          )}
        </div>
        <div className="space-y-4 overflow-y-auto p-5">{props.children}</div>
      </div>
    </div>
  );
}
