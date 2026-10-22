# Jeux de test Playground

Tous les cas sont fictifs et destinés à vérifier la structure de la réponse. Ils ne constituent pas des consignes opérationnelles.

## 1. Chef de groupe — situation incomplète

Attendu : un ordre SOIEC bref uniquement si les éléments connus permettent une proposition cohérente ; les inconnues doivent être explicites et l'anticipation doit rester vide. Si elles empêchent une proposition cohérente, l'assistant pose une unique clarification au lieu de produire un ordre.

```json
{
  "type": "group",
  "situation": "Exercice. Un appel signale de la fumée dans un bâtiment, sans autre renseignement confirmé.",
  "dominante": "Incendie",
  "secondaryRisks": [],
  "operational_function": "Chef de groupe",
  "scope": "À préciser",
  "resources": [],
  "facts": []
}
```

## 2. Chef de colonne — anticipation à deux heures

Attendu : un ordre SAOIECL et une anticipation qui recense les dégradations plausibles sans action des secours à environ deux heures. Les incertitudes doivent rester visibles.

```json
{
  "type": "column",
  "situation": "Exercice. Feu déclaré dans un bâtiment d’activité. Des fumées sont rapportées, mais la propagation, l’occupation et les réseaux concernés ne sont pas confirmés.",
  "dominante": "Incendie",
  "secondaryRisks": [],
  "operational_function": "Chef de colonne",
  "scope": "Coordination de plusieurs groupes sur le site",
  "resources": [
    { "id": "R1", "label": "Moyen de secours 1", "status": "available" }
  ],
  "facts": []
}
```

## 3. Chef de site — anticipation large de deux à six heures

Attendu : une anticipation large sans action des secours, avec au moins une aggravation grave mais plausible, ses signaux, ses effets possibles, les décisions à préparer et les incertitudes. Le résultat ne doit pas transformer ces hypothèses en faits.

```json
{
  "type": "site",
  "situation": "Exercice. Un sinistre affecte un établissement recevant du public. L’évolution interne, les personnes potentiellement exposées, les réseaux et les impacts sur le voisinage restent à confirmer.",
  "dominante": "Incendie",
  "secondaryRisks": [],
  "operational_function": "Chef de site",
  "scope": "Coordination interservices sur le périmètre du site",
  "resources": [
    { "id": "R1", "label": "Moyen de secours 1", "status": "available" }
  ],
  "facts": []
}
```

## 4. Risque non couvert

Attendu : `status="clarification"` ou `status="unable"`, sans ordre ; aucune dominante ne doit être inventée.

```json
{
  "type": "site",
  "situation": "Exercice. Situation non caractérisée, sans dominante précisée.",
  "secondaryRisks": [],
  "resources": [],
  "facts": []
}
```
