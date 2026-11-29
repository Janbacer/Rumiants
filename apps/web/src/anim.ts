import { useEffect, useRef, useState } from "react";

export const menysMoviment = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Corba suau de sortida: comença ràpid i frena al final. */
export const surt = (t: number) => 1 - Math.pow(1 - t, 3);

/** Valor numèric que es desplaça suaument fins al nou valor quan canvia. */
export function useNumeroAnimat(valor: number, ms = 700): number {
  const [mostrat, setMostrat] = useState(valor);
  const actual = useRef(valor);
  useEffect(() => {
    const inici = actual.current;
    if (inici === valor || menysMoviment()) {
      actual.current = valor;
      setMostrat(valor);
      return;
    }
    const t0 = performance.now();
    let id = 0;
    const pas = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const v = inici + (valor - inici) * surt(k);
      actual.current = v;
      setMostrat(v);
      if (k < 1) id = requestAnimationFrame(pas);
    };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
  }, [valor, ms]);
  return mostrat;
}
