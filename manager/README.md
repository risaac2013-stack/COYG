# Vestiaire : prototype de jeu de gestion de club

Jeu mobile-first (React 18 + Tailwind), jouable sans backend, habillé avec le design system The Gunners Fuse.
Sept championnats simulés avec les vrais clubs (compositions 2025-26) ; les joueurs sont générés.
La carrière est sauvegardée dans le `localStorage` (clé `vestiaire-carriere-v3`, format compacté) après chaque action.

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

## Architecture des données

Un seul objet `g` (sérialisable en JSON) décrit toute la carrière :

| Clé | Contenu |
| --- | --- |
| `clubs[id]` | identité, `lg` (championnat), réputation, trésorerie, budget transferts `tBudget`, plafond salarial `wCap` (par semaine), sponsor, stade, installations, entraîneur et système IA |
| `players[id]` | 7 attributs, poste, âge, potentiel caché, personnalité, agent, contrat, état (fraîcheur, moral, forme, satisfaction, blessure, suspension), stats, `club` (propriétaire) et `at` (club où il joue), valeur comptable et amortissement |
| `leagues[lg]` | clubs, calendrier aller-retour, résultats, journées jouées (`played`) |
| `weeks`, `md` | nombre de journées de votre championnat, journée en cours |
| `tactic` / `training` | système, onze, banc, consignes, rôles clés, assimilation, cohésion ; entraînement |
| `fin.cur` / `fin.hist` | grand livre de la saison et historique |
| `ffp`, `board` | fair-play financier (infractions, sanctions) ; confiance et objectif (`objLabel`, `objTarget`) |
| `inbox`, `offers`, `talks`, `news` | messages, offres reçues, négociations, actualité des autres clubs |
| `history`, `manager`, `summary`, `pendingMoves` | bilans, profil et palmarès, écran de fin de saison, mouvements à appliquer |

## Modules

- `src/clubs.js` : championnats (TV, barrages, limites FFP, liens montée/descente) et clubs réels.
- `src/data.js` : postes, formations, styles, rôles, personnalités, agents, réservoirs de noms par pays.
- `src/player.js` : note par poste, valeur, salaire de marché, potentiel, progression hebdomadaire.
- `src/engine.js` : moteur minute par minute (rapide et direct) et `runLite` pour les autres championnats.
- `src/gen.js` : création du monde, effectifs, académies, barème économique par réputation.
- `src/game.js` : saison, semaine, finances, mercato IA, direction, FFP, fin de saison, montées et descentes, limogeage.
- `src/market.js` : négociation en deux temps (club puis agent), clause, surenchère, échanges, prêts, prolongations.
- `src/save.js` : sauvegarde compacte (`compact` / `hydrate`).
- `src/ui/*` : écrans. `kit.jsx` porte les composants du design system (jetons, étincelle, mots en écho, boutons pilule).

## Design

Bleu nuit `#131A3A`, tuile `#33437E`, crème `#F6F2E8`, jaune pâle `#F2E58F`, rouge `#D7202F`.
Anton pour les titres et les chiffres, Plus Jakarta Sans pour le texte (licence SIL OFL, embarquées dans `assets/fonts`).
