import { describe, expect, it } from 'vitest';
import knowledge from '../../supabase/functions/analyze/knowledge.json';
import { DEFAULT_DOMINANTES } from '../utils/dominantes';
import { OFFLINE_DOCTRINE_SUGGESTIONS } from './offlineDoctrine';

describe('documentary suggestions from canonical knowledge', () => {
  it('resolves every context label and alias to the same suggestions', () => {
    for (const context of knowledge.contexts) {
      for (const alias of context.aliases) {
        expect(OFFLINE_DOCTRINE_SUGGESTIONS[alias]).toBe(OFFLINE_DOCTRINE_SUGGESTIONS[context.label]);
      }
    }
  });
  it('covers the selectable dominant contexts without a second manual mapping', () => {
    for (const dominant of DEFAULT_DOMINANTES) {
      expect(OFFLINE_DOCTRINE_SUGGESTIONS[dominant], dominant).toBeDefined();
    }
  });
  it('never suggests imported unreviewed or conditional maneuvers', () => {
    const labels = new Set(Object.values(OFFLINE_DOCTRINE_SUGGESTIONS).flatMap(entry => entry.idees_manoeuvre));
    for (const maneuver of knowledge.maneuvers) {
      if (maneuver.review_status !== 'source_checked' || maneuver.required_facts.length || maneuver.blocking_facts.length) {
        expect(labels.has(maneuver.label), maneuver.id).toBe(false);
      }
    }
    expect(labels.size).toBeGreaterThan(0);
  });
  it('keeps each suggested maneuver in its context and linked to an eligible objective', () => {
    for (const context of knowledge.contexts) {
      const entry = OFFLINE_DOCTRINE_SUGGESTIONS[context.label];
      for (const label of entry.idees_manoeuvre) {
        const maneuver = knowledge.maneuvers.find(candidate => candidate.label === label)!;
        expect(maneuver.contexts).toContain(context.id);
        expect(maneuver.objective_ids.some(id => knowledge.objectives.some(objective =>
          objective.id === id && objective.contexts.includes(context.id)
          && objective.review_status === 'source_checked' && entry.objectifs.includes(objective.label)
        ))).toBe(true);
      }
    }
  });
});
