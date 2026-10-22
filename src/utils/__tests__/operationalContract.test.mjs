// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import Ajv2020 from 'ajv/dist/2020.js';
import {
  LEVELS, prepareContext, validateKnowledge, validateProposal,
  buildMessages, buildResponseSchema, generateOperational, toLegacyOrder,
} from '../../../supabase/functions/analyze/operational.mjs';

const knowledge = JSON.parse(readFileSync(new URL('../../../supabase/functions/analyze/knowledge.json', import.meta.url), 'utf8'));
const request = (overrides = {}) => ({ type: 'group', situation: 'Exercice : reconnaissance en cours, informations à compléter.', dominante: 'Incendie', ...overrides });

function proposal(context) {
  const objectives = context.objectives.slice(0, 2);
  const O = objectives.map((entry, index) => ({ id: `O${index + 1}`, content: entry.label, example_refs: [entry.id] }));
  const I = O.map((objective, index) => ({ id: `I${index + 1}`, objective_id: objective.id, content: `Décliner l’action nécessaire pour ${objective.content.toLowerCase()}.`, example_refs: [] }));
  const E = O.map((objective, index) => ({ sector_id: `SECTEUR_${index + 1}`, name: `Secteur ${index + 1}`, objective_id: objective.id, maneuver_ids: [`I${index + 1}`], assigned_resource_ids: index === 0 && context.resources.some((entry) => entry.id === 'R1' && entry.status === 'available') ? ['R1'] : [], required_means: [], details: 'Organisation à confirmer par le commandement.' }));
  const anticipation = context.payload.type === 'group' ? [] : context.payload.type === 'site'
    ? [{ id: 'SITUATION_1', horizon: 'De 2 à 6 h sans action des secours', situation: 'Aggravation globale possible.', risks: [
      { title: 'Propagation', evolution: 'Extension possible du sinistre.', signals: ['Évolution des observations'], consequences: ['Enjeux supplémentaires possibles'], decisions: ['Préparer la réévaluation'], resources: [], uncertainties: ['Dynamique inconnue'] },
      { title: 'Soutien', evolution: 'Besoins de soutien possibles.', signals: ['Durée qui se prolonge'], consequences: ['Contraintes sur le dispositif'], decisions: ['Préparer réserve et relève'], resources: [], uncertainties: ['Moyens à confirmer'] },
    ], source_refs: [] }]
    : [{ id: 'SCENARIO_1', horizon: 'Environ 2 h sans action des secours', scenario: 'Extension possible, à confirmer.', signals: ['Évolution des observations'], consequences: ['Réévaluer le périmètre'], decisions: ['Préparer un point de situation'], resources: [], uncertainties: ['Dynamique inconnue'], source_refs: [] }];
  return { status: 'proposal', question: '', limitations: [], assumptions: [], anticipation, order: { S: context.payload.situation, O, I, E, L: [], C: 'Coordination à confirmer.' } };
}

const response = (value) => ({ status: 'completed', model: 'mock-model', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] }] });

describe('catalogue opérationnel', () => {
  it('conforms to its complete JSON Schema 2020-12', () => {
    const schema = JSON.parse(readFileSync(new URL('../../../supabase/functions/analyze/knowledge.schema.json', import.meta.url), 'utf8'));
    const validator = new Ajv2020({ allErrors: true, strictTypes: false });
    validator.addFormat('uri', value => { try { return new URL(value).protocol === 'https:'; } catch { return false; } });
    validator.addFormat('date', value => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toISOString().slice(0, 10) === value);
    const validate = validator.compile(schema);
    expect(validate(knowledge), JSON.stringify(validate.errors)).toBe(true);
  });
  it('has valid identifiers, priorities, contexts, links and sources', () => expect(validateKnowledge(knowledge)).toEqual([]));
  it('keeps examples from secondary contexts without turning them into a closed whitelist', () => {
    const context = prepareContext(request({ secondaryRisks: ['Risque Chimique'] }), knowledge);
    expect(context.objectives.some((entry) => entry.contexts.includes('chemical'))).toBe(true);
    expect(context.maneuvers.some((entry) => entry.review_status === 'pending_review')).toBe(true);
  });
});

describe('contrat de requête et profils', () => {
  it.each([{}, { type: 'invalid', situation: 'x' }, request({ situation: ' ' }), request({ observed_at: 'hier' })])('rejects invalid input %#', (payload) => expect(() => prepareContext(payload, knowledge)).toThrow());
  it('asks for a dominant context instead of assuming a risk', () => expect(() => prepareContext({ type: 'site', situation: 'Situation inconnue' }, knowledge)).toThrow('risque principal'));
  it.each(Object.keys(LEVELS))('constructs a %s proposal profile', (type) => {
    const context = prepareContext(request({ type }), knowledge);
    expect(buildMessages(context)[0].content).toContain(LEVELS[type].instructions);
    expect(validateProposal(proposal(context), context)).toEqual([]);
  });
  it('sets the expected no-action anticipation horizons', () => {
    expect(LEVELS.column.instructions).toContain('environ deux heures');
    expect(LEVELS.site.instructions).toContain('deux à six heures');
  });
});

describe('contrôles de proposition', () => {
  const context = () => prepareContext(request({ resources: [{ id: 'R1', label: 'FPT 1', status: 'available' }, { id: 'R2', label: 'FPT 2', status: 'requested' }] }), knowledge);
  it('rejects invented fields, broken objective links and missing sectors', () => {
    const c = context(); const value = proposal(c);
    value.order.extra = true;
    expect(validateProposal(value, c).length).toBeGreaterThan(0);
    delete value.order.extra; value.order.I[0].objective_id = 'ORPHELIN';
    expect(validateProposal(value, c).length).toBeGreaterThan(0);
    value.order.I[0].objective_id = value.order.O[0].id; value.order.E.pop();
    expect(validateProposal(value, c).length).toBeGreaterThan(0);
  });
  it('rejects unavailable and duplicate means assigned to sectors', () => {
    const c = context(); const value = proposal(c);
    value.order.E[0].assigned_resource_ids = ['R2'];
    expect(validateProposal(value, c).some((issue) => issue.includes('disponibilité non confirmée'))).toBe(true);
    value.order.E[0].assigned_resource_ids = ['R1']; value.order.E[1].assigned_resource_ids = ['R1'];
    expect(validateProposal(value, c)).toContain('Moyen R1: double affectation.');
  });
  it('requires one global site anticipation with two distinct risks', () => {
    const c = prepareContext(request({ type: 'site' }), knowledge); const value = proposal(c);
    value.anticipation[0].risks.pop();
    expect(validateProposal(value, c).length).toBeGreaterThan(0);
  });
  it('completes commandement from the connected operator and OCT data', () => {
    const c = prepareContext(request({ operator: { name: 'Fabien Lopes' }, oct: { cos_to_codis: ['218'], cos_to_sectors: [{ name: 'Secteur 1', frequencies: ['250'] }], crm: [] } }), knowledge);
    const result = toLegacyOrder(proposal(c), c);
    expect(result.C).toContain('COS : Fabien Lopes');
    expect(result.C).toContain('Adjoint :');
    expect(result.C).toContain('COS ↔ CODIS : 218');
    expect(result.C).toContain('CRM :');
    expect(result._assistance.sector_proposals).toHaveLength(2);
  });
});

describe('orchestration sans appel réseau', () => {
  it('uses the same strict local contract for every level', async () => {
    for (const type of Object.keys(LEVELS)) {
      const payload = request({ type }); const c = prepareContext(payload, knowledge);
      const call = vi.fn().mockResolvedValue(response(proposal(c)));
      const result = await generateOperational(payload, knowledge, 'mock-model', call);
      expect(call.mock.calls[0][0].text.format.schema).toEqual(buildResponseSchema(c));
      expect(result.result._assistance.level).toBe(type);
    }
  });
});
