import { ZONES_DATA, aplicaPropostes, notaCiutat, type EstatCiutat, type Lloc, type ZoneId } from "@mangala/engine";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNumeroAnimat } from "../anim";
import { signe } from "../colors";
import { onEs, type PropostaJoc } from "../propostes";
import { Formulari } from "./Formulari";
import { Commutador, Finestra, Marc } from "./Marc";
import { Situacio } from "./Situacio";

/**
 * El joc: una còpia de Lleida per provar idees. Res del que facis aquí canvia la ciutat
 * real. A la dreta, sempre, com varien els indicadors respecte de la situació inicial.
 */
export function PaginaJoc(props: {
  /** Situació inicial de la partida (la Lleida real en entrar). */
  inicial: EstatCiutat;
  propostes: PropostaJoc[];
  onCommuta: (id: string) => void;
  onEsborra: (id: string) => void;
  onAfegeix: (p: PropostaJoc["proposta"]) => void;
  onRestaura: () => void;
  onSurt: () => void;
  usuari: string;
  barri: ZoneId | null;
}) {
  const [benvinguda, setBenvinguda] = useState(true);
  const [afegint, setAfegint] = useState(false);
  const [zonaSel, setZonaSel] = useState<ZoneId | null>(null);
  const [lloc, setLloc] = useState<Lloc | null>(null);

  const actives = props.propostes.filter((p) => p.activa);
  const estat = useMemo(
    () => aplicaPropostes(props.inicial, actives.map((p) => p.proposta)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.inicial, actives.map((p) => p.id).join(",")],
  );
  const nota = notaCiutat(estat);
  const notaInicial = notaCiutat(props.inicial);
  const dNota = Math.round((nota - notaInicial) * 10) / 10;
  const notaMostrada = useNumeroAnimat(nota, 900);
  // Quan la nota canvia, surt un "+0,4" que flota cap amunt.
  const notaAnterior = useRef(nota);
  const [flota, setFlota] = useState<{ k: number; d: number } | null>(null);
  useEffect(() => {
    const d = Math.round((nota - notaAnterior.current) * 10) / 10;
    notaAnterior.current = nota;
    if (Math.abs(d) >= 0.1) setFlota({ k: Date.now(), d });
  }, [nota]);

  function selecciona(z: ZoneId | null) {
    setZonaSel(z);
    setLloc(null);
  }

  return (
    <Marc
      estat={estat}
      zonaSel={zonaSel}
      lloc={lloc}
      onZona={selecciona}
      titol="🎮 Joc · Simulació"
      colorCap="joc"
      usuari={props.usuari}
      onSurt={props.onSurt}
      marcaLlegenda="la teva partida"
      franja={
        <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-[18px] py-2.5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Nota de convivència</div>
            <div className="relative text-2xl font-black tabular-nums text-green-400">
              {notaMostrada.toFixed(1)}
              {flota && (
                <span key={flota.k} className={`delta-flota ${flota.d > 0 ? "text-green-300" : "text-red-300"}`} style={{ left: "62px", right: "auto" }}>
                  {signe(flota.d)}
                </span>
              )}
            </div>
          </div>
          <div className="text-right text-xs text-slate-400">
            En començar: <b className="text-slate-200">{notaInicial.toFixed(1)}</b>
            <div className="h-6 text-base font-black">
              {dNota !== 0 && (
                <span key={dNota} className={`anim-pop ${dNota > 0 ? "text-green-400" : "text-red-400"}`}>
                  {signe(dNota)}
                </span>
              )}
            </div>
          </div>
        </div>
      }
      dreta={
        <>
          <div className="cap-panell joc">
            <div className="min-w-0">
              <h2 className="truncate">📈 Com canvia la ciutat</h2>
              <div className="text-[11px] font-medium text-white/75">
                {zonaSel ? ZONES_DATA[zonaSel].nom : "Tota la ciutat"} · respecte de l'inici
              </div>
            </div>
            {zonaSel && (
              <button onClick={() => selecciona(null)} className="xip hover:bg-black/50">
                Ciutat
              </button>
            )}
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-[18px] py-4">
            {actives.length === 0 && (
              <p className="rounded-lg bg-white/5 p-3 text-[13px] text-slate-300">
                Activa alguna proposta i aquí veuràs què guanya i què perd cada col·lectiu.
              </p>
            )}
            <Situacio estat={estat} referencia={props.inicial} zonaSel={zonaSel} privat onZona={selecciona} />
          </div>
        </>
      }
      superposat={
        benvinguda ? (
          <Finestra titol="🎮 Això és un joc">
            <p className="text-[15px] leading-relaxed text-slate-100">
              Tot el que passa aquí és una <b>simulació</b>. Els resultats surten d'un model simplificat i
              <b> no representen necessàriament la realitat</b> de Lleida.
            </p>
            <p className="text-[13px] text-slate-300">
              Activa, treu o crea propostes i mira com varien la satisfacció i la desigualtat. Res del que facis aquí canvia
              la ciutat real ni compta com a vot.
            </p>
            <button onClick={() => setBenvinguda(false)} className="btn-primari joc w-full py-2.5">
              Entesos, a jugar
            </button>
          </Finestra>
        ) : afegint ? (
          <Formulari
            tipus="proposta"
            zonaInicial={zonaSel}
            barriUsuari={props.barri}
            onProposta={(p) => {
              props.onAfegeix(p);
              if (p.abast !== "ciutat") setZonaSel(p.zonaId);
              setLloc(p.lloc ?? null);
            }}
            onTanca={() => setAfegint(false)}
          />
        ) : null
      }
    >
      <div className="rounded-lg border border-[var(--blau)]/50 bg-[var(--blau)]/10 px-3 py-2 text-[12px] text-sky-100">
        🧪 Simulació: no representa necessàriament la realitat.
      </div>
      <div className="flex gap-2">
        <button onClick={() => setAfegint(true)} className="btn-primari joc flex-1 py-2">
          + Afegeix proposta
        </button>
        <button onClick={props.onRestaura} className="btn-secundari flex-1 py-2">
          ↺ Restaura les inicials
        </button>
      </div>
      <div className="titol-seccio">
        Propostes de la partida · {actives.length}/{props.propostes.length} actives
      </div>
      {props.propostes.length === 0 && (
        <p className="text-sm text-slate-400">No n'hi ha cap. Afegeix-ne una o restaura les inicials.</p>
      )}
      {props.propostes.map((p) => (
        <div key={p.id} className={`targeta flex items-start gap-2 p-3 ${p.activa ? "activa" : ""}`}>
          <button
            onClick={() => {
              if (p.proposta.abast !== "ciutat") setZonaSel(p.proposta.zonaId);
              else setZonaSel(null);
              setLloc(p.proposta.lloc ?? null);
            }}
            className="min-w-0 flex-1 text-left"
          >
            <div className={`text-[13.5px] font-bold leading-snug ${p.activa ? "" : "text-slate-400"}`}>{p.proposta.titol}</div>
            <div className="mt-1 flex flex-wrap gap-1">
              <span className="badge badge-barri">{onEs(p.proposta)}</span>
              {p.proposta.lloc && <span className="badge badge-barri">📍 {p.proposta.lloc.nom}</span>}
            </div>
          </button>
          <Commutador actiu={p.activa} etiqueta={`Activa ${p.proposta.titol}`} onClick={() => props.onCommuta(p.id)} />
          <button
            onClick={() => props.onEsborra(p.id)}
            aria-label={`Esborra ${p.proposta.titol}`}
            title="Esborra-la de la partida"
            className="rounded-md px-1.5 py-0.5 text-slate-400 hover:bg-white/10 hover:text-rose-300"
          >
            🗑
          </button>
        </div>
      ))}
    </Marc>
  );
}
