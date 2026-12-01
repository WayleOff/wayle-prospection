/**
 * Codes d'activité (NAF) : regroupés en familles pour l'affichage et pour la liste d'exclusions.
 * Les préfixes sont écrits sans point (« 5610 » pour 56.10A) : une exclusion « 64 » écarte tout ce qui commence par 64.
 */
export interface NafFamily { id: string; label: string; prefixes: string[]; excludedByDefault?: boolean }

export const FAMILIES: NafFamily[] = [
  { id: "restauration", label: "Restauration et bars", prefixes: ["56"] },
  { id: "commerce", label: "Commerces de détail", prefixes: ["47"] },
  { id: "beaute", label: "Beauté et bien-être", prefixes: ["9602", "9603", "9604", "9609"] },
  { id: "sante", label: "Santé et paramédical", prefixes: ["86", "75", "87"] },
  { id: "hebergement", label: "Hôtels et hébergement", prefixes: ["55"] },
  { id: "loisirs", label: "Loisirs, sport, culture", prefixes: ["90", "91", "92", "93", "59", "60"] },
  { id: "artisanat", label: "Artisanat et bâtiment", prefixes: ["41", "42", "43", "10", "11", "13", "14", "15", "16", "23", "25", "31", "32", "33", "45", "95", "9601"] },
  { id: "services", label: "Services aux entreprises et conseil", prefixes: ["58", "61", "62", "63", "69", "70", "71", "72", "73", "74", "77", "78", "79", "80", "81", "82", "85", "49", "50", "51", "52", "53", "46", "18", "17", "19", "20", "21", "22", "24", "26", "27", "28", "29", "30", "35", "36", "37", "38", "39", "05", "06", "07", "08", "09"] },
  { id: "finance", label: "Holdings et finance", prefixes: ["64", "65", "66"], excludedByDefault: true },
  { id: "immobilier", label: "Immobilier (SCI, gestion de biens)", prefixes: ["68"], excludedByDefault: true },
  { id: "administratif", label: "Administrations, associations, ménages", prefixes: ["84", "94", "97", "98", "99"], excludedByDefault: true },
  { id: "agriculture", label: "Agriculture et pêche", prefixes: ["01", "02", "03"], excludedByDefault: true },
];

/** Exclusions de départ : ce qui n'est presque jamais un client pour de la vidéo (holdings, SCI, administrations, agriculture). */
export const DEFAULT_EXCLUDED: string[] = FAMILIES.filter((f) => f.excludedByDefault).flatMap((f) => f.prefixes);

export const nafKey = (code: string | null | undefined) => (code ?? "").replace(/[^0-9A-Za-z]/g, "").toLowerCase();

export function isExcluded(code: string | null | undefined, excluded: string[]): boolean {
  const k = nafKey(code);
  if (!k) return false;
  return excluded.some((p) => { const x = nafKey(p); return x !== "" && k.startsWith(x); });
}

/** Famille d'un code ; la plus précise l'emporte (« 9602 » avant « 96 »). */
export function familyOf(code: string | null | undefined): NafFamily | null {
  const k = nafKey(code);
  if (!k) return null;
  let best: { f: NafFamily; len: number } | null = null;
  for (const f of FAMILIES) for (const p of f.prefixes) if (k.startsWith(p) && (!best || p.length > best.len)) best = { f, len: p.length };
  return best?.f ?? null;
}

const LABELS: Record<string, string> = {
  "5610A": "Restauration traditionnelle", "5610B": "Cafétéria, libre-service", "5610C": "Restauration rapide", "5621Z": "Traiteur événementiel",
  "5629A": "Restauration collective", "5629B": "Autre restauration", "5630Z": "Bar, café, débit de boissons",
  "4711B": "Supérette, alimentation", "4711C": "Supermarché", "4711D": "Supermarché", "4711F": "Hypermarché", "4719B": "Commerce de détail non spécialisé",
  "4721Z": "Fruits et légumes", "4722Z": "Boucherie", "4723Z": "Poissonnerie", "4724Z": "Boulangerie, pâtisserie (vente)", "4725Z": "Cave, boissons", "4726Z": "Tabac", "4729Z": "Alimentation spécialisée",
  "4741Z": "Informatique, ordinateurs", "4742Z": "Téléphonie", "4743Z": "Audio, vidéo", "4751Z": "Textile", "4752A": "Bricolage", "4753Z": "Tapis, rideaux", "4754Z": "Électroménager", "4759A": "Meubles", "4759B": "Équipement du foyer",
  "4761Z": "Livres", "4762Z": "Journaux, papeterie", "4764Z": "Articles de sport", "4765Z": "Jeux et jouets", "4771Z": "Vêtements", "4772A": "Chaussures", "4772B": "Maroquinerie", "4773Z": "Pharmacie",
  "4774Z": "Matériel médical", "4775Z": "Parfumerie, cosmétiques", "4776Z": "Fleurs, animaux", "4777Z": "Horlogerie, bijouterie", "4778A": "Optique", "4778B": "Commerce spécialisé", "4778C": "Autres commerces spécialisés", "4779Z": "Occasion", "4781Z": "Marché alimentaire", "4789Z": "Marché non alimentaire", "4791A": "Vente à distance", "4791B": "Vente à distance",
  "9602A": "Coiffure", "9602B": "Soins de beauté", "9603Z": "Services funéraires", "9604Z": "Bien-être, spa, entretien corporel", "9609Z": "Autres services personnels",
  "5510Z": "Hôtel", "5520Z": "Hébergement touristique", "8690A": "Ambulance", "8690E": "Paramédical", "8690F": "Santé humaine",
  "9311Z": "Installations sportives", "9313Z": "Salle de sport, fitness", "9319Z": "Autres activités sportives", "9329Z": "Loisirs",
};
const DIVISIONS: Record<string, string> = {
  "56": "Restauration", "47": "Commerce de détail", "55": "Hébergement", "86": "Santé", "96": "Services personnels", "93": "Sport et loisirs", "90": "Arts et spectacle", "62": "Informatique", "69": "Droit et comptabilité", "70": "Conseil de gestion",
  "73": "Publicité", "74": "Activités spécialisées", "41": "Bâtiment", "43": "Travaux de finition", "68": "Immobilier", "64": "Finance", "49": "Transport", "85": "Enseignement", "82": "Services administratifs", "81": "Entretien et paysage", "45": "Automobile", "95": "Réparation",
};

/** Libellé lisible d'un code NAF (ex. « Coiffure » pour 96.02A), à défaut le nom de la famille. */
export function nafLabel(code: string | null | undefined): string | null {
  const k = (code ?? "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
  if (!k) return null;
  return LABELS[k] ?? DIVISIONS[k.slice(0, 2)] ?? familyOf(k)?.label ?? null;
}
