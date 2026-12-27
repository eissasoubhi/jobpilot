# D01 — Recette palette V1 (#681)

Périmètre : story `Design System/Core contracts/Brand palette`, sans migration des écrans métier. Données fictives uniquement ; aucun connecteur, envoi ou compte réel. Aucun changement de schéma ni migration. Revenir au SHA précédent en cas de régression.

## Exécution sur checkout isolé du SHA candidat

```sh
cd web
npm ci
npm run test:unit -- tests/unit/brand-palette.test.ts
npm run typecheck
npm run lint
npm run build-storybook
npm run storybook
```

Ouvrir la story Palette V1 — référence sur localhost:6006. Ne pas exposer Storybook publiquement. Vérifier à 320, 768 et 1440 px : absence de débordement horizontal, texte lisible, une seule action dominante, état sélectionné distinct de candidature prête. Au clavier, Tab doit atteindre le bouton, avec contour visible ; vérifier le panneau accessibilité Storybook et le scénario play. Vérifier le zoom 200 %, les noms accessibles et l'ordre de lecture. L'action de démonstration ne doit produire aucun effet externe. Les contrôles automatisés de contraste ne remplacent pas la recette visuelle.

## Preuves attendues

Consigner SHA exact, navigateur, dimensions, résultats des commandes, anomalies et éventuelles captures synthétiques anonymisées. Sur staging UTM isolé, vérifier aussi que les écrans métier restent inchangés et que les parcours historiques restent disponibles. Aucun accès VM ni déploiement sans autorisation. Ne déclarer D01 livré qu'après revue, CI complète, recette applicable et merge par le pilotage. Ce document est une procédure, pas une preuve d'exécution.
