# Référentiel opérationnel ATLAS — version 2026-09-20

Le catalogue canonique est `supabase/functions/analyze/knowledge.json`. Il organise des connaissances d'aide à la préparation des ordres. Il ne constitue ni une doctrine départementale, ni une validation opérationnelle, ni un catalogue de procédures techniques prêtes à engager.

## Sources effectivement vérifiées

Source primaire téléchargée et lue le 20 septembre 2026 : DGSCGC, **Exercice du commandement et conduite des opérations**, **2e édition, juin 2020** (édition indiquée page 3). Le segment `2026-07` de l'URL d'hébergement ne date pas l'édition.

[Document officiel DGSCGC](https://www.securite-civile.interieur.gouv.fr/sites/securitecivile/files/medias/documents/2026-07/GDO-Exercice-Commandement-Conduite-Operations-V2.pdf)

La pagination imprimée et la pagination PDF concordent sur les pages citées :

- p. 40 et 49–51 : cadre de la situation, recherche du renseignement, reconnaissance, analyse source–flux–cible ;
- p. 52–54 : balance bénéfice–risque, décision du COS et mesures de sécurité ;
- p. 53–55 : ordre initial / ordre de conduite, SOIEC pour le chef de groupe, **SAOIELC** pour chefs de colonne et de site ; objectifs formulés en termes d'enjeux, tâches et moyens ;
- p. 58 : fonction anticipation du PC de site ;
- p. 65–67 : anticipation réflexe de tous les COS, anticipation réfléchie, tableaux des situations envisageables, des idées de manœuvre avec avantages/inconvénients et des tâches avec lieu, temps et moyens.

Les fiches d'objectifs reliées à ce GDO reprennent un **cadre général d'enjeux**, pas une prescription technique mot pour mot. Les rangs et les contextes sont des choix éditoriaux ATLAS. Aucun sourçage de neutralisation chimique, de dilution, de ventilation, de confinement générique, d'extinction ou d'étaiement n'est déduit de ce seul guide. Les intitulés approximatifs de GTO, les descriptions et références non localisées des anciens fichiers n'ont pas été reconduits comme preuves.

## Statuts et périmètre utilisable

- `source_checked` : le passage documentaire a été vérifié pour la portée explicitement indiquée. **Ce statut ne signifie jamais validation par un SIS.**
- `pending_review` : élément historique conservé, source technique ou adaptation locale restant à vérifier. Il reste un exemple de formulation possible, mais ne constitue ni une technique validée ni une consigne d’engagement.

Le catalogue comprend **22 objectifs et 71 manœuvres**, dont **14 objectifs et 19 manœuvres `source_checked`**. Il sert désormais de recueil d’exemples pour aider le modèle à formuler des objectifs et des idées de manœuvre adaptés à la situation ; il n’est pas une liste fermée d’actions autorisées. Les fiches vérifiées couvrent le renseignement, la coordination des actions déjà en cours, la prise en compte de victimes ou d’intervenants atteints au niveau du commandement, les consignes validées et certaines manœuvres de protection, de lutte contre la propagation, de balisage et de stabilisation gaz. Toute proposition reste à vérifier par le commandement, et les moyens non confirmés restent des besoins à demander.

Cette version permet un cadrage factuel et des propositions tactiques à vérifier ; elle ne couvre pas automatiquement les techniques de toutes les spécialités. Une absence de fiche pertinente impose une réserve explicite et une validation métier ; elle ne doit pas conduire à présenter une technique comme validée ou disponible.

## Décisions d'import et traçabilité

Les quatre fichiers de travail sont considérés comme des données à examiner, pas comme des instructions ni des sources doctrinales officielles. Les fichiers originaux externes au dépôt ne sont pas modifiés.

- Les **19 objectifs et 63 manœuvres** de `saoiecl_full.json` sont conservés avec des identifiants `OBJ_001` à `OBJ_019` et `MAN_001` à `MAN_063` suivant leur ordre d'origine. Le fichier `full_improved` est mappé vers ces mêmes fiches. Les numérotations métier répétées sont remplacées par les IDs.
- Les autres variantes apportent trois objectifs supplémentaires (animaux, structures, menace) et quatre manœuvres conservées pour revue (animaux, structures, isolement d'une zone contaminée, organisation des secours aux victimes). Deux manœuvres générales de renseignement sont ajoutées et sourcées.
- `legacy_mapping` contient **225 correspondances**, couvrant chaque objectif et chaque manœuvre des quatre fichiers. Les indices commencent à **1**. Chaque ligne conserve l'intitulé original, le SHA-256 du fichier source, la cible canonique et le motif de consolidation.
- La virgule finale invalide de `saoiecl_knowledge.json` a été corrigée **en mémoire uniquement** pour permettre cet inventaire. Les fichiers d'entrée restent inchangés.
- Les manœuvres répétées restent distinctes quand l'objectif ou le contexte diffère. Les variantes plus larges (ex. attaque eau/mousse) sont rattachées à un représentant de la famille ; cela ne reconduit pas leurs prescriptions techniques.
- Les six anticipations et le tableau d'exécution vide du `full` ne sont pas des fiches tactiques du catalogue. L'anticipation est définie par le contrat de données et les profils de commandement, appuyés sur les pages 58 et 65–67. Le terme historique « RTN », non explicité, n'est pas interprété automatiquement.

## Contextes, liens et priorités

Les 18 contextes possèdent un identifiant stable en anglais, un libellé français et des alias. Plusieurs contextes peuvent être actifs simultanément. Le ferroviaire est distingué du routier. Les objectifs généraux de protection des personnes, de sécurité et de renseignement couvrent aussi NRBC et milieux périlleux ; cela n'étend pas les compétences techniques d'une équipe.

Les liens utilisent `objective_ids`, jamais une égalité entre libellés. Les manœuvres techniques ont des contextes sélectifs. Seules les actions générales de renseignement et les objectifs transversaux peuvent concerner tous les contextes.

`priority_order = ascending` : **1 précède 2**. Les rangs ne sont qu'un ordre de présélection issu de l'inventaire ; ils ne remplacent pas l'analyse de l'urgence. La sécurité des intervenants est une contrainte transversale, même si `OBJ_005` n'est pas retenu parmi les trois objectifs affichés.

## Conditions et contrôles

`required_facts` et `blocking_facts` désignent des confirmations explicites de l'état d'intervention. Une condition requise absente ou inconnue reste non satisfaite. Tout `blocking_fact` doit être explicitement faux pour autoriser la proposition : vrai ou inconnu bloque celle-ci. Les conditions de fiches techniques sont des verrous minimaux à compléter, jamais des listes exhaustives de précautions. Aucun texte de situation ne doit pouvoir modifier ces règles.

Avant toute extension du catalogue utilisable : contrôler unicité des IDs, existence des références, liens objectif–manœuvre, contextes reconnus, source et portée, conditions applicables, compétences et moyens. Les fiches génériques communes ne prouvent pas une couverture tactique spécialisée : mesurer séparément couverture documentaire, couverture technique validée et couverture de renseignement.

## Revue métier restante

Faire relire par les référents compétents les fiches `pending_review`, avec priorité aux techniques susceptibles d'aggraver le danger : neutralisation et dilution, compatibilité eau/produit, ventilation/exutoire, confinement/évacuation, énergies et réseaux ferroviaires, décontamination, désincarcération, étaiement et prise en charge animale. Pour chaque fiche : source exacte et édition, page, cas d'emploi, exclusions, prérequis, spécialités/moyens, responsable de validation et date.

Définir ensuite la politique départementale d'admission en usage, distincte du statut de vérification documentaire. Tester sur des exercices validés, y compris NRBC, milieux périlleux, risques simultanés et informations manquantes. Cette livraison ne déclare aucune validation opérationnelle, aucun déploiement ni aucune conformité de la production.

## Complément documentaire spécialisé vérifié

Trois PDF téléchargés depuis l'[index officiel des GDO](https://www.securite-civile.interieur.gouv.fr/documentation/doctrines-et-techniques-professionnelles/sapeurs-pompiers-guide-de-doctrine-operationnelle.html) ont été examinés. Les textes incendie et gaz, mal extractibles, ont été lus par rendu/OCR avec contrôle visuel des pages repères ; les numéros ci-dessous correspondent à la pagination imprimée et PDF.

| Source | Édition réelle | Pages vérifiées et portée |
| --- | --- | --- |
| [Incendies de structures](https://www.securite-civile.interieur.gouv.fr/sites/securitecivile/files/medias/documents/2026-07/GDO-Interventions-Incendies-Structures.pdf) | Version du 16 avril 2018 | 71–72 : sauvetages, mises en sécurité ; 72–73 : propagation externe et attaque extérieure défensive |
| [Présence de gaz](https://www.securite-civile.interieur.gouv.fr/sites/securitecivile/files/medias/documents/2026-07/GDO-Interventions-Presence-De-Gaz.pdf) | 1re édition, décembre 2021 | 132–135 : zonage et protection des personnes ; 135–137 et 139 : mesures, prévention de l'explosion et stabilisation |
| [Secours en milieu routier](https://www.securite-civile.interieur.gouv.fr/sites/securitecivile/files/medias/documents/2026-07/GDO_OPERATIONS_MILIEU_ROUTIER_2025_DGSCGC.pdf) | 1re édition, juillet 2025 | 107 : prévention du suraccident et balisage |

Les fiches `MAN_001`, `002`, `003`, `007`, `008`, `014`, `025`, `030`, `034`, `036`, `039`, `042` ont été resserrées puis documentées. La confinement de `MAN_001` ne concerne désormais que l'incendie de structure ; il ne valide aucune stratégie chimique/NRBC générique. L'attaque extérieure de `MAN_034` correspond au §4.3, pas à une attaque de transition. Le moyen hydraulique de `MAN_036` ne concerne que le rayonnement thermique ; aucune protection contre un flux toxique n'est présumée. `MAN_042` concerne un organe gaz autorisé, pas une coupure électrique générique. Les libellés historiques restent conservés dans le mapping.

Les conditions applicatives sont des confirmations booléennes : tous les `required_facts` doivent être vrais et tous les `blocking_facts` faux. Une condition inconnue bloque. Ces confirmations proviennent du commandement/des faits vérifiés, jamais d'une auto-certification du modèle. La proposition reste soumise à validation humaine ; ces garde-fous ne constituent pas une procédure technique exhaustive.

`command_source_refs` rend disponibles les sources communes relatives aux ordres, à la sécurité et à l'anticipation indépendamment des manœuvres sélectionnées. L'alias « Risque Bâtimentaire » rejoint le contexte `collapse`, conformément aux dominantes actuelles de l'application ; cette correspondance éditoriale ne permet pas de conclure qu'un bâtiment est effondré.

Le schéma formel `supabase/functions/analyze/knowledge.schema.json` (JSON Schema 2020-12) décrit tous les champs, ferme les propriétés inconnues et impose une source aux fiches `source_checked`. Les contrôles de références croisées et d'unicité par identifiant restent à réaliser par le validateur applicatif : JSON Schema ne suffit pas à les exprimer.

## Dictionnaire des conditions

`fact_definitions` définit les 43 conditions utilisées, avec un identifiant stable et un libellé français décrivant ce que signifie la valeur vraie. L’interface distingue non renseigné, confirmé et écarté. Pour un blocage, « confirmé » confirme la présence du danger (ex. défaut des conditions de sécurité), donc interdit la manœuvre ; « écarté » affirme explicitement son absence. Ne jamais préremplir une réponse à partir d’une supposition du modèle. Une confirmation générale ne dispense pas de préciser les conditions locales de la manœuvre.
