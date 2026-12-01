import { distanceFromCenter, lambert93ToWgs84, RADIUS_KM } from "./geo";
import { nafLabel } from "./naf";
import type { OpeningCandidate } from "./types";

/** API Sirene de l'INSEE (gratuite, clé à créer sur portail-api.insee.fr). Seule source officielle qui sait filtrer par date de création. */
export const SIRENE_URL = "https://api.insee.fr/api-sirene/3.11/siret";
/** Départements couverts : Seine-Maritime et Eure contiennent tout le disque de 30 km autour de Rouen. */
export const DEPARTEMENTS = ["76", "27"];

export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => ymd(new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000));

/** Requête multicritère : établissements actifs créés depuis `since`, dans les deux départements. */
export function sireneQuery(since: string): string {
  const dep = DEPARTEMENTS.map((d) => `codePostalEtablissement:${d}*`).join(" OR ");
  return `dateCreationEtablissement:[${since} TO *] AND etatAdministratifEtablissement:A AND (${dep})`;
}

export function sireneUrl(since: string, cursor: string, count = 1000): string {
  const q = new URLSearchParams({ q: sireneQuery(since), nombre: String(count), curseur: cursor });
  return `${SIRENE_URL}?${q.toString()}`;
}

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" ? (v as Raw) : {});
/** Sirene écrit « [ND] » pour une valeur non diffusible, et renvoie souvent des chaînes vides. */
const txt = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" || t === "[ND]" ? null : t;
};
const title = (s: string) => s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

/** Nom commercial d'un établissement : enseigne, sinon nom usuel, sinon raison sociale, sinon prénom + nom de l'entrepreneur. */
export function openingName(e: Raw): string | null {
  const ul = obj(e.uniteLegale), per = obj(obj(e.periodesEtablissement ? (e.periodesEtablissement as unknown[])[0] : {}));
  const brand = txt(e.enseigne1Etablissement) ?? txt(per.enseigne1Etablissement) ?? txt(e.denominationUsuelleEtablissement) ?? txt(per.denominationUsuelleEtablissement);
  if (brand) return title(brand);
  const company = txt(ul.denominationUniteLegale);
  if (company) return title(company);
  const first = txt(ul.prenomUsuelUniteLegale) ?? txt(ul.prenom1UniteLegale), last = txt(ul.nomUsageUniteLegale) ?? txt(ul.nomUniteLegale);
  return first && last ? `${title(first)} ${title(last)}` : null;
}

export function openingAddress(e: Raw): { street: string | null; postal: string | null; city: string | null } {
  const a = obj(e.adresseEtablissement);
  const street = [txt(a.numeroVoieEtablissement), txt(a.indiceRepetitionEtablissement), txt(a.typeVoieEtablissement), txt(a.libelleVoieEtablissement)].filter(Boolean).join(" ");
  const city = txt(a.libelleCommuneEtablissement);
  return { street: street ? title(street) : null, postal: txt(a.codePostalEtablissement), city: city ? title(city) : null };
}

/** Lit un établissement renvoyé par l'API. Null si la fiche n'est pas exploitable (non diffusible, sans nom ni adresse). */
export function parseEstablishment(e: unknown): OpeningCandidate | null {
  const r = obj(e);
  const siret = txt(r.siret);
  if (!siret || obj(r).statutDiffusionEtablissement === "N") return null;
  if (r.etatAdministratifEtablissement && r.etatAdministratifEtablissement !== "A") return null;
  const name = openingName(r);
  if (!name) return null;
  const { street, postal, city } = openingAddress(r);
  if (!postal && !city) return null;
  const per = obj(Array.isArray(r.periodesEtablissement) ? r.periodesEtablissement[0] : {});
  const naf = txt(per.activitePrincipaleEtablissement) ?? txt(obj(r.uniteLegale).activitePrincipaleUniteLegale);
  const created = txt(r.dateCreationEtablissement);
  const a = obj(r.adresseEtablissement);
  const x = Number(txt(a.coordonneeLambertAbscisseEtablissement)), y = Number(txt(a.coordonneeLambertOrdonneeEtablissement));
  const pos = Number.isFinite(x) && Number.isFinite(y) && x > 0 && y > 0 ? lambert93ToWgs84(x, y) : null;
  return {
    source: "sirene", external_id: siret, name, activity: nafLabel(naf), naf_code: naf,
    address: [street, [postal, city].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null,
    postal_code: postal, city, lat: pos?.lat ?? null, lng: pos?.lng ?? null, distance_km: pos ? distanceFromCenter(pos) : null,
    opened_on: created && /^\d{4}-\d{2}-\d{2}$/.test(created) && created > "1950-01-01" ? created : null,
    source_url: `https://annuaire-entreprises.data.gouv.fr/etablissement/${siret}`, summary: null,
  };
}

export class SireneError extends Error {
  constructor(public code: "no_key" | "bad_key" | "rate_limited" | "unreachable" | "upstream", message: string) { super(message); }
}

export interface SireneDeps { apiKey: string; fetchImpl?: typeof fetch; maxPages?: number; timeoutMs?: number }

/** Parcourt les résultats (pagination par curseur) et renvoie les établissements lisibles, dans la limite de `maxPages`. */
export async function fetchSirene(since: string, deps: SireneDeps): Promise<{ items: OpeningCandidate[]; total: number }> {
  const f = deps.fetchImpl ?? fetch;
  const items: OpeningCandidate[] = [];
  let cursor = "*", total = 0;
  for (let page = 0; page < (deps.maxPages ?? 6); page++) {
    let res: Response;
    try {
      res = await f(sireneUrl(since, cursor), { headers: { accept: "application/json", "X-INSEE-Api-Key-Integration": deps.apiKey }, signal: AbortSignal.timeout(deps.timeoutMs ?? 25000) });
    } catch { throw new SireneError("unreachable", "L'API Sirene ne répond pas."); }
    if (res.status === 401 || res.status === 403) throw new SireneError("bad_key", "La clé Sirene est refusée : vérifie INSEE_API_KEY (et que l'API Sirene est bien souscrite sur le portail de l'INSEE).");
    if (res.status === 404) break; // aucun résultat
    if (res.status === 429) throw new SireneError("rate_limited", "Trop de demandes à l'API Sirene, nouvel essai à la prochaine actualisation.");
    if (!res.ok) throw new SireneError("upstream", `L'API Sirene a répondu ${res.status}.`);
    const json = obj(await res.json().catch(() => null));
    const header = obj(json.header);
    total = Number(header.total) || total;
    for (const e of Array.isArray(json.etablissements) ? json.etablissements : []) { const c = parseEstablishment(e); if (c) items.push(c); }
    const next = typeof header.curseurSuivant === "string" ? header.curseurSuivant : cursor;
    if (!next || next === cursor) break;
    cursor = next;
  }
  return { items, total };
}

export { RADIUS_KM };
