import { describe, expect, it } from "vitest";
import { distanceKm, lambert93ToWgs84, distanceFromCenter } from "./geo";
import { DEFAULT_EXCLUDED, familyOf, isExcluded, nafLabel } from "./naf";
import { parseEstablishment, sireneQueries, sireneUrl, fetchSirene, SireneError } from "./sirene";
import { buildPressPrompt, feedUrl, parseFeed, parsePressAnswer, pressCandidates, fetchPress } from "./press";
import { placeAndFilter, runSync, SETTING_EXCLUDED, SETTING_SYNC, type SyncStore } from "./sync";
import type { OpeningCandidate, SyncReport } from "./types";

describe("géographie", () => {
  it("convertit le Lambert-93 : le point d'origine est 3° E, 46,5° N", () => {
    const p = lambert93ToWgs84(700000, 6600000);
    expect(p.lng).toBeCloseTo(3, 5); expect(p.lat).toBeCloseTo(46.5, 5);
  });
  it("retrouve une adresse de Rouen connue (rue Jeanne d'Arc, coordonnées publiées par la BAN)", () => {
    const p = lambert93ToWgs84(561569.8, 6928837.45);
    expect(p.lng).toBeCloseTo(1.091655, 4); expect(p.lat).toBeCloseTo(49.443909, 4);
  });
  it("calcule des distances", () => {
    expect(distanceKm({ lat: 49.4432, lng: 1.0993 }, { lat: 49.4432, lng: 1.0993 })).toBe(0);
    expect(distanceFromCenter({ lat: 49.2827, lng: 1.7770 })).toBeGreaterThan(40); // Beauvais
    expect(distanceFromCenter({ lat: 49.4, lng: 1.07 })).toBeLessThan(10); // Petit-Quevilly
  });
});

describe("codes d'activité", () => {
  it("exclut par préfixe, points ignorés", () => {
    expect(isExcluded("64.20Z", DEFAULT_EXCLUDED)).toBe(true);
    expect(isExcluded("68.20A", DEFAULT_EXCLUDED)).toBe(true);
    expect(isExcluded("56.10A", DEFAULT_EXCLUDED)).toBe(false);
    expect(isExcluded("96.02A", DEFAULT_EXCLUDED)).toBe(false);
    expect(isExcluded(null, DEFAULT_EXCLUDED)).toBe(false);
    expect(isExcluded("47.11B", ["47.11"])).toBe(true);
  });
  it("classe en familles et donne un libellé", () => {
    expect(familyOf("56.10C")?.id).toBe("restauration");
    expect(familyOf("96.02B")?.id).toBe("beaute");
    expect(familyOf("96.01Z")?.id).toBe("artisanat");
    expect(nafLabel("96.02A")).toBe("Coiffure");
    expect(nafLabel("56.99Z")).toBe("Restauration");
  });
});

const raw = (over: Record<string, unknown> = {}) => ({
  siret: "91234567800019", dateCreationEtablissement: "2026-11-24", etatAdministratifEtablissement: "A", statutDiffusionEtablissement: "O",
  enseigne1Etablissement: "MAISON COUPETTE",
  uniteLegale: { denominationUniteLegale: "COUPETTE SAS", activitePrincipaleUniteLegale: "47.25Z" },
  adresseEtablissement: { numeroVoieEtablissement: "12", typeVoieEtablissement: "RUE", libelleVoieEtablissement: "DU GROS HORLOGE", codePostalEtablissement: "76000", libelleCommuneEtablissement: "ROUEN", coordonneeLambertAbscisseEtablissement: "561569.8", coordonneeLambertOrdonneeEtablissement: "6928837.45" },
  periodesEtablissement: [{ activitePrincipaleEtablissement: "47.25Z", etatAdministratifEtablissement: "A" }],
  ...over,
});

describe("API Sirene", () => {
  it("construit la requête : date, état, départements", () => {
    const [q, plain, range] = sireneQueries("2026-11-01");
    expect(q).toContain("dateCreationEtablissement:[2026-11-01 TO *]");
    expect(q).toContain("periode(etatAdministratifEtablissement:A)");
    expect(q).toContain("codePostalEtablissement:76*"); expect(q).toContain("codePostalEtablissement:27*");
    expect(plain).not.toContain("etatAdministratif");
    expect(range).toContain("codePostalEtablissement:[76000 TO 76999]");
    const url = sireneUrl("2026-11-01", "*");
    expect(new URL(url).searchParams.get("curseur")).toBe("*");
    expect(url).not.toContain("+"); expect(url).toContain("%20AND%20");
  });
  it("lit un établissement : enseigne, adresse, position, activité", () => {
    const c = parseEstablishment(raw())!;
    expect(c).toMatchObject({ source: "sirene", external_id: "91234567800019", name: "Maison Coupette", naf_code: "47.25Z", activity: "Cave, boissons", postal_code: "76000", city: "Rouen", opened_on: "2026-11-24" });
    expect(c.address).toBe("12 Rue Du Gros Horloge, 76000 Rouen");
    expect(c.lat).toBeCloseTo(49.4439, 3); expect(c.distance_km).toBeLessThan(2);
    expect(c.source_url).toContain("91234567800019");
  });
  it("prend la raison sociale, puis le nom de l'entrepreneur, à défaut d'enseigne", () => {
    expect(parseEstablishment(raw({ enseigne1Etablissement: null }))!.name).toBe("Coupette Sas");
    expect(parseEstablishment(raw({ enseigne1Etablissement: null, uniteLegale: { prenomUsuelUniteLegale: "MARIE", nomUniteLegale: "DUPONT" } }))!.name).toBe("Marie Dupont");
  });
  it("écarte les fiches non diffusibles, sans nom ou sans adresse", () => {
    expect(parseEstablishment(raw({ enseigne1Etablissement: "[ND]", uniteLegale: { denominationUniteLegale: "[ND]", nomUniteLegale: "[ND]" } }))).toBeNull();
    expect(parseEstablishment(raw({ adresseEtablissement: {} }))).toBeNull();
    expect(parseEstablishment(null)).toBeNull();
  });
  it("garde l'adresse mais pas de position quand Sirene n'en donne pas", () => {
    const c = parseEstablishment(raw({ adresseEtablissement: { ...raw().adresseEtablissement, coordonneeLambertAbscisseEtablissement: "[ND]", coordonneeLambertOrdonneeEtablissement: null } }))!;
    expect(c.lat).toBeNull(); expect(c.distance_km).toBeNull();
  });
  it("suit le curseur de page en page, avec la clé dans l'en-tête", async () => {
    const calls: { url: string; key: string | null }[] = [];
    const pages = [{ header: { total: 3, curseurSuivant: "B" }, etablissements: [raw(), raw({ siret: "2" })] }, { header: { total: 3, curseurSuivant: "B" }, etablissements: [raw({ siret: "3" })] }];
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      calls.push({ url, key: new Headers(init?.headers).get("X-INSEE-Api-Key-Integration") });
      return new Response(JSON.stringify(pages[calls.length - 1]), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await fetchSirene("2026-11-01", { apiKey: "K", fetchImpl });
    expect(r.items.map((i) => i.external_id)).toEqual(["91234567800019", "2", "3"]);
    expect(calls).toHaveLength(2); expect(calls[0].key).toBe("K");
    expect(new URL(calls[1].url).searchParams.get("curseur")).toBe("B");
  });
  it("essaie une autre écriture de la requête quand l'API répond 400, puis explique l'erreur", async () => {
    const urls: string[] = [];
    const ok = (async (u: string) => { urls.push(u); return urls.length < 3 ? new Response(JSON.stringify({ header: { statut: 400, message: "Syntaxe de la requête incorrecte" } }), { status: 400 }) : new Response(JSON.stringify({ header: { total: 1, curseurSuivant: "*" }, etablissements: [raw()] }), { status: 200 }); }) as unknown as typeof fetch;
    const r = await fetchSirene("2026-11-01", { apiKey: "K", fetchImpl: ok });
    expect(r.items).toHaveLength(1); expect(urls).toHaveLength(3);
    expect(decodeURIComponent(urls[2])).toContain("[76000 TO 76999]");
    const bad = (async () => new Response(JSON.stringify({ header: { statut: 400, message: "Variable inconnue" } }), { status: 400 })) as unknown as typeof fetch;
    await expect(fetchSirene("2026-11-01", { apiKey: "K", fetchImpl: bad })).rejects.toThrow(/400 : Variable inconnue.*Requête : /);
  });
  it("ne garde pas un établissement dont la période courante est fermée", () => {
    expect(parseEstablishment(raw({ periodesEtablissement: [{ activitePrincipaleEtablissement: "47.25Z", etatAdministratifEtablissement: "F" }] }))).toBeNull();
  });
  it("explique une clé refusée et traite 404 comme « aucun résultat »", async () => {
    const f = (status: number) => (async () => new Response("{}", { status })) as unknown as typeof fetch;
    await expect(fetchSirene("2026-11-01", { apiKey: "K", fetchImpl: f(401) })).rejects.toBeInstanceOf(SireneError);
    expect((await fetchSirene("2026-11-01", { apiKey: "K", fetchImpl: f(404) })).items).toEqual([]);
  });
});

const FEED = `<?xml version="1.0"?><rss><channel><item><title>À Rouen, ce duo lance Maison Coupette, un mix original entre cave et épicerie fine - Actu.fr</title><link>https://news.google.com/rss/articles/AAA?oc=5</link><guid isPermaLink="false">AAA</guid><pubDate>Tue, 24 Nov 2026 12:14:02 GMT</pubDate><source url="https://actu.fr">Actu.fr</source></item>
<item><title>Ouverture des commerces ce dimanche 22 novembre 2026 - Rouen.fr</title><link>https://news.google.com/rss/articles/BBB?oc=5</link><guid>BBB</guid><pubDate>Sun, 22 Nov 2026 08:00:00 GMT</pubDate></item>
<item><title>À Rouen, deux amis vont ouvrir « Maison Coupette », une boutique dédiée au cocktail - Paris Normandie</title><link>https://news.google.com/rss/articles/CCC?oc=5</link><guid>CCC</guid><pubDate>Thu, 19 Nov 2026 08:00:00 GMT</pubDate></item>
<item><title>Pilates, sandwichs italiens, café : trois nouveaux lieux à Rouen &amp; alentours - tendanceouest.com</title><link>https://news.google.com/rss/articles/DDD?oc=5</link><guid>DDD</guid><pubDate>Sun, 15 Nov 2026 08:00:00 GMT</pubDate></item></channel></rss>`;

describe("presse locale", () => {
  it("lit le flux : titre sans journal, source, date", () => {
    const items = parseFeed(FEED);
    expect(items).toHaveLength(4);
    expect(items[0]).toMatchObject({ title: "À Rouen, ce duo lance Maison Coupette, un mix original entre cave et épicerie fine", source: "Actu.fr", date: "2026-11-24", id: "AAA" });
    expect(items[3].title).toContain("Rouen & alentours");
    expect(new URL(feedUrl("ouverture Rouen", 7)).searchParams.get("q")).toBe("ouverture Rouen when:7d");
  });
  it("ne garde que les titres qui parlent d'ouverture, sans le bruit (dimanche, grève…)", () => {
    const c = pressCandidates(parseFeed(FEED));
    expect(c.map((i) => i.id)).toEqual(["AAA", "CCC", "DDD"]);
    expect(buildPressPrompt(c)).toContain("0. À Rouen, ce duo lance Maison Coupette");
  });
  it("lit la réponse de Claude même entourée de texte, et rejette ce qui est invalide", () => {
    const text = 'Voici : ```json\n{"openings":[{"n":0,"name":"Maison Coupette","activity":"Cave","city":"Rouen","address":null,"announced":false,"summary":"Cave et épicerie fine."},{"n":9,"name":"X","city":"Rouen"},{"n":1,"name":"","city":"Rouen"},{"n":1,"name":"Sans ville"}]}\n```';
    const r = parsePressAnswer(text, 3);
    expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ n: 0, name: "Maison Coupette", city: "Rouen", announced: false });
    expect(parsePressAnswer("n'importe quoi", 3)).toEqual([]);
  });
  it("transforme les articles en ouvertures : une seule fois par établissement, dans le rayon", async () => {
    const answer = JSON.stringify({ openings: [
      { n: 0, name: "Maison Coupette", activity: "Cave et épicerie fine", city: "Rouen", address: null, announced: false, summary: "Cave et ateliers cocktails." },
      { n: 1, name: "Maison Coupette", activity: "Cave", city: "Rouen", address: null, announced: true, summary: "Doublon." },
      { n: 2, name: "Bar du Port", activity: "Bar", city: "Le Havre", address: null, announced: false, summary: "Trop loin." },
    ] });
    const fetchImpl = (async (url: string) => String(url).includes("news.google.com")
      ? new Response(FEED, { status: 200 })
      : new Response(JSON.stringify({ content: [{ type: "text", text: answer }] }), { status: 200 })) as unknown as typeof fetch;
    const geocodeImpl = async (q: string) => (q.includes("Le Havre") ? { lat: 49.49, lng: 0.107 } : { lat: 49.4432, lng: 1.0993 });
    const r = await fetchPress(7, { claude: { apiKey: "K", fetchImpl }, fetchImpl, geocodeImpl });
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ source: "presse", name: "Maison Coupette", city: "Rouen", external_id: "presse:maison-coupette:rouen", opened_on: "2026-11-24" });
    expect(r.items[0].summary).toContain("Source : Actu.fr");
  });
});

class Mem implements SyncStore {
  settings = new Map<string, unknown>(); rows = new Map<string, OpeningCandidate>();
  async getSetting<T>(k: string) { return (this.settings.get(k) ?? null) as T | null; }
  async setSetting<T>(k: string, v: T) { this.settings.set(k, v); }
  async knownIds(ids: string[]) { return new Set(ids.filter((i) => this.rows.has(i))); }
  async insertNew(list: OpeningCandidate[]) { let n = 0; for (const c of list) if (!this.rows.has(c.external_id)) { this.rows.set(c.external_id, c); n++; } return n; }
}

describe("synchronisation", () => {
  const cand = (id: string, over: Partial<OpeningCandidate> = {}): OpeningCandidate => ({ source: "sirene", external_id: id, name: id, activity: null, naf_code: "56.10A", address: "1 rue X, 76000 Rouen", postal_code: "76000", city: "Rouen", lat: null, lng: null, distance_km: null, opened_on: null, source_url: null, summary: null, ...over });

  it("place les adresses sans position et écarte celles hors rayon, avec un plafond", async () => {
    const geo = async (q: string) => (q.includes("loin") ? { lat: 49.0, lng: 2.5 } : { lat: 49.44, lng: 1.1 });
    const { kept, skipped } = await placeAndFilter([cand("a"), cand("b", { address: "1 rue loin" }), cand("c", { lat: 49.44, lng: 1.1 }), cand("d", { lat: 49.0, lng: 2.5 }), cand("e")], geo, 2);
    expect(kept.map((k) => k.external_id).sort()).toEqual(["a", "c"]);
    expect(skipped).toBe(1);
    expect(kept.every((k) => (k.distance_km ?? 99) <= 30)).toBe(true);
  });

  it("actualise Sirene, applique les exclusions, ne crée jamais deux fois la même ouverture", async () => {
    const store = new Mem();
    const page = { header: { total: 3, curseurSuivant: "*" }, etablissements: [raw(), raw({ siret: "HOLD", enseigne1Etablissement: "Ma Holding", periodesEtablissement: [{ activitePrincipaleEtablissement: "64.20Z" }] }), raw({ siret: "LOIN", adresseEtablissement: { ...raw().adresseEtablissement, coordonneeLambertAbscisseEtablissement: "652000", coordonneeLambertOrdonneeEtablissement: "6862000" } })] };
    const fetchImpl = (async () => new Response(JSON.stringify(page), { status: 200 })) as unknown as typeof fetch;
    const now = new Date("2026-12-02T05:00:00Z");
    const r1 = await runSync({ store, sireneKey: "K", fetchImpl, now, geocodeImpl: async () => null });
    expect(r1.sirene).toMatchObject({ ok: true, found: 1, added: 1 });
    expect([...store.rows.keys()]).toEqual(["91234567800019"]);
    expect(r1.presse.disabled).toBe(true);
    const r2 = await runSync({ store, sireneKey: "K", fetchImpl, now: new Date("2026-12-03T05:00:00Z"), geocodeImpl: async () => null });
    expect(r2.sirene.added).toBe(0);
    expect((store.settings.get(SETTING_SYNC) as SyncReport).at).toBe("2026-12-03T05:00:00.000Z");
  });

  it("reprend depuis la dernière réussite, avec chevauchement, et garde sa date en cas d'échec", async () => {
    const store = new Mem();
    store.settings.set(SETTING_SYNC, { at: "x", sirene: { ok: true, found: 0, added: 0, skipped: 0, last_ok: "2026-11-30T05:00:00.000Z" }, presse: { ok: false, found: 0, added: 0 } });
    let url = "";
    const ok = (async (u: string) => { url = u; return new Response("{}", { status: 404 }); }) as unknown as typeof fetch;
    await runSync({ store, sireneKey: "K", fetchImpl: ok, now: new Date("2026-12-02T05:00:00Z") });
    expect(decodeURIComponent(new URL(url).searchParams.get("q")!)).toContain("[2026-11-26 TO *]");
    const bad = (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;
    store.settings.set(SETTING_SYNC, { at: "x", sirene: { ok: true, found: 0, added: 0, skipped: 0, last_ok: "2026-11-30T05:00:00.000Z" }, presse: { ok: false, found: 0, added: 0 } });
    const r = await runSync({ store, sireneKey: "K", fetchImpl: bad, now: new Date("2026-12-02T05:00:00Z") });
    expect(r.sirene.ok).toBe(false); expect(r.sirene.error).toContain("INSEE_API_KEY"); expect(r.sirene.last_ok).toBe("2026-11-30T05:00:00.000Z");
  });

  it("remonte à 60 jours à la demande, et à 60 jours aussi à la toute première actualisation", async () => {
    const urls: string[] = [];
    const fetchImpl = (async (u: string) => { urls.push(decodeURIComponent(u)); return new Response("{}", { status: 404 }); }) as unknown as typeof fetch;
    await runSync({ store: new Mem(), sireneKey: "K", fetchImpl, now: new Date("2026-12-02T05:00:00Z") });
    expect(urls[0]).toContain("[2026-10-03 TO *]");
    const store = new Mem();
    store.settings.set(SETTING_SYNC, { at: "x", sirene: { ok: true, found: 0, added: 0, skipped: 0, last_ok: "2026-12-01T05:00:00.000Z" }, presse: { ok: false, found: 0, added: 0 } });
    await runSync({ store, sireneKey: "K", fetchImpl, now: new Date("2026-12-02T05:00:00Z"), backfillDays: 30 });
    expect(urls[1]).toContain("[2026-11-02 TO *]");
  });

  it("ne replace pas les ouvertures déjà connues et ne fait pas avancer la date si des adresses restent à placer", async () => {
    const store = new Mem();
    const noPos = (siret: string) => raw({ siret, adresseEtablissement: { ...raw().adresseEtablissement, coordonneeLambertAbscisseEtablissement: null, coordonneeLambertOrdonneeEtablissement: null } });
    store.rows.set("OLD", { source: "sirene", external_id: "OLD" } as OpeningCandidate);
    const page = { header: { total: 4, curseurSuivant: "*" }, etablissements: [noPos("OLD"), noPos("N1"), noPos("N2"), noPos("N3")] };
    const fetchImpl = (async () => new Response(JSON.stringify(page), { status: 200 })) as unknown as typeof fetch;
    const asked: string[] = [];
    const geocodeImpl = async (q: string) => { asked.push(q); return { lat: 49.44, lng: 1.1 }; };
    const r = await runSync({ store, sireneKey: "K", fetchImpl, now: new Date("2026-12-02T05:00:00Z"), geocodeImpl, geocodeCap: 2 });
    expect(asked).toHaveLength(2); // OLD est déjà connue : on ne dépense pas d'adresse dessus
    expect(r.sirene).toMatchObject({ ok: true, added: 2, skipped: 1 });
    expect(r.sirene.last_ok).toBeUndefined();
    const r2 = await runSync({ store, sireneKey: "K", fetchImpl, now: new Date("2026-12-02T06:00:00Z"), geocodeImpl, geocodeCap: 2 });
    expect(r2.sirene).toMatchObject({ added: 1, skipped: 0 });
    expect(r2.sirene.last_ok).toBe("2026-12-02T06:00:00.000Z");
  });

  it("compte ce qui est écarté : fiches illisibles, trop loin, activités exclues", async () => {
    const store = new Mem();
    const hidden = raw({ siret: "H", enseigne1Etablissement: "[ND]", uniteLegale: { denominationUniteLegale: "[ND]", nomUniteLegale: "[ND]" } });
    const far = raw({ siret: "F", adresseEtablissement: { ...raw().adresseEtablissement, coordonneeLambertAbscisseEtablissement: "652000", coordonneeLambertOrdonneeEtablissement: "6862000" } });
    const hold = raw({ siret: "X", periodesEtablissement: [{ activitePrincipaleEtablissement: "64.20Z" }] });
    const fetchImpl = (async () => new Response(JSON.stringify({ header: { total: 4, curseurSuivant: "*" }, etablissements: [raw(), hidden, far, hold] }), { status: 200 })) as unknown as typeof fetch;
    const r = await runSync({ store, sireneKey: "K", fetchImpl, now: new Date("2026-12-02T05:00:00Z"), geocodeImpl: async () => null });
    expect(r.sirene).toMatchObject({ found: 1, unusable: 1, outside: 1, excluded: 1, partial: false });
  });

  it("respecte les exclusions réglées par Jonas", async () => {
    const store = new Mem(); store.settings.set(SETTING_EXCLUDED, ["56"]);
    const fetchImpl = (async () => new Response(JSON.stringify({ header: { total: 1, curseurSuivant: "*" }, etablissements: [raw({ periodesEtablissement: [{ activitePrincipaleEtablissement: "56.10A" }] })] }), { status: 200 })) as unknown as typeof fetch;
    const r = await runSync({ store, sireneKey: "K", fetchImpl, now: new Date("2026-12-02T05:00:00Z") });
    expect(r.sirene.found).toBe(0);
  });
});
