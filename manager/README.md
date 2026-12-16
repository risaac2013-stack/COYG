# Vestiaire : prototype de jeu de gestion de club

Jeu pour téléphone, pensé d'abord pour l'horizontale (le portrait reste jouable). React 18 + Tailwind, sans backend, habillé avec le design system The Gunners Fuse.
Sept championnats simulés avec les vrais clubs (compositions 2025-26). Les cinq grands championnats et une quarantaine
de clubs étrangers ont leurs vrais joueurs ; la Championship et la Ligue 2 gardent des joueurs générés.
La carrière est sauvegardée dans le `localStorage` (clé `vestiaire-carriere-v5`, format compacté ; les sauvegardes v4 ne sont pas reprises) après chaque action.

```
npm install
npm run build              # → dist/index.html, un seul fichier autonome (JS, CSS et polices inline)
node test/sim.mjs 3 Arsenal  # simule 3 saisons sans interface ; --keep empêche le limogeage
```

## Le monde

- **Simulés** : Premier League, Championship, Ligue 1, Ligue 2, LaLiga, Serie A, Bundesliga (`SIM_LEAGUES`).
  Le championnat du joueur passe par le moteur complet ; les autres par `runLite`, plus léger.
- **Réservoirs** (League One, National, Segunda, Serie B, 2. Bundesliga) : non simulés. Ils fournissent les promus
  (tirage pondéré par la réputation) et accueillent les relégués, dont les effectifs sont dispersés.
- Montées et descentes, avec barrages (tableau à 4 ou échelle à 3) là où ils existent.
- Si votre club tombe dans un réservoir, vous êtes limogé et recevez des offres.
- Clubs, couleurs, réputations et capacités sont dans `src/clubs.js`, faciles à éditer. Pas de logos : chaque club
  est un jeton rond à ses couleurs avec son sigle.

## Les joueurs réels

- Source : [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (licence CC0), arrêté
  début juillet 2026. Les transferts de l'été 2026 n'y sont donc pas.
- `tools/real_squads.py <dossier des CSV>` produit `src/real.json` : pour chaque club, jusqu'à 25 joueurs de
  l'effectif 2025/26 (nom, date de naissance, poste, nationalité, valeur, fin de contrat, pied).
- La note et le potentiel sont déduits de la valeur et de l'âge (`ratingFromValue` dans `src/gen.js`) : on inverse
  la formule de `value()`, si bien que la valeur affichée au départ est la valeur réelle. Les jeunes ont une marge
  de progression qui baisse avec l'âge ; les gardiens et défenseurs valent un peu moins à note égale.
- Les attributs détaillés restent tirés au sort autour de la note. Pas de photo ni de logo.
- Clubs étrangers (Portugal, Pays-Bas, Belgique, Turquie, Écosse, Brésil, Argentine, Arabie saoudite, Salzbourg,
  Olympiakos) : non simulés, ils servent de marché et achètent aussi. Leurs effectifs vieillissent et se complètent
  chaque été.

## Mercato et négociation

- Fenêtres datées : l'été jusqu'au 1er septembre, l'hiver du 1er janvier au 2 février.
- Marché : filtres par ligne, profil (abordables, 22-29 ans, pépites, libres), championnat, prix, note, et tri par
  intérêt (note + marge de progression − âge), note, potentiel, valeur ou âge. « Abordables » tient compte du budget
  et de la marge salariale.
- Le club vendeur a une demande affichée et un prix plancher caché. Vos recruteurs estiment une zone d'accord ;
  une jauge suit l'humeur du club et de l'agent. Une offre au-dessus du plancher fait couper la poire en deux,
  une offre très basse agace beaucoup, reculer agace encore plus. Une contre-offre n'est jamais sous votre offre.

## Le calendrier

Le temps avance jour par jour (`g.day`, jour 0 = un lundi de mi-juillet). Le bouton « Continuer » avance jusqu'au
prochain événement (match, réponse à une offre, message important), au plus deux semaines.

- Deux semaines de préparation, puis la saison démarre seule. Championnat le samedi, coupes et Ligue des champions le mercredi.
- **Coupes nationales** (FA Cup, Coupe de France, Copa del Rey, Coppa Italia, DFB-Pokal) : élimination directe,
  D1 et D2 du pays, tour préliminaire pour arriver à une puissance de deux, le plus petit reçoit, tirs au but en cas d'égalité.
- **Ligue des champions** : 18 clubs qualifiés par le classement de la saison précédente, six journées de phase de ligue,
  puis quarts, demies et finale. Primes de participation, de victoire et de tour.
- **Entre deux matchs** : chaque jour a sa séance (récup le lendemain d'un match, mise en place la veille, entraînement
  ou repos selon le programme). La fraîcheur remonte selon la séance et l'intensité ; un match en coûte beaucoup.
  La rotation compte. Le bouton « +1 j » avance d'un seul jour.
- **Séances du jour** : chaque jour d'entraînement peut suivre le thème de la semaine ou recevoir une séance
  (attaque, défense, schéma, coups de pied arrêtés, physique, repos). Attaque, défense et CPA donnent un petit bonus
  au match suivant ; la séance la plus répétée oriente la progression de la semaine.
- **Alchimie par schéma** : chaque système a ses automatismes (`tactic.famBy`). Les séances « Schéma » font monter
  celui que vous choisissez ; changer de système reprend son niveau au lieu de tout perdre, et un système voisin
  (même nombre de défenseurs) part avec une partie de l'acquis. Ceux qu'on ne travaille plus s'oublient lentement.
- **Négociations** : une offre part, la réponse arrive un à trois jours plus tard (le club, puis l'agent).
  Pendant ce temps, l'offre est en attente et les jours passent normalement.

## Interface

Six onglets (Accueil, Effectif, Tactique, Matchs, Mercato, Club). À l'horizontale, chaque onglet montre ses panneaux
côte à côte (`Panes`) et chaque panneau défile seul : pas de page qui défile. En portrait, les mêmes panneaux
passent en sous-onglets. Les fiches (joueur, négociation) s'ouvrent en tiroir à droite en paysage.

## Moments et sons

Les grands moments ouvrent une fenêtre plein écran, une à la fois, gardées dans `g.pops` (file de 6 au plus) :

- **Bienvenue** à la signature au club (et à chaque nouveau poste) : objectif, budget, premier match, joueur phare.
- **Officiel** à chaque arrivée (transfert ou prêt) et **Vendu** à chaque vente.
- **Trophée** quand l'utilisateur gagne le championnat, une coupe ou la LdC.
- **Coup de sifflet final** après chaque match : score, buteurs et la coupure de presse du lendemain
  (*Le Coup Franc*, journal fictif) avec titre, chapô, récit des buts, chiffres, citation de l'entraîneur et notes.

Six bruitages courts (sifflet, triple coup de sifflet final, clameur, déception, flashs, chant de tribune) ont été
générés avec ElevenLabs, compressés en mp3 mono et embarqués dans le fichier (`assets/sfx/`). Ils passent par
Web Audio, débloqué au premier toucher. En direct : sifflet au coup d'envoi et à la pause, clameur ou soupir à chaque
but, triple sifflet à la fin. Le son se coupe depuis l'icône haut-parleur (fenêtres, match en direct) ou dans
Club › Réglages ; le choix est gardé dans `localStorage`.

## Architecture des données

Un seul objet `g` (sérialisable en JSON) décrit toute la carrière :

| Clé | Contenu |
| --- | --- |
| `clubs[id]` | identité, `lg` (championnat), réputation, trésorerie, budget transferts `tBudget`, plafond salarial `wCap` (par semaine), sponsor, stade, installations, entraîneur et système IA |
| `players[id]` | 7 attributs, poste, âge, potentiel caché, personnalité, agent, contrat, état (fraîcheur, moral, forme, satisfaction, blessure, suspension), stats, `club` (propriétaire) et `at` (club où il joue), valeur comptable et amortissement |
| `leagues[lg]` | clubs, calendrier aller-retour, résultats, journées jouées (`played`) |
| `weeks`, `md`, `day` | nombre de journées de votre championnat, journée en cours, jour de la saison |
| `comps`, `sched`, `uclNext` | coupes et Ligue des champions (tours, tirages, résultats, éliminés), programmation des mercredis, qualifiés pour la saison suivante |
| `tactic` / `training` | système, onze, banc, consignes, rôles clés, assimilation, cohésion ; thème, intensité et jours de repos (`plan`) |
| `fin.cur` / `fin.hist` | grand livre de la saison et historique |
| `ffp`, `board` | fair-play financier (infractions, sanctions) ; confiance et objectif (`objLabel`, `objTarget`) |
| `inbox`, `offers`, `talks`, `news` | messages, offres reçues, négociations (`talks[pid].pending` : réponse attendue et sa date), actualité des autres clubs |
| `history`, `manager`, `summary`, `pendingMoves` | bilans, profil et palmarès, écran de fin de saison, mouvements à appliquer |

## Modules

- `src/clubs.js` : championnats (TV, barrages, limites FFP, liens montée/descente) et clubs réels.
- `src/data.js` : postes, formations, styles, rôles, personnalités, agents, réservoirs de noms par pays.
- `src/player.js` : note par poste, valeur, salaire de marché, potentiel, progression hebdomadaire.
- `src/engine.js` : moteur minute par minute (rapide et direct) et `runLite` pour les autres championnats.
- `src/gen.js` : création du monde, effectifs, académies, barème économique par réputation.
- `src/game.js` : saison, jours (`advanceDay`, séances, récupération), semaine, finances, mercato IA, direction, FFP, fin de saison, montées et descentes, limogeage.
- `src/comps.js` : dates, coupes nationales, Ligue des champions, calendrier de l'utilisateur, primes.
- `src/market.js` : négociation en deux temps (club puis agent) avec délai de réponse, clause, surenchère, échanges, prêts, prolongations.
- `src/press.js` : coupure de presse générée à partir des faits du match (modèles choisis selon la situation).
- `src/sfx.js` : bruitages (chargement, volume, coupure du son).
- `src/save.js` : sauvegarde compacte (`compact` / `hydrate`).
- `src/ui/*` : écrans. `kit.jsx` porte les composants du design system (jetons, étincelle, boutons pilule) et la mise en page (`Panel`, `Panes`, tiroir). `Moments.jsx` affiche les fenêtres de célébration et de résultat.

## Design

Bleu nuit `#131A3A`, tuile `#33437E`, crème `#F6F2E8`, jaune pâle `#F2E58F`, rouge `#D7202F`.
Anton pour les titres et les chiffres, Plus Jakarta Sans pour le texte (licence SIL OFL, embarquées dans `assets/fonts`).
