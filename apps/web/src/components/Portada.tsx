import type { ReactNode } from "react";

/**
 * Portada i menú de ciutadà, amb el disseny de l'Emma (pantalla vermella i targetes blanques).
 * Per a la presentació no hi ha registre: triar el rol fa la funció d'entrar.
 */
export type Pantalla = "portada" | "menu-ciutada" | "paeria" | "joc" | "proposta" | "valorar" | "participa";

function PantallaVermella(props: { children: ReactNode }) {
  return (
    <div className="pantalla-vermella flex h-full flex-col items-center justify-center overflow-y-auto p-6 text-center">
      {props.children}
    </div>
  );
}

function Opcio(props: { icona: string; titol: string; text: string; extra?: string; onClick: () => void }) {
  return (
    <button onClick={props.onClick} className="targeta-blanca flex w-full flex-col gap-1.5 p-6 text-left sm:w-64">
      <span className="text-2xl" aria-hidden>
        {props.icona}
      </span>
      <span className="text-base font-extrabold uppercase tracking-wide">{props.titol}</span>
      <span className="text-[13px] font-medium leading-snug text-slate-600">{props.text}</span>
      {props.extra && <span className="mt-1 text-xs font-bold text-amber-700">{props.extra}</span>}
    </button>
  );
}

export function Portada(props: { onTria: (p: Pantalla) => void }) {
  return (
    <PantallaVermella>
      <span className="insignia-blanca mb-4">HackEPS 2026 · Lleida</span>
      <h1 className="mb-3 text-4xl font-extrabold tracking-tight sm:text-6xl">Convivència en Joc</h1>
      <p className="mb-9 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
        Una ciutat compartida per persones amb necessitats diferents. Cada decisió ajuda algú i en deixa un altre per a
        més endavant.
      </p>
      <div className="flex flex-wrap justify-center gap-5">
        <button
          onClick={() => props.onTria("paeria")}
          className="targeta-blanca px-9 py-[18px] text-lg font-extrabold uppercase tracking-wide"
        >
          🏛️ Entra com a Paeria
        </button>
        <button
          onClick={() => props.onTria("menu-ciutada")}
          className="targeta-blanca px-9 py-[18px] text-lg font-extrabold uppercase tracking-wide"
        >
          🙋 Entra com a ciutadà
        </button>
      </div>
      <p className="mt-8 max-w-md text-xs text-white/70">
        Anònim: verifiquem que ets una persona, però no guardem qui ets.
      </p>
    </PantallaVermella>
  );
}

export function MenuCiutada(props: { onTria: (p: Pantalla) => void; enConsulta: number }) {
  return (
    <PantallaVermella>
      <span className="insignia-blanca mb-4">Ciutadania</span>
      <h1 className="mb-8 text-3xl font-extrabold tracking-tight sm:text-5xl">Què vols fer?</h1>
      <div className="grid max-w-[1100px] gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Opcio
          icona="🎮"
          titol="Entra al joc"
          text="Posa't al capdavant de Lleida amb una còpia de la ciutat i compara-la amb la realitat."
          onClick={() => props.onTria("joc")}
        />
        <Opcio
          icona="💬"
          titol="Explica què et preocupa"
          text="Un problema concret del teu barri. Es revisa i compta per al mapa sense dir mai qui l'ha fet."
          onClick={() => props.onTria("participa")}
        />
        <Opcio
          icona="📝"
          titol="Envia una proposta"
          text="Escriu la teva idea, mira a qui afecta i millora-la fins que tingui prou suport."
          onClick={() => props.onTria("proposta")}
        />
        <Opcio
          icona="🗳️"
          titol="Valora propostes"
          text="Vota sense condicionants: no veuràs els resultats fins que es tanqui la consulta."
          extra={props.enConsulta ? `${props.enConsulta} en consulta ara` : undefined}
          onClick={() => props.onTria("valorar")}
        />
      </div>
      <button onClick={() => props.onTria("portada")} className="btn-tornar-vermell mt-8">
        ← Torna a l'inici
      </button>
    </PantallaVermella>
  );
}
