# The portfolio app

This folder holds the whole website. This guide is for anyone who wants to run it or change something on it. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the code works.

## Commands

You need Node.js 20.19 or newer. Run everything from this folder.

| Command | What it does |
| :--- | :--- |
| `npm install` | Installs what the app needs |
| `npm run dev` | Starts the site at `http://localhost:5173`. It also prints an address for phones in the same network |
| `npm test` | Runs the unit tests |
| `npm run test:browser` | Builds the site and tries it out in Chrome, Firefox and WebKit, the engine inside Safari |
| `npm run lint` | Checks the code with ESLint |
| `npm run build` | Builds the finished site into `dist/` |
| `npm run preview` | Shows the finished site on your computer |

## Changing the content

Names, links, facts, parts and tools are in [src/data.js](src/data.js). The headings and the text around them are in the sections in [src/components](src/components/).

**A tool.** Add a line to `tools` and say what it does in each project. A tool without a use doesn't belong in the list. The wall finds its own line breaks.

**A fact.** "Ask this page" can only answer with sentences from `facts`. Each one has a `text` and some questions it answers (`asks`). Show it somewhere on the page with `<Fact id="...">{facts.yourId.text}</Fact>`, so that the marker has something to mark. `npm test` tells you if one of your questions leads to a different sentence.

**A computer part.** Add an option to `parts`. The rules that compare parts are in [src/lib/fit.js](src/lib/fit.js). Processors and power supplies have their option printed on them, so those also need a picture in [src/stage/pc.js](src/stage/pc.js). A new kind of part needs a whole 3D model there.

**A project.** Each project has its own section and its own 3D object, so a fourth one is more than a new line in `projects`:

1. Write its section in `src/components/` and put it into `App.jsx`.
2. Add it to `uses` in `data.js`, and to the short lists in `Nav.jsx`, `src/lib/asking.js` and `src/lib/day.js`.
3. Build its object in `src/stage/` and give it a place in `opening.js`.

**The colours.** The ground has no fixed colour. It follows the time of day, from noon at the top to evening at the end. Change it in `LIGHT` in [src/lib/day.js](src/lib/day.js). All other colours are at the top of [src/index.css](src/index.css). `npm test` tells you if words become hard to read.

**The resume.** Replace `public/resume.pdf` and keep the name.

### What goes out of date

| When | What to change |
| :--- | :--- |
| You find a job, or look for something else | `facts.role`, and the heading in `Contact.jsx` |
| Your grade changes, or you finish your degree | `facts.who`, `facts.mca`, and the description and `noscript` text in `index.html` |
| The rebuilt computer shop goes online | its `liveUrl` and `facts.rebuild` in `data.js`, and the last paragraphs and button in `ComputerShop.jsx` |
| Document Analyzer gets more tests | the number in `facts.tests` |
| 2028 | `LAST` in `About.jsx`, the last year on the ruler |

## Pictures

- `public/social.jpg` is the preview that other sites show for a link. It should be 1200 × 630 pixels.
- `public/stills/` holds the highlighter pen, the window whose light falls on the page, and four pictures of the 3D scenes. Visitors whose browser can't show 3D see those four instead. If you change an object or its light, take new screenshots of it on a transparent background. The place of the opening pictures and of the names below them is set in `src/index.css`, next to `.opening-still`. The picture of the computer is wider than its frame, so that there is room for the shadow. Its place is set next to `.shop-still`.
- To see the page without 3D, start Chrome with `--disable-3d-apis`.

## Putting it online

On Vercel, set the root directory of the project to `animated-portfolio`. Search engines and link previews need the full address of the site, and the build takes it from `VERCEL_PROJECT_PRODUCTION_URL`. Vercel sets this variable when system environment variables are switched on for the project. On another host, add it to the build settings yourself, with your domain as its value and without `https://`.

Without it the site still works, but link previews may have no picture.

## Before you publish a change

GitHub checks every push by itself: the linter, the unit tests, a build, and then the finished page in three browsers. A green tick next to the commit means that everything passed. If something failed, there is a recording at the bottom of the run on GitHub. Download it and open it with `npx playwright show-report <file>.zip`. The steps are in [checks.yml](../.github/workflows/checks.yml).

You can run the same checks on your computer first. `npm run test:browser -- --project=chrome` uses the Chrome you have. For the other two browsers, run `npx playwright install firefox webkit` once and leave out `--project`.

These checks notice when something stops working, but not when it looks wrong. So also check by eye:

- a phone and a laptop window
- with the system setting "reduce motion" switched on
- with the keyboard only
- without 3D
