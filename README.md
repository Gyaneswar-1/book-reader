# Atelier Shelf — Interactive 3D Bookshelf & Reader

A tactile 3D bookshelf and client-side book reader built with React 19, TypeScript, Tailwind CSS v4, Three.js (`@react-three/fiber` / `@react-three/drei`), Zustand, and `epubjs`.

Everything runs entirely in your browser — no backend or database required.

## Features

- **Interactive 3D Bookshelf & Multi-Bay Shelves:** Browse oak shelves, pull volumes onto the desk with realistic page-turn physics, and overflow gracefully across shelf bays (`Bay 1 / 2`) with zero overlap.
- **Local Persistence:** Uploaded books, cover art overrides, and metadata persist in **IndexedDB**. Settings, reading progress, bookmarks, saved quotes, custom shelf order, and reading time persist in `localStorage`.
- **Formats & Richer Parsing:** Import DRM-free **`.epub`**, **`.txt`**, and **`.md`** files with inline `*italic*` / `**bold**` rendering and full chapter extraction (no 45-section cap).
- **Dynamic Pagination:** Pages automatically re-paginate when switching between **Compact**, **Editorial**, and **Large** font scales while preserving your reading spot.
- **Reader Drawer (`T` / `F`):** Table of contents, bookmarks (with a **3D crimson ribbon** on the open book!), full-text in-book search, and saved quotes with notes.
- **Shelf Manager:** Reorder spines, edit title/author/year/spine color, pair a `.epub`/`.txt`/`.md` manuscript with any web-added cover, track reading time, or delete with **Undo**.
- **Cover Search:** Fetch covers & metadata from Google Books and Open Library, automatically matching spine colors to the cover art.
- **Atmosphere & Audio Pinboard:** Switch between **Ivory / Cream / Sepia** paper stocks, **Daylight / Warm Linen / Bright Studio / Evening Study** lighting moods (complete with a glowing brass desk lamp), **Turn Sound**, **Calm Motion**, and looping Web Audio soundscapes (**Rain / Hearth / Library**).
- **Accessible 2D Mode & Touch Swipes:** Toggle between **3D** and **2D** reader views anytime, swipe to turn pages on touch devices, and press `?` for keyboard shortcuts.

## Development

```bash
npm install
npm run dev
```

Build and preview the production bundle:

```bash
npm run build
npm run preview
```

## Hosting

Because Atelier Shelf is purely static, deploy the built `dist/` folder anywhere:

- **Cloudflare Pages:** Connect your GitHub repo → Framework: `Vite`, Build command: `npm run build`, Output directory: `dist`.
- **Vercel:** Import your GitHub repo → auto-detects Vite → Deploy.
- **Netlify:** Connect your GitHub repo (`npm run build` → `dist`), or drag-and-drop `dist/` into Netlify Drop.
- **GitHub Pages:** Push to `main` and enable **Settings → Pages → Source: GitHub Actions**. The included `.github/workflows/deploy.yml` sets `VITE_BASE=/<repo-name>/` automatically.
