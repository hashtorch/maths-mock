# Maths Mock

Single-screen, mobile-first portrait Quantitative Aptitude mock test SPA built with **Svelte 5**, **Vite**, **KaTeX** (`markdown-it` + `@vscode/markdown-it-katex`), and **html2pdf.js**.

## Exam Pattern
- **30 Questions — 15 Minutes** (30 seconds/question pace tracker, `+2` / `-0.5` marking)
- **No Resume / No Persisted Solutions**: Each session starts fresh; download the A4 **Solutions PDF** (with step-by-step KaTeX explanations, **topic-wise 30-second speed tips**, and **per-question 30s shortcuts**) immediately upon exam completion.
- **Portrait Layout**: Identical single-screen (`100dvh`, zero scrolling) portrait view on both mobile and desktop.

## Project Structure
- `src/` — Svelte 5 SPA (`src/App.svelte`, `src/styles/app.css`, `src/data/mocks/mock-30q.json`)
- `sources/questions/` — Raw `.md` question files from various sources
- `sources/images/` — Diagram images and SVGs referenced by source questions
- `docs/` — Production build output for GitHub Pages (`base: '/maths-mock/'`)

## Commands
```bash
npm install      # Install dependencies
npm run dev      # Start local dev server
npm run build    # Build production bundle into docs/
```

## GitHub Pages Hosting
In GitHub repository **Settings → Pages**, set **Source** to **Deploy from a branch**, select `main` and `/docs`.
