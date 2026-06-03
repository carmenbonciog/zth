import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  Edit3,
  Layers3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';

const seedTables = [
  {
    id: 1,
    acl_table: 'ACL_DIM_DISTRIBUTOR',
    type: 'Dimension',
    source_system: 'ERP',
    refresh: 'Daily',
    owner: 'TBD',
    status: 'verified',
    notes: '',
    lineage: [
      { layer: 'STG', table: 'STG_DISTRIBUTOR' },
      { layer: 'INT_DV', table: 'INT_DV_DISTRIBUTOR' },
      { layer: 'INT_SAT', table: 'INT_SAT_DISTRIBUTOR' },
      { layer: 'INT_HUB', table: 'INT_HUB_DISTRIBUTOR' },
      { layer: 'CNT', table: 'CNT_DIM_DISTRIBUTOR' },
    ],
  },
  {
    id: 2,
    acl_table: 'ACL_FACT_SALES',
    type: 'Fact',
    source_system: 'CRM',
    refresh: 'Daily',
    owner: 'TBD',
    status: 'needs_review',
    notes: 'Source mapping not fully confirmed',
    lineage: [
      { layer: 'STG', table: 'STG_SALES' },
      { layer: 'INT_DV', table: 'INT_DV_SALES' },
      { layer: 'INT_SAT', table: 'INT_SAT_SALES' },
      { layer: 'INT_HUB', table: 'INT_HUB_SALES' },
      { layer: 'CNT', table: 'CNT_FACT_SALES' },
    ],
  },
];

const layerOrder = ['STG', 'INT_DV', 'INT_SAT', 'INT_HUB', 'CNT', 'ACL'];
const editableLayers = ['STG', 'INT_DV', 'INT_SAT', 'INT_HUB', 'CNT'];
const lineageStages = [['STG'], ['INT_DV'], ['INT_SAT', 'INT_HUB'], ['CNT'], ['ACL']];

const layerMeta = {
  STG: {
    label: 'Staging',
    badge: 'bg-gray-100 text-gray-700 border-gray-200',
    card: 'border-gray-200 bg-white',
  },
  INT_DV: {
    label: 'Integration / Data Vault',
    badge: 'bg-purple-100 text-purple-700 border-purple-200',
    card: 'border-purple-200 bg-purple-50/30',
  },
  INT_SAT: {
    label: 'Integration Satellite',
    badge: 'bg-blue-100 text-blue-700 border-blue-200',
    card: 'border-blue-200 bg-blue-50/40',
  },
  INT_HUB: {
    label: 'Integration Hub',
    badge: 'bg-white text-blue-800 border-blue-300',
    card: 'border-blue-300 bg-white',
  },
  CNT: {
    label: 'Conformed / Content',
    badge: 'bg-amber-100 text-amber-700 border-amber-200',
    card: 'border-amber-200 bg-amber-50/40',
  },
  ACL: {
    label: 'Access / Consumption Layer',
    badge: 'bg-green-100 text-green-700 border-green-200',
    card: 'border-green-200 bg-green-50/50',
  },
};

const statusOptions = [
  { value: 'verified', label: 'Verified' },
  { value: 'needs_review', label: 'Needs review' },
  { value: 'source_unclear', label: 'Source unclear' },
];

const refreshOptions = ['Streaming', 'Hourly', 'Daily', 'Weekly', 'Monthly', 'Manual'];
const typeOptions = ['Fact', 'Dimension'];

const statusMeta = {
  verified: {
    label: 'Verified',
    className: 'bg-[#DCFCE7] text-[#15803D] border-green-200',
  },
  needs_review: {
    label: 'Needs review',
    className: 'bg-[#FEF3C7] text-[#B45309] border-amber-200',
  },
  source_unclear: {
    label: 'Source unclear',
    className: 'bg-[#FEE2E2] text-[#B91C1C] border-red-200',
  },
};

const typeMeta = {
  Fact: 'bg-[#DBEAFE] text-[#1D4ED8] border-blue-200',
  Dimension: 'bg-[#CCFBF1] text-[#0F766E] border-teal-200',
};

const filterOptions = [
  { id: 'all', label: 'All' },
  { id: 'facts', label: 'Facts' },
  { id: 'dimensions', label: 'Dimensions' },
  { id: 'needs_review', label: 'Needs review' },
];

const emptyForm = {
  acl_table: '',
  type: 'Fact',
  source_system: '',
  refresh: 'Daily',
  owner: 'TBD',
  status: 'needs_review',
  notes: '',
  lineage: [{ layer: 'STG', table: '' }],
};

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedText({ text, query }) {
  const value = String(text ?? '');
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return value;
  }

  const regex = new RegExp(`(${escapeRegExp(trimmedQuery)})`, 'ig');
  const parts = value.split(regex);

  return parts.map((part, index) =>
    part.toLowerCase() === trimmedQuery.toLowerCase() ? (
      <mark key={`${part}-${index}`} className="rounded bg-yellow-200 px-0.5 text-[#111827]">
        {part}
      </mark>
    ) : (
      <Fragment key={`${part}-${index}`}>{part}</Fragment>
    ),
  );
}

function Badge({ children, className }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${className}`}>
      {children}
    </span>
  );
}

function getSearchableText(table) {
  return [
    table.id,
    table.acl_table,
    table.type,
    table.source_system,
    table.refresh,
    table.owner,
    statusMeta[table.status]?.label,
    table.status,
    table.notes,
    ...table.lineage.flatMap((node) => [node.layer, node.table]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function matchesFilter(table, activeFilter) {
  if (activeFilter === 'facts') return table.type === 'Fact';
  if (activeFilter === 'dimensions') return table.type === 'Dimension';
  if (activeFilter === 'needs_review') return table.status === 'needs_review';
  return true;
}

function buildLineageNodes(table) {
  return [
    ...table.lineage,
    {
      layer: 'ACL',
      table: table.acl_table,
    },
  ];
}

function StatsCard({ title, value, tone, icon }) {
  const toneClass = tone === 'amber' ? 'border-amber-200 bg-amber-50 text-[#B45309]' : 'border-[#E5E7EB] bg-white text-[#111827]';

  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${toneClass}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[#6B7280]">{title}</p>
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-2 text-[#6B7280]">{icon}</div>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight">{value}</p>
    </div>
  );
}

function LineageNode({ node, activeLayer, searchTerm, onSearchNode }) {
  const isDimmed = activeLayer !== 'ALL' && node.layer !== activeLayer;
  const meta = layerMeta[node.layer];

  return (
    <div
      className={`min-w-52 rounded-2xl border p-3 shadow-sm transition ${meta.card} ${isDimmed ? 'opacity-30 grayscale' : 'opacity-100'}`}
      title={meta.label}
    >
      <div className="flex items-start justify-between gap-3">
        <Badge className={meta.badge}>{node.layer}</Badge>
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onSearchNode(node.table);
          }}
          className="rounded-lg p-1.5 text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#111827]"
          aria-label={`Search for ${node.table}`}
        >
          <Search size={15} />
        </button>
      </div>
      <p className="mt-3 break-all font-mono text-sm font-semibold text-[#111827]">
        <HighlightedText text={node.table} query={searchTerm} />
      </p>
    </div>
  );
}

function LineageDiagram({ table, activeLayer, onLayerChange, onSearchNode, searchTerm }) {
  const allNodes = buildLineageNodes(table);

  return (
    <div className="rounded-2xl border border-[#E5E7EB] bg-[#F3F4F6] p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#111827]">Full upstream lineage</h3>
          <p className="mt-1 text-sm text-[#6B7280]">Select a layer to focus the pipeline, or search from any node.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['ALL', ...layerOrder].map((layer) => (
            <button
              key={layer}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onLayerChange(layer);
              }}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                activeLayer === layer
                  ? 'border-[#111827] bg-[#111827] text-white'
                  : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#111827] hover:text-[#111827]'
              }`}
            >
              {layer === 'ALL' ? 'All layers' : layer}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 overflow-x-auto pb-1">
        {lineageStages.map((stage, stageIndex) => {
          const stageNodes = allNodes.filter((node) => stage.includes(node.layer));

          if (stageNodes.length === 0) {
            return null;
          }

          return (
            <Fragment key={stage.join('-')}>
              <div className="flex flex-col gap-3">
                {stageNodes.map((node) => (
                  <LineageNode
                    key={`${node.layer}-${node.table}`}
                    node={node}
                    activeLayer={activeLayer}
                    searchTerm={searchTerm}
                    onSearchNode={onSearchNode}
                  />
                ))}
              </div>
              {stageIndex < lineageStages.length - 1 && <ChevronRight className="hidden shrink-0 text-[#9CA3AF] md:block" size={26} />}
            </Fragment>
          );
        })}
      </div>

      {table.notes ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-white px-4 py-3 text-sm text-[#6B7280]">
          <span className="font-semibold text-[#111827]">Notes: </span>
          <HighlightedText text={table.notes} query={searchTerm} />
        </div>
      ) : null}
    </div>
  );
}

function Drawer({ open, editingTable, onClose, onSubmit }) {
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!open) return;

    if (editingTable) {
      setForm({
        acl_table: editingTable.acl_table,
        type: editingTable.type,
        source_system: editingTable.source_system,
        refresh: editingTable.refresh,
        owner: editingTable.owner,
        status: editingTable.status,
        notes: editingTable.notes,
        lineage: editingTable.lineage.length ? editingTable.lineage.map((node) => ({ ...node })) : [{ layer: 'STG', table: '' }],
      });
    } else {
      setForm({ ...emptyForm, lineage: [{ layer: 'STG', table: '' }] });
    }
  }, [editingTable, open]);

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateLineageRow(index, field, value) {
    setForm((current) => ({
      ...current,
      lineage: current.lineage.map((node, nodeIndex) => (nodeIndex === index ? { ...node, [field]: value } : node)),
    }));
  }

  function addLineageRow() {
    setForm((current) => ({
      ...current,
      lineage: [...current.lineage, { layer: 'STG', table: '' }],
    }));
  }

  function removeLineageRow(index) {
    setForm((current) => ({
      ...current,
      lineage: current.lineage.filter((_, nodeIndex) => nodeIndex !== index),
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();

    const normalized = {
      ...form,
      acl_table: form.acl_table.trim(),
      source_system: form.source_system.trim(),
      owner: form.owner.trim() || 'TBD',
      notes: form.notes.trim(),
      lineage: form.lineage
        .map((node) => ({ layer: node.layer, table: node.table.trim() }))
        .filter((node) => node.table),
    };

    onSubmit(normalized);
  }

  return (
    <div className={`fixed inset-0 z-50 ${open ? 'pointer-events-auto' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-[#111827]/30 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />
      <aside
        className={`absolute right-0 top-0 h-full w-full max-w-xl overflow-y-auto border-l border-[#E5E7EB] bg-white shadow-2xl transition-transform duration-300 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <form onSubmit={handleSubmit} className="flex min-h-full flex-col">
          <div className="sticky top-0 z-10 border-b border-[#E5E7EB] bg-white px-6 py-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#6B7280]">Registry entry</p>
                <h2 className="mt-1 text-xl font-bold text-[#111827]">{editingTable ? 'Edit table' : 'Add table'}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E5E7EB] p-2 text-[#6B7280] transition hover:bg-[#F9FAFB] hover:text-[#111827]"
                aria-label="Close drawer"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-5 px-6 py-6">
            <label className="block">
              <span className="text-sm font-semibold text-[#111827]">ACL table name</span>
              <input
                required
                value={form.acl_table}
                onChange={(event) => updateField('acl_table', event.target.value)}
                placeholder="ACL_FACT_REVENUE"
                className="mt-2 w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold text-[#111827]">Type</span>
                <select
                  value={form.type}
                  onChange={(event) => updateField('type', event.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
                >
                  {typeOptions.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-[#111827]">Refresh frequency</span>
                <select
                  value={form.refresh}
                  onChange={(event) => updateField('refresh', event.target.value)}
                  className="mt-2 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
                >
                  {refreshOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-semibold text-[#111827]">Source system</span>
                <input
                  required
                  value={form.source_system}
                  onChange={(event) => updateField('source_system', event.target.value)}
                  placeholder="ERP"
                  className="mt-2 w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-[#111827]">Owner</span>
                <input
                  value={form.owner}
                  onChange={(event) => updateField('owner', event.target.value)}
                  placeholder="Data Platform"
                  className="mt-2 w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-sm font-semibold text-[#111827]">Status</span>
              <select
                value={form.status}
                onChange={(event) => updateField('status', event.target.value)}
                className="mt-2 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-[#111827]">Notes</span>
              <textarea
                value={form.notes}
                onChange={(event) => updateField('notes', event.target.value)}
                rows={3}
                placeholder="Add mapping notes or data quality context"
                className="mt-2 w-full rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
              />
            </label>

            <section className="rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">Lineage builder</h3>
                  <p className="mt-1 text-xs text-[#6B7280]">Add upstream layers that feed this ACL table.</p>
                </div>
                <button
                  type="button"
                  onClick={addLineageRow}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-sm font-semibold text-[#111827] transition hover:bg-[#F3F4F6]"
                >
                  <Plus size={16} />
                  Add row
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {form.lineage.map((node, index) => (
                  <div key={`${node.layer}-${index}`} className="grid gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3 sm:grid-cols-[150px_1fr_auto]">
                    <select
                      value={node.layer}
                      onChange={(event) => updateLineageRow(index, 'layer', event.target.value)}
                      className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
                      aria-label="Lineage layer"
                    >
                      {editableLayers.map((layer) => (
                        <option key={layer} value={layer}>
                          {layer}
                        </option>
                      ))}
                    </select>
                    <input
                      value={node.table}
                      onChange={(event) => updateLineageRow(index, 'table', event.target.value)}
                      placeholder="STG_CUSTOMER"
                      className="rounded-xl border border-[#E5E7EB] px-3 py-2.5 text-sm outline-none transition focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
                      aria-label="Lineage table name"
                    />
                    <button
                      type="button"
                      onClick={() => removeLineageRow(index)}
                      disabled={form.lineage.length === 1}
                      className="rounded-xl border border-[#E5E7EB] p-2.5 text-[#6B7280] transition hover:bg-red-50 hover:text-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40"
                      aria-label="Remove lineage row"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="sticky bottom-0 flex justify-end gap-3 border-t border-[#E5E7EB] bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2.5 text-sm font-semibold text-[#6B7280] transition hover:bg-[#F9FAFB] hover:text-[#111827]"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#111827] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black">
              {editingTable ? 'Save changes' : 'Add table'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

function App() {
  const [tables, setTables] = useState(seedTables);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState(seedTables[0].id);
  const [layerFilters, setLayerFilters] = useState({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTable, setEditingTable] = useState(null);

  const stats = useMemo(
    () => ({
      total: tables.length,
      facts: tables.filter((table) => table.type === 'Fact').length,
      dimensions: tables.filter((table) => table.type === 'Dimension').length,
      needsReview: tables.filter((table) => table.status === 'needs_review').length,
    }),
    [tables],
  );

  const filteredTables = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return tables.filter((table) => {
      const passesFilter = matchesFilter(table, activeFilter);
      const passesSearch = !normalizedSearch || getSearchableText(table).includes(normalizedSearch);
      return passesFilter && passesSearch;
    });
  }, [activeFilter, searchTerm, tables]);

  function openAddDrawer() {
    setEditingTable(null);
    setDrawerOpen(true);
  }

  function openEditDrawer(table) {
    setEditingTable(table);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setEditingTable(null);
  }

  function handleSubmit(formData) {
    setTables((currentTables) => {
      if (editingTable) {
        return currentTables.map((table) => (table.id === editingTable.id ? { ...table, ...formData } : table));
      }

      const nextId = currentTables.length ? Math.max(...currentTables.map((table) => table.id)) + 1 : 1;
      return [...currentTables, { id: nextId, ...formData }];
    });
    closeDrawer();
  }

  function handleNodeSearch(tableName) {
    setSearchTerm(tableName);
    setActiveFilter('all');
  }

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#111827]">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-sm font-semibold text-[#6B7280] shadow-sm">
              <Layers3 size={16} />
              Data engineering registry
            </div>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#111827]">Data Lineage Registry</h1>
            <p className="mt-3 max-w-3xl text-base text-[#6B7280]">
              Track ACL facts and dimensions with their full upstream path across STG, INT_DV, INT_SAT, INT_HUB, CNT, and ACL layers.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-black"
          >
            <Plus size={18} />
            Add table
          </button>
        </header>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard title="Total tables" value={stats.total} icon={<Database size={18} />} />
          <StatsCard title="Facts count" value={stats.facts} icon={<Layers3 size={18} />} />
          <StatsCard title="Dimensions count" value={stats.dimensions} icon={<Layers3 size={18} />} />
          <StatsCard title="Needs review count" value={stats.needsReview} tone={stats.needsReview > 0 ? 'amber' : undefined} icon={<Search size={18} />} />
        </section>

        <section className="mt-8 rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
          <div className="border-b border-[#E5E7EB] p-4 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" size={18} />
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search ACL, owner, source, status, or lineage tables"
                  className="w-full rounded-2xl border border-[#E5E7EB] bg-white py-3 pl-10 pr-10 text-sm outline-none transition placeholder:text-[#9CA3AF] focus:border-[#111827] focus:ring-2 focus:ring-[#111827]/10"
                />
                {searchTerm ? (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#9CA3AF] transition hover:bg-[#F3F4F6] hover:text-[#111827]"
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2">
                {filterOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setActiveFilter(option.id)}
                    className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      activeFilter === option.id
                        ? 'border-[#111827] bg-[#111827] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#111827] hover:text-[#111827]'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E5E7EB]">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  {['ACL Table', 'Type', 'Source System', 'Refresh', 'Owner', 'Status', 'Actions'].map((heading) => (
                    <th key={heading} className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-[#6B7280]">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] bg-white">
                {filteredTables.map((table) => {
                  const isExpanded = expandedId === table.id;
                  const activeLayer = layerFilters[table.id] || 'ALL';

                  return (
                    <Fragment key={table.id}>
                      <tr
                        onClick={() => setExpandedId(isExpanded ? null : table.id)}
                        className="cursor-pointer transition hover:bg-[#F9FAFB]"
                        aria-expanded={isExpanded}
                      >
                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                setExpandedId(isExpanded ? null : table.id);
                              }}
                              className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#6B7280] transition hover:bg-white hover:text-[#111827]"
                              aria-label={isExpanded ? `Collapse ${table.acl_table}` : `Expand ${table.acl_table}`}
                            >
                              <ChevronDown className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} size={17} />
                            </button>
                            <div>
                              <p className="font-mono text-sm font-bold text-[#111827]">
                                <HighlightedText text={table.acl_table} query={searchTerm} />
                              </p>
                              {table.notes ? (
                                <p className="mt-1 max-w-xs truncate text-xs text-[#6B7280]">
                                  <HighlightedText text={table.notes} query={searchTerm} />
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <Badge className={typeMeta[table.type]}>
                            <HighlightedText text={table.type} query={searchTerm} />
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-[#111827]">
                          <HighlightedText text={table.source_system} query={searchTerm} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-[#6B7280]">
                          <HighlightedText text={table.refresh} query={searchTerm} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-[#6B7280]">
                          <HighlightedText text={table.owner} query={searchTerm} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <Badge className={statusMeta[table.status].className}>
                            <HighlightedText text={statusMeta[table.status].label} query={searchTerm} />
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                openEditDrawer(table);
                              }}
                              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm font-semibold text-[#6B7280] transition hover:bg-[#F9FAFB] hover:text-[#111827]"
                              aria-label={`Edit ${table.acl_table}`}
                            >
                              <Edit3 size={16} />
                              Edit
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr>
                          <td colSpan={7} className="bg-[#F3F4F6] px-5 py-5">
                            <LineageDiagram
                              table={table}
                              activeLayer={activeLayer}
                              onLayerChange={(layer) => setLayerFilters((current) => ({ ...current, [table.id]: layer }))}
                              onSearchNode={handleNodeSearch}
                              searchTerm={searchTerm}
                            />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredTables.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#F9FAFB] text-[#6B7280]">
                <Search size={22} />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#111827]">No tables found</h3>
              <p className="mt-2 text-sm text-[#6B7280]">Adjust the search query or registry filter to find matching lineage.</p>
            </div>
          ) : null}
        </section>
      </main>

      <Drawer open={drawerOpen} editingTable={editingTable} onClose={closeDrawer} onSubmit={handleSubmit} />
    </div>
  );
}

export default App;
