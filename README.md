# Wayle · Prospection

Outil de prospection de Wayle Production (vidéaste, Rouen), pensé comme un petit CRM : fiches prospects, pipeline, relances, messages générés avec Claude, offres, devis, factures importées, carte, calendrier et statistiques.
Interface en français, utilisable sur ordinateur et sur téléphone.

**État : toutes les étapes (a) à (g) sont faites.**
- (a) Connexion, fiches prospects, liste filtrable, ajout rapide avec détection de doublons, historique, barre de commande (Ctrl/Cmd + K).
- (b) « Aujourd'hui » (actions du jour, indicateurs, objectif du mois) et pipeline en colonnes (glisser-déposer, clavier, filtres).
- (c) Générateur de messages : modèles par canal, ton et catégorie, réécriture par Claude (3 variantes), « Copier et marquer comme envoyé » (historique, relance à J+3).
- (d) Séquences de relance : suites d'étapes configurables (ex. J0 message → J+3 relance → J+7 visite ou appel → J+14 dernier message), programmées automatiquement dans « Aujourd'hui », arrêtées dès que le prospect répond.
- (e) Import CSV et export Notion (correspondance des colonnes, aperçu, doublons, annulation) et score automatique de 0 à 100 avec critères réglables.
- (f) Offres (catalogue) et devis : numérotation D-AAAA-NNN, lignes ponctuelles ou mensuelles, PDF A4, états brouillon / envoyé / accepté / refusé.
- (f+) Acomptes sur les devis, logo sur le PDF, import des factures Shine.
- (g) Statistiques, carte (Leaflet), calendrier, colonnes du pipeline modifiables, exports CSV.

## Essayer tout de suite (sans compte)

```bash
npm install --legacy-peer-deps
NEXT_PUBLIC_DEMO=1 npm run dev     # http://localhost:3000
```

Le mode démonstration charge 15 prospects fictifs de Rouen et garde vos modifications dans le navigateur. Rien n'est envoyé nulle part.

## Séquences de relance

- **Créer** : Messages → onglet *Séquences* → « Ajouter la séquence de départ » (J0, J+3, J+7, J+14), puis modifier à volonté (jours, action, libellé, canal, modèle de message par étape).
- **Lancer** : depuis le générateur de message (« Après l'envoi » : relance simple dans 3 jours ou lancer une séquence) ou depuis la fiche (bloc *Séquence de relance*).
- **Suivre** : la prochaine étape apparaît dans « Aujourd'hui » (« séquence 2/4 ») avec un bouton *Écrire* qui ouvre le générateur avec le bon canal et le bon modèle. *Fait* ou l'envoi d'un message passe à l'étape suivante (annulable). *Pas de réponse* repousse la même étape de 3 jours.
- **Arrêt automatique** : le prospect passe à partir de « Répondu », une réponse est notée dans l'historique, ou « Ne pas contacter » est coché. Arrêt manuel possible depuis la fiche.
- Une étape n'est jamais programmée dans le passé (au plus tôt demain). Envoyer un message libre pendant une étape « visite ou appel » ne fait pas avancer la séquence.

## Importer des prospects

Prospects → **Importer**.
- **Fichier CSV** (séparateur `;`, `,` ou tabulation ; accents Excel lus) ou **export Notion** (dans Notion : ••• de la base → Exporter → Format CSV ; l'archive `.zip` se dépose telle quelle).
- Les colonnes sont reconnues d'après leurs titres (français ou anglais) : nom, catégorie, Instagram, téléphone, e-mail, site, adresse, contact, date d'ouverture, notes, activité Instagram, indépendant, étiquettes. Chacune se corrige avant l'import.
- Les valeurs illisibles (e-mail invalide, date incompréhensible…) sont laissées vides et listées. Une catégorie ou une étiquette inconnue n'est pas créée : elle est ignorée (catégorie par défaut au choix).
- **Doublons** : même Instagram, même téléphone ou nom proche, contre la base *et* entre lignes du fichier. Ils sont ignorés par défaut ; une case permet d'en importer un quand même.
- L'import est un lot : « Annuler » dans la notification (8 s, ou Ctrl/Cmd + Z) archive toutes les fiches du lot. Les fiches importées ont la source « Import CSV » ou « Import Notion ».
- Limites : 8 Mo, 5 000 lignes par fichier.
- **Colonnes reconnues** (en plus du nom, de la catégorie, de l'Instagram, du téléphone, de l'e-mail) : adresse, site web, **contact principal** (« Marie Dupont » est coupé en prénom + nom), **poste du contact**, **activité**, **coordonnées** (une cellule mêlant e-mail, téléphone, site ou position GPS est triée), LinkedIn, TikTok. Une catégorie inconnue n'est plus perdue : son texte va dans « Activité ».
- **Rien ne se perd en silence** : les colonnes qui contiennent des données mais ne sont pas importées sont signalées, avec un bouton « Les ajouter aux notes de la fiche » (chaque valeur est reprise avec le titre de sa colonne).


## Offres et devis

- **Offres** (Offres → onglet Offres) : le catalogue (nom, description, prix, mensuel ou non). L'offre de départ est le reel d'essai à 90 €.
- **Mon entreprise** (Paramètres) : nom, adresse, SIRET, téléphone, e-mail, mention de TVA, durée de validité, conditions de paiement, acompte proposé par défaut, et le **logo** (PNG, JPEG, WebP ou SVG, réduit et converti en PNG dans le navigateur, imprimé en haut à gauche). Tout est imprimé sur le PDF. L'adresse et le SIRET sont obligatoires sur un devis ; la mention de TVA par défaut est celle de la franchise en base (art. 293 B du CGI) : à faire valider par un comptable.
- **Créer un devis** : depuis la fiche d'un prospect (section Devis) ou depuis Offres → Devis → Nouveau devis. On ajoute des offres du catalogue ou des lignes libres (quantité, prix unitaire, case « facturé chaque mois » ; un prix négatif sert de remise), une date de validité et des remarques. Le numéro est attribué à l'enregistrement.
- **PDF** : généré dans le navigateur (rien n'est envoyé), bouton PDF sur la fiche et dans la liste des devis.
- **États** : un brouillon se modifie ; un devis envoyé, accepté ou refusé se duplique. Chaque changement d'état est noté dans l'historique du prospect et se défait avec « Annuler ». **Accepté** met à jour le montant de la fiche (prestations ponctuelles + un mois des lignes mensuelles), donc le « CA signé » d'Aujourd'hui une fois le prospect passé à « Gagné ».
- **Acompte** : chaque devis a un pourcentage d'acompte (30 % par défaut, réglable dans Paramètres et sur chaque devis, 0 = aucun). Il porte sur les prestations ponctuelles, pas sur l'abonnement mensuel. Le PDF affiche « Acompte à la commande » et « Solde à la livraison » et le rappelle dans les conditions. L'outil ne crée pas la facture d'acompte : elle se fait dans Shine.

## Factures (import depuis Shine)

L'outil ne fabrique pas de factures : il importe celles de Shine pour voir ce qui est encaissé et ce qui reste à encaisser.

- Dans Shine : **Rapports → Rapport de ventes → Exporter → .csv**. Dans l'outil : Offres → onglet **Factures** → Importer des factures. Même principe que l'import de prospects : correspondance des colonnes devinée d'après les titres (modifiable), aperçu, puis import. Il faut au minimum le numéro de facture et un montant (TTC, ou HT + TVA). Les en-têtes exacts de l'export Shine ne sont pas documentés : en cas de colonne mal reconnue, on la corrige dans la liste déroulante.
- **Doublons** : un numéro déjà importé est ignoré, on peut donc réimporter un rapport plus récent sans crainte. L'import s'annule avec « Annuler » juste après.
- **Rattachement** : le nom du client est comparé (sans accents ni forme juridique : SARL, SAS…) à celui des prospects ; un seul prospect identique, et la facture lui est rattachée. Sinon « Associer à un prospect » à la main. Les factures d'un prospect apparaissent sur sa fiche.
- **Paiement** : « Payée le … » vient de la colonne date de paiement (ou d'une colonne statut) ; un clic sur l'état bascule payée / à encaisser. Un montant négatif est classé « Avoir » et vient en déduction du total facturé.
- **Factures en PDF** : on peut aussi choisir directement les PDF exportés de Shine (plusieurs d'un coup). Le texte est lu **dans le navigateur** (pdf.js, rien n'est envoyé) : numéro, client, dates, HT / TVA / TTC, « payée le… » ; la franchise de TVA (« art. 293 B ») est reconnue. Chaque facture s'affiche en fiche corrigeable avec ses points à vérifier et le texte lu, puis passe par la même vérification (doublons, rattachement) avant l'import. La lecture est une estimation, faute d'avoir pu tester sur de vrais PDF Shine : un PDF scanné (image) n'a pas de texte et se saisit à la main.
- Limite : pour un .xlsx, Enregistrer sous → CSV dans Excel.

## Score des prospects

Chaque fiche a un score de 0 à 100, recalculé automatiquement à chaque modification de la fiche (survol de « Score » : détail critère par critère). Critères de départ, réglables dans Paramètres → Score des prospects (activer, poids ; le total est ramené à 100) : ouverture récente (N mois réglable), Instagram faible ou inactif, établissement indépendant, catégorie prioritaire, joignable directement. Enregistrer les critères recalcule toutes les fiches.

## Statistiques

Page **Statistiques**, avec un sélecteur de période (30 jours, 90 jours, 12 mois) pour les taux de réponse :
- **Chiffres clés** : prospects en cours, taux de conversion (gagnés ÷ gagnés + perdus), contacts de la période, devis envoyés en attente (et leur montant).
- **Où en sont les prospects** (fiches par étape), **activité par semaine** (messages, appels, visites sur 8 semaines).
- **Réponses par canal** et **par catégorie** : part des prospects contactés qui ont répondu (entre parenthèses, le nombre de prospects contactés ; le survol donne « x réponses sur y »). Une réponse compte si elle suit le premier contact. Sur peu de prospects, un pourcentage ne veut pas dire grand-chose : regarder le nombre entre parenthèses.
- **Délais** (médiane) : fiche créée → premier contact, premier contact → réponse.
- **Encaissé par mois** : factures payées importées de Shine, avoirs déduits (voir Factures).
- **D'où viennent les prospects** (champ Source) et **Pourquoi on perd** (motif de perte).
- Chaque graphique a sa version « Voir en tableau ».
- Les chiffres se calculent à partir de l'historique de l'année écoulée ; une action faite hors de l'outil n'y figure pas.

## Carte

Page **Carte** : une pastille par prospect, de la couleur de son étape ; un clic ouvre la fiche. Filtres par catégorie, par étape, ou « Action prévue cette semaine ». Fond de carte OpenStreetMap.
- Les fiches qui ont une adresse mais pas de position se placent avec **Localiser les adresses** : les adresses sont envoyées à la Base Adresse Nationale (service de géocodage de l'IGN, data.geopf.fr, public et gratuit, sans clé ; l'ancienne adresse api-adresse.data.gouv.fr a fermé fin janvier 2026). Un résultat peu sûr (score < 0,5) est laissé de côté. Une fiche sans adresse ne peut pas être placée.
- Les fiches importées ou créées plus tard sont à localiser de la même façon (le bouton réapparaît).

## Calendrier

Page **Calendrier** : vue mois (lundi en premier). Chaque jour affiche les relances prévues sur les fiches en cours et l'échéance des devis envoyés. Un clic sur un jour détaille ses éléments à droite : ouvrir la fiche, ou **Reporter au** une autre date (change la prochaine action de la fiche). Les relances en retard sont en rouge. Les prospects archivés, « ne pas contacter », gagnés ou perdus n'y figurent pas.

## Colonnes du pipeline

Paramètres → **Colonnes du pipeline** : ajouter, renommer, recolorer, réordonner (flèches), changer le type (En cours / Gagné / Perdu). Il faut toujours au moins une étape de chaque type, sans nom en double. Supprimer une étape demande où déplacer ses fiches. Deux chiffres de « Aujourd'hui » cherchent un mot dans le nom des étapes : « RDV » ou « tournage » (rendez-vous du mois) et « reel » (reels du mois) ; l'écran prévient si un renommage les fait disparaître. Les séquences s'arrêtent à partir de la 3e étape « En cours » (« Répondu » au départ) : déplacer les étapes change ce point d'arrêt.

## Exports CSV

Statistiques → **Exports CSV** : le **bilan des 7 derniers jours** (une ligne par action : date, prospect, type, canal, détail) et **tous les prospects** (une ligne par fiche, tous les champs). Fichiers CSV (séparateur « ; », accents lus par Excel), créés dans le navigateur. C'est le filet de sécurité conseillé : un export par semaine, à ranger dans un dossier. Il n'est pas automatique (l'outil ne tourne pas en tâche de fond).

## Nouvelles ouvertures de commerces (Rouen + 30 km)

Onglet **Ouvertures** : les établissements créés à moins de 30 km de Rouen, avec un bouton **Ajouter aux prospects** (la fiche reprend nom, adresse, position sur la carte, activité, date d'ouverture, source) et une pastille avec le nombre de nouveautés dans le menu. Deux sources :
- **Registre officiel Sirene (Insee)** : établissements actifs créés depuis la dernière actualisation en Seine-Maritime et dans l'Eure, puis filtrés à 30 km. L'API ouverte « Recherche d'entreprises » n'a pas de filtre par date de création : on utilise donc l'**API Sirene de l'Insee** (gratuite, clé à créer sur portail-api.insee.fr : compte, souscrire à l'API Sirene, créer une clé). La position vient des coordonnées Sirene, sinon de la Géoplateforme (IGN).
- **Presse et sites locaux** : flux Google Actualités sur « ouverture / ouvre ses portes / nouvelle enseigne » à Rouen et alentours ; Claude ne garde que les titres qui annoncent l'ouverture d'un établissement précis et nommé (rien n'est inventé : tout vient du titre ; la fiche renvoie vers l'article).

**Activités suivies** : tout est suivi sauf ce qui est décoché dans « Activités suivies » (par défaut : holdings et finance, SCI et immobilier, administrations et associations, agriculture). Ne concerne que le registre officiel.

**Mise à jour automatique** : `vercel.json` programme un appel chaque matin à 5 h UTC (6 h ou 7 h à Paris). Le bouton « Actualiser » fait la même chose à la demande. Réglages Vercel (Settings → Environment Variables, Production) :
| Variable | Rôle |
|---|---|
| `INSEE_API_KEY` | clé de l'API Sirene (sans elle, la source « registre officiel » est désactivée et la page l'indique) |
| `ANTHROPIC_API_KEY` | déjà utilisée ailleurs ; sert à lire les articles (sans elle, la source « presse » est désactivée) |
| `CRON_SECRET` | une longue valeur au hasard : Vercel l'envoie à la tâche du matin, qui refuse tout appel sans elle |
| `SUPABASE_SERVICE_ROLE_KEY` | clé « service_role » du projet Supabase (Settings → API), **secrète, jamais dans le navigateur** : sert uniquement à la tâche du matin, qui n'a pas de session |

Sans `CRON_SECRET` et `SUPABASE_SERVICE_ROLE_KEY`, seul le bouton « Actualiser » fonctionne. Migration SQL : `supabase/migrations/20261201000000_openings.sql` (la page affiche le SQL à coller tant qu'elle manque). La première actualisation remonte les 60 derniers jours ; les suivantes reprennent là où la précédente s'est arrêtée (si une lecture est incomplète, la date n'avance pas et la suivante recommence au même endroit). Le bouton « Rechercher sur 2 mois » relit les deux derniers mois à la demande ; les ouvertures déjà enregistrées ne sont jamais dupliquées.

Limites : une date de création au registre n'est pas toujours l'ouverture au public ; les entrepreneurs individuels qui ont demandé la diffusion partielle n'apparaissent pas (Sirene masque leur nom) ; les titres de presse ne donnent pas toujours l'adresse (la position est alors celle de la commune). Les données Sirene sont en licence ouverte ; le flux Google Actualités est destiné à un usage personnel : si l'usage de l'outil change, remplacer cette source par des flux directs des journaux.

## Menu clic droit

Sur la liste des prospects, le pipeline et « Aujourd'hui », un clic droit sur un prospect ouvre un menu d'actions rapides : ouvrir la fiche, écrire un message, appeler, ouvrir son Instagram, changer d'étape, de température, programmer une relance (demain, +3 j, +7 j, ou la retirer), « Ne pas contacter » et archiver. Sur écran tactile ou au clavier, le bouton « ⋯ » (colonne Actions, ou en haut à droite de chaque carte mobile) ouvre le même menu. Flèches haut/bas pour naviguer, Échap pour fermer. « Supprimer » = archiver : le prospect disparaît des listes et un bouton « Annuler » le restaure aussitôt.

## Analyse IA d'un prospect (description + SWOT vidéo)

Sur la fiche, section **Analyse IA** → « Générer » : Claude rédige (1) une description de l'activité et (2) un **SWOT de sa communication vidéo** (forces, faiblesses, opportunités, menaces) et liste ce qu'il faut **vérifier soi-même**. Il s'appuie sur la fiche (catégorie, activité, notes, Instagram, activité Instagram observée…) et, si un site web est renseigné, sur le texte de sa page d'accueil, lu côté serveur (sites publics uniquement : adresses locales/privées refusées, 400 Ko max). Claude **ne voit ni Instagram, ni TikTok, ni Google** : l'analyse est une base de travail à relire, jamais une vérité. Le résultat est enregistré sur la fiche (« Régénérer » pour le refaire). Nécessite `ANTHROPIC_API_KEY` (comme les messages).

**Mise à jour de la base (une fois)** : les champs « Poste du contact », « Activité » et l'analyse IA demandent les colonnes de `supabase/migrations/20261130000000_prospect_ai.sql`. Sans elles, l'appli fonctionne mais ces champs ne sont pas enregistrés ; un encart avec le SQL à copier s'affiche (fiche et import). Supabase → SQL Editor → coller → Run.

## Sélection multiple, archives et suppression définitive

- **Cases à cocher** dans la liste des prospects (Maj + clic pour une plage, case d'en-tête pour la page, « Tout sélectionner » pour tous les résultats). La sélection ne porte que sur les fiches visibles avec les filtres en cours. Actions groupées : **Archiver** (annulable) ou **Supprimer définitivement** (confirmation, irréversible : historique, messages, devis et parcours de la fiche partent avec elle ; les factures importées restent, détachées).
- **Archivés** (bouton à côté du titre) : liste des fiches archivées, à **restaurer** ou à supprimer définitivement. Le clic droit propose aussi « Supprimer définitivement… ».
- **Pages** : 25 / 50 / 100 fiches par page ou « Tous » (choix mémorisé), pour que la liste ne s'allonge pas.
- Les messages (archivage, annulation…) apparaissent et disparaissent en fondu.

## Raccourcis

| Touche | Action |
|---|---|
| `Ctrl/Cmd + K` | Barre de commande : chercher un prospect, aller à une page |
| `N` | Nouveau prospect |
| `/` | Aller à la recherche |
| `R` | Planifier une relance (fiche ouverte) |
| `M` | Générer un message (fiche ouverte) |
| `Ctrl/Cmd + Z` | Annuler la dernière action annulable |
| `Échap` | Fermer la fiche ou la fenêtre |

## Mise en service (vraies données)

1. **Supabase** — créer un projet (région UE), puis exécuter dans l'éditeur SQL, dans cet ordre : `supabase/migrations/20261126000000_schema.sql`, `supabase/migrations/20261127000000_sequences.sql` (séquences), `supabase/migrations/20261128000000_quotes.sql` (devis) et `supabase/migrations/20261129000000_invoices_deposits.sql` (acomptes et factures) — ces trois dernières sont à exécuter aussi sur un projet existant —, puis `supabase/seed.sql` si vous voulez les 15 prospects fictifs (à supprimer ensuite, ils portent l'étiquette « démo »).
2. **Invitations** — dans l'éditeur SQL, *avant* d'inviter quiconque :
   `insert into team_invites (email) values ('vous@exemple.fr');` (en minuscules). Seules les adresses listées obtiennent un profil ; le prénom affiché est tiré de l'adresse et modifiable dans la table `profiles`.
   Puis, pour chaque personne, créer son compte dans Authentication → Users → *Add user* → *Create new user* (cocher *Auto Confirm User*, mot de passe aléatoire jamais utilisé). Le lien de connexion ne crée jamais de compte : sans cette étape, l'adresse est refusée (« n'est pas invitée »).
3. **Authentification** (Authentication → Providers → Email) : désactiver les inscriptions libres (« Allow new users to sign up »), laisser « Confirm email » actif. Dans *URL Configuration*, mettre l'adresse du site en *Site URL* et `https://votre-site/auth/callback` en *Redirect URLs*.
4. **Modèles d'e-mail** (Authentication → Email Templates), pour « Magic Link » et « Invite user » : remplacer le lien par
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=magiclink` (et `type=invite` pour l'invitation).
5. **Vercel** — importer le dépôt GitHub, ajouter `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API), déployer.
6. **Claude (facultatif, pour « Réécrire avec Claude »)** : sans clé, « Brief pour Claude » copie la fiche et les consignes à coller dans l’application Claude (abonnement), puis « Coller la réponse de Claude » récupère les variantes. Avec clé : créer une clé sur console.anthropic.com (API Keys), puis dans Vercel : Settings → Environment Variables → `ANTHROPIC_API_KEY` (cocher Production), et redéployer. La clé n'est jamais envoyée au navigateur : seul le serveur l'utilise, pour les comptes connectés. Sans clé, les modèles restent utilisables. `ANTHROPIC_MODEL` permet de changer de modèle (par défaut `claude-sonnet-5-5`). Chaque réécriture coûte quelques centimes au plus ; fixer une limite de dépense dans la console Anthropic.
7. **Sauvegarde** — le plan gratuit de Supabase met le projet en pause après une semaine sans activité et n'inclut pas de sauvegardes téléchargeables : l'export CSV hebdomadaire (Statistiques → Exports CSV) sert de filet de sécurité : le faire une fois par semaine.

Les clés secrètes (service role, clé Anthropic) ne doivent jamais être dans le dépôt, ni dans une variable commençant par `NEXT_PUBLIC_`.

## Sécurité des données

- Chaque table est protégée par des règles *Row Level Security* : seuls les membres de l'équipe (`is_member()`) lisent et écrivent.
- Les e-mails d’invitation sont dans `team_invites`, illisible depuis le navigateur.
- Données de prospection B2B : informer la personne contactée et lui permettre de s'opposer facilement (case « Ne pas contacter » sur la fiche) ; ne pas conserver au-delà de 3 ans après le dernier contact.

## Développement

```bash
npm run dev         # serveur de développement
npm test            # tests de la logique (normalisation, doublons, saisie rapide, cohérence démo/SQL)
npm run typecheck   # TypeScript
npm run lint
npm run test:sql    # tests du schéma sur un Postgres local (nécessite PostgreSQL 16 installé)
```

Structure : `src/lib` (logique pure et accès aux données, `repo/` = Supabase ou démo ; `insights.ts` statistiques, `calendar.ts`, `export.ts`, `geocode.ts`, `stages.ts`), `src/components` (coque, fiche, ajout rapide, barre de commande, graphiques, carte), `src/app` (pages), `supabase/` (schéma, données de départ, tests SQL).

Pile : Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase (Postgres, authentification par lien magique, RLS), Leaflet (carte), pdf-lib (devis), Lucide.

## Ce qui n'a pas pu être testé ici

L'accès à Supabase (lecture/écriture, connexion par lien magique) n'a été que vérifié par le compilateur : le serveur Supabase ne peut pas tourner dans l'environnement de développement. Le schéma SQL, lui, est testé sur un vrai Postgres (droits, doublons, invitations, devis, factures). La première connexion réelle se fera donc avec votre projet Supabase.

De même, les appels à des services extérieurs n'ont pas pu être essayés pour de vrai : les tuiles OpenStreetMap de la carte, la Base Adresse Nationale (testée avec une réponse simulée), et l'export CSV réel de Shine (titres de colonnes inconnus d'avance : la correspondance se vérifie à l'écran).
