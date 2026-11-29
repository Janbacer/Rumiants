/** Article personal en català: la Rosa, el Pau, l'Àlex. */
const FEMENINS = new Set(["Rosa", "Laia", "Marta"]);
export const amb = (nom: string) =>
  /^[AEIOUÀÈÉÍÒÓÚ]/i.test(nom) ? `l'${nom}` : FEMENINS.has(nom) ? `la ${nom}` : `el ${nom}`;

/** Satisfacció (0–100) en paraules, perquè el número s'entengui sol. */
export function paraulaSatisfaccio(v: number): string {
  if (v < 30) return "Molt malament";
  if (v < 45) return "Malament";
  if (v < 55) return "Regular";
  if (v < 70) return "Bé";
  return "Molt bé";
}

/** Desigualtat (distància entre el col·lectiu més i menys satisfet) en paraules. */
export function paraulaConflicte(v: number): string {
  if (v < 15) return "Baix";
  if (v < 30) return "Moderat";
  return "Alt";
}
