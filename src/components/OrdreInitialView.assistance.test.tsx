import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OrdreInitialView from './OrdreInitialView';
import { analyzeEmergency } from '../utils/openai';
import type { OrdreInitial } from '../types/soiec';
import { generateOrdreInitialText } from '../utils/soiec';
import knowledge from '../../supabase/functions/analyze/knowledge.json';

vi.mock('../utils/openai', () => ({ analyzeEmergency: vi.fn() }));
const octStore = vi.hoisted(() => ({
  tree: {
    id: 'root', type: 'codis', label: 'CODIS', frequencies: ['218'], children: [
      { id: 'crm', type: 'sector', label: 'CRM', frequencies: [], children: [] },
      { id: 'cos', type: 'cos', label: 'COS', frequencies: ['230'], children: [] }
    ]
  },
  setTree: vi.fn()
}));
vi.mock('../utils/octTreeStore', () => ({ useOctTree: () => ({ tree: octStore.tree, setTree: octStore.setTree }) }));
vi.mock('../contexts/ProfileContext', () => ({ useProfile: () => ({ profile: { first_name: 'Fabien', last_name: 'Lopes' } }) }));
vi.mock('../utils/atlasTelemetry', () => ({ logInterventionEvent: vi.fn() }));
vi.mock('swiper/react', () => ({
  Swiper: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SwiperSlide: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}));
const initial: OrdreInitial = { S: 'Situation confirmée', O: ['Objectif conservé'], I: [], E: [], C: '' };
const proposal: OrdreInitial = { S: 'Situation confirmée', O: ['Nouvel objectif'], I: [], E: [], C: '', _assistance: {
  contract_version: '1', knowledge_version: '1', level: 'group', status: 'proposal', generated_at: '',
  limitations: ['Vérifier les moyens'], assumptions: [], sources: [], anticipation: [], review_required: true,
  sector_proposals: [{ sector_id: 'SECTEUR_1', name: 'Sauvetage', objective_id: 'O1', maneuver_ids: ['I1'], assigned_resource_ids: [], required_means: ['FPT'], details: '' }]
} };

describe('AI proposal review in order board', () => {
  afterEach(() => vi.clearAllMocks());
  it('uses commandement before logistique on an empty site board and in exports', async () => {
    render(<OrdreInitialView ordre={null} type="site" hideToolbar />);
    const logistique = screen.getAllByText('Logistique')[0];
    const commandement = screen.getAllByText('Commandement')[0];
    expect(commandement.compareDocumentPosition(logistique) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const text = generateOrdreInitialText({ ...initial, L: ['Relève'], C: 'Liaisons' }, { role: 'Chef de site' });
    expect(text.indexOf('C – COMMANDEMENT')).toBeLessThan(text.indexOf('L – LOGISTIQUE'));
  });
  it('shows level-specific no-action anticipation guidance', () => {
    const { rerender } = render(<OrdreInitialView ordre={null} type="column" hideToolbar />);
    expect(screen.getByText(/sans action des secours.*environ deux heures/i)).toBeInTheDocument();
    rerender(<OrdreInitialView ordre={null} type="site" hideToolbar />);
    expect(screen.getByText(/sans action des secours.*entre deux et six heures/i)).toBeInTheDocument();
  });
  it('sends a declared condition with provenance and clears it when risks change', async () => {
    vi.mocked(analyzeEmergency).mockResolvedValue(JSON.stringify(proposal));
    const { rerender } = render(<OrdreInitialView ordre={initial} dominante="Incendie" hideToolbar />);
    await screen.findByText('Objectif conservé');
    fireEvent.click(screen.getByText('Contexte pour l’assistant'));
    const definition = knowledge.fact_definitions.find(fact => fact.id === 'benefit_risk_assessment_validated')!;
    fireEvent.change(screen.getByLabelText(definition.label), { target: { value: 'true' } });
    fireEvent.click(screen.getByRole('button', { name: /Générer ordre initial avec l'IA/i }));
    await screen.findByText('Une nouvelle proposition est prête. Votre ordre actuel est conservé.');
    expect(vi.mocked(analyzeEmergency).mock.calls[0][2]?.facts).toEqual([expect.objectContaining({ id: definition.id, value: true, source: 'Confirmation de l’officier dans ATLAS' })]);
    rerender(<OrdreInitialView ordre={initial} dominante="Risque Gaz" hideToolbar />);
    expect(screen.getByLabelText(definition.label)).toHaveValue('');
  });
  it('keeps existing order until explicit application and retains provenance in the emitted order', async () => {
    vi.mocked(analyzeEmergency).mockResolvedValue(JSON.stringify(proposal));
    const onChange = vi.fn();
    render(<OrdreInitialView ordre={initial} onChange={onChange} hideToolbar means={[{ name: 'FPT 1', status: 'sur_place' }]} />);
    await screen.findByText('Objectif conservé');
    onChange.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /Générer ordre initial avec l'IA/i }));
    await screen.findByText('Une nouvelle proposition est prête. Votre ordre actuel est conservé.');
    expect(vi.mocked(analyzeEmergency).mock.calls[0][2]?.resources).toEqual([{ id: 'mean-1', label: 'FPT 1', status: 'on_scene' }]);
    expect(screen.getByText('Objectif conservé')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer la proposition à la place de l’ordre actuel' }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange.mock.lastCall?.[0]._assistance).toEqual(proposal._assistance);
    expect(screen.getByText('Nouvel objectif')).toBeInTheDocument();
  });
  it('offers a separate OCT-sector application without replacing the order', async () => {
    vi.mocked(analyzeEmergency).mockResolvedValue(JSON.stringify(proposal));
    render(<OrdreInitialView ordre={initial} type="column" hideToolbar />);
    await screen.findByText('Objectif conservé');
    fireEvent.click(screen.getByRole('button', { name: /Générer ordre initial avec l'IA/i }));
    await screen.findByRole('button', { name: 'Appliquer les secteurs à l’OCT' });
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer les secteurs à l’OCT' }));
    expect(octStore.setTree).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Objectif conservé')).toBeInTheDocument();
  });
  it('shows clarification without replacing the board', async () => {
    vi.mocked(analyzeEmergency).mockRejectedValue(new Error('Quel périmètre ?'));
    const onChange = vi.fn();
    render(<OrdreInitialView ordre={initial} onChange={onChange} hideToolbar />);
    await screen.findByText('Objectif conservé');
    onChange.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /Générer ordre initial avec l'IA/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Quel périmètre ?');
    expect(screen.getByText('Objectif conservé')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
  it('sends function, scope and availability only after explicit officer input', async () => {
    vi.mocked(analyzeEmergency).mockResolvedValue(JSON.stringify(proposal));
    const { rerender } = render(<OrdreInitialView ordre={initial} hideToolbar means={[{ name: 'FPT 1', status: 'sur_place' }]} />);
    fireEvent.click(screen.getByText('Contexte pour l’assistant'));
    fireEvent.change(screen.getByLabelText('Fonction tenue'), { target: { value: 'Chef de secteur' } });
    fireEvent.change(screen.getByLabelText('Périmètre confié'), { target: { value: 'Secteur nord' } });
    fireEvent.click(screen.getByLabelText('FPT 1 — disponibilité confirmée'));
    fireEvent.click(screen.getByRole('button', { name: /Générer ordre initial avec l'IA/i }));
    await waitFor(() => expect(analyzeEmergency).toHaveBeenCalledTimes(1));
    const options = vi.mocked(analyzeEmergency).mock.calls[0][2];
    expect(options?.operational_function).toBe('Chef de secteur');
    expect(options?.scope).toBe('Secteur nord');
    expect(options?.resources).toEqual([{ id: 'mean-1', label: 'FPT 1', status: 'available' }]);
    expect(options?.facts).toEqual([]);
    expect(options?.observed_at).toBeUndefined();
    await screen.findByText('Une nouvelle proposition est prête. Votre ordre actuel est conservé.');
    rerender(<OrdreInitialView ordre={initial} hideToolbar means={[{ name: 'FPT 2', status: 'sur_place' }]} />);
    expect(screen.getByLabelText('FPT 2 — disponibilité confirmée')).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /Générer ordre initial avec l'IA/i }));
    await waitFor(() => expect(analyzeEmergency).toHaveBeenCalledTimes(2));
    expect(vi.mocked(analyzeEmergency).mock.calls[1][2]?.resources).toEqual([{ id: 'mean-1', label: 'FPT 2', status: 'on_scene' }]);
  });

});
