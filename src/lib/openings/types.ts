/** Une ouverture de commerce repérée (registre Sirene ou presse locale). */
export type OpeningSource = "sirene" | "presse";
export type OpeningStatus = "new" | "seen" | "added" | "ignored";

export interface Opening {
  id: string;
  source: OpeningSource;
  /** Identifiant unique de la source : SIRET, ou adresse de l'article. Sert à ne jamais créer deux fois la même ouverture. */
  external_id: string;
  name: string;
  activity: string | null;
  naf_code: string | null;
  address: string | null;
  postal_code: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  distance_km: number | null;
  /** Date d'ouverture ou de création (AAAA-MM-JJ). */
  opened_on: string | null;
  source_url: string | null;
  summary: string | null;
  status: OpeningStatus;
  prospect_id: string | null;
  found_at: string;
}

/** Ce que produit une source avant enregistrement (le statut et les identifiants sont posés à l'enregistrement). */
export type OpeningCandidate = Omit<Opening, "id" | "status" | "prospect_id" | "found_at">;

/** Résultat de la dernière actualisation, gardé dans les réglages (clé « openings_sync »). */
export interface SyncReport {
  at: string;
  sirene: SourceReport & {
    /** Adresses laissées pour la prochaine actualisation (trop nombreuses à placer d'un coup). */
    skipped: number;
    /** Fiches lues mais inutilisables : nom masqué (diffusion partielle), fermées… */
    unusable?: number;
    /** Établissements trouvés mais situés à plus de 30 km. */
    outside?: number;
    /** Écartés par la liste des activités non suivies. */
    excluded?: number;
    /** La lecture s'est arrêtée avant la fin (délai ou nombre de pages) : la prochaine actualisation reprend. */
    partial?: boolean;
  };
  presse: SourceReport;
}

export interface SourceReport {
  ok: boolean;
  found: number;
  added: number;
  /** Source non configurée (clé absente) : rien n'a été tenté. */
  disabled?: boolean;
  error?: string;
  /** Date (ISO) de la dernière actualisation réussie : la prochaine reprend de là. */
  last_ok?: string;
}

/** Clés des réglages (table settings). */
export const SETTING_EXCLUDED = "openings_excluded";
export const SETTING_SYNC = "openings_sync";
