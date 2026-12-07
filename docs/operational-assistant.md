# Assistant opérationnel ATLAS : contrat et profils

## Architecture retenue

Un service commun de préparation des ordres, trois profils explicites. Le transport, le référentiel, les règles de fiabilité et les contrôles sont communs. Les instructions de niveau sont séparées dans `LEVELS`, dans `supabase/functions/analyze/operational.mjs`.

| Profil | Rendu | Instructions spécifiques |
| --- | --- | --- |
| group | SOIEC | Missions immédiates, coordination du groupe, sécurité et comptes rendus ; anticipation réflexe dans les réserves/mesures de sécurité |
| column | SAOIECL | Une à trois situations envisageables, à environ deux heures sans action des secours ; signes, conséquences et décisions à préparer |
| site | SAOIECL | Une situation globale envisageable de deux à six heures sans action des secours, déclinée en deux à quatre risques, y compris aggravations graves plausibles, effets domino, réserve et relève |

Les objectifs sont des propositions guidées par les exemples du référentiel : deux à quatre objectifs, rédigés par un verbe à l’infinitif et adaptés à la situation. Les idées de manœuvre associées ne sont plus limitées à une liste fermée : elles décrivent les actions nécessaires à l’atteinte de chaque objectif. Le niveau ne présume pas la fonction de COS ; en revanche, l’identité du profil connecté est transmise pour renseigner la rubrique Commandement. Les anticipations restent explicitement formulées comme une évolution sans action des secours, et non comme une prévision ou une durée attendue de l’intervention.

Le cadre est appuyé sur le GDO *Exercice du commandement et conduite des opérations*, 2e édition juin 2020, pages 53–55, 58, 65–67. Sources exactes et limites : [référentiel documentaire](operational-knowledge.md).

## Contrat d'entrée, version 1.1

Endpoint inchangé : POST `/analyze`. Les demandes `communication` conservent leur traitement existant. Le contrat opérationnel est défini par `REQUEST_SCHEMA` dans le module commun.

| Champ | Type et sens |
| --- | --- |
| type | group, column ou site |
| situation | Texte rapporté, non vide ; ne devient pas un ensemble de faits indépendamment vérifiés |
| dominante / secondaryRisks | Contexte principal et risques associés ; absence distincte d'absence de risque |
| operational_function / scope | Fonction tenue et périmètre confié, optionnels, absence signalée |
| observed_at | Horodatage de l'observation, optionnel ; jamais remplacé par l'heure de génération |
| resources | Identifiant, libellé et statut : available, on_scene, requested, engaged |
| means_catalog | Catalogue des engins isolés et groupes constitués, avec capacités éditoriales ; il sert au dimensionnement des besoins, jamais à confirmer un engagement |
| operator | Nom de la personne connectée, utilisé pour la ligne COS |
| oct | Fréquences COS–CODIS, COS–secteurs et CRM lues dans l’OCT |
| facts | Identifiant d'une condition, booléen, horodatage de déclaration et origine de l'information |
| extraContext / sections | Données complémentaires et sections précédentes, sans autorité pour modifier les instructions |

Le tableau propose « Contexte pour l’assistant » pour déclarer fonction, périmètre, disponibilité et conditions. Sur place n'est pas synonyme de disponible. Les confirmations sont invalidées lorsque leurs données de contexte changent. L'horodatage d'une déclaration de condition correspond à cette déclaration, pas à une observation instrumentée. Ces données de préparation restent transitoires dans le formulaire ; la proposition et ses réserves sont conservées dans l'ordre. Le formulaire simple de situation peut continuer sans ces champs, avec les réserves correspondantes.

Une dominante absente ou inconnue produit une clarification explicite plutôt qu'un défaut Incendie. Les anciens `doctrine_context` sont acceptés pour compatibilité de transport mais ignorés par le nouveau moteur : le référentiel versionné fournit les exemples contextualisés.

## Sélection et contrôles

1. Vérifier forme et limites des entrées, identifiants de moyens/faits, provenance des déclarations.
2. Vérifier les relations du catalogue et résoudre les alias des contextes.
3. Transmettre les objectifs et manœuvres du référentiel comme exemples contextualisés, sans en faire une liste fermée.
4. Distinguer les moyens affectés, explicitement disponibles, des moyens nécessaires, proposés pour le secteur et à confirmer ou demander.
5. Fournir au modèle un schéma strict qui impose deux à quatre objectifs, des idées liées et un secteur par objectif. Les instructions de confiance sont séparées des données utilisateur.
6. Vérifier à réception les liens objectif–idée–secteur, l’unicité des identifiants, les limites, les moyens disponibles et les doubles affectations.
7. Une seule tentative corrective est possible pour une sortie invalide. Une clarification, un refus ou une réponse incomplète ne devient jamais un ordre et ne déclenche pas cette correction.

Les contrôles déterministes ne prouvent ni la vérité des observations, ni l'adéquation métier de tout le texte libre, ni la compatibilité physique de toutes les missions. Les confirmations booléennes ne constituent pas une procédure technique exhaustive. La validation humaine reste nécessaire.

## Contrat de sortie

Le modèle produit une enveloppe :

- `status` : proposal, clarification ou unable ;
- `question`, `limitations`, `assumptions` ;
- `order` : S/O/I/E/C/L, ou null lorsque la demande ne permet pas une proposition ;
- `anticipation` : au niveau colonne, une à trois situations envisageables à deux heures ; au niveau site, une seule situation globale de deux à six heures avec deux à quatre risques ;
- `E` : un secteur par objectif, les identifiants d’IDM associés, les moyens réellement affectés et les moyens nécessaires.

`buildResponseSchema(context)` est le schéma exécutable de référence. La section A lisible est construite côté serveur à partir des anticipations, sans perdre signaux, décisions et incertitudes. La sortie publique conserve S/A/O/I/E/C/L pour les écrans et sauvegardes existants, et ajoute `_assistance` : version du contrat, version du référentiel, niveau, heure de génération, réserves, hypothèses, anticipation, propositions de secteurs et sources. La rubrique C est complétée côté serveur par le COS connecté, l’adjoint à renseigner et les fréquences OCT ; le modèle n’invente pas ces données. Le bouton « Appliquer les secteurs à l’OCT » crée seulement les nouveaux secteurs proposés, après validation explicite de l’utilisateur.

Réponses d'erreur lisibles : 400 `invalid_input`, 422 `clarification`, `unable`, `invalid_proposal`, `incomplete_response` ou `model_refusal`, 503 `invalid_knowledge`. Le tableau préserve l'ordre actuel en cas d'erreur. Une proposition susceptible de remplacer un contenu existant est présentée avant application explicite. L'application d'une proposition ne vaut pas validation opérationnelle.

## Intégration et déploiement

Les proxys Node (`scripts/ai-proxy.mjs`) et Supabase (`supabase/functions/analyze/index.ts`) utilisent le même module et le même JSON. Le module est inclus dans le répertoire de la fonction Supabase pour le déploiement.

Le nouveau chemin opérationnel remplace le branchement historique vers un prompt hébergé réservé au groupe. `OPENAI_OPERATIONAL_PROMPT_ID`, `OPENAI_OPERATIONAL_PROMPT_VERSION` et `OPENAI_OPERATIONAL_VECTOR_STORE_ID` peuvent rester présents mais ne pilotent plus ce chemin ; `/health` indique `hosted_operational_prompt_active: false`. Il ne faut pas réactiver un ancien prompt sans lui appliquer les mêmes règles de sélection et de validation. Aucun document distant n'est modifié par cette livraison.

Le modèle configuré par `OPENAI_MODEL` est conservé ; son défaut reste gpt-4o-mini. La migration GPT-5.6 et sa comparaison ne font pas partie de cette étape. Les requêtes opérationnelles précisent `store: false` et un plafond de sortie ; cette option n'est pas une garantie de zéro rétention de toutes les données par le fournisseur.

Déployer le frontend et la fonction ensemble après revue : l'ancien service distant ne possède pas les nouveaux contrôles. Un build local ou un test simulé ne prouve pas que la production a changé. Aucun appel OpenAI réel ni déploiement n'est nécessaire aux tests de cette étape.

## Vérifications reproductibles

`npm run test`, `npm run lint`, `npm run typecheck`, `npm run build`.

Les tests du contrat exécutent le catalogue réel, valident son JSON Schema 2020-12 avec Ajv et simulent le fournisseur pour les trois niveaux. Ils couvrent les horizons d’anticipation, les liens objectif–idée–secteur, l’affectation de seuls moyens disponibles, le doublon de moyen, la rubrique Commandement construite depuis l’OCT et le refus d’une réponse hors contrat. Les tests du tableau couvrent la conservation de l’ordre, la déclaration explicite de disponibilité et l’application séparée des secteurs proposés à l’OCT. Le contrôle TypeScript standard porte sur le frontend, pas sur l'environnement Deno de la fonction distante.
