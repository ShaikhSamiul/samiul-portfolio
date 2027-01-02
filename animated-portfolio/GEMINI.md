# GEMINI.md — Animated Portfolio Application Guidelines

This file is automatically loaded by Antigravity whenever working inside `animated-portfolio/`.

Refer to the parent `../GEMINI.md` for overall project rules, and adhere strictly to the local component and development rules below. `ARCHITECTURE.md` explains how the code works.

---

## Key Invariants for `animated-portfolio/`

1. **Framework**: React 19 + Vite 8 (ESM only, `"type": "module"`).
2. **Styling**: Tailwind CSS v4 using `@tailwindcss/vite`.
   - All custom styles and cursor SVGs are in `src/index.css`.
   - Do **NOT** create `src/App.css` or a `tailwind.config.js`.
   - The 3D canvas lies between the large letters (`z-10`) and all other words (`z-30`). A new block of text needs `relative z-30`, or an object may cover it.
3. **Smooth Scroll & Animation**:
   - Lenis (`lenis`) handles the mouse wheel in `src/App.jsx`. It is paused with `stop()` while the page loads and resumed with `start()` when `Preloader.jsx` calls `onComplete`.
   - Every jump goes through `src/lib/scroll.js` (`jump`, `goTo`, `followLink`).
   - All `useGSAP` instances scope to a component ref (`scope: root`), so that they clean up after themselves.
   - Check `reducedMotion()` before you start an animation, and leave everything in its final place when it is true.
4. **Data Management**:
   - People, projects, parts, tools and facts are in `src/data.js`.
   - "Ask this page" only answers with sentences from `facts`. Each one has to be on the page inside `<Fact id="...">`.
5. **3D**:
   - Scenes are in `src/stage/` and use no React. One unit is 10 cm, except for the curtain, which is as large as the window.
   - Light comes from `createSun`, so that it follows the time of day like the rest of the page.
   - Functions that build a scene get `pause`. Call it between heavy steps, so that the page never stands still.
   - Share shapes with `once()` and merge parts that have the same material.
6. **Linting Rules**:
   - Flat ESLint config in `eslint.config.js`.
   - In React 19, do not import unused `React` from `'react'`. Use named imports like `import { useState, useEffect, useRef } from 'react'`.
7. **Before you finish**: `npm test`, `npm run lint` and `npm run test:browser -- --project=chrome` pass, and you have looked at a phone and a laptop window. GitHub runs the same checks on every push, also in Firefox and WebKit.
