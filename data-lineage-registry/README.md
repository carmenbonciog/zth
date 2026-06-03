# Data Lineage Registry

A single-page React app that catalogs ACL-layer tables (facts and dimensions)
together with their full upstream lineage across the data platform layers:

```
STG -> INT_DV -> INT_SAT / INT_HUB -> CNT -> ACL
```

There is no backend — all data is seeded as a static JSON array in
`src/App.jsx` and kept in memory with `useState`.

## Features

- Stats bar with totals for tables, facts, dimensions and "needs review"
- Filter buttons (All / Facts / Dimensions / Needs review)
- Global search across every field including upstream lineage table names,
  with yellow highlighting of matches
- Inline expandable row revealing a horizontal lineage pipeline diagram
- Per-layer filter inside the expanded row that dims non-matching nodes
- Click any lineage node's search icon to find all ACL tables that share
  that upstream table
- Add / Edit drawer (slides in from the right) with a dynamic lineage builder

## Stack

- React 19 + Vite
- Tailwind CSS v3
- lucide-react icons
- Google Fonts: Inter

## Getting started

```bash
npm install
npm run dev
```

Then open the URL printed by Vite (default http://localhost:5173).

To build a production bundle:

```bash
npm run build
npm run preview
```

## File layout

```
src/
  App.jsx     // All UI + state, single-file component tree
  index.css   // Tailwind directives, Inter font import, base styles
  main.jsx    // React entry point
```
