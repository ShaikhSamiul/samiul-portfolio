# GEMINI.md — Ground Truth & Anti-Hallucination Guidelines

This document is the source of truth for all AI coding assistants in this repository. It says what the project is, how it is built and which rules keep it correct. If this document and the code disagree, the code is right: correct the document.

---

## 1. Project Overview & Identity

- **Project**: Samiul Shaikh's personal developer portfolio
- **Owner**: Samiul Shaikh (full-stack developer and MCA student)
- **Email**: `shaikhsamiul2005@gmail.com`
- **GitHub**: [github.com/ShaikhSamiul](https://github.com/ShaikhSamiul)
- **LinkedIn**: [linkedin.com/in/shaikh-samiul-31a854271/](https://www.linkedin.com/in/shaikh-samiul-31a854271/)
- **Repository**: `https://github.com/ShaikhSamiul/samiul-portfolio.git`

### The look

- One surface under one sun. It is noon at the top and evening at the end. `src/lib/day.js` decides the colour of the ground and where every shadow falls. Only the theatre (`wine`), the running computer (`night`) and the last section (`sunset`) have a colour of their own.
- Three objects stand for three apps: a printed page, a theatre seat and a graphics card.
- Yellow (`--color-marker`) marks an answer or something the visitor chose. Do not use it as decoration.
- Letters are large, heavy and condensed, and they fill the full width. The font is "Portfolio Sans".
- Every animation shows something that happens: a part clicks in, a pen marks a line, a seat folds down. Nothing fades in just because it came into view.
- The owner does not want the page to look AI-made. Stay away from a pastel colour for each section, dark pages with neon glow, glass panels, purple gradients, grids of equal cards, badges, numbered sections, small uppercase labels above headings, and technical-looking data that nobody measured.

---

## 2. Directory & Workspace Structure

```
Portfolio/                         # Workspace root & Git repository
├── GEMINI.md                      # This file
├── AGENTS.md                      # Rules for code and style
├── README.md                      # For visitors of the repository
├── .github/workflows/checks.yml   # What GitHub checks on every push
└── animated-portfolio/            # Vite + React application
    ├── package.json               # Dependencies & npm scripts
    ├── vite.config.js             # React, Tailwind, and tags for search engines and link previews
    ├── eslint.config.js           # ESLint 10 flat configuration
    ├── playwright.config.js       # The browsers that the page is checked in
    ├── index.html                 # Entry point, description, text for browsers without JavaScript
    ├── README.md                  # How to run it and change the content
    ├── ARCHITECTURE.md            # How the code works
    ├── GEMINI.md                  # Short rules for this folder
    ├── public/
    │   ├── favicon.svg, apple-touch-icon.png, social.jpg
    │   ├── resume.pdf
    │   └── stills/                # The pen, the window, and pictures for browsers without 3D
    ├── tests/                     # Unit tests (node --test)
    │   └── browser/               # Checks in real browsers (Playwright)
    └── src/
        ├── main.jsx               # Waits for the font, then renders
        ├── App.jsx                # Lenis, the preloader lock, the order of the sections
        ├── index.css              # Tailwind v4 @theme, all styles, custom cursors
        ├── data.js                # People, projects, parts, tools and facts
        ├── fonts/                 # Two small fonts and their licenses
        ├── components/
        │   ├── Preloader.jsx      # A pen stroke behind the name that shows real progress
        │   ├── Nav.jsx            # Menu that takes the colour of the section behind it
        │   ├── Opening.jsx        # The name and the three objects
        │   ├── Work.jsx           # One sentence that leads to the three apps
        │   ├── DocumentAnalyzer.jsx
        │   ├── SeatBooking.jsx
        │   ├── ComputerShop.jsx
        │   ├── Tools.jsx          # A wall of tools and what each project uses them for
        │   ├── About.jsx          # Education along a ruler
        │   ├── Ask.jsx            # "Ask this page": the section and the small bar
        │   ├── Contact.jsx        # The address and the paper plane
        │   ├── Kinetic.jsx        # Large letters that fill the line
        │   ├── Pen.jsx            # The marker and its strokes
        │   ├── Doubt.jsx          # The question mark it draws when there is no answer
        │   ├── Fact.jsx           # A sentence that "Ask this page" can find
        │   ├── Daylight.jsx       # The ground, and the sun for everything that is not 3D
        │   └── Stage.jsx          # The canvas
        ├── lib/                   # Rules, geometry, scrolling, stores, the time of day
        └── stage/                 # Everything that uses Three.js
```

---

## 3. Strict Anti-Hallucination Rules

### Rule 1: No Routing / Multi-Page Hallucinations
- **This is a Single Page Application (SPA)**. There is **NO** `react-router`, `wouter`, `next.js` or other router installed.
- Navigation uses section IDs and the helpers in `src/lib/scroll.js`:
  - `#top` -> `Opening.jsx`
  - `#work` -> `Work.jsx`
  - `#document-analyzer` -> `DocumentAnalyzer.jsx`
  - `#seat-booking` -> `SeatBooking.jsx`
  - `#computer-shop` -> `ComputerShop.jsx`
  - `#tools` -> `Tools.jsx`
  - `#about` -> `About.jsx`
  - `#ask` -> `Ask.jsx`
  - `#contact` -> `Contact.jsx`
- Do not create multi-page routes or import router hooks.

### Rule 2: Tailwind CSS v4 (NOT v3)
- The project runs **Tailwind CSS v4** (`@tailwindcss/vite` and `tailwindcss` `^4.2.4`).
- **NO `tailwind.config.js` or `postcss.config.js` exists**. Do not attempt to create or read them.
- Configuration is in `src/index.css` via `@import "tailwindcss";` and `@theme { ... }`.
- Linear gradients use `bg-linear-to-r`, not `bg-gradient-to-r`.
- Fonts are registered in `@theme` as `--font-sans`, `--font-serif` and `--font-mono`. No font is loaded from another website.

### Rule 3: No `App.css`
- All styles are in `src/index.css` and Tailwind utility classes. `src/App.css` does not exist.

### Rule 4: Lenis + GSAP Scroll Synchronization
- Smooth scrolling is managed by `lenis`. The old package `@studio-freight/lenis` is gone.
- There is one Lenis instance, in `App.jsx`. It runs in GSAP's ticker, together with the 3D scenes.
- Lenis does **not** intercept `scrollIntoView`. Use `jump`, `goTo` or `followLink` from `src/lib/scroll.js`.
- **Preloader Lock Lifecycle**:
  1. `App.jsx` creates Lenis and calls `stop()` at once, so nobody can scroll yet.
  2. `Preloader.jsx` shows the real progress of fonts, 3D code and the first picture. It waits five seconds at most.
  3. It calls `onReveal`, and the entrance starts. Then it calls `onComplete`.
  4. `App.jsx` sets `loading` to `false`, calls `start()` and goes to the section in the address, if there is one.

### Rule 5: Only True Claims
- Everything the page says must be true and possible to check. Do not invent numbers, years of experience, skill levels, customers or awards.
- The saved answers and the handbook text in `data.js` are word for word from the real app. Do not rewrite them.
- Say so when something is simulated, as the seat section does with its other visitors.
- Two people built the computer shop in 2025, and the owner rebuilt it alone. The page says so, and that has to stay.

### Rule 6: 3D Stays in `src/stage/`
- Every object is drawn by code. There are no model files and no texture downloads.
- React and the scenes only share the stores in `src/stage/link.js`, which must not import Three.js.
- The page has to work without 3D and with reduced motion. Check both after a change.

---

## 4. Development Commands

Always execute npm commands inside the `animated-portfolio/` directory:

```bash
cd "animated-portfolio"

npm run dev       # Vite dev server
npm test          # Unit tests
npm run test:browser -- --project=chrome   # The finished page in Chrome
npm run lint      # ESLint
npm run build     # Production build (outputs to dist/)
npm run preview   # Shows the production build
```
