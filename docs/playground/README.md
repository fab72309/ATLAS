# Kit de test OpenAI Playground — ATLAS

Ce dossier permet de tester les trois profils de l'assistant tactique dans le Chat Playground, sans modifier ATLAS ni publier de prompt.

## Fichiers à utiliser

1. Copier le contenu de `01-prompt-commun.md` dans le champ **System** ou **Developer** du Playground.
2. Ajouter, juste après, le contenu d'un seul profil :
   - `02-profil-chef-de-groupe.md` ;
   - `03-profil-chef-de-colonne.md` ;
   - `04-profil-chef-de-site.md`.
3. Joindre au premier message utilisateur le fichier de référence opérationnelle `../../supabase/functions/analyze/knowledge.json`.
4. Coller le schéma correspondant dans la configuration de sortie structurée :
   - chef de groupe ou chef de colonne : `05-schema-sortie-playground.json` ;
   - chef de site : `08-schema-sortie-site.json`.
   Les deux fichiers contiennent déjà un nom et le mode strict. Le schéma du chef de colonne fixe l’horizon à deux heures ; celui du chef de site fixe une seule situation globale à l’horizon de deux à six heures. Les minimums de contenu restent demandés par le prompt, afin qu’une clarification puisse conserver une liste vide.
5. Copier l'un des messages de `06-jeux-de-test.md` dans le champ utilisateur.

Les fichiers de prompt et de tests sont à copier-coller. Le test de base joint uniquement `knowledge.json`. Pour comparer l'apport des deux documents historiques de doctrine, joindre aussi `docs/01_doctrine_ordre_initial.txt` et `docs/02_doctrine_moyens.txt`, puis ajouter `07-supplement-doctrines-test.md` à la fin du prompt. Le schéma de sortie est à coller dans le réglage JSON Schema : il ne doit pas être joint comme document.

## Marche à suivre

1. Ouvrir le [Chat Playground](https://platform.openai.com/playground).
2. Créer une conversation en mode **Responses**.
3. Choisir le modèle à évaluer (par exemple `gpt-6.1-sol` si c’est le modèle retenu dans votre projet) et noter son nom avec chaque résultat. Le modèle réellement utilisé par ATLAS dépend toutefois de la configuration du proxy, pas de ce Playground.
4. Ne pas activer d'outil. Le test ne simule ni météo, ni hydrants, ni recherche Web.
5. Coller le prompt commun et le profil choisi dans les instructions système. Ne jamais mettre les trois profils ensemble.
6. Choisir **Structured Output** puis **JSON Schema**, puis coller le schéma correspondant au profil : `05-schema-sortie-playground.json` pour groupe/colonne, `08-schema-sortie-site.json` pour site. L’enveloppe contient déjà le nom et le mode strict.
7. Joindre `knowledge.json`, puis envoyer un seul jeu de test. Ouvrir une nouvelle conversation pour chaque cas afin de ne pas réutiliser un contexte précédent.
8. Vérifier que la réponse est un JSON conforme, contient deux à quatre objectifs, relie chaque idée à un objectif et crée un secteur par objectif. Les objectifs et idées de manœuvre peuvent s’inspirer du référentiel sans en reprendre obligatoirement les libellés. Comparer les résultats avec les critères placés sous chaque cas de test.

## Ce que ce test mesure

Le kit mesure la clarté du prompt, la distinction faits/hypothèses/inconnues, le niveau de détail de l'anticipation et la conformité de la forme JSON.

Il ne reproduit pas toutes les données qu’ATLAS construit avant l’appel au modèle : contextes normalisés, ressources déclarées disponibles, catalogue des moyens, identité de l’opérateur, OCT, ni la tentative corrective. Une réponse réussie dans le Playground ne constitue donc pas une validation opérationnelle ni une preuve que la production se comportera exactement de la même manière.

## Traçabilité

Le prompt de production est construit dans `supabase/functions/analyze/operational.mjs`. Les profils de ce kit reprennent les consignes actuellement associées aux niveaux d'emploi. Dans ATLAS, le serveur contrôle en plus la cohérence des identifiants, le lien idée–objectif, le secteur unique par objectif et l’affectation de seuls moyens déclarés disponibles. L’application complète ensuite `C` avec le COS connecté, l’adjoint et les fréquences OCT, puis laisse l’utilisateur appliquer séparément les secteurs proposés à l’OCT.
