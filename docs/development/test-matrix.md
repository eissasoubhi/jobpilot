# Matrice de couverture — JobPilot V1

Baseline statique du 26/12/2026 sur main 581e6602ccae787391fea7adb8bc51ec0a8ee72e. Ticket #680 (épic #13). Ne pas confondre fichier existant et preuve de passage. Aucune exécution locale ni mesure de couverture durant cet audit.

## Inventaire
- api/tests : 100 fichiers Unit, 41 Service, 28 Functional, 12 Fixtures, bootstrap. Functional inclut WebTestCase ; PostgreSQL CI réel isolé. Pas de répertoire Integration dédié dans la baseline. phpunit.xml.dist contient une suite globale JobPilot.
- web/tests : Vitest/Testing Library, Playwright E2E ; Storybook déjà présent.
- CI backend : jobpilot_test ; E2E : jobpilot_e2e. Aucun test ne doit muter la base réelle. Vérifier DATABASE_URL effectif AVANT tout bootstrap, migration, test ou nettoyage. Échouer fermé si ambigu.

## Matrice initiale
E = fichier repéré, couverture et passage à vérifier ; A = scénario à auditer/compléter ; — = non requis à ce niveau sauf besoin. Les références sont un point de départ, pas une liste exhaustive.

| Domaine | Unit/service | Intégration | Fonctionnel API/UI | E2E | Scénarios à compléter / preuves |
|---|---|---|---|---|---|
| Import et sync | E | A | E ConnectorApiTest | E job-search-async.spec | Concurrence import, idempotence, partiel/retry, quota et timeout |
| Catalogue canonique | E | A | E CanonicalJobCatalogTest | E canonical-jobs.spec | Contraintes uniques, transactions concurrentes, ambiguïtés |
| Matching/priorité | E | A | E SearchPreferenceGuardsTest | A | Hard/soft, alternatives, ordre canonique et changement profil |
| CV/préparation | E | A | E ApiWorkflowTest, ApplicationCvRepairTest | E jobpilot.spec | Langues, sélection, stockage, contenu non inventé |
| Envoi Gmail | E | A | E GmailIntegrationTest (configuration et garde-fous), ApiWorkflowTest | E gmail-test-delivery.spec | Simulation seulement, double tentative, succès externe + échec DB, destinataire, pièces jointes |
| Inbox/associations | E | A | E GmailInboxTimelineListenerTest | E gmail-inbox.spec | Classification, réponse, réouverture, message ambigu |
| Review Queue | E | A | E OfferAvailabilityApiTest ; tests UI review-queue | E offers-workspace-parity.spec | 30 jours, Undo, déjà postulé, reprise, refus hard filter sans rétrogradation |
| CRM/positionnement | E | A | E tests CRM frontend | E crm-directory.spec, crm-follow-ups.spec | Double positionnement, corrections, provenance |
| Extension | E | A | E ExtensionImportTest, ExtensionApplicationDocumentsTest | E autofill-ats-compatibility.spec | Auth locale, mauvaise offre, aucune soumission externe |
| Reporting/timeline | E | A | E ApplicationTimelineApiTest, SourceConversionReportApiTest | E application-reporting.spec, application-timeline.spec | Délais, faible échantillon, événements append-only |
| Pagination/perf | E | A | E PaginatedListingsApiTest | A | Ordre stable, 100/1k/10k offres synthétiques, latence et requêtes |
| Connecteurs/scraping | E | A | E CustomScraperSourceApiTest, ConnectorDeadLetterApiTest | A | Contrat fixtures, conformité, SSRF, contenu hostile |
| Backup/restore | — | E workflow backup-restore | A | — | Preuves staging, rollback et restauration isolée |
| UI accessibilité | E | A | E Storybook/Testing Library | E v1-responsive-audit.spec | axe, clavier, focus, contrastes, responsive et régression visuelle |

Les chemins Functional sont sous api/tests/Functional ; les specs E2E sous web/tests/e2e. Le prochain lot doit vérifier les méthodes réelles, fixtures, mocks et assertions avant de qualifier chaque cellule.

## Plan de suites
1. Garder la suite globale comme référence jusqu'à parité. Introduire suites nommées Unit (domaine), Service/Application (cas d'usage), Integration (KernelTestCase, DB réelle, stockage temporaire et adaptateurs), Functional (WebTestCase). Classer selon ce que le test exécute, pas son nom ; aucune perte de couverture ni duplication. Contrats connecteurs avec fixtures locales, MockHttpClient.
2. Frontend : conserver Vitest et Playwright, ajouter intégration/functional sur interactions multi-composants + API simulée selon besoin ; régression visuelle Storybook/Playwright et accessibilité axe. Éviter les suites artificiellement redondantes.
3. P0 : isolation DB, imports et envois concurrents, état incertain Gmail (ne jamais renvoyer automatiquement), auth/extension. P1 : scénarios ci-dessus et mesure. Test de régression pour chaque bug.
4. CI : suites séparément identifiables, JUnit, couverture baseline puis objectifs raisonnés sur risques (pas de seuil arbitraire), rapports Playwright/captures synthétiques en échec, rapport accessibilité et visuel si applicable. Ne jamais exposer de secrets/PII dans logs/artefacts. Pas d'appel réel Gmail/IA/job boards en CI ordinaire. Smoke live séparé uniquement si autorisé.
5. Avant merge : exact head, backend, frontend/build/Storybook, Docker Compose, Chromium E2E, images requises ; tests de concurrence reproductibles et preuve manuelle si requise. Aucune validation humaine remplacée par automatisation.

Stratégie de référence : [testing.md](testing.md). Statut des tâches : #680 ; chaque preuve doit pointer vers le test et le run exact.
