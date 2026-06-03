import { useMemo, useState, useRef } from "react";
import {
  Search,
  Plus,
  Pencil,
  ChevronRight,
  ChevronDown,
  X,
  Trash2,
  Database,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Layers,
  ArrowRight,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const LAYER_ORDER = ["STG", "INT_DV", "INT_SAT", "INT_HUB", "CNT", "ACL"];
const BUILDER_LAYERS = ["STG", "INT_DV", "INT_SAT", "INT_HUB", "CNT"];
const REFRESH_OPTIONS = [
  "Streaming",
  "Hourly",
  "Daily",
  "Weekly",
  "Monthly",
  "Manual",
];
const STATUS_OPTIONS = [
  { value: "verified", label: "Verified" },
  { value: "needs_review", label: "Needs review" },
  { value: "source_unclear", label: "Source unclear" },
];

const LAYER_STYLES = {
  STG: "bg-gray-100 text-gray-700 border-gray-300",
  INT_DV: "bg-purple-100 text-purple-700 border-purple-300",
  INT_SAT: "bg-blue-100 text-blue-700 border-blue-300",
  INT_HUB: "bg-white text-blue-700 border-blue-400",
  CNT: "bg-amber-100 text-amber-700 border-amber-300",
  ACL: "bg-green-100 text-green-700 border-green-300",
};

const STATUS_STYLES = {
  verified: "bg-[#DCFCE7] text-[#15803D]",
  needs_review: "bg-[#FEF3C7] text-[#B45309]",
  source_unclear: "bg-[#FEE2E2] text-[#B91C1C]",
};

const STATUS_LABELS = {
  verified: "Verified",
  needs_review: "Needs review",
  source_unclear: "Source unclear",
};

const STATUS_ICONS = {
  verified: CheckCircle2,
  needs_review: AlertTriangle,
  source_unclear: HelpCircle,
};

const TYPE_STYLES = {
  Fact: "bg-[#DBEAFE] text-[#1D4ED8]",
  Dimension: "bg-[#CCFBF1] text-[#0F766E]",
};

/* ------------------------------------------------------------------ */
/* Seed data                                                           */
/* ------------------------------------------------------------------ */

const SEED_TABLES = [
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

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function classNames(...parts) {
  return parts.filter(Boolean).join(" ");
}

function highlight(text, term) {
  const value = text == null ? "" : String(text);
  if (!term) return value;
  const trimmed = term.trim();
  if (!trimmed) return value;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${escaped})`, "gi");
  const parts = value.split(regex);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="dlr-highlight">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function matchesSearch(table, term) {
  if (!term) return true;
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    table.acl_table,
    table.type,
    table.source_system,
    table.refresh,
    table.owner,
    table.notes,
    STATUS_LABELS[table.status] || table.status,
    ...table.lineage.flatMap((n) => [n.table, n.layer]),
  ]
    .filter(Boolean)
    .join(" \u0001 ")
    .toLowerCase();
  return haystack.includes(needle);
}

function matchesTypeFilter(table, filter) {
  switch (filter) {
    case "facts":
      return table.type === "Fact";
    case "dimensions":
      return table.type === "Dimension";
    case "needs_review":
      return table.status === "needs_review";
    default:
      return true;
  }
}

/* ------------------------------------------------------------------ */
/* Small visual components                                             */
/* ------------------------------------------------------------------ */

function TypeBadge({ type }) {
  return (
    <span
      className={classNames(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        TYPE_STYLES[type] || "bg-gray-100 text-gray-700",
      )}
    >
      {type}
    </span>
  );
}

function StatusBadge({ status }) {
  const Icon = STATUS_ICONS[status] || HelpCircle;
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        STATUS_STYLES[status] || "bg-gray-100 text-gray-700",
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {STATUS_LABELS[status] || status}
    </span>
  );
}

function LayerBadge({ layer }) {
  return (
    <span
      className={classNames(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        LAYER_STYLES[layer] || "bg-gray-100 text-gray-700 border-gray-300",
      )}
    >
      {layer}
    </span>
  );
}

function StatCard({ label, value, accent }) {
  return (
    <div
      className={classNames(
        "rounded-lg border bg-white p-4 shadow-sm",
        accent ? "border-amber-300 bg-amber-50" : "border-[#E5E7EB]",
      )}
    >
      <div className="text-xs font-medium uppercase tracking-wide text-[#6B7280]">
        {label}
      </div>
      <div
        className={classNames(
          "mt-1 text-2xl font-semibold",
          accent ? "text-[#B45309]" : "text-[#111827]",
        )}
      >
        {value}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lineage diagram                                                     */
/* ------------------------------------------------------------------ */

function LineageNode({ node, term, highlightedLayer, onSearchClick }) {
  const dim =
    highlightedLayer && highlightedLayer !== "all" && highlightedLayer !== node.layer;
  return (
    <div
      className={classNames(
        "group flex items-center gap-2 rounded-lg border bg-white px-3 py-2 shadow-sm transition-opacity",
        LAYER_STYLES[node.layer],
        dim ? "opacity-30" : "opacity-100",
      )}
    >
      <LayerBadge layer={node.layer} />
      <span className="text-sm font-medium text-[#111827]">
        {highlight(node.table, term)}
      </span>
      <button
        type="button"
        title={`Find ACL tables that use ${node.table}`}
        onClick={(e) => {
          e.stopPropagation();
          onSearchClick(node.table);
        }}
        className="ml-1 rounded p-1 text-[#6B7280] hover:bg-black/5 hover:text-[#111827]"
      >
        <Search className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function LineageArrow() {
  return (
    <div className="flex items-center text-[#9CA3AF]">
      <ArrowRight className="h-4 w-4" />
    </div>
  );
}

function LineageDiagram({ table, searchTerm, onNodeSearch }) {
  const [layerFilter, setLayerFilter] = useState("all");

  const columns = useMemo(() => {
    const grouped = {
      STG: table.lineage.filter((n) => n.layer === "STG"),
      INT_DV: table.lineage.filter((n) => n.layer === "INT_DV"),
      INT_SAT_HUB: table.lineage.filter(
        (n) => n.layer === "INT_SAT" || n.layer === "INT_HUB",
      ),
      CNT: table.lineage.filter((n) => n.layer === "CNT"),
      ACL: [
        {
          layer: "ACL",
          table: table.acl_table,
        },
      ],
    };
    return [
      { key: "STG", nodes: grouped.STG },
      { key: "INT_DV", nodes: grouped.INT_DV },
      { key: "INT_SAT_HUB", nodes: grouped.INT_SAT_HUB },
      { key: "CNT", nodes: grouped.CNT },
      { key: "ACL", nodes: grouped.ACL },
    ].filter((col) => col.nodes.length > 0);
  }, [table]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-xs font-medium text-[#6B7280]">
          <Layers className="h-3.5 w-3.5" /> Per-layer filter:
        </span>
        {[
          { value: "all", label: "All layers" },
          ...LAYER_ORDER.map((l) => ({ value: l, label: l })),
        ].map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setLayerFilter(opt.value)}
            className={classNames(
              "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
              layerFilter === opt.value
                ? "border-[#111827] bg-[#111827] text-white"
                : "border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB]",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <div className="flex min-w-max items-stretch gap-3 py-2">
          {columns.map((col, colIdx) => (
            <div key={col.key} className="flex items-center gap-3">
              <div className="flex flex-col justify-center gap-2">
                {col.nodes.map((node, i) => (
                  <LineageNode
                    key={`${node.layer}-${node.table}-${i}`}
                    node={node}
                    term={searchTerm}
                    highlightedLayer={layerFilter}
                    onSearchClick={onNodeSearch}
                  />
                ))}
              </div>
              {colIdx < columns.length - 1 && <LineageArrow />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Table row                                                           */
/* ------------------------------------------------------------------ */

function TableRow({
  table,
  searchTerm,
  expanded,
  onToggleExpand,
  onEdit,
  onNodeSearch,
}) {
  return (
    <>
      <tr
        className="cursor-pointer border-b border-[#E5E7EB] hover:bg-[#F9FAFB]"
        onClick={onToggleExpand}
      >
        <td className="px-4 py-3 align-middle">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand();
              }}
              className="rounded p-0.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
              aria-label={expanded ? "Collapse" : "Expand"}
            >
              {expanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
            <Database className="h-4 w-4 text-[#6B7280]" />
            <span className="text-sm font-medium text-[#111827]">
              {highlight(table.acl_table, searchTerm)}
            </span>
          </div>
        </td>
        <td className="px-4 py-3 align-middle">
          <TypeBadge type={table.type} />
        </td>
        <td className="px-4 py-3 align-middle text-sm text-[#374151]">
          {highlight(table.source_system, searchTerm)}
        </td>
        <td className="px-4 py-3 align-middle text-sm text-[#374151]">
          {highlight(table.refresh, searchTerm)}
        </td>
        <td className="px-4 py-3 align-middle text-sm text-[#374151]">
          {highlight(table.owner, searchTerm)}
        </td>
        <td className="px-4 py-3 align-middle">
          <StatusBadge status={table.status} />
        </td>
        <td className="px-4 py-3 align-middle text-right">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB]"
          >
            <Pencil className="h-3.5 w-3.5" /> Edit
          </button>
        </td>
      </tr>
      {expanded && (
        <tr className="border-b border-[#E5E7EB] bg-[#F3F4F6]">
          <td colSpan={7} className="px-4 py-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                    Upstream lineage
                  </div>
                  <div className="text-sm text-[#374151]">
                    Full path from raw source to ACL exposure.
                  </div>
                </div>
                {table.notes && (
                  <div className="max-w-md rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#6B7280]">
                    <span className="font-medium text-[#374151]">Notes: </span>
                    {highlight(table.notes, searchTerm)}
                  </div>
                )}
              </div>
              <LineageDiagram
                table={table}
                searchTerm={searchTerm}
                onNodeSearch={onNodeSearch}
              />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Drawer (Add/Edit form)                                              */
/* ------------------------------------------------------------------ */

function formFromInitial(initial) {
  if (!initial) {
    return {
      acl_table: "",
      type: "Fact",
      source_system: "",
      refresh: "Daily",
      owner: "",
      status: "needs_review",
      notes: "",
      lineage: [{ layer: "STG", table: "" }],
    };
  }
  return {
    acl_table: initial.acl_table ?? "",
    type: initial.type ?? "Fact",
    source_system: initial.source_system ?? "",
    refresh: initial.refresh ?? "Daily",
    owner: initial.owner ?? "",
    status: initial.status ?? "needs_review",
    notes: initial.notes ?? "",
    lineage:
      initial.lineage && initial.lineage.length > 0
        ? initial.lineage.map((n) => ({ ...n }))
        : [{ layer: "STG", table: "" }],
  };
}

function Field({ label, required, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
        {label}
        {required && <span className="ml-1 text-[#B91C1C]">*</span>}
      </span>
      {children}
    </label>
  );
}

function TableDrawer({ initial, onClose, onSave }) {
  const [form, setForm] = useState(() => formFromInitial(initial));
  const isEditing = !!initial?.id;

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));
  const updateLineage = (idx, patch) =>
    setForm((f) => ({
      ...f,
      lineage: f.lineage.map((n, i) => (i === idx ? { ...n, ...patch } : n)),
    }));
  const addLineageRow = () =>
    setForm((f) => ({
      ...f,
      lineage: [...f.lineage, { layer: "STG", table: "" }],
    }));
  const removeLineageRow = (idx) =>
    setForm((f) => ({
      ...f,
      lineage: f.lineage.filter((_, i) => i !== idx),
    }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.acl_table.trim()) return;
    const cleaned = {
      ...form,
      acl_table: form.acl_table.trim(),
      source_system: form.source_system.trim(),
      owner: form.owner.trim(),
      notes: form.notes.trim(),
      lineage: form.lineage
        .filter((n) => n.table.trim() !== "")
        .map((n) => ({ layer: n.layer, table: n.table.trim() })),
    };
    onSave(cleaned);
  };

  return (
    <div className="fixed inset-0 z-40">
      <div
        className="absolute inset-0 bg-black/30"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-xl flex-col border-l border-[#E5E7EB] bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              {isEditing ? "Edit table" : "Add table"}
            </h2>
            <p className="text-xs text-[#6B7280]">
              {isEditing
                ? "Update the registry entry and its lineage."
                : "Register a new ACL table and its upstream lineage."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            <Field label="ACL table name" required>
              <input
                type="text"
                value={form.acl_table}
                onChange={(e) => update({ acl_table: e.target.value })}
                placeholder="ACL_FACT_..."
                required
                className="input"
              />
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Type">
                <select
                  value={form.type}
                  onChange={(e) => update({ type: e.target.value })}
                  className="input"
                >
                  <option value="Fact">Fact</option>
                  <option value="Dimension">Dimension</option>
                </select>
              </Field>
              <Field label="Source system">
                <input
                  type="text"
                  value={form.source_system}
                  onChange={(e) => update({ source_system: e.target.value })}
                  placeholder="ERP, CRM, ..."
                  className="input"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Refresh frequency">
                <select
                  value={form.refresh}
                  onChange={(e) => update({ refresh: e.target.value })}
                  className="input"
                >
                  {REFRESH_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Owner">
                <input
                  type="text"
                  value={form.owner}
                  onChange={(e) => update({ owner: e.target.value })}
                  placeholder="Team or person"
                  className="input"
                />
              </Field>
            </div>

            <Field label="Status">
              <select
                value={form.status}
                onChange={(e) => update({ status: e.target.value })}
                className="input"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Notes">
              <textarea
                value={form.notes}
                onChange={(e) => update({ notes: e.target.value })}
                rows={3}
                placeholder="Open questions, caveats, owners to confirm..."
                className="input resize-y"
              />
            </Field>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  Upstream lineage
                </label>
                <button
                  type="button"
                  onClick={addLineageRow}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add row
                </button>
              </div>
              <div className="space-y-2">
                {form.lineage.length === 0 && (
                  <div className="rounded-md border border-dashed border-[#E5E7EB] bg-[#F9FAFB] px-3 py-4 text-center text-xs text-[#6B7280]">
                    No upstream lineage. Add a row to start building.
                  </div>
                )}
                {form.lineage.map((node, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-2"
                  >
                    <select
                      value={node.layer}
                      onChange={(e) =>
                        updateLineage(idx, { layer: e.target.value })
                      }
                      className="input !w-32"
                    >
                      {BUILDER_LAYERS.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={node.table}
                      onChange={(e) =>
                        updateLineage(idx, { table: e.target.value })
                      }
                      placeholder="Table name"
                      className="input flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => removeLineageRow(idx)}
                      className="rounded p-1.5 text-[#6B7280] hover:bg-white hover:text-[#B91C1C]"
                      aria-label="Remove lineage row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <footer className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-sm font-medium text-[#374151] hover:bg-[#F3F4F6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md border border-[#111827] bg-[#111827] px-3 py-1.5 text-sm font-medium text-white hover:bg-black"
            >
              {isEditing ? "Save changes" : "Add table"}
            </button>
          </footer>
        </form>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Top-level App                                                       */
/* ------------------------------------------------------------------ */

export default function App() {
  const [tables, setTables] = useState(SEED_TABLES);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(null);
  const [drawer, setDrawer] = useState({ open: false, initial: null, seq: 0 });
  const nextIdRef = useRef(
    Math.max(0, ...SEED_TABLES.map((t) => t.id || 0)) + 1,
  );

  const filtered = useMemo(
    () =>
      tables.filter(
        (t) => matchesTypeFilter(t, typeFilter) && matchesSearch(t, searchTerm),
      ),
    [tables, typeFilter, searchTerm],
  );

  const stats = useMemo(() => {
    const facts = tables.filter((t) => t.type === "Fact").length;
    const dims = tables.filter((t) => t.type === "Dimension").length;
    const review = tables.filter((t) => t.status === "needs_review").length;
    return { total: tables.length, facts, dims, review };
  }, [tables]);

  const openAdd = () =>
    setDrawer((d) => ({ open: true, initial: null, seq: d.seq + 1 }));
  const openEdit = (table) =>
    setDrawer((d) => ({ open: true, initial: table, seq: d.seq + 1 }));
  const closeDrawer = () => setDrawer((d) => ({ ...d, open: false }));

  const handleSave = (data) => {
    setTables((prev) => {
      if (drawer.initial && drawer.initial.id) {
        return prev.map((t) =>
          t.id === drawer.initial.id ? { ...t, ...data } : t,
        );
      }
      const id = nextIdRef.current++;
      return [...prev, { id, ...data }];
    });
    closeDrawer();
  };

  const handleNodeSearch = (tableName) => {
    setSearchTerm(tableName);
  };

  const filterTabs = [
    { value: "all", label: "All", count: tables.length },
    { value: "facts", label: "Facts", count: stats.facts },
    { value: "dimensions", label: "Dimensions", count: stats.dims },
    { value: "needs_review", label: "Needs review", count: stats.review },
  ];

  return (
    <div className="min-h-full bg-[#F9FAFB] text-[#111827]">
      <header className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111827] text-white">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">
                Data Lineage Registry
              </h1>
              <p className="text-xs text-[#6B7280]">
                ACL facts and dimensions with full upstream lineage.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-md border border-[#111827] bg-[#111827] px-3 py-2 text-sm font-medium text-white hover:bg-black"
          >
            <Plus className="h-4 w-4" /> Add table
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total tables" value={stats.total} />
          <StatCard label="Facts" value={stats.facts} />
          <StatCard label="Dimensions" value={stats.dims} />
          <StatCard
            label="Needs review"
            value={stats.review}
            accent={stats.review > 0}
          />
        </section>

        <section className="mt-6 rounded-lg border border-[#E5E7EB] bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-[#E5E7EB] px-4 py-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {filterTabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setTypeFilter(tab.value)}
                  className={classNames(
                    "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                    typeFilter === tab.value
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#F9FAFB]",
                  )}
                >
                  {tab.label}
                  <span
                    className={classNames(
                      "rounded-full px-1.5 text-[10px] font-semibold",
                      typeFilter === tab.value
                        ? "bg-white/20 text-white"
                        : "bg-[#F3F4F6] text-[#6B7280]",
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search any field or lineage table..."
                className="w-full rounded-md border border-[#E5E7EB] bg-white py-2 pl-9 pr-9 text-sm placeholder-[#9CA3AF] focus:border-[#111827] focus:outline-none focus:ring-1 focus:ring-[#111827]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#111827]"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead className="bg-[#F9FAFB] text-xs uppercase tracking-wide text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3 font-medium">ACL Table</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium">Source system</th>
                  <th className="px-4 py-3 font-medium">Refresh</th>
                  <th className="px-4 py-3 font-medium">Owner</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-12 text-center text-sm text-[#6B7280]"
                    >
                      No tables match the current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((table) => (
                    <TableRow
                      key={table.id}
                      table={table}
                      searchTerm={searchTerm}
                      expanded={expandedId === table.id}
                      onToggleExpand={() =>
                        setExpandedId((cur) =>
                          cur === table.id ? null : table.id,
                        )
                      }
                      onEdit={() => openEdit(table)}
                      onNodeSearch={handleNodeSearch}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <p className="mt-4 text-xs text-[#6B7280]">
          Showing {filtered.length} of {tables.length} ACL tables.
        </p>
      </main>

      {drawer.open && (
        <TableDrawer
          key={drawer.seq}
          initial={drawer.initial}
          onClose={closeDrawer}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
