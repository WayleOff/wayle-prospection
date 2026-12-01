import type { Opening } from "./types";

const day = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const d = (n: number) => day(n).slice(0, 10);
const base = { naf_code: null, postal_code: null, lat: null, lng: null, status: "new" as const, prospect_id: null };

/** Quelques ouvertures fictives pour le mode démonstration (aucune donnée réelle). */
export function demoOpenings(): Opening[] {
  const mk = (i: number, o: Partial<Opening> & Pick<Opening, "source" | "name">): Opening => ({
    id: `demo-opening-${i}`, external_id: `demo-${i}`, activity: null, address: null, city: "Rouen", distance_km: 1, opened_on: d(i), source_url: null, summary: null, found_at: day(i), ...base, ...o,
  });
  return [
    mk(1, { source: "sirene", name: "Le Comptoir des Quais", activity: "Restauration traditionnelle", naf_code: "56.10A", address: "8 Quai de la Bourse, 76000 Rouen", postal_code: "76000", distance_km: 0.6 }),
    mk(2, { source: "sirene", name: "Atelier Lumière Coiffure", activity: "Coiffure", naf_code: "96.02A", address: "21 Rue Saint-Nicolas, 76000 Rouen", postal_code: "76000", distance_km: 0.9 }),
    mk(3, { source: "presse", name: "Maison Exemple", activity: "Cave et épicerie fine", summary: "Exemple fictif : une cave avec ateliers, annoncée par la presse locale. Source : journal local.", source_url: "https://example.org/article", distance_km: 1.2 }),
    mk(5, { source: "sirene", name: "Fleurs de Seine", activity: "Fleurs, animaux", naf_code: "47.76Z", address: "4 Rue de la République, 76300 Sotteville-lès-Rouen", city: "Sotteville-lès-Rouen", postal_code: "76300", distance_km: 3.4 }),
    mk(9, { source: "sirene", name: "Studio Pilates Elbeuf", activity: "Bien-être, spa, entretien corporel", naf_code: "96.04Z", address: "15 Rue Guynemer, 76500 Elbeuf", city: "Elbeuf", postal_code: "76500", distance_km: 14.8, status: "seen" }),
  ];
}
