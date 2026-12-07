import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeEmergency } from '../openai';
import { parseOiPayload, parseOrdreInitial } from '../soiec';

vi.mock('../supabaseClient', () => ({ getSupabaseClient: () => null }));
vi.mock('../appSettings', () => ({ readAppSettings: () => ({ openaiProxyUrlOverride: 'https://proxy.test/analyze' }), updateAppSettings: vi.fn() }));

const assistance = {
  contract_version: '1.0', knowledge_version: '1.0', level: 'site', status: 'proposal',
  generated_at: '2026-09-20T12:00:00Z', limitations: ['Moyens à confirmer'],
  assumptions: ['Périmètre à préciser'], anticipation: [], sources: [], review_required: true
};
const order = { S: 'Feu industriel', O: ['Protéger'], I: [], E: [], C: 'COS', _assistance: assistance };

describe('operational client contract', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it('sends secondary risks and structured resources without inventing a dominant context', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ result: order })));
    const resources = [{ id: 'engine-1', label: 'FPT 1', status: 'requested' as const }];
    await analyzeEmergency('Feu industriel', 'group', { secondaryRisks: ['Chimique'], resources });
    const payload = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body));
    expect(payload.resources).toEqual(resources);
    expect(payload.secondaryRisks).toEqual(['Chimique']);
    expect(payload).not.toHaveProperty('dominante');
  });

  it('surfaces a clarification as readable text instead of an order', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ error: 'Quel est le périmètre confié ?', code: 'clarification', issues: [] }), { status: 422 }));
    await expect(analyzeEmergency('Situation', 'site')).rejects.toThrow('Quel est le périmètre confié ?');
  });

  it('rejects an invalid proposal and includes control findings', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ error: 'Proposition à reprendre', code: 'invalid_proposal', issues: ['Moyen non déclaré'] }), { status: 422 }));
    await expect(analyzeEmergency('Situation', 'group')).rejects.toThrow('Proposition à reprendre\nMoyen non déclaré');
  });

  it.each(['group', 'column', 'site'] as const)('preserves metadata through %s generation, parsing and saved payload rehydration', async level => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ result: order })));
    const parsed = parseOrdreInitial(await analyzeEmergency('Situation', level));
    expect(parsed._assistance).toEqual(assistance);
    expect(parseOiPayload({ data: { ordreData: parsed } })?.ordreData._assistance).toEqual(assistance);
    expect(parseOiPayload({ data: { soiec: order } })?.ordreData._assistance).toEqual(assistance);
  });

  it('preserves metadata in legacy sections payloads', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ result: { sections: [{ title: 'Situation', content: 'Feu' }], _assistance: assistance } })));
    const parsed = parseOrdreInitial(await analyzeEmergency('Situation', 'group'));
    expect(parsed.S).toBe('Feu');
    expect(parsed._assistance).toEqual(assistance);
  });
  it.each(['unable', 'invalid_knowledge', 'incomplete_response', 'model_refusal'])('shows a readable %s failure', async code => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ error: 'Analyse indisponible', code, issues: [] }), { status: 503 }));
    await expect(analyzeEmergency('Situation', 'group')).rejects.toThrow('Analyse indisponible');
  });

});
