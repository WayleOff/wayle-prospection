import { ExternalLink, FileText, Globe, Palette, Receipt, Save, UsersRound, type LucideIcon } from "lucide-react";
import { SITE_URL } from "@/lib/site";

/* Regroupe l'accès à la gestion de wayle.fr. Les outils du site (admin et gestion) sont protégés par Cloudflare Access :
   la première ouverture demande une connexion, ensuite l'accès est direct. Ils s'ouvrent dans un nouvel onglet. */
type Item = { label: string; hint: string; href: string };
type Group = { id: string; title: string; icon: LucideIcon; items: Item[] };

const ADMIN = `${SITE_URL}/admin`;
const GROUPS: Group[] = [
  {
    id: "contenu", title: "Contenu du site", icon: FileText, items: [
      { label: "Modifier le site", hint: "Éditer directement sur la page", href: `${ADMIN}#modifier` },
      { label: "Pages principales", hint: "Accueil, offres, réalisations", href: `${ADMIN}#principales` },
      { label: "Textes du site", hint: "Titres et paragraphes", href: `${ADMIN}#textes` },
      { label: "Blog", hint: "Articles", href: `${ADMIN}#blog` },
      { label: "Pages", hint: "Pages libres, légales", href: `${ADMIN}#pages` },
      { label: "Images", hint: "Photos et médias", href: `${ADMIN}#medias` },
      { label: "Menus", hint: "En-tête et pied de page", href: `${ADMIN}#menus` },
    ],
  },
  {
    id: "apparence", title: "Apparence", icon: Palette, items: [
      { label: "Thème", hint: "Couleurs, polices, boutons", href: `${ADMIN}#theme` },
      { label: "Apparence", hint: "Réglages d'affichage", href: `${ADMIN}#apparence` },
    ],
  },
  {
    id: "clients", title: "Espace client", icon: UsersRound, items: [
      { label: "Espaces clients", hint: "Codes d'accès, activité, messages", href: `${ADMIN}#clients` },
    ],
  },
  {
    id: "gestion", title: "Gestion commerciale", icon: Receipt, items: [
      { label: "Clients, projets, devis et factures", hint: "Tableau de bord de gestion", href: `${SITE_URL}/gestion.html` },
    ],
  },
  {
    id: "securite", title: "Sauvegarde", icon: Save, items: [
      { label: "Sauvegarde du site", hint: "Exporter ou restaurer", href: `${ADMIN}#sauvegarde` },
    ],
  },
];

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Site wayle.fr</h1>
          <p className="mt-1 text-sm text-muted">Toute la gestion du site au même endroit. Chaque lien s&apos;ouvre dans un nouvel onglet.</p>
        </div>
        <a href={SITE_URL} target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm hover:bg-subtle">
          <Globe size={15} aria-hidden /> Voir le site <ExternalLink size={13} aria-hidden />
        </a>
      </div>
      {GROUPS.map(({ id, title, icon: Icon, items }) => (
        <section key={id} className="rounded-2xl border border-border bg-surface p-5" aria-labelledby={`s-${id}`}>
          <h2 id={`s-${id}`} className="flex items-center gap-2 text-sm font-semibold"><Icon size={16} aria-hidden /> {title}</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {items.map((it) => (
              <li key={it.href}>
                <a href={it.href} target="_blank" rel="noopener" className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 hover:bg-subtle">
                  <span><span className="block text-sm font-medium">{it.label}</span><span className="block text-xs text-muted">{it.hint}</span></span>
                  <ExternalLink size={14} aria-hidden className="shrink-0 text-muted group-hover:text-fg" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-muted">Première ouverture : une page de connexion Cloudflare peut s&apos;afficher, utilise la même adresse e-mail que d&apos;habitude. Les anciens accès {SITE_URL.replace("https://", "")}/admin et /gestion.html restent disponibles en secours.</p>
    </div>
  );
}
