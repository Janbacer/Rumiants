import { colorSatisfaccio, signe } from "../colors";

/** Fila amb nom, valor 0–100 i barra. Opcionalment, la diferència amb una referència. */
export function Barra(props: { nom: string; valor: number; delta?: number; apagat?: boolean; nota?: string }) {
  const d = props.delta !== undefined ? Math.round(props.delta * 10) / 10 : undefined;
  return (
    <div className={props.apagat ? "opacity-45" : ""}>
      <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
        <span className="truncate">{props.nom}</span>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          {d !== undefined && Math.abs(d) >= 0.1 && (
            <span
              className={`rounded px-1.5 text-[10.5px] font-extrabold ${
                d > 0 ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
              }`}
            >
              {signe(d)}
            </span>
          )}
          <b className="tabular-nums" style={{ color: colorSatisfaccio(props.valor) }}>
            {Math.round(props.valor)}
          </b>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded bg-white/10">
        <div
          className="h-full rounded transition-all duration-500"
          style={{ width: `${Math.max(2, props.valor)}%`, background: colorSatisfaccio(props.valor) }}
        />
      </div>
      {props.nota && <div className="mt-0.5 text-[11px] text-slate-500">{props.nota}</div>}
    </div>
  );
}

export function Xifra(props: { valor: string; etiqueta: string; color?: string; sub?: string }) {
  return (
    <div className="targeta p-2 text-center">
      <div className="text-lg font-extrabold tabular-nums" style={{ color: props.color }}>
        {props.valor}
      </div>
      {props.sub && <div className="text-[11px] text-slate-300">{props.sub}</div>}
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{props.etiqueta}</div>
    </div>
  );
}
