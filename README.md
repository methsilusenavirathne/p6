# A/L Physics Paper Studio

Local-first web application for managing Sri Lankan G.C.E. A/L Physics questions (Sinhala medium + LaTeX) and composing print-ready A4 Portrait exam papers and aligned answer keys across multiple batches (`2027`, `2028`, `2029`).

## Tech Stack
- **Next.js (App Router) + TypeScript**
- **Tailwind CSS + strict `@page { size: A4 portrait; margin: 12mm; }` Print CSS**
- **SQLite + Prisma ORM** (`prisma/dev.db`)
- **KaTeX** (`$inline$` and `$$display$$` math mixed with Sinhala Unicode)
- **Fonts:** Noto Sans Sinhala & Abhaya Libre (via `next/font/google`)
- **Local Diagram Storage:** `public/uploads/diagrams/`

## Getting Started

```bash
npm install
npx prisma db push
npm run db:seed   # Optional: loads 9 sample A/L Physics questions + 1 sample paper
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Core Modules
1. **Quick Import (`/import`)** — Paste Gemini-generated tagged-text blocks separated by `===`, inspect live Sinhala + KaTeX preview cards, paste diagrams directly with `Ctrl+V`, and save all to SQLite.
2. **Split-Screen Question Editor (`/questions/new`, `/questions/[id]/edit`)** — 50/50 editor with locked `90mm` (MCQ column) / `186mm` (Structured & Essay) 1:1 A4 preview, 100%–150% zoom slider, and the Anti-Word Diagram Placement Engine (`BELOW_TEXT`, `SIDE_BY_SIDE`, `INLINE_PLACEHOLDER`, `FREE_BOX`, multiply blend, brightness/contrast, MCQ option diagrams & 1/2/5-column option grids).
3. **Question Pool (`/questions`)** — Filter by Type, Topic, Difficulty (`Hard` / `Very Hard` badges), and Usage Status (`Used in: 2027 Paper 01` badges — informational, never blocking reuse across batches).
4. **Paper Composer (`/papers`, `/papers/new`, `/papers/[id]`)** — Custom Page 1 header, live `Total | Hard | Very Hard` counters, drag-and-drop ordering, Shuffle Questions & Shuffle MCQ Options, manual Column/Page breaks, and live multi-page A4 preview.
5. **Dual Print Engine (`/papers/[id]/print` & `/papers/[id]/answers`)** — Print-ready A4 Question Paper (2-column 6mm-gap MCQ or 1-column 186mm Structured/Essay with `break-inside: avoid`) and Aligned Answer Key (Section A quick answer grid synced with shuffled options + Section B auto-compiled detailed explanations).

## Printing Tip (Chrome / Edge)
When clicking **Print / Save as A4 PDF**:
- Destination: **Save as PDF** (or your printer)
- Paper size: **A4**
- Margins: **Default** (CSS `@page` sets `12mm` automatically)
- Headers and footers: **Unchecked**
- Background graphics: **Checked**
