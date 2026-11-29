import type { EstatCiutat } from "@mangala/engine";
import type { ReactNode } from "react";
import escutPaeria from "../assets/escut-paeria.png";
import { Logo } from "./Logo";
import { Mapa } from "./Mapa";

/**
 * Icona de la ciutadania: el rombe de doble línia de l'escut de la Paeria amb tres
 * persones a dins (veïnat divers que comparteix la ciutat). Mateix vermell que el logo.
 */
function IconaCiutadania() {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14" role="img" aria-label="Ciutadania">
      <g fill="none" stroke="#e30613" strokeLinejoin="miter">
        <path d="M32 2 L62 32 L32 62 L2 32 Z" strokeWidth="2.6" />
        <path d="M32 9 L55 32 L32 55 L9 32 Z" strokeWidth="1.6" />
      </g>
      <g fill="#e30613" opacity="0.75">
        <circle cx="21" cy="30" r="3.6" />
        <path d="M15 43 a6 6 0 0 1 12 0 Z" />
        <circle cx="43" cy="30" r="3.6" />
        <path d="M37 43 a6 6 0 0 1 12 0 Z" />
      </g>
      {/* La persona del mig, per davant, amb un contorn blanc que la separa. */}
      <g fill="#e30613" stroke="#fff" strokeWidth="1.6">
        <circle cx="32" cy="25" r="5.2" />
        <path d="M23 43 a9 9 0 0 1 18 0 Z" />
      </g>
    </svg>
  );
}

function Opcio(props: { icona: ReactNode; titol: string; text: string; onClick: () => void }) {
  return (
    <button onClick={props.onClick} className="targeta-blanca flex w-72 flex-col gap-1.5 p-6 text-left">
      <span className="flex h-14 items-center text-3xl" aria-hidden>
        {props.icona}
      </span>
      <span className="text-base font-extrabold uppercase tracking-wide">{props.titol}</span>
      <span className="text-[13px] font-medium leading-snug text-slate-600">{props.text}</span>
    </button>
  );
}

/** Pantalla vermella amb el mapa de Lleida girant de fons. */
export function Pantalla(props: { estat: EstatCiutat; titol: string; text: string; children: ReactNode; peu?: ReactNode }) {
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <Mapa estat={props.estat} vista="satisfaccio" zonaSel={null} lloc={null} onZona={() => {}} fons />
      </div>
      {/* Vel vermell: deixa veure el mapa però manté el text llegible. */}
      <div className="vel-portada pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative flex h-full flex-col items-center justify-center overflow-y-auto p-6 text-center">
        <div className="anim-amunt mb-4 rounded-2xl bg-white/95 px-4 py-2.5 shadow-xl">
          <Logo className="h-16 w-auto" />
        </div>
        <span className="insignia-blanca anim-amunt mb-4" style={{ animationDelay: "80ms" }}>
          HackEPS 2026 · Lleida
        </span>
        <h1 className="anim-amunt mb-3 text-4xl font-extrabold tracking-tight drop-shadow-lg sm:text-6xl" style={{ animationDelay: "160ms" }}>{props.titol}</h1>
        <p className="anim-amunt mb-9 max-w-xl text-base leading-relaxed text-white/95 drop-shadow sm:text-lg" style={{ animationDelay: "240ms" }}>{props.text}</p>
        <div className="anim-amunt flex flex-wrap justify-center gap-5" style={{ animationDelay: "340ms" }}>
          {props.children}
        </div>
        <div className="anim-fos" style={{ animationDelay: "600ms" }}>
          {props.peu}
        </div>
      </div>
    </div>
  );
}

/**
 * Portada (disseny de l'Emma): pantalla vermella i dos rols.
 * Per a la presentació no hi ha registre: triar el rol fa la funció d'entrar.
 */
export function Portada(props: { estat: EstatCiutat; onTria: (rol: "paeria" | "ciutada") => void }) {
  return (
    <Pantalla
      estat={props.estat}
      titol="Convivència en Joc"
      text="Una ciutat compartida per persones amb necessitats diferents. Cada decisió ajuda algú i en deixa un altre per a més endavant."
      peu={<p className="mt-8 max-w-md text-xs text-white/70">Anònim: no guardem qui ets. Només col·lectius, mai noms.</p>}
    >
      <Opcio
        icona={<img src={escutPaeria} alt="Escut de la Paeria" className="h-14 w-14" />}
        titol="Ajuntament"
        text="Mira la situació per col·lectiu, sector i barri. Simula, valida o rebutja propostes i busca acords amb IA."
        onClick={() => props.onTria("paeria")}
      />
      <Opcio
        icona={<IconaCiutadania />}
        titol="Ciutadà"
        text="Consulta com està la teva ciutat, vota i fes propostes o queixes. O juga a provar idees en una Lleida simulada."
        onClick={() => props.onTria("ciutada")}
      />
    </Pantalla>
  );
}

/** Menú del ciutadà: la informació real i el joc, separats. */
export function MenuCiutada(props: {
  estat: EstatCiutat;
  usuari: string;
  onTria: (p: "real" | "joc") => void;
  onTorna: () => void;
  onTancaSessio: () => void;
}) {
  return (
    <Pantalla
      estat={props.estat}
      titol="Què vols fer?"
      text="La informació real i el joc van per separat: el que facis al joc no canvia res de la ciutat real."
      peu={
        <div className="mt-8 flex flex-col items-center gap-3">
          <span className="insignia-blanca">✓ {props.usuari}</span>
          <div className="flex gap-2">
            <button onClick={props.onTorna} className="btn-tornar-vermell">
              ← Torna
            </button>
            <button onClick={props.onTancaSessio} className="btn-tornar-vermell">
              Tanca la sessió
            </button>
          </div>
        </div>
      }
    >
      <Opcio
        icona="🏙️"
        titol="Lleida real"
        text="La situació actual per barri i les propostes en votació. Vota, proposa solucions o explica un problema."
        onClick={() => props.onTria("real")}
      />
      <Opcio
        icona="🎮"
        titol="Joc · Simulació"
        text="Activa, treu o crea propostes en una Lleida simulada i mira com varien la satisfacció i la desigualtat."
        onClick={() => props.onTria("joc")}
      />
    </Pantalla>
  );
}
