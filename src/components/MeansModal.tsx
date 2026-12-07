import React from 'react';
import { ArrowRight, Check, CheckCircle2, ChevronDown, Clock, Filter, MapPin, Plus, Search, Trash2, X } from 'lucide-react';
import { useSessionSettings } from '../utils/sessionSettings';
import { OctColor, OctTreeNode, useOctTree } from '../utils/octTreeStore';
import { readUserScopedJSON, writeUserScopedJSON } from '../utils/userStorage';
import type { MeanItem } from '../types/means';
import { generateMeanId } from '../utils/means';
import { buildDoctrineMeans, getDoctrineCategories } from '../utils/meansCatalog';
import ViewportModal from './ViewportModal';

interface MeansModalProps {
  isOpen?: boolean;
  inline?: boolean;
  onClose?: () => void;
  selected: MeanItem[];
  onChange: (items: MeanItem[]) => void;
}

const DEFAULT_SECTOR_LABELS = ['SECTEUR 1', 'SECTEUR 2'];
const SECTOR_VALIDATION_KEY = 'atlas-oct-sector-validation';
type CategoryStyle = {
  label: string;
  color: string;
  fill: string;
  statusClass: string;
  dashedClass: string;
};

const CATEGORY_STYLES: Record<string, Omit<CategoryStyle, 'label'>> = {
  incendie: {
    color: 'border-red-300/70 bg-red-50 text-red-700 dark:border-red-500/60 dark:bg-red-500/10 dark:text-red-200',
    fill: 'bg-red-50/80 dark:bg-red-500/10',
    statusClass: 'outline-red-400',
    dashedClass: 'border-red-300/70 dark:border-red-400/80'
  },
  alimentation: {
    color: 'border-blue-300/70 bg-blue-50 text-blue-700 dark:border-blue-500/60 dark:bg-blue-500/10 dark:text-blue-200',
    fill: 'bg-blue-50/80 dark:bg-blue-500/10',
    statusClass: 'outline-blue-400',
    dashedClass: 'border-blue-300/70 dark:border-blue-400/80'
  },
  suap: {
    color: 'border-green-300/70 bg-green-50 text-green-700 dark:border-green-500/60 dark:bg-green-500/10 dark:text-green-200',
    fill: 'bg-green-50/80 dark:bg-green-500/10',
    statusClass: 'outline-green-400',
    dashedClass: 'border-green-300/70 dark:border-green-400/80'
  },
  soutien: {
    color: 'border-orange-300/70 bg-orange-50 text-orange-700 dark:border-orange-400/60 dark:bg-orange-500/10 dark:text-orange-200',
    fill: 'bg-orange-50/80 dark:bg-orange-500/10',
    statusClass: 'outline-orange-400',
    dashedClass: 'border-orange-300/70 dark:border-orange-400/80'
  },
  specialistes: {
    color: 'border-cyan-300/70 bg-cyan-50 text-cyan-700 dark:border-cyan-500/60 dark:bg-cyan-500/10 dark:text-cyan-200',
    fill: 'bg-cyan-50/80 dark:bg-cyan-500/10',
    statusClass: 'outline-cyan-400',
    dashedClass: 'border-cyan-300/70 dark:border-cyan-400/80'
  },
  commandement: {
    color: 'border-purple-300/70 bg-purple-50 text-purple-700 dark:border-purple-500/60 dark:bg-purple-500/10 dark:text-purple-200',
    fill: 'bg-purple-50/80 dark:bg-purple-500/10',
    statusClass: 'outline-purple-400',
    dashedClass: 'border-purple-300/70 dark:border-purple-400/80'
  },
  exterieurs: {
    color: 'border-slate-300/70 bg-slate-50 text-slate-700 dark:border-slate-500/50 dark:bg-slate-500/10 dark:text-slate-200',
    fill: 'bg-slate-50/80 dark:bg-slate-500/10',
    statusClass: 'outline-slate-400',
    dashedClass: 'border-slate-300/70 dark:border-slate-400/80'
  }
};

const getCategoryStyle = (key: string, label: string): CategoryStyle => {
  const style = CATEGORY_STYLES[key] || {
    color: 'border-slate-300/70 bg-slate-50 text-slate-700 dark:border-slate-500/50 dark:bg-slate-500/10 dark:text-slate-200',
    fill: 'bg-slate-50/80 dark:bg-slate-500/10',
    statusClass: 'outline-slate-400',
    dashedClass: 'border-slate-300/70 dark:border-slate-400/80'
  };
  return { label, ...style };
};

const generateId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `node-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const findNodeById = (node: OctTreeNode, id: string): OctTreeNode | null => {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findNodeById(child, id);
    if (found) return found;
  }
  return null;
};

const findFirstCos = (node: OctTreeNode): OctTreeNode | null => {
  if (node.type === 'cos') return node;
  for (const child of node.children) {
    const found = findFirstCos(child);
    if (found) return found;
  }
  return null;
};

const addChildToTree = (node: OctTreeNode, parentId: string, child: OctTreeNode): OctTreeNode => {
  if (node.id === parentId) {
    return { ...node, children: [...node.children, child] };
  }
  return { ...node, children: node.children.map((c) => addChildToTree(c, parentId, child)) };
};

const removeNodeById = (node: OctTreeNode, id: string): OctTreeNode => {
  return {
    ...node,
    children: node.children
      .filter((child) => child.id !== id)
      .map((child) => removeNodeById(child, id))
  };
};

const removeMeanByRef = (node: OctTreeNode, meanRef: string): OctTreeNode => {
  return {
    ...node,
    children: node.children
      .filter((child) => !(child.meanSource === 'means' && child.meanRef === meanRef))
      .map((child) => removeMeanByRef(child, meanRef))
  };
};

const updateNodeById = (node: OctTreeNode, id: string, updater: (n: OctTreeNode) => OctTreeNode): OctTreeNode => {
  if (node.id === id) return updater(node);
  return { ...node, children: node.children.map((c) => updateNodeById(c, id, updater)) };
};

const meanExistsInTree = (node: OctTreeNode, meanRef: string): boolean => {
  if (node.meanSource === 'means' && node.meanRef === meanRef) return true;
  return node.children.some((child) => meanExistsInTree(child, meanRef));
};

const MeansModal: React.FC<MeansModalProps> = ({ isOpen = true, inline = false, onClose, selected, onChange }) => {
  const { tree: octTree, setTree: setOctTree } = useOctTree();
  const { settings } = useSessionSettings();
  const [sectorDrafts, setSectorDrafts] = React.useState<Record<string, string>>({});
  const [subsectorOpen, setSubsectorOpen] = React.useState<Record<string, boolean>>({});
  const [selectionFilters, setSelectionFilters] = React.useState({
    requested: false,
    onSite: false,
    toAssign: false,
    assigned: false
  });
  const [catalogueCategory, setCatalogueCategory] = React.useState('all');
  const [newMeanStatus, setNewMeanStatus] = React.useState<MeanItem['status']>('sur_place');
  const [lastAdded, setLastAdded] = React.useState('');
  const [returnToAssignment, setReturnToAssignment] = React.useState(false);
  const [activeManager, setActiveManager] = React.useState<'catalogue' | 'sectors' | 'assignment' | null>(null);
  const [catalogueSearch, setCatalogueSearch] = React.useState('');
  const [assignmentIds, setAssignmentIds] = React.useState<string[]>([]);
  const [assignmentTarget, setAssignmentTarget] = React.useState('');
  const [groupBySector, setGroupBySector] = React.useState(false);
  const managerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!activeManager) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    managerRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => previousFocus?.focus();
  }, [activeManager]);
  const [isFilterOpen, setIsFilterOpen] = React.useState(false);
  const [openInfoCard, setOpenInfoCard] = React.useState<{
    id: string;
    title: string;
    fullName?: string;
    capabilities?: string;
  } | null>(null);
  const [sectorValidated, setSectorValidated] = React.useState<Record<string, boolean>>(() => {
    try {
      const parsed = readUserScopedJSON<Record<string, boolean>>(SECTOR_VALIDATION_KEY, 'local');
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (err) {
      console.error('OCT sector validation read error', err);
    }
    return {};
  });

  const persistSectorValidation = React.useCallback((state: Record<string, boolean>) => {
    try {
      writeUserScopedJSON(SECTOR_VALIDATION_KEY, state, 'local');
    } catch (err) {
      console.error('OCT sector validation write error', err);
    }
  }, []);

  const activeFiltersCount = Object.values(selectionFilters).filter(Boolean).length;
  const hasActiveFilters = activeFiltersCount > 0;
  const resetSelectionFilters = () => {
    setSelectionFilters({ requested: false, onSite: false, toAssign: false, assigned: false });
  };
  const filteredSelected = React.useMemo(() => {
    if (!hasActiveFilters) return selected;
    return selected.filter((s) => {
      const isRequested = s.status === 'demande';
      const isOnSite = s.status === 'sur_place';
      const isAssigned = octTree ? meanExistsInTree(octTree, s.id) : false;
      const isToAssign = !isAssigned;
      return (
        (selectionFilters.requested && isRequested)
        || (selectionFilters.onSite && isOnSite)
        || (selectionFilters.toAssign && isToAssign)
        || (selectionFilters.assigned && isAssigned)
      );
    });
  }, [hasActiveFilters, selected, selectionFilters, octTree]);

  React.useEffect(() => {
    const needsIds = selected.some((s) => !s.id);
    if (needsIds) {
      const withIds = selected.map((s) => (s.id ? s : { ...s, id: generateMeanId() }));
      onChange(withIds);
    }
  }, [selected, onChange]);

  const doctrineCategories = React.useMemo(() => getDoctrineCategories(), []);

  const meansList = React.useMemo(() => {
    const merged = new Map<string, {
      name: string;
      category: string;
      fullName?: string;
      capabilities?: string;
      isGroup?: boolean;
    }>();

    const sourceMeans = settings.meansCatalog.length > 0
      ? settings.meansCatalog
      : buildDoctrineMeans();

    sourceMeans.forEach((item) => {
      const trimmed = item.name.trim();
      if (!trimmed) return;
      merged.set(`${item.category}:${trimmed.toLowerCase()}`, {
        name: trimmed,
        category: item.category,
        fullName: item.fullName,
        capabilities: item.capabilities,
        isGroup: item.isGroup
      });
    });

    return Array.from(merged.values());
  }, [settings.meansCatalog]);

  const categories = React.useMemo(() => {
    const labelByKey = new Map(doctrineCategories.map((category) => [category.key, category.label]));
    const customKeys = Array.from(new Set(settings.meansCatalog.map((item) => item.category.trim()).filter(Boolean)))
      .filter((key) => !labelByKey.has(key))
      .map((key) => ({ key, label: key }));
    return [...doctrineCategories, ...customKeys].map((category) => ({
      ...getCategoryStyle(category.key, category.label),
      key: category.key
    }));
  }, [doctrineCategories, settings.meansCatalog]);

  const meansByCategory = React.useMemo(() => {
    const grouped: Record<string, typeof meansList> = {};
    meansList.forEach((item) => {
      if (!item.name) return;
      const query = catalogueSearch.trim().toLocaleLowerCase('fr');
      if (query && !`${item.name} ${item.fullName || ''}`.toLocaleLowerCase('fr').includes(query)) return;
      if (!grouped[item.category]) grouped[item.category] = [];
      grouped[item.category].push(item);
    });
    return grouped;
  }, [meansList, catalogueSearch]);

  const getDefaultFrequencies = React.useCallback(
    (type: 'sector' | 'subsector' | 'engine') => {
      const defaults = settings.octDefaults?.[type];
      const up = defaults?.up?.trim() || '';
      const down = defaults?.down?.trim() || '';
      return [up, down].filter(Boolean);
    },
    [settings.octDefaults]
  );

  const updateOctTree = React.useCallback(
    (updater: (tree: OctTreeNode) => OctTreeNode) => setOctTree(updater),
    [setOctTree]
  );

  const cosNode = React.useMemo(() => (octTree ? findFirstCos(octTree) : null), [octTree]);
  const sectors = React.useMemo(
    () => (cosNode ? cosNode.children.filter((c) => c.type === 'sector') : []),
    [cosNode]
  );
  const assignableNodes = React.useMemo(() => {
    const nodes: { id: string; label: string }[] = [];
    sectors.forEach((s) => {
      nodes.push({ id: s.id, label: sectorDrafts[s.id] || s.label || 'Secteur' });
      s.children
        .filter((c) => c.type === 'subsector')
        .forEach((sub) => nodes.push({ id: sub.id, label: `${sub.label || 'Sous-secteur'} (${sectorDrafts[s.id] || s.label || 'Secteur'})` }));
    });
    return nodes;
  }, [sectors, sectorDrafts]);


  React.useEffect(() => {
    setSectorDrafts((prev) => {
      const next: Record<string, string> = {};
      sectors.forEach((s) => {
        next[s.id] = prev[s.id] ?? s.label ?? '';
      });
      return next;
    });
    setSubsectorOpen((prev) => {
      const next: Record<string, boolean> = {};
      sectors.forEach((s) => {
        next[s.id] = prev[s.id] ?? false;
      });
      return next;
    });
    setSectorValidated((prev) => {
      const next: Record<string, boolean> = {};
      sectors.forEach((s) => {
        next[s.id] = prev[s.id] ?? false;
      });
      return next;
    });
  }, [sectors]);

  React.useEffect(() => {
    persistSectorValidation(sectorValidated);
  }, [sectorValidated, persistSectorValidation]);

  const handleAddSector = () => {
    updateOctTree((tree) => {
      const cos = findFirstCos(tree) || tree;
      const newSector: OctTreeNode = {
        id: generateId(),
        type: 'sector',
        label: 'Nouveau secteur',
        frequencies: getDefaultFrequencies('sector'),
        color: 'red',
        children: []
      };
      return addChildToTree(tree, cos.id, newSector);
    });
  };

  const handleAddSubsector = (sectorId: string) => {
    updateOctTree((tree) => {
      const newSubsector: OctTreeNode = {
        id: generateId(),
        type: 'subsector',
        label: 'Nouveau sous-secteur',
        frequencies: getDefaultFrequencies('subsector'),
        color: 'orange',
        children: []
      };
      return addChildToTree(tree, sectorId, newSubsector);
    });
  };

  const handleRenameNode = (nodeId: string, label: string) => {
    updateOctTree((tree) => updateNodeById(tree, nodeId, (n) => ({ ...n, label: label.trim() || n.label })));
  };

  const handleDeleteNode = (nodeId: string) => {
    if (!octTree) return;
    const target = findNodeById(octTree, nodeId);
    if (!target || target.type === 'codis' || target.type === 'cos') return;
    updateOctTree((tree) => removeNodeById(tree, nodeId));
    setSectorValidated((prev) => {
      if (!(nodeId in prev)) return prev;
      const next = { ...prev };
      delete next[nodeId];
      return next;
    });
  };

  const handleAssignMean = (mean: MeanItem, destinationId?: string) => {
    if (!octTree || !assignableNodes.length) return;
    const targetId = destinationId || assignableNodes[0].id;
    const targetNode = findNodeById(octTree, targetId);
    if (!targetNode || (targetNode.type !== 'sector' && targetNode.type !== 'subsector')) return;
    updateOctTree((tree) => {
      if (meanExistsInTree(tree, mean.id)) return tree;
      const runtimeTarget = findNodeById(tree, targetId);
      const inheritedColor = (runtimeTarget?.color as OctColor) || 'orange';
      const newEngine: OctTreeNode = {
        id: generateId(),
        type: 'engine',
        label: mean.name,
        frequencies: getDefaultFrequencies('engine'),
        meanSource: 'means',
        meanRef: mean.id,
        meanStatus: mean.status,
        meanCategory: mean.category,
        color: inheritedColor,
        children: []
      };
      return addChildToTree(tree, targetId, newEngine);
    });
  };

  const addMean = (item: { name: string; category?: string }) => {
    const next: MeanItem = { id: generateMeanId(), name: item.name, status: newMeanStatus, category: item.category };
    onChange([...selected, next]);
    setLastAdded(item.name);
  };

  const remove = (id: string) => {
    if (typeof window !== 'undefined' && !window.confirm('Supprimer ce moyen de la sélection ?')) return;
    onChange(selected.filter((s) => s.id !== id));
    if (octTree) {
      setOctTree((tree) => removeMeanByRef(tree, id));
    }

  };

  const toggleStatus = (id: string) => {
    onChange(
      selected.map((s) =>
        s.id === id
          ? { ...s, status: s.status === 'sur_place' ? 'demande' : 'sur_place' }
          : s
      )
    );
  };

  if (!isOpen && !inline) return null;

  const assignedLocation = (mean: MeanItem) => {
    if (!octTree) return null;
    const visit = (node: OctTreeNode, location: string | null): string | null => {
      const next = node.type === 'sector' || node.type === 'subsector'
        ? (location && node.type === 'subsector' ? `${location} / ${node.label}` : node.label)
        : location;
      if (node.meanSource === 'means' && node.meanRef === mean.id) return next || 'Organigramme';
      for (const child of node.children) {
        const found = visit(child, next);
        if (found) return found;
      }
      return null;
    };
    return visit(octTree, null);
  };
  const openAssignment = (ids: string[] = []) => {
    setReturnToAssignment(false);
    setAssignmentIds(ids);
    setAssignmentTarget('');
    setActiveManager('assignment');
  };
  const requestedCount = selected.filter((mean) => mean.status === 'demande').length;
  const unassignedCount = selected.filter((mean) => !octTree || !meanExistsInTree(octTree, mean.id)).length;
  const groups = new Map<string, MeanItem[]>();
  filteredSelected.forEach((mean) => {
    const key = groupBySector ? assignedLocation(mean) || 'À affecter' : 'Tous les moyens';
    groups.set(key, [...(groups.get(key) || []), mean]);
  });

  const filterPanel = isFilterOpen ? (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5" aria-label="Filtres des moyens">
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {([
          ['requested', 'Demandés'], ['onSite', 'Sur place'], ['toAssign', 'À affecter'], ['assigned', 'Affectés']
        ] as const).map(([key, label]) => <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-gray-200"><input type="checkbox" checked={selectionFilters[key]} onChange={() => setSelectionFilters((prev) => ({ ...prev, [key]: !prev[key] }))} className="h-4 w-4 accent-blue-600" />{label}</label>)}
      </div>
      <div className="flex items-center justify-between">
        <button type="button" onClick={resetSelectionFilters} className="min-h-11 text-xs text-blue-700 dark:text-blue-300">Afficher tous les moyens</button>
        <button type="button" onClick={() => setIsFilterOpen(false)} className="min-h-11 px-2 text-xs text-slate-500 dark:text-gray-400">Masquer les filtres</button>
      </div>
    </div>
  ) : null;

  const selectionPanel = (
    <section className="space-y-4" aria-label="Moyens sélectionnés">
      {selected.length > 0 && <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-gray-300">
          <strong className="text-slate-900 dark:text-white">{selected.length} moyens</strong>
          {' · '}{selected.length - requestedCount} sur place{' · '}{requestedCount} demandés
          {unassignedCount > 0 && <span className="text-amber-700 dark:text-amber-300">{' · '}{unassignedCount} à affecter</span>}
        </p>
        <button type="button" aria-expanded={isFilterOpen} onClick={() => setIsFilterOpen((prev) => !prev)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm text-slate-700 dark:border-white/15 dark:text-gray-200">
          <Filter className="h-4 w-4" /> Filtrer {hasActiveFilters && `(${activeFiltersCount})`}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2" aria-label="Filtres rapides">
        {[
          { label: 'Tous', key: null },
          { label: 'Sur place', key: 'onSite' },
          { label: 'Demandés', key: 'requested' },
          { label: 'À affecter', key: 'toAssign' }
        ].map(({ label, key }) => {
          const active = key === null ? !hasActiveFilters : selectionFilters[key as keyof typeof selectionFilters];
          return <button key={label} type="button" aria-pressed={active} onClick={() => setSelectionFilters({ requested: key === 'requested', onSite: key === 'onSite', toAssign: key === 'toAssign', assigned: false })} className={`min-h-11 rounded-full px-4 text-sm font-medium transition ${active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10'}`}>{label}</button>;
        })}
      </div>
      {filterPanel}
      </>}
      {selected.length === 0 && (
        <div className="px-3 py-8 text-center">
          <p className="font-semibold text-slate-900 dark:text-white">Aucun moyen sélectionné</p>
          <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">Ouvrez le catalogue, puis touchez les engins à ajouter.</p>

        </div>
      )}
      {filteredSelected.length === 0 && selected.length > 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-white/5 dark:text-gray-400">Aucun moyen pour ces filtres. <button type="button" onClick={resetSelectionFilters} className="min-h-11 font-medium text-blue-600 dark:text-blue-400">Afficher tous les moyens</button></p>}
      {Array.from(groups, ([label, means]) => (
        <div key={label} className="space-y-3">
          {groupBySector && <h4 className="pt-2 text-sm font-semibold text-slate-700 dark:text-gray-200">{label} <span className="text-slate-400">({means.length})</span></h4>}
          <div className="grid gap-2">
            {means.map((mean) => {
              const location = assignedLocation(mean);
              const requested = mean.status === 'demande';
              const category = categories.find((item) => item.key === mean.category);
              return (
                <article key={mean.id} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-white/5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="break-words text-base font-semibold text-slate-900 dark:text-white">{mean.name}</h4>
                      {category && <p className="mt-1 text-xs text-slate-500 dark:text-gray-400">{category.label}</p>}
                    </div>
                    <button type="button" onClick={() => remove(mean.id)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300" aria-label={`Retirer ${mean.name}`}><Trash2 className="h-4 w-4" /></button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <button type="button" onClick={() => toggleStatus(mean.id)} title="Changer le statut" aria-label={`${mean.name} : ${requested ? 'Demandé' : 'Sur place'}. Changer le statut`} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium ${requested ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'}`}>
                      {requested ? <Clock className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}{requested ? 'Demandé' : 'Sur place'}
                    </button>
                    {location ? <span className="inline-flex min-w-0 items-center gap-2 text-sm text-slate-600 dark:text-gray-300"><MapPin className="h-4 w-4 shrink-0" /><span className="break-words">{location}</span></span> : <div className="min-w-0 flex-1 sm:max-w-xs">
                        {assignableNodes.length > 0 ? <select value="" onChange={(event) => { if (event.target.value) handleAssignMean(mean, event.target.value); }} aria-label={`Affecter ${mean.name} à un secteur`} className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-blue-700 dark:border-white/15 dark:bg-[#151b27] dark:text-blue-300">
                          <option value="" disabled>Affecter à un secteur…</option>
                          {assignableNodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}
                        </select> : <button type="button" onClick={() => setActiveManager('sectors')} className="min-h-11 text-sm font-medium text-blue-700 dark:text-blue-300">Créer un secteur pour affecter</button>}
                      </div>}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ))}
      {selected.length > 0 && <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-slate-200 pt-3 text-sm text-slate-600 dark:border-white/10 dark:text-gray-300"><input type="checkbox" checked={groupBySector} onChange={(event) => setGroupBySector(event.target.checked)} className="h-4 w-4 accent-blue-600" /> Regrouper par secteur</label>}
    </section>
  );

  const sectorsPanel = (
    <div className="w-full min-w-0 space-y-3">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-slate-800 dark:text-gray-200">Secteurs</h4>
              <button
                onClick={handleAddSector}
                className="flex min-h-11 items-center gap-1 rounded-lg border border-blue-400/40 bg-blue-600 px-3 py-2 text-sm text-white transition hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Secteur
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-gray-400">
              Les secteurs créés ici sont synchronisés automatiquement avec l&apos;onglet OCT.
            </p>
            {!sectors.length && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400">
                Aucun secteur pour le moment.
              </div>
            )}
            <div className="grid grid-cols-1 items-start gap-3 pt-3 sm:grid-cols-2">
              {sectors.map((sector) => {
                const subsectors = sector.children.filter((c) => c.type === 'subsector');
                return (
                  <div key={sector.id} className="min-w-0 w-full max-w-full space-y-2 rounded-2xl border border-slate-200/80 bg-white/72 p-3 dark:border-white/10 dark:bg-black/20">
                    <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1.5">
                      <div className="relative min-w-0 w-full">
                        <input
                          value={sectorDrafts[sector.id] ?? sector.label}
                          onChange={(e) => {
                            const value = e.target.value;
                            setSectorDrafts((prev) => ({ ...prev, [sector.id]: value }));
                            setSectorValidated((prev) => ({ ...prev, [sector.id]: false }));
                          }}
                          className={`min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pr-8 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200/80 dark:border-white/10 dark:bg-white/5 dark:focus:ring-white/20 ${
                            DEFAULT_SECTOR_LABELS.includes((sectorDrafts[sector.id] ?? sector.label ?? '').toUpperCase())
                              ? 'text-slate-400 dark:text-white/60'
                              : 'text-slate-700 dark:text-white'
                          }`}
                          placeholder="Nom du secteur"
                        />
                        {sectorValidated[sector.id] && (
                          <Check className="absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-blue-400" />
                        )}
                      </div>
                      <button
                        onClick={() => {
                          const label = (sectorDrafts[sector.id] ?? sector.label).trim();
                          handleRenameNode(sector.id, label);
                          setSectorDrafts((prev) => ({ ...prev, [sector.id]: label }));
                          setSectorValidated((prev) => ({ ...prev, [sector.id]: true }));
                        }}
                        className="min-h-11 whitespace-nowrap rounded-lg border border-blue-400/40 bg-blue-600 px-3 py-2 text-xs text-white transition hover:bg-blue-500"
                      >
                        {sectorValidated[sector.id] ? 'Mettre à jour' : 'Valider'}
                      </button>
                      <button
                        onClick={() => handleDeleteNode(sector.id)}
                        className="rounded-md border border-slate-200 bg-white p-1.5 text-red-600 transition hover:bg-red-50 dark:border-white/10 dark:bg-white/5 dark:text-red-300 dark:hover:bg-red-500/20"
                        title="Supprimer le secteur"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setSubsectorOpen((prev) => ({ ...prev, [sector.id]: !prev[sector.id] }))}
                        className="col-span-3 flex w-full items-center justify-between rounded-md border border-slate-200 bg-slate-100 px-2 py-1 text-[10px] text-slate-600 transition hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
                      >
                        <span className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-gray-300">Sous-secteurs</span>
                        <ChevronDown
                          className={`h-3 w-3 text-slate-500 transition-transform dark:text-gray-300 ${subsectorOpen[sector.id] ? 'rotate-180' : 'rotate-0'}`}
                        />
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {subsectorOpen[sector.id] && (
                        <>
                          {!subsectors.length && (
                            <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-500">
                              Aucun sous-secteur.
                            </div>
                          )}
                          {subsectors.map((sub) => (
                            <div key={sub.id} className="flex flex-wrap items-center gap-1.5">
                              <input
                                value={sub.label}
                                onChange={(e) => handleRenameNode(sub.id, e.target.value)}
                                className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-200/80 dark:border-white/10 dark:bg-white/5 dark:text-white dark:focus:ring-white/20 sm:w-56"
                                placeholder="Nom du sous-secteur"
                              />
                              <button
                                onClick={() => handleDeleteNode(sub.id)}
                                className="rounded-md border border-slate-200 bg-white p-1.5 text-red-600 transition hover:bg-red-50 dark:border-white/10 dark:bg-white/5 dark:text-red-300 dark:hover:bg-red-500/20"
                                title="Supprimer le sous-secteur"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            onClick={() => handleAddSubsector(sector.id)}
                            className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 transition hover:bg-slate-100 dark:border-white/20 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Ajouter un sous-secteur
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

  );

  const recueilPanel = (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 space-y-3 bg-white pb-3 dark:bg-[#0f121a]">
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 dark:border-white/15">
          <Search className="h-4 w-4 text-slate-400" />
          <input value={catalogueSearch} onChange={(event) => setCatalogueSearch(event.target.value)} placeholder="FPT, VSAV, groupe…" aria-label="Rechercher un moyen" className="min-h-12 w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white" />
        </label>
        <div className="flex flex-wrap gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Catégorie du catalogue</span>
            <select value={catalogueCategory} onChange={(event) => setCatalogueCategory(event.target.value)} className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700 dark:border-white/15 dark:bg-[#151b27] dark:text-gray-200">
              <option value="all">Toutes les catégories</option>
              {categories.map((category) => <option key={category.key} value={category.key}>{category.label}</option>)}
            </select>
          </label>
          <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-white/5" role="group" aria-label="Statut des nouveaux moyens">
            {(['sur_place', 'demande'] as const).map((status) => <button key={status} type="button" aria-pressed={newMeanStatus === status} onClick={() => setNewMeanStatus(status)} className={`min-h-9 rounded-md px-3 text-xs font-medium ${newMeanStatus === status ? 'bg-white text-blue-700 shadow-sm dark:bg-white/10 dark:text-blue-300' : 'text-slate-500 dark:text-gray-400'}`}>{status === 'sur_place' ? 'Sur place' : 'Demandé'}</button>)}
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-gray-400">Un appui ajoute un moyen. Touchez à nouveau pour en ajouter un autre.</p>
      </div>
      {!categories.some((category) => (catalogueCategory === 'all' || catalogueCategory === category.key) && meansByCategory[category.key]?.length) && <p className="py-6 text-center text-sm text-slate-500 dark:text-gray-400">Aucun moyen trouvé.</p>}
      {categories.filter((category) => catalogueCategory === 'all' || category.key === catalogueCategory).map((category) => {
        const means = meansByCategory[category.key] || [];
        if (!means.length) return null;
        return <section key={category.key} className="space-y-2">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-gray-400">{category.label}</h4>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {means.map((mean) => {
              const count = selected.filter((item) => item.name === mean.name && item.category === category.key).length;
              const infoId = `${category.key}:${mean.name}`;
              const expanded = openInfoCard?.id === infoId;
              return <div key={infoId} className="min-w-0 rounded-xl border border-slate-200 dark:border-white/10">
                <button type="button" onClick={() => addMean({ name: mean.name, category: category.key })} aria-label={`Ajouter ${mean.name}`} className={`flex min-h-16 w-full items-center justify-between gap-2 rounded-t-xl px-3 py-3 text-left transition hover:bg-blue-50 dark:hover:bg-blue-500/10 ${count ? 'bg-blue-50/60 dark:bg-blue-500/10' : ''}`}>
                  <span className="min-w-0 break-words text-sm font-semibold text-slate-900 dark:text-white">{mean.name}<span className="mt-1 block text-[11px] font-normal text-slate-500 dark:text-gray-400">{mean.isGroup ? 'Groupe constitué' : category.key === 'exterieurs' ? 'Partenaire' : 'Moyen'}{count > 0 && ` · ${count} ajouté${count > 1 ? 's' : ''}`}</span></span>
                  <Plus className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                </button>
                <button type="button" aria-expanded={expanded} onClick={() => setOpenInfoCard(expanded ? null : { id: infoId, title: mean.name, fullName: mean.fullName, capabilities: mean.capabilities })} className="flex min-h-9 w-full items-center justify-between border-t border-slate-100 px-3 text-[11px] text-slate-500 dark:border-white/5 dark:text-gray-400">Capacités <ChevronDown className={`h-3 w-3 ${expanded ? 'rotate-180' : ''}`} /></button>
                {expanded && <p className="break-words px-3 pb-3 text-xs leading-relaxed text-slate-600 dark:text-gray-300">{mean.fullName && <strong className="mb-1 block">{mean.fullName}</strong>}{mean.capabilities || 'Aucune capacité renseignée.'}</p>}
              </div>;
            })}
          </div>
        </section>;
      })}
    </div>
  );

  const assignmentPanel = (
    <div className="space-y-5">
      <p className="text-sm text-slate-500 dark:text-gray-400">Choisissez le secteur, puis cochez les moyens à lui affecter.</p>
      <label className="block space-y-2 text-sm font-medium text-slate-700 dark:text-gray-200">
        <span>Secteur de destination</span>
        <select value={assignmentTarget} onChange={(event) => setAssignmentTarget(event.target.value)} disabled={!assignableNodes.length} className="min-h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-slate-900 dark:border-white/15 dark:bg-[#151b27] dark:text-white">
          <option value="" disabled>{assignableNodes.length ? 'Choisir un secteur…' : 'Aucun secteur disponible'}</option>
          {assignableNodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}
        </select>
      </label>
      {!assignableNodes.length && <button type="button" onClick={() => { setReturnToAssignment(true); setActiveManager('sectors'); }} className="min-h-11 text-sm font-medium text-blue-600 dark:text-blue-400">Créer un secteur</button>}
      <div className="space-y-2">
        {unassignedCount === 0 && <p className="py-4 text-sm text-slate-500 dark:text-gray-400">{selected.length ? 'Tous les moyens sont déjà affectés.' : 'Ajoutez d’abord des moyens.'}</p>}
        {selected.filter((mean) => !octTree || !meanExistsInTree(octTree, mean.id)).map((mean) => {
          const assigned = false;
          return <label key={mean.id} className={`flex min-h-16 items-center gap-3 rounded-xl border p-3 ${assignmentIds.includes(mean.id) && !assigned ? 'border-blue-300 bg-blue-50 dark:border-blue-500/40 dark:bg-blue-500/10' : 'border-slate-200 dark:border-white/10'} ${assigned ? 'opacity-60' : 'cursor-pointer'}`}>
            <input type="checkbox" disabled={assigned} checked={!assigned && assignmentIds.includes(mean.id)} onChange={(event) => setAssignmentIds((prev) => event.target.checked ? [...prev, mean.id] : prev.filter((id) => id !== mean.id))} className="h-5 w-5 accent-blue-600" />
            <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold text-slate-900 dark:text-white">{mean.name}</p><p className="text-xs text-slate-500 dark:text-gray-400">{mean.status === 'demande' ? 'Demandé' : 'Sur place'}</p></div>
            <span className="max-w-[45%] break-words text-xs text-slate-500 dark:text-gray-400">{assignedLocation(mean) || 'À affecter'}</span>
          </label>;
        })}
      </div>

    </div>
  );
  const managerTitle = activeManager === 'catalogue' ? 'Ajouter des moyens' : activeManager === 'sectors' ? 'Gérer les secteurs' : 'Affecter les moyens';
  const managerDialog = activeManager ? (
    <ViewportModal onClose={() => setActiveManager(null)} closeOnBackdrop>
      <div ref={managerRef} role="dialog" aria-modal="true" aria-labelledby="means-manager-title" onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const elements = managerRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]');
        if (!elements?.length) return;
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }} className="flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0f121a]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10 sm:px-6">
          <h3 id="means-manager-title" className="text-lg font-semibold text-slate-900 dark:text-white">{managerTitle}</h3>
          <button type="button" onClick={() => setActiveManager(null)} aria-label="Fermer la fenêtre" className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-gray-300 dark:hover:bg-white/10"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
          {activeManager === 'catalogue' ? recueilPanel : activeManager === 'sectors' ? sectorsPanel : assignmentPanel}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-[#151b27] sm:px-6">
          <span role="status" className="text-sm text-slate-500 dark:text-gray-400">{activeManager === 'catalogue' ? `${selected.length} moyens sélectionnés${lastAdded ? ` · ${lastAdded} ajouté` : ''}` : activeManager === 'sectors' ? `${sectors.length} secteurs` : `${assignmentIds.filter((id) => selected.some((mean) => mean.id === id) && (!octTree || !meanExistsInTree(octTree, id))).length} moyens à affecter`}</span>
          {activeManager === 'assignment' ? <button type="button" disabled={!assignmentTarget || !assignableNodes.some((node) => node.id === assignmentTarget) || !assignmentIds.some((id) => selected.some((mean) => mean.id === id) && (!octTree || !meanExistsInTree(octTree, id)))} onClick={() => {
            selected.filter((mean) => assignmentIds.includes(mean.id)).forEach((mean) => handleAssignMean(mean, assignmentTarget));
            setActiveManager(null);
          }} className="min-h-12 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40">Confirmer l’affectation</button> : <button type="button" onClick={() => { if (returnToAssignment && activeManager === 'sectors') { setReturnToAssignment(false); setActiveManager('assignment'); } else setActiveManager(null); }} className="min-h-12 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700">{returnToAssignment && activeManager === 'sectors' ? 'Retour à l’affectation' : 'Voir les moyens'}</button>}
        </div>
      </div>
    </ViewportModal>
  ) : null;

  const content = (
    <div className="space-y-5 p-3 sm:p-5">
      <div className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Gestion des moyens">
        <button type="button" onClick={() => setActiveManager('catalogue')} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-2 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 sm:flex-row sm:gap-2"><Plus className="h-5 w-5" /> Ajouter<span className="hidden sm:inline">des moyens</span></button>
        <button type="button" onClick={() => setActiveManager('sectors')} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10 sm:flex-row sm:gap-2"><MapPin className="h-5 w-5" /> Secteurs</button>
        <button type="button" onClick={() => openAssignment()} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10 sm:flex-row sm:gap-2"><ArrowRight className="h-5 w-5" /> Affecter</button>
      </div>
      {selectionPanel}
      {managerDialog}
    </div>
  );

  if (inline) {
    return (
      <div className="w-full overflow-visible bg-white/80 dark:bg-[#0f121a] border border-slate-200/80 dark:border-white/10 rounded-2xl shadow-sm dark:shadow-lg flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-white/10">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Moyens</h3>
        </div>
        {content}
      </div>
    );
  }

  return (
    <ViewportModal onClose={onClose}>
      <div className="flex w-full max-w-6xl max-h-[calc(100dvh-1.5rem)] flex-col overflow-y-auto rounded-2xl border border-slate-200/80 bg-white/90 shadow-2xl dark:border-white/10 dark:bg-[#0f121a] sm:max-h-[calc(100dvh-2rem)]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-white/10">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Ajouter des moyens</h3>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-slate-700 dark:text-gray-400 dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        {content}
      </div>
    </ViewportModal>
  );
};

export default MeansModal;
