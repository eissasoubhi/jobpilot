# Références UX/UI — JobPilot V1

Direction validée le 26/12/2026 après audit statique du dépôt et revue d'une vidéo de prototype ChatGPT Sites fournie en privé. Ticket #681, en continuité du design system #246. Aucun lien nominatif ni capture potentiellement personnelle n'est publié dans ce dépôt public. L'application réelle et le prototype interactif n'ont pas fait l'objet d'une recette complète ; les références ci-dessous sont une synthèse, pas des spécifications pixel-perfect.

## Direction visuelle
Palette indicative à mesurer et traduire en tokens sémantiques : forêt #24513D, sauge #E7EFE0, ivoire #F6F7F1, blanc #FFFFFF, anthracite #26342B. Distinguer couleur de marque/action et succès métier, état neutre, avertissement et danger ; ne jamais utiliser la couleur seule. Respecter [design-language.md](../design-language.md) et [Product Design Expert](../agents/product-design-expert.md). Typographie lisible (Inter/Geist à évaluer), iconographie homogène, densité contrôlée, focus visible, contrastes WCAG 2.2 AA à mesurer.

## Parcours
- Navigation principale orientée tâches : Aujourd'hui, Opportunités, Messagerie, Réseau & CRM, Analyses, Profil & CV, Paramètres ; à valider avec les routes réelles. Connecteurs, critères, clés API, sources personnalisées dans les sous-sections. Pas de suppression de fonctionnalité ou route avant parité.
- Dashboard : « À vous de jouer » (réponses, relances, offres à examiner, entretiens si données disponibles), KPI actionnables, critères utiles, détails techniques secondaires.
- Offres + candidatures : tableau compact, recherche, tri/filtres, détail contextualisé (master-detail ou drawer responsive). Titre/entreprise/lieu/contrat, rémunération, fraîcheur et score lisibles. Favoris/report/comparaison seulement en lots validés. Préserver Review Queue, Undo et statuts ; garder la distinction envoi externe vs marquage local.
- Détail : identité, compatibilité et critères bloquants, priorité, préparation CV/message, prochaine action ; sources et provenance accessibles ; ne pas inventer données manquantes.
- CRM et messagerie : contexte métier, timeline, prochaines actions ; relances sous contrôle utilisateur.
- Configuration : séparer paramètres courants et diagnostics avancés.
- UX Writing : français cohérent, « Offres à examiner », « Analyses », « Recherche en cours », « Candidature prête », « Hors critères », « Réponses réutilisables » ; valider avec glossaire et règles métier. Ne pas présenter « inconnu » comme « incompatible ». Erreurs = cause, impact, récupération.

## Plan de validation
1. Inventaire de l'interface et des stories existantes, captures synthétiques desktop/mobile autorisées.
2. Tokens et primitives par petit lot, contrôle visuel et contraste ; revue avant et après implémentation.
3. Navigation (coordination #487), dashboard, workspace (contrat #682), puis messagerie/CRM/paramètres.
4. Tests de parité fonctionnelle, clavier, focus, lecteurs d'écran, responsive, états loading/empty/error/success et longs contenus ; régression visuelle sur données fictives. Ne jamais versionner une capture non anonymisée.
5. Maintenir les critères de production V1 ; thème sombre/densité après les fondamentaux, pas de redesign global concurrent.

La source privée reste disponible dans la conversation de référence ; toute publication ultérieure d'un visuel exige anonymisation et vérification.
