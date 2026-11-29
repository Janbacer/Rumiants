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
  "dones",
  "families",
  "mobilitat_reduida",
  "veinat",
  "nouvinguts",
  "sense_llar",
  "adolescents",
  "mobilitat_activa",
  "entitats",
] as const;
export type ProfileId = (typeof PERFILS)[number];

/**
 * Eixos del repte de la Paeria. Cada col·lectiu en defensa uns quants; entre
 * tots els col·lectius, tots els eixos tenen algú que els defensa (hi ha test).
 */
export const EIXOS = [
  "civisme",
  "neteja_soroll",
  "mobilitat",
  "espai_public",
  "seguretat",
  "genere",
  "accessibilitat",
  "inclusio",
  "generacional",
  "mediacio",
] as const;
export type EixId = (typeof EIXOS)[number];

export const EIX_NOMS: Record<EixId, string> = {
  civisme: "Civisme i convivència",
  neteja_soroll: "Neteja i soroll",
  mobilitat: "Mobilitat",
  espai_public: "Ús de l'espai públic",
  seguretat: "Seguretat i percepció de seguretat",
  genere: "Perspectiva de gènere",
  accessibilitat: "Accessibilitat",
  inclusio: "Inclusió",
  generacional: "Diversitat generacional",
  mediacio: "Mediació i resolució de conflictes",
};

/** Els 10 barris de Lleida que fem servir (polígons a data/barris.geo.ts). */
export const ZONES = [
  "centre_historic",
  "universitat",
  "cappont",
  "rambla_ferran_estacio",
  "princep_viana_clot",
  "pardinyes",
  "balafia",
  "camp_esports",
  "mariola",
  "instituts",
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
  /** Què defensa el col·lectiu a l'espai públic. La IA hi recolza les reaccions i la mediació. */
  defensa: string[];
  /** Eixos del repte que aquest col·lectiu defensa (vegeu EIXOS). */
  eixos: EixId[];
  /**
   * Com respon la satisfacció a cada indicador, en [-1, 1].
   * Positiu: li agrada que l'indicador pugi. Negatiu: li molesta.
   */
  sensibilitat: Indicadors;
  /** Canvis de sensibilitat de nit (p. ex. el soroll molesta més quan dorms). */
  sensibilitatNit?: Partial<Indicadors>;
}

/** Un lloc concret dins d'un barri (una plaça, un parc...). Serveix per situar la xinxeta i la càmera. */
export interface Lloc {
  nom: string;
  /** [lng, lat] */
  coordenades: [number, number];
}

export interface Zona {
  id: ZoneId;
  nom: string;
  descripcio: string;
  /** Centre del barri [lng, lat]. */
  coordenades: [number, number];
  /** Contorn del barri, [lng, lat][] tancat. */
  poligon: [number, number][];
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

/** Franja d'una proposta: "sempre" s'aplica de dia i de nit. */
export type FranjaProposta = Franja | "sempre";

export interface Proposta {
  titol: string;
  /** Barri on s'aplica: el motor calcula per barris. */
  zonaId: ZoneId;
  /** Lloc concret dins del barri, si n'hi ha. Només afecta el mapa, no el càlcul. */
  lloc?: Lloc;
  /**
   * Abast: un barri (per defecte), un lloc concret del barri o tota la ciutat.
   * Amb "ciutat", l'actuació s'aplica a tots els barris (vegeu aplicaProposta).
   */
  abast?: "barri" | "lloc" | "ciutat";
  /** Quan s'aplica: de dia, de nit o sempre (dia i nit, o quan l'hora no hi té res a veure). */
  franja: FranjaProposta;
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
