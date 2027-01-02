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

Consigner SHA exact, navigateur, dimensions, résultats des commandes, anomalies et éventuelles captures synthétiques anonymisées. Sur staging UTM isolé, vérifier aussi que les écrans métier restent inchangés et que les parcours historiques restent disponibles. Aucun accès VM ni déploiement sans autorisation. Ne déclarer D01 livré qu'après revue, CI complète, recette applicable et merge par le pilotage. La procédure seule ne vaut pas preuve d'exécution.

## Recette du 02/01/2027 — #684

Build statique Storybook 10.5.10, Chromium 140, dépendances locales réutilisées dans une copie isolée de la branche. La microcopy de l'offre prête a été corrigée pour inviter à la décision. Le scénario `play` vérifie également l'action unique, la cible de 44 px et l'absence de débordement du composant.

| Viewport (px) | Largeur du document (px) | Largeur du composant (px CSS) | Play | Violations axe |
|---:|---:|---:|---|---:|
| 320 | 320 | 288 | OK | 0 |
| 390 | 390 | 358 | OK | 0 |
| 768 | 768 | 672 | OK | 0 |
| 1440 | 1440 | 672 | OK | 0 |
| 1440, zoom CSS 200 % | 1440 | 672 | OK avant zoom | 0 |

Le zoom CSS reproduit le grossissement et le reflow dans la story. Tab et Maj+Tab atteignent le bouton avec un contour forêt de 3 px. Entrée et Espace sur l'action de démonstration n'ont généré aucune écriture ni requête externe. Le panneau Accessibility de Storybook indique 13 contrôles réussis, 0 violation, 0 contrôle indéterminé. Les 7 tests unitaires de contraste, le typecheck et ESLint ciblé sur la story sont réussis. Ces résultats portent sur la story et ne constituent pas une certification WCAG de tout le workspace.

Captures avec données fictives : [mobile 320 px et focus](brand-palette-evidence/mobile-320-focus.png), [grossissement 200 %](brand-palette-evidence/desktop-zoom-200.png), [panneau Storybook](brand-palette-evidence/storybook-accessibility.png).

Revue Product Design Expert et UX Writing : sélection et succès restent différenciés par leur libellé et leur traitement visuel, la décision principale est lisible à toutes les tailles testées. La recette staging et le merge relèvent du pilotage.
