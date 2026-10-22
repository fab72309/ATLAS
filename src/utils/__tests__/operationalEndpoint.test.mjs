// @vitest-environment node
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareContext } from '../../../supabase/functions/analyze/operational.mjs';

const knowledge = JSON.parse(readFileSync(new URL('../../../supabase/functions/analyze/knowledge.json', import.meta.url), 'utf8'));

describe('Supabase operational HTTP handler with a simulated provider', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  async function handler() {
    let serve;
    vi.stubGlobal('Deno', {
      env: { get: key => ({ OPENAI_API_KEY: 'unit-test-placeholder', OPENAI_OPERATIONAL_PROMPT_ID: 'legacy-prompt', OPENAI_OPERATIONAL_VECTOR_STORE_ID: 'legacy-store' })[key] },
      serve: callback => { serve = callback; },
    });
    await import('../../../supabase/functions/analyze/index.ts');
    return serve;
  }
  it('returns a clarification before contacting OpenAI when context is missing', async () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    const serve = await handler();
    const result = await serve(new Request('http://localhost/analyze', { method: 'POST', body: JSON.stringify({ type: 'site', situation: 'Exercice' }) }));
    expect(result.status).toBe(422);
    expect((await result.json()).code).toBe('clarification');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('uses the validated local contract even when legacy hosted settings are configured', async () => {
    const input = { type: 'group', situation: 'Exercice : renseignements à compléter', dominante: 'Incendie' };
    const context = prepareContext(input, knowledge);
    const examples = context.objectives.slice(0, 2);
    const objectives = examples.map((entry, index) => ({ id: `O${index + 1}`, content: entry.label, example_refs: [entry.id] }));
    const proposal = { status: 'proposal', question: '', limitations: [], assumptions: [], anticipation: [], order: {
      S: input.situation,
      O: objectives,
      I: objectives.map((objective, index) => ({ id: `I${index + 1}`, objective_id: objective.id, content: 'Idée de manœuvre exercice', example_refs: [] })),
      E: objectives.map((objective, index) => ({ sector_id: `SECTEUR_${index + 1}`, name: `Secteur ${index + 1}`, objective_id: objective.id, maneuver_ids: [`I${index + 1}`], assigned_resource_ids: [], required_means: [], details: '' })),
      L: [], C: 'Fonction à préciser',
    } };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'completed', output_text: JSON.stringify(proposal) })));
    vi.stubGlobal('fetch', fetchMock);
    const serve = await handler();
    const result = await serve(new Request('http://localhost/analyze', { method: 'POST', body: JSON.stringify(input) }));
    expect(result.status).toBe(200);
    const output = await result.json();
    expect(output.result._assistance.review_required).toBe(true);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).not.toHaveProperty('prompt');
    expect(body.text.format.strict).toBe(true);
    expect(body.store).toBe(false);
  });
});
