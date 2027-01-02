# Samiul Shaikh's portfolio

![The name Samiul Shaikh in large letters. Below it stand a printed page, a red theatre seat and a graphics card.](animated-portfolio/public/social.jpg)

A one-page portfolio. Three web apps I worked on each had one part that was hard to get right, and here you can try those parts yourself.

## What you can try

- **Ask a PDF a question.** You get the answers that Document Analyzer saved about its sample PDF, and a marker shows the exact sentences behind them.
- **Take a seat before somebody else does.** Click one, or race another visitor for it. Then open the page in a second window and click the same seat: your browser refuses it. The other visitors are simulated, but the lock between your windows is real.
- **Build a computer.** Eight parts go into the cabinet as you scroll. Choose one that doesn't belong, and the page tells you why it doesn't fit.
- **See what each project uses.** Choose a project, and its tools are marked and explained.
- **Ask the page itself.** Press `/` and ask "Where did you study?", for example. It scrolls to the sentence that answers you and marks it. It compares words, so there's no AI in this one.
- **Throw a paper plane.** At the end, a printed page folds itself into a plane. Grab it and throw it, or let it fly ahead of you back to the top.

## How it's made

React 19, Vite 8, Tailwind CSS 4, GSAP, Lenis and Three.js. Every 3D object is drawn by code, so there are no downloaded models.

If you'd like to read some code, start with one of these files:

- [letters.js](animated-portfolio/src/lib/letters.js) gives each letter its own width, so that a line always fills the page while its letters move.
- [fold.js](animated-portfolio/src/lib/fold.js) folds a sheet of paper into a plane. A test checks that the paper never stretches.
- [day.js](animated-portfolio/src/lib/day.js) makes the page one day long. While you scroll from noon to evening, every shadow turns, in the 3D scenes and on the flat page.
- [windowLock.js](animated-portfolio/src/lib/windowLock.js) uses the browser's own locks, so two windows can't hold the same seat.
- [stage.js](animated-portfolio/src/stage/stage.js) draws all 3D scenes into one canvas, and only when something changes.

[ARCHITECTURE.md](animated-portfolio/ARCHITECTURE.md) explains how the parts work together.

## Run it on your computer

You need Node.js 20.19 or newer.

```bash
git clone https://github.com/ShaikhSamiul/samiul-portfolio.git
cd samiul-portfolio/animated-portfolio
npm install
npm run dev
```

Then open `http://localhost:5173`. The [README of the app](animated-portfolio/README.md) lists the other commands and explains how to change the content.

## Folders

```
AGENTS.md, GEMINI.md     rules for AI coding assistants
animated-portfolio/      the app
├── public/              resume, pictures and icons
├── src/
│   ├── data.js          everything the page says about people, projects and tools
│   ├── components/      the sections of the page
│   ├── lib/             rules, geometry and scrolling, mostly without React
│   ├── stage/           the 3D scenes
│   └── fonts/
└── tests/               unit tests, and checks in real browsers
```

## Contact

- Email: [shaikhsamiul2005@gmail.com](mailto:shaikhsamiul2005@gmail.com)
- GitHub: [github.com/ShaikhSamiul](https://github.com/ShaikhSamiul)
- LinkedIn: [linkedin.com/in/shaikh-samiul-31a854271](https://www.linkedin.com/in/shaikh-samiul-31a854271/)

## License

© 2026 Samiul Shaikh. All rights reserved.

The two fonts are smaller versions of Mona Sans and Source Serif 4, renamed as their license asks. They stay under the SIL Open Font License, which lies next to them in [src/fonts](animated-portfolio/src/fonts/).
