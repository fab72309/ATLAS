export interface OperationalAssistance {
    contract_version: string;
    knowledge_version: string;
    level: 'group' | 'column' | 'site';
    status: 'proposal';
    generated_at: string;
    limitations: string[];
    assumptions: string[];
    anticipation: Array<Record<string, unknown>>;
    sector_proposals?: Array<{
        sector_id: string;
        name: string;
        objective_id: string;
        maneuver_ids: string[];
        assigned_resource_ids: string[];
        required_means: string[];
        details: string;
    }>;
    sources: Array<{ id: string; title: string; url: string; locator: string }>;
    review_required: true;
}

export interface AnalyseTactique {
    source_flux_cibles?: string;
    priorite_retenue?: string;
    moyens_supposes?: string;
    [key: string]: unknown;
}

export interface IdeeManoeuvre {
    mission: string;
    moyen: string;
    moyen_supp?: string;
    details?: string;
    color?: string;
    type?: 'idea' | 'separator' | 'empty';
    objective_id?: string;
    order_in_objective?: number;
}

export type OrdreSectionKey = 'S' | 'A' | 'O' | 'I' | 'E' | 'C' | 'L';
export type OrdreSectionColors = Partial<Record<OrdreSectionKey, Array<string | null>>>;

export type SimpleSectionItem =
    | string
    | { type: 'separator' }
    | { type: 'empty' }
    | { type?: 'text'; content: string; id?: string }
    | { type: 'objective'; id: string; content: string };

export type SimpleSection = string | SimpleSectionItem[];

export interface ExecutionItem {
    mission: string;
    moyen: string;
    moyen_supp?: string;
    details?: string;
    objective_id?: string;
    order_in_objective?: number;
    color?: string;
    type?: 'execution' | 'separator' | 'empty';
}

export interface OrdreInitial {
    _assistance?: OperationalAssistance;
    _analyse_tactique?: AnalyseTactique;
    _colors?: OrdreSectionColors;
    S: SimpleSection;
    A?: SimpleSectionItem[]; // Anticipation
    O: SimpleSectionItem[];
    I: IdeeManoeuvre[];
    E: string | ExecutionItem[]; // Peut contenir des données structurées (Mission/Moyen)
    L?: SimpleSectionItem[]; // Logistique
    C: SimpleSection;
}
