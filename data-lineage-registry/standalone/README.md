# Data Lineage Registry — Standalone HTML build

`data-lineage-registry.html` is the **entire app in one file**. There is
no `npm`, no Node.js, no build step, no install. You open it and it
works.

It is functionally identical to the Vite app in `../src/App.jsx`:

- Stats bar (Total / Facts / Dimensions / Needs review)
- Filter pills, global search with yellow match highlighting
- Inline expandable lineage diagram per row, per-layer dimming, per-node
  search shortcut
- Add / Edit drawer with dynamic lineage builder
- All state lives in memory in the user's browser tab

## How it works

The HTML file loads everything from public CDNs at runtime:

- React 18 + ReactDOM via `https://esm.sh` (resolved through an
  `<script type="importmap">`)
- `lucide-react` icons via `https://esm.sh` (sharing the same React)
- Tailwind CSS via the official Play CDN
  (`https://cdn.tailwindcss.com`)
- `@babel/standalone` transforms the embedded JSX in the browser
- Google Fonts: Inter

**Requirements for end users**

- A modern browser (Chrome 89+, Edge 89+, Firefox 108+, Safari 16.4+ —
  basically anything from late 2023 on)
- Internet access from the browser so the CDNs and font load. If your
  network blocks `cdn.tailwindcss.com`, `esm.sh`, `unpkg.com` or
  `fonts.googleapis.com` you will need the fully-vendored variant
  (see "Fully offline" below).

## Sharing the app with the team — zero infrastructure

You do **not** need to buy hosting. Pick whichever of these you already
have:

### Option A — SharePoint document library (recommended)

1. Open the SharePoint site for your team (e.g. `Team — Documents`).
2. Drag `data-lineage-registry.html` into a document library.
3. Click the file. SharePoint will either:
   - Open it in the browser directly (Modern SharePoint, default
     behaviour for most tenants), **or**
   - Offer "Download" — depending on tenant policy. Once downloaded
     the file works by double-click (it opens in the default browser).
4. Share the file or library with the team via SharePoint's normal
   "Share" button — the same permissions that protect any other file.

> If your tenant disables inline HTML rendering for security and only
> offers download, you can also **embed the page in a SharePoint
> Page**: edit the SharePoint Page → add an **Embed** web part →
> paste the file's public URL inside an `<iframe>`. Some tenants
> additionally block iframes; in that case the download path above is
> the simplest fallback.

### Option B — Microsoft Teams "Files" tab

1. Go to the Teams channel → **Files** tab.
2. Upload `data-lineage-registry.html` there (it sits on the same
   SharePoint site under the hood).
3. Teammates click → "Open in browser" or "Download".

### Option C — OneDrive shared link

1. Drop the file into your OneDrive.
2. Right-click → **Share** → set access to "People in
   `<your-org>`".
3. Send the link. Recipients open it; OneDrive renders supported types
   and offers download for `.html`.

### Option D — any static web host you already pay for

If you have GitHub Pages, an internal Nginx, an S3 bucket, an Azure
Static Web App, an Azure Blob `$web` container, etc., just drop the file
in. No build pipeline required.

## Fully offline (no CDNs)

If your network blocks `esm.sh` / `unpkg.com` / `cdn.tailwindcss.com`,
the same file can be made fully self-contained by vendoring the runtime
dependencies. Two paths:

1. Use the Vite build in the sibling folder (`npm install && npm run
   build`) and upload the resulting `dist/` folder somewhere — that
   produces no-CDN, fully-bundled assets but does require running the
   build once.
2. Or replace the three CDN `<script>` / `<link>` tags in
   `data-lineage-registry.html` with locally-downloaded copies and
   ship them next to the HTML file in a single ZIP.

Open a ticket / ask the maintainer if you need the vendored variant
generated.

## Local preview while developing

```bash
cd standalone
python3 -m http.server 8000
# open http://localhost:8000/data-lineage-registry.html
```

You can also just double-click the file in a file manager. Most
browsers open `file://` HTML happily; a few corporate browser policies
restrict module scripts on `file://`, in which case use the tiny
`python3 -m http.server` trick above.

## Editing the seed data

Open `data-lineage-registry.html` in any text editor and look for the
`SEED_TABLES` array near the top of the embedded `<script>`. Add or
edit entries there — the file stays a single, shippable artifact.

> Note: edits made by users in the running app are kept in memory only
> (matches the Vite app behaviour). If you want changes to be persisted
> across page reloads, the natural next step is to wire the in-memory
> state to `localStorage` — happy to add that on request.
