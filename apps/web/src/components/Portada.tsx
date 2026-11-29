/**
 * Portada i menú de ciutadà (disseny de l'Emma).
 * Per a la demo, triar el rol substitueix l'entrada amb DNI / idCAT.
 */
export type Pantalla = "portada" | "menu-ciutada" | "paeria" | "joc" | "proposta" | "valorar" | "participa";

function Targeta(props: { icona: string; titol: string; text: string; onClick: () => void; extra?: string }) {
  return (
    <button
      onClick={props.onClick}
      className="group flex w-full flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-6 text-left transition hover:-translate-y-1 hover:border-white/40 hover:bg-white/10 sm:w-72"
    >
      <span className="text-3xl">{props.icona}</span>
      <span className="text-lg font-bold">{props.titol}</span>
      <span className="text-sm text-slate-300">{props.text}</span>
      {props.extra && <span className="text-xs font-semibold text-amber-300">{props.extra}</span>}
    </button>
  );
}

export function Portada(props: { onTria: (p: Pantalla) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 bg-slate-950 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.15),transparent_60%)] p-6 text-center">
      <div className="space-y-3">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">HackEPS 2026 · Lleida</div>
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl">Convivència en joc</h1>
        <p className="mx-auto max-w-xl text-slate-300">
          Una ciutat compartida per persones amb necessitats diferents. Cada decisió ajuda algú i en deixa un altre per
          a més endavant.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-4">
        <Targeta
          icona="🏛️"
          titol="Entra com a Paeria"
          text="Mira com està cada barri, revisa les propostes de la ciutadania i decideix amb un pressupost limitat."
          onClick={() => props.onTria("paeria")}
        />
        <Targeta
          icona="🙋"
          titol="Entra com a ciutadà"
          text="Juga a governar Lleida, presenta una proposta per al teu barri o vota les dels altres."
          onClick={() => props.onTria("menu-ciutada")}
        />
      </div>
      <p className="max-w-md text-xs text-slate-500">
        En la versió real s'hi entraria amb identificació (DNI o idCAT Mòbil). Dins del sistema, cadascú queda anònim.
      </p>
    </div>
  );
}

export function MenuCiutada(props: { onTria: (p: Pantalla) => void; enConsulta: number }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 bg-slate-950 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.15),transparent_60%)] p-6 text-center">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Què vols fer?</h1>
      <div className="flex flex-wrap justify-center gap-4">
        <Targeta
          icona="🎮"
          titol="Juga a governar Lleida"
          text="Una còpia de la ciutat per provar decisions sense tocar la real. Pots comparar-la amb la realitat."
          onClick={() => props.onTria("joc")}
        />
        <Targeta
          icona="💬"
          titol="Explica què et preocupa"
          text="Un problema concret del teu barri. La IA el revisa i compta per al mapa, sense dir mai qui l'ha fet."
          onClick={() => props.onTria("participa")}
        />
        <Targeta
          icona="📝"
          titol="Presenta una proposta"
          text="Escriu la teva idea, mira a qui afecta i millora-la fins que tingui prou suport per enviar-la."
          onClick={() => props.onTria("proposta")}
        />
        <Targeta
          icona="🗳️"
          titol="Vota propostes"
          text="Dona suport o no a les propostes en consulta. No veuràs els resultats fins que es tanqui."
          extra={props.enConsulta ? `${props.enConsulta} en consulta ara` : undefined}
          onClick={() => props.onTria("valorar")}
        />
      </div>
      <button onClick={() => props.onTria("portada")} className="text-sm text-slate-400 hover:text-white">
        ← Torna a l'inici
      </button>
    </div>
  );
}
