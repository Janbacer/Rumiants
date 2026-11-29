import { useNumeroAnimat } from "../anim";
import { colorSatisfaccio, signe } from "../colors";

/** Fila amb nom, valor 0–100 i barra. Opcionalment, la diferència amb una referència. */
export function Barra(props: { nom: string; valor: number; delta?: number; apagat?: boolean; nota?: string }) {
  const d = props.delta !== undefined ? Math.round(props.delta * 10) / 10 : undefined;
  const valor = useNumeroAnimat(props.valor);
  return (
    <div className={props.apagat ? "opacity-45" : ""}>
      <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
        <span className="truncate">{props.nom}</span>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          {d !== undefined && Math.abs(d) >= 0.1 && (
            <span
              key={d}
              className={`anim-pop rounded px-1.5 text-[10.5px] font-extrabold ${
                d > 0 ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
              }`}
            >
              {signe(d)}
            </span>
          )}
          <b className="tabular-nums" style={{ color: colorSatisfaccio(valor) }}>
            {Math.round(valor)}
          </b>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded bg-white/10">
        <div
          className="anim-creix h-full rounded transition-[width,background-color] duration-700 ease-out"
          style={{ width: `${Math.max(2, props.valor)}%`, background: colorSatisfaccio(valor) }}
        />
      </div>
      {props.nota && <div className="mt-0.5 text-[11px] text-slate-500">{props.nota}</div>}
    </div>
  );
}

/** Xifra que compta fins al valor si és un número ("54", "-1.5"); si no, es mostra tal qual. */
function Numero(props: { text: string }) {
  const num = /^-?\d+(\.\d+)?$/.test(props.text) ? Number(props.text) : null;
  const decimals = props.text.includes(".") ? props.text.split(".")[1]!.length : 0;
  const v = useNumeroAnimat(num ?? 0);
  return <>{num === null ? props.text : v.toFixed(decimals)}</>;
}

export function Xifra(props: { valor: string; etiqueta: string; color?: string; sub?: string }) {
  return (
    <div className="targeta p-2 text-center">
      <div className="text-lg font-extrabold tabular-nums" style={{ color: props.color }}>
        <Numero text={props.valor} />
      </div>
      {props.sub && <div className="text-[11px] text-slate-300">{props.sub}</div>}
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{props.etiqueta}</div>
    </div>
  );
}
