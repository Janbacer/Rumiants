/**
 * Portada (disseny de l'Emma): pantalla vermella i dos rols.
 * Per a la presentació no hi ha registre: triar el rol fa la funció d'entrar.
 */
export function Portada(props: { onTria: (rol: "paeria" | "joc") => void }) {
  return (
    <div className="pantalla-vermella flex h-full flex-col items-center justify-center overflow-y-auto p-6 text-center">
      <span className="insignia-blanca mb-4">HackEPS 2026 · Lleida</span>
      <h1 className="mb-3 text-4xl font-extrabold tracking-tight sm:text-6xl">Convivència en Joc</h1>
      <p className="mb-9 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
        Una ciutat compartida per persones amb necessitats diferents. Cada decisió ajuda algú i en deixa un altre per a
        més endavant.
      </p>
      <div className="flex flex-wrap justify-center gap-5">
        <button
          onClick={() => props.onTria("paeria")}
          className="targeta-blanca flex w-72 flex-col gap-1.5 p-6 text-left"
        >
          <span className="text-2xl" aria-hidden>
            🏛️
          </span>
          <span className="text-base font-extrabold uppercase tracking-wide">Ajuntament</span>
          <span className="text-[13px] font-medium leading-snug text-slate-600">
            Mira la situació per col·lectiu, sector i barri. Simula, valida o rebutja propostes i busca acords amb IA.
          </span>
        </button>
        <button onClick={() => props.onTria("joc")} className="targeta-blanca flex w-72 flex-col gap-1.5 p-6 text-left">
          <span className="text-2xl" aria-hidden>
            🎮
          </span>
          <span className="text-base font-extrabold uppercase tracking-wide">Jugador</span>
          <span className="text-[13px] font-medium leading-snug text-slate-600">
            Activa propostes a la teva Lleida, puja la nota de convivència i compara-la amb la ciutat real.
          </span>
        </button>
      </div>
      <p className="mt-8 max-w-md text-xs text-white/70">Anònim: no guardem qui ets. Només col·lectius, mai noms.</p>
    </div>
  );
}
