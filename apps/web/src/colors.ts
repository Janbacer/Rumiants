/** Escala divergent de satisfacció: vermell (0) → groc (50) → verd (100). */
export function colorSatisfaccio(v: number): string {
  const t = Math.max(0, Math.min(1, v / 100));
  const stops: [number, [number, number, number]][] = [
    [0, [229, 72, 77]],
    [0.5, [245, 185, 66]],
    [1, [48, 164, 108]],
  ];
  const [a, b] = t < 0.5 ? [stops[0]!, stops[1]!] : [stops[1]!, stops[2]!];
  const k = (t - a[0]) / (b[0] - a[0]);
  const c = a[1].map((x, i) => Math.round(x + (b[1][i]! - x) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

export const signe = (v: number) => (v > 0 ? `+${v}` : `${v}`);
