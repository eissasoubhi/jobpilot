# Plan d'amélioration JobPilot — V1

Décision produit validée le 2026-12-26. Ce document complète [roadmap.md](roadmap.md) et [roadmap-v1.md](roadmap-v1.md) ; il ne remplace ni les critères de sortie V1 ni les visions [V2](roadmap-v2.md) et [V3](roadmap-v3.md). Les issues et PR sont la source de vérité opérationnelle. Baseline auditée : main `581e6602ccae787391fea7adb8bc51ec0a8ee72e`. Audit statique, pas une recette utilisateur ni un benchmark.

## Objectifs
- Réduire le temps jusqu'à une candidature prête et le nombre de changements de contexte.
- Fiabiliser les données, décisions, envois et synchronisations ; aucune action externe silencieuse.
- Améliorer l'accessibilité, la lisibilité et la cohérence du produit.
- Mesurer la latence, les taux de réponse/entretien et la qualité des offres avec dénominateurs explicites.
- Stabiliser V1 avant tout élargissement V2/V3.

## Backlog et ordre des lots
| ID | Priorité | Sujet | Issue | Dépendance / preuve attendue |
|---|---|---|---|---|
| Q01 | P0 | Inventaire et suites de tests, isolation DB | #680 | Matrice vérifiée, suites nommées, CI sans perte de tests |
| Q02 | P0 | Envoi idempotent, concurrence et état incertain Gmail | #680, #13 | Reproduction contrôlée, réconciliation sans renvoi aveugle |
| Q03 | P0 | Auth locale/extension, SSRF, données IA non fiables | #680 | Audit et scénarios reproductibles, correctifs séparés |
| Q04 | P1 | Rapports JUnit/couverture, fonctionnels UI et contrats | #680 | Artefacts CI, tests fiables, aucun service réel |
| Q05 | P1 | Accessibilité, visuel et performance | #680, #681, #682 | Baselines et scénarios stables |
| D01 | P1 | Références, palette, tokens, Storybook | #681 (suite #246) | Revue design, contrastes et états |
| D02 | P1 | Navigation simplifiée, vocabulaire, icônes | #681, #487 | D01, parité routes et coordination sidebar IA |
| D03 | P1 | Dashboard opérationnel « À vous de jouer » | #681 | D01, actions reliées à données fiables |
| D04 | P1 | Offres/candidatures compactes, détail contextuel, Review Queue | #681, #682 | D01, contrat lecture, préservation Undo et règles métier |
| D05 | P1 | Responsive, densité, erreurs et UX writing | #681 | Revue par écran, clavier, lecteur d'écran, contrastes |
| B01 | P1 | Baseline lectures catalogue et contrat paginé | #682 | Mesures synthétiques, compatibilité consommateurs |
| B02 | P1 | Pagination SQL/projection et scores versionnés si justifiés | #682 | B01, ranking stable et invalidation ciblée |
| B03 | P1 | DTO/API OpenAPI et types, découpage ciblé | #13 | Petits lots, tests de contrats ; pas de big bang |
| B04 | P1 | Polling borné, annulation et reprise sync | #13, #14 | Préserver scope, retry partiel et diagnostics |
| B05 | P1 | Conformité et santé des sources | #14 | Revue de conformité autorisée avant collecte |
| B06 | P1 | Hardening/production et cohérence documentation | #13, #680 | Readiness ledger, preuves staging/rollback, docs Gmail et préparation |
| B07 | P1 | Observabilité IA locale, coût et cache | #487 | Sans contenu sensible, coordination D02 |
| D06 | P2 | Favoris, report, reprise de revue, filtres enregistrés | #681 | Décisions réversibles, validation besoin et périmètre |
| B08 | P2 | Gestion des données frontend (cache et invalidation) | #13, #682 | Comparer avec solution actuelle, migration ciblée |
| D07 | P2 | Densité et thème sombre | #681 | Après D01–D05 ; pas de régression contrastes |

Command palette enrichie, comparateur intelligent de missions, copilot contextuel, coach entretien, négociation et IA de relance restent des pistes V2. Mode En mission, veille carrière, networking et compétences restent des pistes V3. Ne pas les activer avant les critères de sortie précédents. Évaluer les idées de confiance des données, score/priorité explicables, préférence et fraîcheur dans le cadre du matching existant ; aucune probabilité de recrutement non calibrée.

## Coordination des trois lanes
- Qualité/sécurité #680 : commence par inventaire, suites et isolation. Possède infrastructure tests/CI. Toute correction métier est un lot coordonné avec son propriétaire.
- UX/UI/contenu #681 : commence par références et tokens/Storybook ; revue Product Design Expert avant et après code, UX Writing. Pas de modification shell/Offres concurrente avec #487/#682.
- Backend/produit #682 et épics #13/#14 : commence par baseline de lecture et contrat ; pas de changement UI avant accord sur le contrat. Pour sécurité envoi, coordonner #680 ; pour sources, ne jamais contourner conformité.
- Pilotage : possède les documents de suivi et la coordination ; au plus trois lanes d'implémentation à la fois, une PR par lot cohérent. Inspecter main, issues, PR, fichiers modifiés et CI avant toute mutation. Réutiliser ticket/PR existants, réserver un périmètre de fichiers dans le ticket, différer tout conflit de comportement. Merge autonome autorisé par le propriétaire le 27/12/2026 pour les PR ordinaires du périmètre validé : revue du diff, critères satisfaits, branche à jour avec main, CI verte sur le SHA exact, protections et preuves manuelles respectées. Le pilotage intègre séquentiellement puis vérifie la CI du commit intégré. Les décisions hors périmètre et validations manuelles indispensables restent humaines.

## Suivi et preuve
Backlog / Todo / In Progress / PR Open / CI / Review / Blocked / Done selon [cockpit](../development-cockpit.md). Chaque issue indique critères, dépendances, prochaine action et liens PR. Progression = critères vérifiés / critères applicables, jamais un pourcentage estimé ; les items bloqués restent visibles. Ne pas cocher sur la seule présence du code. Pour chaque lot, conserver SHA exact, résultats CI et preuves manuelles requises. Une PR draft n'est pas une livraison. Aucun ticket fermé sans preuve. README = présentation, PR = preuve d'un lot, pas une roadmap concurrente.

## État initial (2026-12-26)
Trois issues historiques ouvertes #13/#14/#487, aucune PR ouverte avant création de cette branche. Dernier smoke live consulté (08/12) échoue sur conformité Le Studio Tech ; ne pas réactiver sans revue valide. Backup Restore du 07/12 réussi ; ce n'est pas une preuve de staging/production. Les gates CI exactes de cette PR restent à vérifier. Le cockpit documenté mentionne un ancien nom de repo ; activation/synchronisation réelle non vérifiée.

Références : [matrice de tests](../development/test-matrix.md), [références design](design-references.md), [production readiness](v1-production-readiness.md).

## Livraison incrémentale et recette UTM (#688)

Chaque incrément V1 cohérent devient candidat à la livraison après merge autorisé, CI complète sur le SHA intégré et validation des images immuables. Réutiliser `deploy/` et les workflows existants. Isoler DEV, CI et staging UTM (bases, volumes, secrets). Préparer notes de version, SHA/digests, sauvegarde, migrations, smoke tests et rollback. Distinguer prêt à déployer, déployé en recette et stable validé. Aucun accès VM ou déploiement sans autorisation ; aucune production automatique. Le backend porte [#688](https://github.com/eissasoubhi/jobpilot/issues/688), qualité et UX contribuent à la recette. Poursuivre les lots indépendants.
