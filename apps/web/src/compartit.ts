import {
  LLOCS,
  estatInicial,
  registraQueixa,
  resolRevisio,
  votsSimulats,
  type EstatCiutat,
  type Proposta,
  type Queixa,
} from "@mangala/engine";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PropostaPendent, Vot, VotsReals } from "./propostes";

/**
 * Estat compartit de la Lleida real, construït a partir d'un registre d'esdeveniments
 * (servidor → Tiger Data). Cada dispositiu aplica els mateixos esdeveniments en ordre i
 * arriba a la mateixa ciutat: si un mòbil vota, l'Ajuntament ho veu en pocs segons.
 */
export type Esdeveniment =
  | { tipus: "proposta"; dades: PropostaPendent }
  | { tipus: "decisio"; dades: { id: string; estat: PropostaPendent["estat"]; validadaEn?: number } }
  | { tipus: "vot"; dades: { id: string; autor: string; vot: Vot | null; pes: number } }
  | { tipus: "queixa"; dades: Omit<Queixa, "estat"> }
  | { tipus: "revisio"; dades: { ids: string[]; valida: boolean } }
  /** Només el crea el servidor: la decisió s'ha publicat a Solana. */
  | { tipus: "ancoratge"; dades: { id: string; estat: string; url: string } };

export interface EstatCompartit {
  /** Ciutat de partida amb les queixes comptades (les propostes validades s'hi apliquen a part). */
  base: EstatCiutat;
  propostes: PropostaPendent[];
  queixes: Queixa[];
  /** Vots reals per proposta i autor anònim. */
  vots: Record<string, VotsReals>;
  vistos: Set<string>;
  ultimSeq: number;
}

const EXEMPLES: Proposta[] = [
  {
    titol: "Il·luminar el camí dels Camps Elisis",
    zonaId: "cappont",
    franja: "nit",
    abast: "lloc",
    lloc: LLOCS.camps_elisis,
    accions: [{ accioId: "il_luminacio", intensitat: 1 }],
    proposant: "ciutadania",
  },
  {
    titol: "Mercat de food trucks els dissabtes a Sant Joan",
    zonaId: "centre_historic",
    franja: "dia",
    abast: "lloc",
    lloc: LLOCS.sant_joan,
    accions: [{ accioId: "mercat_food_trucks", intensitat: 1 }],
    proposant: "ciutadania",
  },
  {
    titol: "Tancar les terrasses de Ricard Vinyes a les 23h",
    zonaId: "universitat",
    franja: "nit",
    abast: "lloc",
    lloc: LLOCS.ricard_vinyes,
    accions: [{ accioId: "limitar_horari_terrasses", intensitat: 1 }],
    proposant: "ciutadania",
  },
];

export function estatCompartitInicial(): EstatCompartit {
  const base = estatInicial();
  return {
    base,
    // Ids fixos: tots els dispositius comencen amb les mateixes propostes.
    propostes: EXEMPLES.map((p, i) => ({
      id: `ex${i + 1}`,
      proposta: p,
      origen: "ciutadania",
      estat: "pendent",
      vots: votsSimulats(base, p),
    })),
    queixes: [],
    vots: {},
    vistos: new Set(),
    ultimSeq: 0,
  };
}

export function aplica(s: EstatCompartit, uid: string, e: Esdeveniment): EstatCompartit {
  if (s.vistos.has(uid)) return s;
  const vistos = new Set(s.vistos).add(uid);
  switch (e.tipus) {
    case "proposta":
      if (s.propostes.some((p) => p.id === e.dades.id)) return { ...s, vistos };
      return { ...s, vistos, propostes: [e.dades, ...s.propostes] };
    case "decisio":
      return {
        ...s,
        vistos,
        propostes: s.propostes.map((p) =>
          p.id === e.dades.id ? { ...p, estat: e.dades.estat, validadaEn: e.dades.validadaEn } : p,
        ),
      };
    case "vot": {
      const { id, autor, vot, pes } = e.dades;
      const d = { ...(s.vots[id] ?? {}) };
      if (vot) d[autor] = { vot, pes };
      else delete d[autor];
      return { ...s, vistos, vots: { ...s.vots, [id]: d } };
    }
    case "queixa": {
      const r = registraQueixa(s.base, s.queixes, e.dades);
      return { ...s, vistos, base: r.estat, queixes: [r.queixa, ...s.queixes] };
    }
    case "ancoratge":
      return {
        ...s,
        vistos,
        propostes: s.propostes.map((p) =>
          p.id === e.dades.id ? { ...p, ancoratge: { url: e.dades.url, estat: e.dades.estat } } : p,
        ),
      };
    case "revisio": {
      let base = s.base;
      const noves = new Map<string, Queixa>();
      for (const id of e.dades.ids) {
        const q = s.queixes.find((x) => x.id === id);
        if (!q || q.estat !== "en_revisio") continue;
        const r = resolRevisio(base, q, e.dades.valida);
        base = r.estat;
        noves.set(id, r.queixa);
      }
      return { ...s, vistos, base, queixes: s.queixes.map((x) => noves.get(x.id) ?? x) };
    }
  }
}

export const nouUid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Hook: estat compartit + `envia`. Cada acció s'aplica al moment (sense esperar la xarxa)
 * i s'envia al registre; cada 2,5 s es recullen els esdeveniments dels altres dispositius.
 * Si el servidor no respon, l'app continua funcionant només en aquest navegador.
 */
export function useCompartit() {
  const [estat, setEstat] = useState(estatCompartitInicial);
  const [connectat, setConnectat] = useState(false);
  const seq = useRef(0);

  const recull = useCallback(async () => {
    try {
      const r = await fetch(`/api/esdeveniments?despres=${seq.current}`);
      if (!r.ok) throw new Error(String(r.status));
      const { esdeveniments } = (await r.json()) as {
        esdeveniments: { seq: number; uid: string; tipus: Esdeveniment["tipus"]; dades: unknown }[];
      };
      setConnectat(true);
      if (!esdeveniments.length) return;
      seq.current = esdeveniments[esdeveniments.length - 1]!.seq;
      setEstat((s) =>
        esdeveniments.reduce(
          (acc, f) => aplica(acc, f.uid, { tipus: f.tipus, dades: f.dades } as Esdeveniment),
          { ...s, ultimSeq: seq.current },
        ),
      );
    } catch {
      setConnectat(false);
    }
  }, []);

  useEffect(() => {
    void recull();
    const id = setInterval(() => void recull(), 2500);
    return () => clearInterval(id);
  }, [recull]);

  const envia = useCallback((e: Esdeveniment) => {
    const uid = nouUid();
    setEstat((s) => aplica(s, uid, e));
    void fetch("/api/esdeveniments", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ uid, ...e }),
    }).catch(() => setConnectat(false));
  }, []);

  return { estat, envia, connectat };
}
