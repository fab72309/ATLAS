import knowledge from '../../supabase/functions/analyze/knowledge.json';
import type { DominanteType } from '../utils/dominantes';

type OfflineDoctrineEntry = {
  objectifs: readonly string[];
  idees_manoeuvre: readonly string[];
};

export type OfflineDoctrineSuggestions = Partial<Record<DominanteType, OfflineDoctrineEntry>> & Record<string, OfflineDoctrineEntry>;

type SuggestionCandidate = {
  review_status: string;
  required_facts?: readonly string[];
  blocking_facts?: readonly string[];
};

// These are documentary suggestions, never confirmed operational decisions.
// Conditions cannot be verified from this text-only picker: exclude gated records.
const canSuggestWithoutFacts = (entry: SuggestionCandidate) => entry.review_status === 'source_checked'
  && (entry.required_facts?.length ?? 0) === 0
  && (entry.blocking_facts?.length ?? 0) === 0;

export const OFFLINE_DOCTRINE_SUGGESTIONS: OfflineDoctrineSuggestions = Object.fromEntries(
  knowledge.contexts.flatMap(context => {
    const objectives = knowledge.objectives
      .filter(objective => canSuggestWithoutFacts(objective) && objective.contexts.includes(context.id))
      .sort((a, b) => a.priority - b.priority);
    const objectiveIds = new Set(objectives.map(objective => objective.id));
    const entry: OfflineDoctrineEntry = {
      objectifs: objectives.map(objective => objective.label),
      idees_manoeuvre: knowledge.maneuvers
        .filter(maneuver => canSuggestWithoutFacts(maneuver)
          && maneuver.contexts.includes(context.id)
          && maneuver.objective_ids.some(id => objectiveIds.has(id)))
        .map(maneuver => maneuver.label)
    };
    return [...new Set([context.label, ...context.aliases])].map(label => [label, entry]);
  })
);
