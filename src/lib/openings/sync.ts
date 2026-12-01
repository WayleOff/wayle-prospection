import { geocode } from "../geocode";
import type { Deps } from "../ai/generate";
import { addDays, fetchSirene, SireneError, ymd } from "./sirene";
import { fetchPress } from "./press";
import { DEFAULT_EXCLUDED, isExcluded } from "./naf";
import { distanceFromCenter, RADIUS_KM } from "./geo";
import { SETTING_EXCLUDED, SETTING_SYNC, type OpeningCandidate, type SyncReport } from "./types";
export { SETTING_EXCLUDED, SETTING_SYNC };

/** Ce dont la synchronisation a besoin côté base (Supabase en production, mémoire dans les tests). */
export interface SyncStore {
  getSetting<T>(key: string): Promise<T | null>;
  setSetting<T>(key: string, value: T): Promise<void>;
  /** Enregistre les nouvelles ouvertures ; une ouverture déjà connue (même identifiant) est laissée telle quelle. Renvoie le nombre créé. */
  insertNew(rows: OpeningCandidate[]): Promise<number>;
  /** Parmi ces identifiants, ceux déjà enregistrés (évite de les replacer sur la carte à chaque actualisation). */
  knownIds(ids: string[]): Promise<Set<string>>;
}

export interface SyncDeps {
  store: SyncStore;
  sireneKey?: string;
  claude?: Deps;
  now?: Date;
  fetchImpl?: typeof fetch;
  geocodeImpl?: (q: string) => Promise<{ lat: number; lng: number } | null>;
  /** Plafond de recherches d'adresse par actualisation (le reste est repris à la suivante). */
  geocodeCap?: number;
  /** Remonte à ce nombre de jours (rattrapage demandé à la main) au lieu de reprendre à la dernière actualisation. */
  backfillDays?: number;
}

/** Première actualisation : deux mois en arrière. */
const DAYS_FIRST = 60, OVERLAP = 4, GEO_CAP = 600;

/** Donne des coordonnées aux ouvertures qui n'en ont pas (adresse → Géoplateforme), puis écarte celles hors du rayon. */
export async function placeAndFilter(list: OpeningCandidate[], geo: NonNullable<SyncDeps["geocodeImpl"]>, cap: number): Promise<{ kept: OpeningCandidate[]; skipped: number; outside: number }> {
  const kept: OpeningCandidate[] = [];
  let used = 0, skipped = 0, outside = 0;
  const queue = list.filter((c) => c.lat == null || c.lng == null);
  for (const c of list) if (c.lat != null && c.lng != null) { const km = distanceFromCenter({ lat: c.lat, lng: c.lng }); if (km <= RADIUS_KM) kept.push({ ...c, distance_km: km }); else outside++; }
  for (let i = 0; i < queue.length; i += 6) {
    const batch = queue.slice(i, i + 6).filter(() => used++ < cap);
    skipped += Math.min(6, queue.length - i) - batch.length;
    const res = await Promise.all(batch.map(async (c) => { try { return c.address ? await geo(c.address) : null; } catch { return null; } }));
    batch.forEach((c, k) => { const p = res[k]; if (!p) return; const km = distanceFromCenter(p); if (km <= RADIUS_KM) kept.push({ ...c, lat: p.lat, lng: p.lng, distance_km: km }); else outside++; });
  }
  return { kept, skipped, outside };
}

/** Actualise les ouvertures : registre Sirene puis presse locale. Une source en échec n'empêche pas l'autre ; le rapport est enregistré. */
export async function runSync(deps: SyncDeps): Promise<SyncReport> {
  const now = deps.now ?? new Date();
  const today = ymd(now);
  const prev = await deps.store.getSetting<SyncReport>(SETTING_SYNC).catch(() => null);
  const excluded = (await deps.store.getSetting<string[]>(SETTING_EXCLUDED).catch(() => null)) ?? DEFAULT_EXCLUDED;
  const geo = deps.geocodeImpl ?? (async (q: string) => { const g = await geocode(q); return g ? { lat: g.lat, lng: g.lng } : null; });
  const daysSince = (iso?: string) => (iso ? Math.max(1, Math.ceil((now.getTime() - Date.parse(iso)) / 86400000)) : null);

  const sirene: SyncReport["sirene"] = { ok: false, found: 0, added: 0, skipped: 0, last_ok: prev?.sirene.last_ok };
  if (!deps.sireneKey) { sirene.disabled = true; sirene.error = "Clé Sirene absente (INSEE_API_KEY)."; }
  else {
    try {
      const since = deps.backfillDays ? addDays(today, -Math.min(90, Math.max(1, Math.round(deps.backfillDays)))) : prev?.sirene.last_ok ? addDays(prev.sirene.last_ok.slice(0, 10), -OVERLAP) : addDays(today, -DAYS_FIRST);
      const { items, seen, partial } = await fetchSirene(since, { apiKey: deps.sireneKey, fetchImpl: deps.fetchImpl });
      const wanted = items.filter((c) => !isExcluded(c.naf_code, excluded));
      // Les ouvertures déjà enregistrées ne sont pas replacées : le plafond d'adresses sert aux nouvelles.
      const known = await deps.store.knownIds(wanted.map((c) => c.external_id));
      const fresh = wanted.filter((c) => !known.has(c.external_id));
      const { kept, skipped, outside } = await placeAndFilter(fresh, geo, deps.geocodeCap ?? GEO_CAP);
      sirene.found = kept.length + (wanted.length - fresh.length); sirene.skipped = skipped; sirene.unusable = seen - items.length; sirene.outside = outside; sirene.excluded = items.length - wanted.length; sirene.partial = partial;
      sirene.added = await deps.store.insertNew(kept);
      sirene.ok = true;
      // La date de reprise n'avance que si tout a été lu et placé : sinon la prochaine actualisation recommence au même endroit.
      if (!partial && skipped === 0) sirene.last_ok = now.toISOString();
    } catch (e) { sirene.error = e instanceof SireneError || e instanceof Error ? e.message : "Erreur inattendue."; }
  }

  const presse: SyncReport["presse"] = { ok: false, found: 0, added: 0, last_ok: prev?.presse.last_ok };
  if (!deps.claude) { presse.disabled = true; presse.error = "Clé Claude absente (ANTHROPIC_API_KEY)."; }
  else {
    try {
      const days = Math.min(60, Math.max(3, (deps.backfillDays ?? daysSince(prev?.presse.last_ok) ?? DAYS_FIRST) + 1));
      const { items } = await fetchPress(days, { claude: deps.claude, fetchImpl: deps.fetchImpl, geocodeImpl: geo });
      presse.found = items.length;
      presse.added = await deps.store.insertNew(items);
      presse.ok = true; presse.last_ok = now.toISOString();
    } catch (e) { presse.error = e instanceof Error ? e.message : "Erreur inattendue."; }
  }

  const report: SyncReport = { at: now.toISOString(), sirene, presse };
  await deps.store.setSetting(SETTING_SYNC, report).catch(() => undefined);
  return report;
}
