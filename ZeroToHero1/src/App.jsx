import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

const LAYER_ORDER = ["STG", "INT_DV", "INT_SAT", "INT_HUB", "CNT", "ACL"];
const UPSTREAM_LAYERS = ["STG", "INT_DV", "INT_SAT", "INT_HUB", "CNT"];

const FILTER_OPTIONS = [
  { key: "all", label: "All" },
  { key: "fact", label: "Facts" },
  { key: "dimension", label: "Dimensions" },
  { key: "needs_review", label: "Needs review" },
];

const STATUS_OPTIONS = [
  { value: "verified", label: "Verified" },
  { value: "needs_review", label: "Needs review" },
  { value: "source_unclear", label: "Source unclear" },
];

const REFRESH_OPTIONS = ["Streaming", "Hourly", "Daily", "Weekly", "Monthly", "Manual"];

const LAYER_STYLES = {
  STG: "bg-gray-100 text-gray-700 border border-gray-200",
  INT_DV: "bg-purple-100 text-purple-700 border border-purple-200",
  INT_SAT: "bg-blue-100 text-blue-700 border border-blue-200",
  INT_HUB: "bg-blue-50 text-blue-700 border border-blue-300",
  CNT: "bg-amber-100 text-amber-700 border border-amber-200",
  ACL: "bg-green-100 text-green-700 border border-green-200",
};

const STATUS_STYLES = {
  verified: "bg-[#DCFCE7] text-[#15803D]",
  needs_review: "bg-[#FEF3C7] text-[#B45309]",
  source_unclear: "bg-[#FEE2E2] text-[#B91C1C]",
};

const TYPE_STYLES = {
  Fact: "bg-[#DBEAFE] text-[#1D4ED8]",
  Dimension: "bg-[#CCFBF1] text-[#0F766E]",
};

const INITIAL_DATA = [
  {
    id: 1,
    acl_table: "ACL_DIM_DISTRIBUTOR",
    type: "Dimension",
    source_system: "ERP",
    refresh: "Daily",
    owner: "TBD",
    status: "verified",
    notes: "",
    lineage: [
      { layer: "STG", table: "STG_DISTRIBUTOR" },
      { layer: "INT_DV", table: "INT_DV_DISTRIBUTOR" },
      { layer: "INT_SAT", table: "INT_SAT_DISTRIBUTOR" },
      { layer: "INT_HUB", table: "INT_HUB_DISTRIBUTOR" },
      { layer: "CNT", table: "CNT_DIM_DISTRIBUTOR" },
    ],
  },
  {
    id: 2,
    acl_table: "ACL_FACT_SALES",
    type: "Fact",
    source_system: "CRM",
    refresh: "Daily",
    owner: "TBD",
    status: "needs_review",
    notes: "Source mapping not fully confirmed",
    lineage: [
      { layer: "STG", table: "STG_SALES" },
      { layer: "INT_DV", table: "INT_DV_SALES" },
      { layer: "INT_SAT", table: "INT_SAT_SALES" },
      { layer: "INT_HUB", table: "INT_HUB_SALES" },
      { layer: "CNT", table: "CNT_FACT_SALES" },
    ],
  },
];

const blankForm = () => ({
  acl_table: "",
  type: "Fact",
  source_system: "",
  refresh: "Daily",
  owner: "",
  status: "verified",
  notes: "",
  lineage: [{ layer: "STG", table: "" }],
});

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function statusLabel(status) {
  return STATUS_OPTIONS.find((option) => option.value === status)?.label ?? status;
}

function highlightText(text, query) {
  const display = String(text ?? "");
  const normalizedQuery = query.trim();

  if (!normalizedQuery) {
    return display;
  }

  const regex = new RegExp(`(${escapeRegExp(normalizedQuery)})`, "ig");
  const parts = display.split(regex);

  return parts.map((part, index) => {
    const isMatch = part.toLowerCase() === normalizedQuery.toLowerCase();

    return isMatch ? (
      <mark key={`${part}-${index}`} className="rounded-sm bg-yellow-200 px-0.5">
        {part}
      </mark>
    ) : (
      <span key={`${part}-${index}`}>{part}</span>
    );
  });
}

function getSearchableString(entry) {
  return [
    entry.acl_table,
    entry.type,
    entry.source_system,
    entry.refresh,
    entry.owner,
    entry.status,
    statusLabel(entry.status),
    entry.notes,
    ...entry.lineage.flatMap((node) => [node.layer, node.table]),
  ]
    .join(" ")
    .toLowerCase();
}

function matchesFilters(entry, filter, searchTerm) {
  const matchesType =
    filter === "all" ||
    (filter === "fact" && entry.type === "Fact") ||
    (filter === "dimension" && entry.type === "Dimension") ||
    (filter === "needs_review" && entry.status === "needs_review");

  if (!matchesType) {
    return false;
  }

  if (!searchTerm.trim()) {
    return true;
  }

  return getSearchableString(entry).includes(searchTerm.trim().toLowerCase());
}

function buildLineage(entry) {
  return [...entry.lineage, { layer: "ACL", table: entry.acl_table }];
}

function App() {
  const [entries, setEntries] = useState(INITIAL_DATA);
  const [activeFilter, setActiveFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [focusedLayer, setFocusedLayer] = useState("ALL");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formState, setFormState] = useState(blankForm());

  const stats = useMemo(() => {
    const facts = entries.filter((entry) => entry.type === "Fact").length;
    const dimensions = entries.filter((entry) => entry.type === "Dimension").length;
    const needsReview = entries.filter((entry) => entry.status === "needs_review").length;

    return {
      total: entries.length,
      facts,
      dimensions,
      needsReview,
    };
  }, [entries]);

  const filteredEntries = useMemo(
    () => entries.filter((entry) => matchesFilters(entry, activeFilter, searchTerm)),
    [entries, activeFilter, searchTerm]
  );

  const openDrawerForCreate = () => {
    setEditingId(null);
    setFormState(blankForm());
    setDrawerOpen(true);
  };

  const openDrawerForEdit = (entry) => {
    setEditingId(entry.id);
    setFormState({
      acl_table: entry.acl_table,
      type: entry.type,
      source_system: entry.source_system,
      refresh: entry.refresh,
      owner: entry.owner,
      status: entry.status,
      notes: entry.notes,
      lineage: entry.lineage.length
        ? entry.lineage
        : [
            {
              layer: "STG",
              table: "",
            },
          ],
    });
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingId(null);
    setFormState(blankForm());
  };

  const updateFormField = (field, value) => {
    setFormState((current) => ({ ...current, [field]: value }));
  };

  const updateLineageNode = (index, key, value) => {
    setFormState((current) => ({
      ...current,
      lineage: current.lineage.map((node, nodeIndex) =>
        nodeIndex === index ? { ...node, [key]: value } : node
      ),
    }));
  };

  const addLineageNode = () => {
    setFormState((current) => ({
      ...current,
      lineage: [...current.lineage, { layer: "STG", table: "" }],
    }));
  };

  const removeLineageNode = (index) => {
    setFormState((current) => {
      if (current.lineage.length === 1) {
        return current;
      }

      return {
        ...current,
        lineage: current.lineage.filter((_, nodeIndex) => nodeIndex !== index),
      };
    });
  };

  const saveEntry = () => {
    if (!formState.acl_table.trim()) {
      return;
    }

    const lineage = formState.lineage
      .map((node) => ({
        layer: node.layer,
        table: node.table.trim().toUpperCase(),
      }))
      .filter((node) => node.table)
      .sort((a, b) => UPSTREAM_LAYERS.indexOf(a.layer) - UPSTREAM_LAYERS.indexOf(b.layer));

    const payload = {
      acl_table: formState.acl_table.trim().toUpperCase(),
      type: formState.type,
      source_system: formState.source_system.trim(),
      refresh: formState.refresh,
      owner: formState.owner.trim(),
      status: formState.status,
      notes: formState.notes.trim(),
      lineage,
    };

    if (editingId !== null) {
      setEntries((current) =>
        current.map((entry) => (entry.id === editingId ? { ...entry, ...payload } : entry))
      );
    } else {
      const nextId = entries.length > 0 ? Math.max(...entries.map((entry) => entry.id)) + 1 : 1;
      setEntries((current) => [...current, { id: nextId, ...payload }]);
    }

    closeDrawer();
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#111827]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Data Lineage Registry</h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              ACL facts and dimensions with full upstream lineage from STG through CNT.
            </p>
          </div>

          <button
            type="button"
            onClick={openDrawerForCreate}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium hover:bg-[#F9FAFB]"
          >
            <Plus size={16} />
            Add table
          </button>
        </header>

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total tables" value={stats.total} />
          <StatCard label="Facts count" value={stats.facts} />
          <StatCard label="Dimensions count" value={stats.dimensions} />
          <StatCard
            label="Needs review count"
            value={stats.needsReview}
            highlighted={stats.needsReview > 0}
          />
        </section>

        <section className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
          <div className="flex flex-col gap-4 border-b border-[#E5E7EB] p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {FILTER_OPTIONS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setActiveFilter(option.key)}
                  className={`rounded-md border px-3 py-1.5 text-sm ${
                    activeFilter === option.key
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-[#E5E7EB] bg-white text-[#111827] hover:bg-[#F9FAFB]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:max-w-sm">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search across metadata and lineage"
                className="w-full rounded-lg border border-[#E5E7EB] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#9CA3AF]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-white text-xs uppercase tracking-wide text-[#6B7280]">
                  <th className="px-4 py-3">ACL Table</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Source System</th>
                  <th className="px-4 py-3">Refresh</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredEntries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-[#6B7280]">
                      No table entries match the current filter.
                    </td>
                  </tr>
                )}

                {filteredEntries.map((entry) => (
                  <RegistryRow
                    key={entry.id}
                    entry={entry}
                    isExpanded={expandedId === entry.id}
                    onToggleExpand={() => {
                      setExpandedId((current) => (current === entry.id ? null : entry.id));
                      setFocusedLayer("ALL");
                    }}
                    onEdit={() => openDrawerForEdit(entry)}
                    focusedLayer={focusedLayer}
                    setFocusedLayer={setFocusedLayer}
                    searchTerm={searchTerm}
                    onSearchFromNode={(tableName) => {
                      setSearchTerm(tableName);
                      setActiveFilter("all");
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/25">
          <aside className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold">
                  {editingId !== null ? "Edit table entry" : "Add table entry"}
                </h2>
                <p className="text-sm text-[#6B7280]">
                  Update ACL metadata and upstream lineage in-memory.
                </p>
              </div>

              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-md p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
                aria-label="Close drawer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5 px-5 py-5">
              <InputField label="ACL table name">
                <input
                  value={formState.acl_table}
                  onChange={(event) => updateFormField("acl_table", event.target.value)}
                  className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                  placeholder="ACL_FACT_REVENUE"
                />
              </InputField>

              <div className="grid gap-4 sm:grid-cols-2">
                <InputField label="Type">
                  <select
                    value={formState.type}
                    onChange={(event) => updateFormField("type", event.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                  >
                    <option value="Fact">Fact</option>
                    <option value="Dimension">Dimension</option>
                  </select>
                </InputField>

                <InputField label="Source system">
                  <input
                    value={formState.source_system}
                    onChange={(event) => updateFormField("source_system", event.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                    placeholder="ERP"
                  />
                </InputField>

                <InputField label="Refresh frequency">
                  <select
                    value={formState.refresh}
                    onChange={(event) => updateFormField("refresh", event.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                  >
                    {REFRESH_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </InputField>

                <InputField label="Owner">
                  <input
                    value={formState.owner}
                    onChange={(event) => updateFormField("owner", event.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                    placeholder="Data Engineering"
                  />
                </InputField>

                <InputField label="Status">
                  <select
                    value={formState.status}
                    onChange={(event) => updateFormField("status", event.target.value)}
                    className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                  >
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </InputField>
              </div>

              <InputField label="Notes">
                <textarea
                  value={formState.notes}
                  onChange={(event) => updateFormField("notes", event.target.value)}
                  rows={3}
                  className="w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                  placeholder="Mapping notes"
                />
              </InputField>

              <div className="rounded-lg border border-[#E5E7EB] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Lineage builder</h3>
                  <button
                    type="button"
                    onClick={addLineageNode}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] px-2.5 py-1 text-xs hover:bg-[#F9FAFB]"
                  >
                    <Plus size={14} />
                    Add row
                  </button>
                </div>

                <div className="space-y-3">
                  {formState.lineage.map((node, index) => (
                    <div key={`lineage-${index}`} className="grid gap-2 sm:grid-cols-[140px_1fr_auto]">
                      <select
                        value={node.layer}
                        onChange={(event) =>
                          updateLineageNode(index, "layer", event.target.value)
                        }
                        className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                      >
                        {UPSTREAM_LAYERS.map((layer) => (
                          <option key={layer} value={layer}>
                            {layer}
                          </option>
                        ))}
                      </select>

                      <input
                        value={node.table}
                        onChange={(event) => updateLineageNode(index, "table", event.target.value)}
                        className="rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-[#9CA3AF]"
                        placeholder="Table name"
                      />

                      <button
                        type="button"
                        onClick={() => removeLineageNode(index)}
                        className="rounded-md border border-[#E5E7EB] p-2 text-[#6B7280] hover:bg-[#F9FAFB]"
                        aria-label="Remove row"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-[#E5E7EB] bg-white px-5 py-4">
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-lg border border-[#E5E7EB] px-4 py-2 text-sm hover:bg-[#F9FAFB]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEntry}
                className="rounded-lg border border-[#111827] bg-[#111827] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                {editingId !== null ? "Save changes" : "Create table"}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function RegistryRow({
  entry,
  isExpanded,
  onToggleExpand,
  onEdit,
  focusedLayer,
  setFocusedLayer,
  searchTerm,
  onSearchFromNode,
}) {
  const lineageNodes = buildLineage(entry);

  return (
    <>
      <tr
        onClick={onToggleExpand}
        className="cursor-pointer border-b border-[#E5E7EB] hover:bg-[#F9FAFB]"
      >
        <td className="px-4 py-3 font-medium">{highlightText(entry.acl_table, searchTerm)}</td>
        <td className="px-4 py-3">
          <span className={`rounded-full px-2 py-1 text-xs font-medium ${TYPE_STYLES[entry.type]}`}>
            {highlightText(entry.type, searchTerm)}
          </span>
        </td>
        <td className="px-4 py-3">{highlightText(entry.source_system || "-", searchTerm)}</td>
        <td className="px-4 py-3">{highlightText(entry.refresh || "-", searchTerm)}</td>
        <td className="px-4 py-3">{highlightText(entry.owner || "-", searchTerm)}</td>
        <td className="px-4 py-3">
          <span
            className={`rounded-full px-2 py-1 text-xs font-medium ${STATUS_STYLES[entry.status]}`}
          >
            {highlightText(statusLabel(entry.status), searchTerm)}
          </span>
        </td>
        <td className="px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onEdit();
              }}
              className="rounded-md border border-[#E5E7EB] p-1.5 text-[#6B7280] hover:bg-white"
              aria-label="Edit row"
            >
              <Pencil size={14} />
            </button>

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onToggleExpand();
              }}
              className="rounded-md border border-[#E5E7EB] p-1.5 text-[#6B7280] hover:bg-white"
              aria-label="Expand row"
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          </div>
        </td>
      </tr>

      {isExpanded && (
        <tr className="border-b border-[#E5E7EB] bg-[#F3F4F6]">
          <td colSpan={7} className="px-4 py-4">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {["ALL", ...LAYER_ORDER].map((layer) => (
                <button
                  key={`${entry.id}-${layer}`}
                  type="button"
                  onClick={() => setFocusedLayer(layer)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    focusedLayer === layer
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-[#D1D5DB] bg-white text-[#4B5563]"
                  }`}
                >
                  {layer === "ALL" ? "All layers" : layer}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white p-3">
              <div className="flex min-w-max items-center gap-2">
                {lineageNodes.map((node, index) => {
                  const dimmed = focusedLayer !== "ALL" && focusedLayer !== node.layer;

                  return (
                    <div key={`${node.layer}-${node.table}-${index}`} className="contents">
                      <div
                        className={`rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 transition ${
                          dimmed ? "opacity-35" : "opacity-100"
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${LAYER_STYLES[node.layer]}`}
                          >
                            {node.layer}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSearchFromNode(node.table)}
                            className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
                            aria-label={`Search by ${node.table}`}
                            title="Copy table name to search"
                          >
                            <Search size={12} />
                          </button>
                        </div>
                        <p className="whitespace-nowrap text-sm font-medium">
                          {highlightText(node.table, searchTerm)}
                        </p>
                      </div>

                      {index < lineageNodes.length - 1 && (
                        <ChevronRight className="text-[#9CA3AF]" size={16} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function StatCard({ label, value, highlighted = false }) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        highlighted ? "border-[#FCD34D] bg-[#FEF3C7]" : "border-[#E5E7EB] bg-white"
      }`}
    >
      <p className="text-sm text-[#6B7280]">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${highlighted ? "text-[#B45309]" : "text-[#111827]"}`}>
        {value}
      </p>
    </div>
  );
}

function InputField({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
        {label}
      </span>
      {children}
    </label>
  );
}

export default App;
