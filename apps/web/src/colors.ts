/** Interpola entre parades de color [posició 0–1, rgb]. */
function escala(t: number, stops: [number, [number, number, number]][]): string {
  const x = Math.max(0, Math.min(1, t));
  let i = 0;
  while (i < stops.length - 2 && x > stops[i + 1]![0]) i++;
  const [p0, c0] = stops[i]!;
  const [p1, c1] = stops[i + 1]!;
  const k = (x - p0) / (p1 - p0 || 1);
  const c = c0.map((v, j) => Math.round(v + (c1[j]! - v) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/**
 * Satisfacció: vermell (≤25) → groc (50) → verd (≥75).
 * Els valors reals es mouen entre 20 i 80, així que estirem l'escala
 * perquè les diferències entre barris es vegin al mapa.
 */
export const SAT_MIN = 25;
export const SAT_MAX = 75;
export function colorSatisfaccio(v: number): string {
  return escala((v - SAT_MIN) / (SAT_MAX - SAT_MIN), [
    [0, [220, 38, 38]],
    [0.5, [245, 185, 66]],
    [1, [34, 160, 90]],
  ]);
}

/** Desigualtat (distància entre el col·lectiu més i menys satisfet): gris (0) → taronja → magenta (≥40). */
export const CONF_MAX = 40;
export function colorConflicte(v: number): string {
  return escala(v / CONF_MAX, [
    [0, [148, 163, 184]],
    [0.5, [249, 115, 22]],
    [1, [219, 39, 119]],
  ]);
}

/** Comparació amb la realitat: vermell (pitjor) → gris (igual) → verd (millor). */
export const DELTA_MAX = 4;
export function colorDelta(d: number): string {
  return escala((d + DELTA_MAX) / (2 * DELTA_MAX), [
    [0, [220, 38, 38]],
    [0.5, [100, 116, 139]],
    [1, [34, 197, 94]],
  ]);
}

export const signe = (v: number) => (v > 0 ? `+${v}` : `${v}`);
