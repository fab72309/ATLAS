import knowledge from '../../supabase/functions/analyze/knowledge.json';

export type DeclaredOperationalFact = {
  id: string;
  value: boolean;
  observed_at: string;
  source: string;
};

export interface OperationalContextValue {
  operationalFunction: string;
  scope: string;
  availableMeanIds: string[];
  facts: DeclaredOperationalFact[];
}

interface Props {
  value: OperationalContextValue;
  onChange: (value: OperationalContextValue) => void;
  means: Array<{ name: string; status: 'sur_place' | 'demande' }>;
  risks: string[];
  disabled?: boolean;
}

export default function OperationalContextFields({ value, onChange, means, risks, disabled }: Props) {
  const contextIds = knowledge.contexts.filter(context => risks.some(risk => context.label === risk || context.aliases.includes(risk))).map(context => context.id);
  const relevantFacts = new Set(knowledge.maneuvers.filter(maneuver => maneuver.review_status === 'source_checked'
    && maneuver.contexts.some(context => contextIds.includes(context)))
    .flatMap(maneuver => [...maneuver.required_facts, ...maneuver.blocking_facts]));
  const definitions = (knowledge as typeof knowledge & { fact_definitions?: Array<{ id: string; label: string }> }).fact_definitions ?? [];
  const facts = definitions.filter(definition => relevantFacts.has(definition.id));
  const updateFact = (id: string, selected: string) => {
    const remaining = value.facts.filter(fact => fact.id !== id);
    onChange({ ...value, facts: selected === '' ? remaining : [...remaining, {
      id, value: selected === 'true', observed_at: new Date().toISOString(), source: 'Confirmation de l’officier dans ATLAS'
    }] });
  };
  return <details className="rounded-lg border border-slate-300 bg-white/70 p-3 text-sm dark:border-slate-600 dark:bg-slate-900/60">
    <summary className="cursor-pointer font-semibold">Contexte pour l’assistant</summary>
    <fieldset disabled={disabled} className="mt-3 space-y-3">
      <label className="block">Fonction tenue
        <input className="mt-1 block w-full rounded border p-2 dark:bg-slate-900" value={value.operationalFunction} onChange={event => onChange({ ...value, operationalFunction: event.target.value })} placeholder="Préciser la fonction réellement tenue" />
      </label>
      <label className="block">Périmètre confié
        <textarea className="mt-1 block w-full rounded border p-2 dark:bg-slate-900" value={value.scope} onChange={event => onChange({ ...value, scope: event.target.value })} placeholder="Préciser le secteur, la mission ou l’ensemble de l’opération" rows={2} />
      </label>
      {means.some(mean => mean.status === 'sur_place') && <div>
        <p className="font-semibold">Moyens sur place disponibles pour une nouvelle mission</p>
        <p>Cocher uniquement après confirmation. Les moyens non cochés restent à confirmer.</p>
        {means.map((mean, index) => mean.status === 'sur_place' && <label key={`mean-${index + 1}`} className="mt-2 flex items-center gap-2">
          <input type="checkbox" checked={value.availableMeanIds.includes(`mean-${index + 1}`)} onChange={event => onChange({
            ...value, availableMeanIds: event.target.checked ? [...value.availableMeanIds, `mean-${index + 1}`] : value.availableMeanIds.filter(id => id !== `mean-${index + 1}`)
          })} />
          {mean.name} — disponibilité confirmée
        </label>)}
      </div>}
      {facts.length > 0 && <div className="space-y-2">
        <p className="font-semibold">Conditions déclarées par l’officier</p>
        <p>Ces déclarations concernent la situation actuelle. Elles ne constituent pas une validation du référentiel par le SIS.</p>
        {facts.map(fact => <label key={fact.id} className="block">{fact.label}
          <select className="ml-2 rounded border p-2 dark:bg-slate-900" value={String(value.facts.find(entry => entry.id === fact.id)?.value ?? '')} onChange={event => updateFact(fact.id, event.target.value)}>
            <option value="">Non renseigné</option><option value="true">Confirmé</option><option value="false">Écarté</option>
          </select>
        </label>)}
      </div>}
    </fieldset>
  </details>;
}
