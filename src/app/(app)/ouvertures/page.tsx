"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, ExternalLink, EyeOff, MapPin, RefreshCw, Settings2, Store, UserPlus } from "lucide-react";
import { Button, Empty, inputCls } from "@/components/ui";
import { useApp } from "@/components/app-provider";
import { useOpenings } from "@/components/openings-store";
import { OpeningsSqlNotice } from "@/components/sql-notice";
import { findDuplicates } from "@/lib/duplicates";
import { FAMILIES, familyOf } from "@/lib/openings/naf";
import { RADIUS_KM } from "@/lib/openings/geo";
import type { Opening, OpeningStatus } from "@/lib/openings/types";

type Tab = "new" | "all" | "added" | "ignored";
const TABS: { key: Tab; label: string }[] = [{ key: "new", label: "Nouvelles" }, { key: "all", label: "Toutes" }, { key: "added", label: "Ajoutées" }, { key: "ignored", label: "Ignorées" }];
const SOURCE_LABEL = { sirene: "Registre officiel", presse: "Presse locale" } as const;
const fmtDate = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : null);
/** Sirene enregistre parfois un commerce avec une date de début d'activité à venir : c'est une ouverture prévue, pas une création passée. */
const isUpcoming = (iso: string | null) => !!iso && iso.slice(0, 10) > new Date().toISOString().slice(0, 10);
const ago = (iso: string) => {
  const h = Math.round((Date.now() - Date.parse(iso)) / 3600000);
  return h < 1 ? "il y a moins d'une heure" : h < 24 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} j`;
};

export default function Page() {
  const { ref, prospects, create, archive, toast, mode } = useApp();
  const o = useOpenings();
  const [tab, setTab] = useState<Tab>("new");
  const [q, setQ] = useState("");
  const [family, setFamily] = useState("");
  const [source, setSource] = useState("");
  const [maxKm, setMaxKm] = useState("");
  const [showRules, setShowRules] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase("fr");
    return o.list.filter((x) => {
      if (tab === "new" ? x.status !== "new" : tab === "added" ? x.status !== "added" : tab === "ignored" ? x.status !== "ignored" : x.status === "ignored") return false;
      if (source && x.source !== source) return false;
      if (maxKm && (x.distance_km ?? 0) > Number(maxKm)) return false;
      if (family && familyOf(x.naf_code)?.id !== family) return false;
      return !needle || [x.name, x.activity, x.city, x.address].some((v) => (v ?? "").toLocaleLowerCase("fr").includes(needle));
    }).sort((a, b) => (b.opened_on ?? b.found_at).localeCompare(a.opened_on ?? a.found_at));
  }, [o.list, tab, q, family, source, maxKm]);

  const counts = useMemo(() => ({ new: o.list.filter((x) => x.status === "new").length, added: o.list.filter((x) => x.status === "added").length }), [o.list]);
  const firstStage = ref.stages.find((s) => s.kind === "open") ?? ref.stages[0];

  const addToProspects = async (x: Opening) => {
    setBusy(x.id);
    const p = await create({
      name: x.name, stage_id: firstStage.id, address: x.address, lat: x.lat, lng: x.lng, activity: x.activity,
      opened_on: x.opened_on, source: x.source === "sirene" ? "Ouvertures (registre Sirene)" : "Ouvertures (presse locale)",
      highlights: [x.summary, x.source_url].filter(Boolean).join("\n") || null,
    });
    if (p && await o.setStatus([x.id], "added", p.id)) {
      toast(`« ${p.name} » ajouté aux prospects`, { undo: async () => { await archive(p.id); await o.setStatus([x.id], "new", null); } });
    }
    setBusy(null);
  };
  const mark = async (ids: string[], status: OpeningStatus, msg?: string) => {
    const prev = new Map(o.list.filter((x) => ids.includes(x.id)).map((x) => [x.id, x.status]));
    if (await o.setStatus(ids, status) && msg) toast(msg, { undo: async () => { for (const [id, st] of prev) await o.setStatus([id], st); } });
  };
  const refresh = async (days?: number) => {
    const r = await o.refresh(days);
    toast(r.ok ? "Ouvertures actualisées" : r.message ?? "L'actualisation a échoué.", { kind: r.ok ? undefined : "error" });
  };

  const toggleFamily = (prefixes: string[], excluded: boolean) => {
    const rest = o.excluded.filter((p) => !prefixes.includes(p));
    void o.saveExcluded(excluded ? [...rest, ...prefixes] : rest);
  };
  const report = o.report;
  const problems = report ? ([["registre officiel", report.sirene], ["presse locale", report.presse]] as const).filter(([, r]) => r.error) : [];

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-xl font-semibold">Nouvelles ouvertures</h1>
          <p className="text-[13px] text-muted">Commerces et établissements créés à moins de {RADIUS_KM} km de Rouen · registre officiel Sirene et presse locale</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowRules((v) => !v)} aria-expanded={showRules}><Settings2 size={14} aria-hidden /> Activités suivies</Button>
          <Button variant="ghost" size="sm" disabled={o.syncing || !o.available || mode === "demo"} onClick={() => refresh(60)} title="Relit les deux derniers mois, pour rattraper ce qui aurait manqué">Rechercher sur 2 mois</Button>
          <Button variant="secondary" disabled={o.syncing || !o.available || mode === "demo"} onClick={() => refresh()}><RefreshCw size={15} aria-hidden className={o.syncing ? "animate-spin" : ""} /> {o.syncing ? "Actualisation…" : "Actualiser"}</Button>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">
        {mode === "demo" ? "Exemples fictifs : l'actualisation automatique fonctionne avec la vraie base."
          : report ? `Dernière actualisation ${ago(report.at)}. Mise à jour automatique chaque matin.` : "Aucune actualisation pour l'instant : lance-la avec le bouton, elle se fera ensuite chaque matin."}
      </p>

      {report && !report.sirene.disabled && report.sirene.ok ? (
        <p className="mt-0.5 text-xs text-muted">
          Registre officiel : {report.sirene.found} dans le rayon{report.sirene.outside ? `, ${report.sirene.outside} trop loin` : ""}{report.sirene.excluded ? `, ${report.sirene.excluded} dans les activités non suivies` : ""}{report.sirene.unusable ? `, ${report.sirene.unusable} fiches inutilisables (nom masqué par l'Insee ou établissement fermé)` : ""}
          {report.sirene.partial || report.sirene.skipped ? ". Lecture incomplète : la prochaine actualisation reprend où celle-ci s'est arrêtée." : "."}
        </p>
      ) : null}
      {!o.available ? <div className="mt-4"><OpeningsSqlNotice /></div> : null}
      {problems.map(([label, r]) => (
        <p key={label} role="status" className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[13px]">Source « {label} » : {r.error}</p>
      ))}

      {showRules ? (
        <section aria-label="Activités suivies" className="mt-4 rounded-xl border border-border bg-surface p-3">
          <p className="text-sm font-medium">Activités suivies</p>
          <p className="mt-0.5 text-xs text-muted">Tout est suivi, sauf ce que tu décoches. Le changement s&apos;applique à la prochaine actualisation (les ouvertures déjà trouvées restent).</p>
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {FAMILIES.map((f) => {
              const excluded = f.prefixes.every((p) => o.excluded.includes(p));
              return (
                <label key={f.id} className="flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-subtle">
                  <input type="checkbox" checked={!excluded} onChange={(e) => toggleFamily(f.prefixes, !e.target.checked)} className="size-4 accent-[var(--accent)]" />
                  {f.label}
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted">La presse locale n&apos;est pas concernée : elle ne remonte que des ouvertures citées par les journaux.</p>
        </section>
      ) : null}

      <div role="tablist" aria-label="Filtrer par état" className="mt-4 flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`h-8 rounded-lg px-3 text-[13px] font-medium ${tab === t.key ? "bg-accent text-accent-fg" : "border border-border bg-surface hover:bg-subtle"}`}>
            {t.label}{t.key === "new" && counts.new > 0 ? ` · ${counts.new}` : t.key === "added" && counts.added > 0 ? ` · ${counts.added}` : ""}
          </button>
        ))}
        {tab === "new" && counts.new > 0 ? <Button size="sm" variant="ghost" className="ml-auto" onClick={() => mark(rows.map((r) => r.id), "seen", `${rows.length} ouverture${rows.length > 1 ? "s" : ""} marquée${rows.length > 1 ? "s" : ""} comme vue${rows.length > 1 ? "s" : ""}`)}><Check size={14} aria-hidden /> Tout marquer comme vu</Button> : null}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un nom, une rue, une ville…" aria-label="Rechercher" className={`${inputCls} min-w-0 flex-1 sm:max-w-xs`} />
        <select aria-label="Type d'activité" value={family} onChange={(e) => setFamily(e.target.value)} className={`${inputCls} !w-auto max-w-52`}>
          <option value="">Toutes les activités</option>
          {FAMILIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        <select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value)} className={`${inputCls} !w-auto`}>
          <option value="">Toutes les sources</option><option value="sirene">Registre officiel</option><option value="presse">Presse locale</option>
        </select>
        <select aria-label="Distance" value={maxKm} onChange={(e) => setMaxKm(e.target.value)} className={`${inputCls} !w-auto`}>
          <option value="">Jusqu&apos;à {RADIUS_KM} km</option><option value="5">Moins de 5 km</option><option value="10">Moins de 10 km</option><option value="20">Moins de 20 km</option>
        </select>
      </div>

      {!o.ready ? <p className="mt-6 text-sm text-muted" role="status">Chargement…</p> : rows.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border">
          <Empty icon={<Store size={22} />} title={o.list.length === 0 ? "Aucune ouverture pour l'instant" : tab === "new" ? "Rien de nouveau" : "Aucun résultat"}
            text={o.list.length === 0 ? "Clique sur « Actualiser » pour lancer la première recherche. Elle repart ensuite toute seule chaque matin." : "Change les filtres, ou reviens plus tard : la recherche se refait chaque matin."} />
        </div>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {rows.map((x) => {
            const dup = x.status === "new" || x.status === "seen" ? findDuplicates(prospects, { name: x.name })[0] : undefined;
            const family = familyOf(x.naf_code);
            return (
              <li key={x.id} className="rounded-xl border border-border bg-surface p-3.5">
                <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-[15px] font-semibold">{x.name}</h2>
                      {x.status === "new" ? <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-fg">Nouveau</span> : null}
                      {x.source === "sirene" && isUpcoming(x.opened_on) ? <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">À venir</span> : null}
                      <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted">{SOURCE_LABEL[x.source]}</span>
                    </div>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {[x.activity ?? family?.label, fmtDate(x.opened_on) ? `${x.source === "sirene" ? (isUpcoming(x.opened_on) ? "ouverture prévue le" : "créé le") : "article du"} ${fmtDate(x.opened_on)}` : null].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mt-1 flex items-start gap-1.5 text-[13px]"><MapPin size={14} className="mt-0.5 shrink-0 text-muted" aria-hidden />
                      <span>{x.address ?? x.city ?? "Adresse inconnue"}{x.distance_km != null ? <span className="text-muted"> · {x.distance_km.toLocaleString("fr-FR")} km de Rouen</span> : null}</span></p>
                    {x.summary ? <p className="mt-1 text-[13px] text-muted">{x.summary}</p> : null}
                    {dup ? <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">Ressemble à une fiche existante : <Link className="underline" href={`/prospects?fiche=${dup.prospect.id}`}>{dup.prospect.name}</Link></p> : null}
                  </div>
                  <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:shrink-0 sm:justify-end">
                    {x.status === "added" && x.prospect_id ? <Link href={`/prospects?fiche=${x.prospect_id}`} className="inline-flex h-8 items-center rounded-lg border border-border px-2.5 text-[13px] font-medium hover:bg-subtle">Voir la fiche</Link> : null}
                    {x.status !== "added" ? <Button size="sm" variant="primary" disabled={busy === x.id} onClick={() => addToProspects(x)}><UserPlus size={14} aria-hidden /> Ajouter aux prospects</Button> : null}
                    {x.status === "new" ? <Button size="sm" variant="ghost" onClick={() => mark([x.id], "seen")} aria-label={`Marquer ${x.name} comme vu`}><Check size={14} aria-hidden /> Vu</Button> : null}
                    {x.status === "ignored" ? <Button size="sm" variant="ghost" onClick={() => mark([x.id], "seen")}>Rétablir</Button>
                      : x.status !== "added" ? <Button size="sm" variant="ghost" onClick={() => mark([x.id], "ignored", `« ${x.name} » ignoré`)} aria-label={`Ignorer ${x.name}`}><EyeOff size={14} aria-hidden /> Ignorer</Button> : null}
                    {x.source_url ? <a href={x.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[13px] text-muted hover:bg-subtle hover:text-fg" aria-label={`Ouvrir la source de ${x.name}`}><ExternalLink size={14} aria-hidden /> Source</a> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-xs text-muted">Données publiques du répertoire Sirene (Insee, licence ouverte) et titres d&apos;articles de presse locale. Vérifie toujours avant de contacter : une création au registre n&apos;est pas toujours une ouverture au public.</p>
    </div>
  );
}
