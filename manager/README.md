# Vestiaire : prototype de jeu de gestion de club

Jeu mobile-first (React 18 + Tailwind), jouable sans backend. Clubs, joueurs et compétitions sont fictifs.
La carrière est sauvegardée dans le `localStorage` (clé `vestiaire-carriere-v1`) après chaque action.

```
npm install
npm run build   # → dist/index.html, un seul fichier autonome (JS + CSS inline)
npm test        # simule 4 saisons sans interface et affiche les contrôles de cohérence
```

## Architecture des données

Un seul objet `g` (sérialisable en JSON) décrit toute la carrière :

| Clé | Contenu |
| --- | --- |
| `clubs[id]` | identité, réputation, division, trésorerie, budget transferts `tBudget`, plafond salarial `wCap` (par semaine), sponsor, stade, installations `fac.train` / `fac.youth`, entraîneur et système IA |
| `players[id]` | 7 attributs (vit, tec, pas, tir, def, phy, gar), poste, âge, potentiel caché, personnalité, type d'agent, contrat (`wage`, `until`, `clause`, `role` promis), état (fraîcheur, moral, forme, satisfaction, blessure, suspension), stats, `club` (propriétaire) et `at` (club où il joue : différent en cas de prêt), valeur comptable `book` et amortissement `amort` |
| `divs[]` | 3 divisions de 12 clubs : calendrier aller-retour (22 journées) et résultats |
| `tactic` / `training` | système, onze, banc, consignes, rôles clés, assimilation, cohésion ; thème et intensité d'entraînement |
| `fin.cur` / `fin.hist` | grand livre de la saison (revenus, salaires, amortissements, primes, infrastructures) et historique |
| `ffp` | infractions, interdiction de recrutement, points de pénalité, vente forcée |
| `board` | confiance (0–100), objectif de la saison |
| `inbox`, `offers`, `talks`, `news` | messages, offres reçues, négociations en cours, actualité des autres clubs |
| `history`, `manager`, `summary` | bilans de saison, profil et palmarès, écran de fin de saison |

## Modules

- `src/data.js` : divisions, économie, postes, formations, styles, rôles, personnalités, agents.
- `src/player.js` : note par poste, familiarité, valeur, salaire de marché, potentiel estimé, progression hebdomadaire (âge, potentiel, temps de jeu, installations, entraînement), explosions de jeunes.
- `src/engine.js` : moteur minute par minute commun aux modes rapide et direct (possession, occasions, xG, finition contre gardien, fatigue, cartons, blessures, penaltys, changements, causerie, forme du jour aléatoire).
- `src/game.js` : saison, semaine (récupération, progression, satisfaction, finances, mercato IA, offres, événements), board, FFP, plafond salarial, fin de saison, montées et descentes, vieillissement, retraites, académie, limogeage, mode démo.
- `src/market.js` : négociation en deux temps (club vendeur puis agent), clause libératoire, surenchère d'un club rival, échange de joueurs, prêts, prolongations.
- `src/ui/*` : écrans (Accueil, Effectif + fiche joueur, Tactique + entraînement, Match rapide et direct, Transferts + négociation, Club : finances, FFP, formation, installations, board, réglages ; fin de saison, limogeage).

## Écrans

Accueil (prochain match, classement, moral, board, messages, mode démo) · Effectif (équipe, académie, prêtés, fiche joueur) · Tactique (terrain, consignes, rôles, entraînement) · Match (observateur, rapide, direct, compte rendu, calendrier) · Transferts (marché, négociations, ventes et offres) · Club (finances, FFP, formation, installations, board, réglages).
