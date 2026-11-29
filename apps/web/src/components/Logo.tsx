/**
 * Logotip de Convivència en Joc (opció 4, "Dos rombes"): el rombe vermell de la Paeria i
 * el blau del joc se superposen i comparteixen el lliri de l'escut. Font: disseny/logos.
 */
export function Logo(props: { className?: string }) {
  return (
    <svg viewBox="-95 -75 190 150" className={props.className} role="img" aria-label="Convivència en Joc">
      <path d="M-22 -68 L46 0 L-22 68 L-90 0 Z" fill="none" stroke="#e30613" strokeWidth="5" />
      <path d="M22 -68 L90 0 L22 68 L-46 0 Z" fill="none" stroke="#2563eb" strokeWidth="5" />
      <g fill="#e30613" transform="scale(0.72)">
        <path d="M0 -40 C7 -28 7 -14 0 -4 C-7 -14 -7 -28 0 -40 Z" />
        <path d="M3 -4 C12 -22 30 -20 28 -6 C27 2 19 2 17 -4 C22 -3 23 -11 16 -11 C11 -10 7 -7 4 -1 Z" />
        <path d="M-3 -4 C-12 -22 -30 -20 -28 -6 C-27 2 -19 2 -17 -4 C-22 -3 -23 -11 -16 -11 C-11 -10 -7 -7 -4 -1 Z" />
        <rect x="-15" y="-2" width="30" height="6" />
        <rect x="-2.5" y="4" width="5" height="34" />
        <path d="M2 20 C10 13 18 15 19 23 C12 21 7 23 2 28 Z" />
        <path d="M-2 20 C-10 13 -18 15 -19 23 C-12 21 -7 23 -2 28 Z" />
      </g>
    </svg>
  );
}
