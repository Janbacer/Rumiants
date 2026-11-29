import type { EstatCiutat } from "@mangala/engine";
import type { ReactNode } from "react";
import logoPaeria from "../assets/logo-paeria.png";
import { Mapa } from "./Mapa";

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
function Pantalla(props: { estat: EstatCiutat; titol: string; text: string; children: ReactNode; peu?: ReactNode }) {
  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <Mapa estat={props.estat} vista="satisfaccio" zonaSel={null} lloc={null} onZona={() => {}} fons />
      </div>
      {/* Vel vermell: deixa veure el mapa però manté el text llegible. */}
      <div className="vel-portada pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative flex h-full flex-col items-center justify-center overflow-y-auto p-6 text-center">
        <span className="insignia-blanca mb-4">HackEPS 2026 · Lleida</span>
        <h1 className="mb-3 text-4xl font-extrabold tracking-tight drop-shadow-lg sm:text-6xl">{props.titol}</h1>
        <p className="mb-9 max-w-xl text-base leading-relaxed text-white/95 drop-shadow sm:text-lg">{props.text}</p>
        <div className="flex flex-wrap justify-center gap-5">{props.children}</div>
        {props.peu}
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
        icona={<img src={logoPaeria} alt="La Paeria · Ajuntament de Lleida" className="h-14 w-auto" />}
        titol="Ajuntament"
        text="Mira la situació per col·lectiu, sector i barri. Simula, valida o rebutja propostes i busca acords amb IA."
        onClick={() => props.onTria("paeria")}
      />
      <Opcio
        icona="🙋"
        titol="Ciutadà"
        text="Consulta com està la teva ciutat, vota i fes propostes o queixes. O juga a provar idees en una Lleida simulada."
        onClick={() => props.onTria("ciutada")}
      />
    </Pantalla>
  );
}

/** Menú del ciutadà: la informació real i el joc, separats. */
export function MenuCiutada(props: { estat: EstatCiutat; onTria: (p: "real" | "joc") => void; onTorna: () => void }) {
  return (
    <Pantalla
      estat={props.estat}
      titol="Què vols fer?"
      text="La informació real i el joc van per separat: el que facis al joc no canvia res de la ciutat real."
      peu={
        <button onClick={props.onTorna} className="btn-tornar-vermell mt-8">
          ← Torna
        </button>
      }
    >
      <Opcio
        icona="📊"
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
