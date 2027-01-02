# AGENTS.md — Agent System Instructions & Guidelines

This document provides explicit guidelines for automated and interactive AI agents modifying the codebase in this repository.

---

## Workspace Context

- **Repository**: `samiul-portfolio` (branch: `main`)
- **Primary Application**: `animated-portfolio/` (Single Page Portfolio Website)
- **Target Audience / Purpose**: Showcase of Samiul Shaikh's full-stack development skills, AI application architectures, and interactive UI engineering.
- **Node Environment**: Node.js 20.19 or newer with ESM (Vite 8 needs it). Package manager: `npm`.
- **How the code works**: `animated-portfolio/ARCHITECTURE.md`. Read it before you change the 3D scenes, the scrolling or the large letters.

---

## Agent Behavior & Code Style Standards

### 1. Component Modularity & Scope
- All UI components live in `animated-portfolio/src/components/`.
- Rules, geometry and helpers live in `src/lib/`. Logic that works without a browser has unit tests in `tests/`, and what a visitor can do is checked in `tests/browser/`. Everything that uses Three.js lives in `src/stage/`, without React.
- React and the 3D scenes only share the stores in `src/stage/link.js`. That file must not import Three.js.
- Use functional React components with React hooks.
- For GSAP animations, use `@gsap/react`'s `useGSAP` hook with explicit ref scoping:
  ```javascript
  const containerRef = useRef(null);
  useGSAP(() => {
    // animations here
  }, { scope: containerRef });
  ```
- Do not mix inline styles with Tailwind classes unless computing dynamic values (e.g., a position on the ruler, or `--mark` for how far a marker stroke goes).

### 2. Styling Rules
- **Tailwind CSS v4**: All utility classes must be compatible with Tailwind CSS v4.
- **Custom Cursor System**: All custom cursors are defined as SVG data-URIs in `src/index.css`.
  - When introducing a new technology tag in `src/data.js`, ensure a corresponding `li[data-tech="<tag>"]` cursor definition exists in `src/index.css` or let it fallback to the default code brackets cursor (`--cursor-code`).
- **Theme Variables**: Fonts and colours are configured in `index.css` `@theme`. `--font-sans` ("Portfolio Sans") is for everything, `--font-serif` only for the document page, and `--font-mono` only for real commands. Both font files lie in `src/fonts/`.
- **Light**: The ground and every shadow follow the time of day in `src/lib/day.js`. Do not give a section or a shadow a fixed colour. `ARCHITECTURE.md` lists the attributes to use, and 3D scenes get their light from `createSun`.
- **Layers**: The 3D canvas lies between the large letters (`z-10`) and all other words (`z-30`). `ARCHITECTURE.md` lists every layer.

### 3. Scroll & Animation Lifecycle Integrity
- Lenis runs in the root `App.jsx`.
- Never create a second Lenis instance in child components.
- When triggering smooth scroll from buttons or navigation, use the helpers in `src/lib/scroll.js`:
  ```javascript
  import { followLink, goTo, jump } from '../lib/scroll.js';

  <a href="#contact" onClick={followLink}>Contact</a> // a link to a section
  goTo('contact');                                     // the same from code
  jump(element, { block: 'center' });                  // any other place
  ```
- Do not call `scrollIntoView` or `window.scrollTo` directly. Lenis does not intercept them: for a second or two after a turn of the wheel it keeps writing its own position, and the jump is lost. `jump` stops Lenis first.
- Ensure any `ScrollTrigger` instances created inside child components are cleaned up on unmount (handled automatically by `useGSAP` when scoped properly, or explicitly cleaned up via `ScrollTrigger.getAll().forEach(t => t.kill())` if declared outside `useGSAP`).

### 4. Asset Handling
- Videos: The page shows none at the moment. Put a new one under `animated-portfolio/public/videos/` and refer to it with an absolute path: `/videos/<filename>`.
- PDF resume: Placed at `animated-portfolio/public/resume.pdf`.
- Static icons / SVGs: Stored in `animated-portfolio/public/` or `src/assets/`.
- Still pictures of the 3D scenes: Stored in `animated-portfolio/public/stills/`. Renew them when an object or its light changes.

---

## Do's and Don'ts Checklist

| Do | Don't |
| :--- | :--- |
| Run all commands from `animated-portfolio/` | Run npm commands from the repository root |
| Use named imports (`import { useState } from 'react'`) | Import unused `React` default export in React 19 |
| Place styles in `src/index.css` or Tailwind classes | Add styles to `src/App.css` (it is not imported) |
| Follow Tailwind v4 syntax (`bg-linear-to-r`) | Use legacy v3 gradient syntax (`bg-gradient-to-r`) |
| Use `gsap.matchMedia()` for responsive animations | Hardcode viewport widths in GSAP timelines |
| Keep `src/data.js` as the source of project items | Hardcode project details into the sections |
| Maintain the preloader scroll lock lifecycle | Remove `lenis.stop()` or cause scroll jumps on reload |
| Write only what is true and can be checked, and label what is simulated | Invent numbers, skill levels, badges or live-looking data |
| Respect `reducedMotion()` in every new animation | Hide something that only an animation brings back |
| Run `npm test`, `npm run lint` and `npm run test:browser -- --project=chrome` after a change | Rely on them for the look: check a phone and a laptop window by eye |

