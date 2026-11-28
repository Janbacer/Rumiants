/**
 * Model de dades del motor de convivència.
 *
 * Principi: el motor és DETERMINISTA i EXPLICABLE. La IA no calcula números;
 * tradueix propostes a accions d'aquest catàleg, dona veu als perfils i fa de
 * mediadora. Cada número que surt a pantalla es pot justificar des d'aquí.
 */

export const INDICADORS = [
  "soroll",
  "neteja",
  "seguretat",
  "activitat",
  "accessibilitat",
  "comerc",
] as const;
export type IndicatorId = (typeof INDICADORS)[number];

export const PERFILS = [
  "gent_gran",
  "joves",
  "comerciants",
  "dones_nit",
  "families",
  "mobilitat_reduida",
] as const;
export type ProfileId = (typeof PERFILS)[number];

export const ZONES = [
  "ricard_vinyes",
  "camps_elisis",
  "sant_joan",
  "diposit",
  "cappont",
] as const;
export type ZoneId = (typeof ZONES)[number];

export const FRANGES = ["dia", "nit"] as const;
export type Franja = (typeof FRANGES)[number];

/** Valors 0–100. Per a `soroll`, més alt = més soroll. Per a la resta, més alt = millor. */
export type Indicadors = Record<IndicatorId, number>;

export interface IndicatorDef {
  id: IndicatorId;
  nom: string;
  /** true si un valor alt és dolent per defecte (només soroll). */
  invers: boolean;
}

export interface Perfil {
  id: ProfileId;
  /** Persona concreta que dona cara al col·lectiu. */
  persona: {
    nom: string;
    edat: number;
    descripcio: string;
    /** Matisos per evitar estereotips: el que també valora, encara que sembli contradictori. */
    matisos: string[];
  };
  collectiu: string;
  /**
   * Com respon la satisfacció a cada indicador, en [-1, 1].
   * Positiu: li agrada que l'indicador pugi. Negatiu: li molesta.
   */
  sensibilitat: Indicadors;
}

export interface Zona {
  id: ZoneId;
  nom: string;
  barri: string;
  descripcio: string;
  /** [lng, lat] */
  coordenades: [number, number];
  indicadors: Record<Franja, Indicadors>;
  /** Fins a quin punt cada perfil fa servir la zona (0–1). Pondera l'impacte a escala ciutat. */
  presencia: Record<Franja, Record<ProfileId, number>>;
  /** Cap on es desplaça l'activitat expulsada d'aquesta zona. */
  zonaDesplacament: ZoneId;
}

export type DeltaIndicadors = Partial<Record<IndicatorId, number>>;
export type DeltaPerfils = Partial<Record<ProfileId, number>>;

export interface AccioDef {
  id: string;
  nom: string;
  descripcio: string;
  /** Milers d'euros. */
  cost: number;
  efectes: Partial<Record<Franja, DeltaIndicadors>>;
  /**
   * Efectes directes sobre un perfil que els indicadors no capturen
   * (p. ex. privacitat davant de càmeres). En unitats d'indicador.
   */
  modificadorsPerfil?: Partial<Record<Franja, DeltaPerfils>>;
  /** Part de l'activitat expulsada que reapareix a la zona de desplaçament el torn següent. */
  desplacament?: Partial<Record<Franja, DeltaIndicadors>>;
}

export interface AccioAplicada {
  accioId: string;
  /** Multiplicador 0.5–1.5. La IA el pot proposar; el motor el limita. */
  intensitat: number;
}

export interface Proposta {
  titol: string;
  zonaId: ZoneId;
  franja: Franja;
  accions: AccioAplicada[];
  /** Qui proposa: ciutadà, entitat, empresa, Paeria... (informatiu) */
  proposant?: string;
}

export interface EfectePendent {
  tornAplicacio: number;
  zonaId: ZoneId;
  franja: Franja;
  delta: DeltaIndicadors;
  origen: string;
}

export interface EstatCiutat {
  torn: number;
  zones: Record<ZoneId, Zona>;
  /** Modificadors directes acumulats per zona/franja/perfil. */
  modificadors: Record<ZoneId, Record<Franja, DeltaPerfils>>;
  pendents: EfectePendent[];
  pressupostGastat: number;
}

export interface Contribucio {
  /** Indicador o "directe" per a modificadors de perfil. */
  font: IndicatorId | "directe";
  /** Punts de satisfacció aproximats que aporta aquesta font al canvi. */
  punts: number;
}

export interface ImpactePerfil {
  perfilId: ProfileId;
  /** Satisfacció a la zona i franja de la proposta. */
  abans: number;
  /** Satisfacció PERCEBUDA després: les pèrdues pesen més que els guanys. */
  despres: number;
  delta: number;
  /** Satisfacció objectiva ponderada a tota la ciutat (sense aversió a la pèrdua). */
  ciutatAbans: number;
  ciutatDespres: number;
  /** Per què ha canviat, ordenat per magnitud. */
  motius: Contribucio[];
  accepta: boolean;
}

export interface InformeSimulacio {
  proposta: Proposta;
  impactes: ImpactePerfil[];
  deltaIndicadors: DeltaIndicadors;
  cost: number;
  /** % ponderat per presència de perfils que l'accepten (0–100). */
  consens: number;
  /** 100 = tots els perfils igual de satisfets a la ciutat; baixa amb la desigualtat. */
  equitatAbans: number;
  equitatDespres: number;
  efectesRetardats: EfectePendent[];
  avisos: string[];
}
