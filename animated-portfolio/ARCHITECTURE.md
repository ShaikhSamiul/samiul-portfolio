# How the app works

For developers who want to read the code or change more than a text. Paths start in `animated-portfolio/`.

## The idea

Three objects stand for three web apps: a printed page for Document Analyzer, a theatre seat for Seat booking and a graphics card for the computer shop. They stand together at the top, and each one comes back in its own section, where you can try the hard part of that app.

The page is one surface under one sun. It is noon at the top and evening at the end, and the light gives the ground its colour. Only the theatre and the running computer are dark.

Yellow marks an answer or something you chose: a sentence under the marker, your seat, a part that fits. Everything else gets its colour from paper, velvet, metal or the sun.

## Who does what

```mermaid
flowchart LR
  data["src/data.js<br/>all content"] --> components
  lib["src/lib<br/>rules, geometry, scrolling"] --> components["src/components<br/>React sections"]
  components <--> link["src/stage/link.js<br/>small stores"]
  link <--> stage["src/stage<br/>3D scenes"]
  lib --> stage
```

| Folder | What belongs there |
| :--- | :--- |
| `src/components/` | One file for each section, and the parts they share: `Kinetic` (large letters), `Pen` (the marker), `Doubt` (its question mark), `Fact`, `Nav`, `Preloader`, `Daylight`, `Stage` |
| `src/lib/` | Rules, geometry and helpers. The logic is kept apart from the browser where possible, so that it can be tested |
| `src/stage/` | Everything that uses Three.js. There is no React in this folder |
| `tests/` | Unit tests for `src/lib`. What a visitor can do is checked in `tests/browser/` |

React and the 3D scenes never call each other. They share small stores (`src/lib/store.js`), which React reads with `useStore` and the scenes with `subscribe`:

| Store in `link.js` | What it says |
| :--- | :--- |
| `stage` | whether 3D is loading, ready or off |
| `day` | what time it is on the page |
| `opening` | whether the objects may fall, and which one is under the pointer |
| `flight` | whether the flying page has landed on the real one, and whether it is away as a paper plane |
| `hall` | the seats, yours, the time left, and the requests |
| `curtain` | whether there is a curtain, whether it is in view, and whether the shop still waits behind it |
| `bench` | how many parts are in, which option each one uses, what doesn't fit, and whether the computer runs |
| `closing`, `wind` | what the paper plane does, and where it is above the address |

`link.js` must not import Three.js. The browser loads it with the first file, and the 3D code comes later.

## From loading to the first scroll

1. `main.jsx` waits for the main font, but not longer than a second. This way the large name is laid out only once.
2. `App.jsx` creates Lenis and stops it at once, so the page can't scroll yet.
3. `Stage.jsx` loads the 3D code. The stroke behind the name shows how far it is: fonts, code, first picture.
4. When the first picture is there, or after five seconds, `Preloader.jsx` calls `onReveal`. The letters stand up and the objects fall in.
5. Then it calls `onComplete`. `App.jsx` starts Lenis and goes to the section in the address, if there is one.
6. The other scenes are built while the browser has nothing else to do, the nearest one first: the hall, the curtain, the computer and the paper plane.

## One sun

`day.js` turns the scroll position into an hour, and the hour into light: the colour of the ground, the colour and strength of the sun, how high it stands, and where shadows fall. `HOURS` says what time it is in each section, and `LIGHT` describes the light at five hours. In between, everything changes gradually.

The page and the 3D scenes both use it, so a printed ruler and a 3D computer always throw their shadows the same way:

- `Daylight.jsx` writes the light into the styles of the few elements that show it. It only writes what has changed, and only near the window, because the browser works out the styles again after every change.
- `createSun` in `stage/sun.js` gives a scene its light and the floor that catches the shadows.

To add something, use these attributes. `Daylight.jsx` looks for them once, when the page starts.

| You want | In the HTML | In the styles |
| :--- | :--- | :--- |
| a shadow | `data-height`, with its height above the ground in rem | `box-shadow: var(--shadow-x) var(--shadow-y) 0 var(--shade)` |
| the colour of the ground | `data-daylight` | `background-color: var(--ground)` |

Where a dark section or the sunset begins, the edge is slanted, like the edge of a shadow.

## One canvas for the whole page

`Stage.jsx` renders one transparent canvas, and `stage.js` moves it along with the scroll position. Every scene belongs to an element with `data-stage`. `aim()` sets the scene's camera so that the scene sits exactly where that element is, in any window size.

GSAP's ticker drives everything: Lenis, the animations and the drawing. A frame is only drawn when a scene has changed or the page has moved. If drawing can't keep up, the resolution goes down a little.

The canvas lies between the large letters and the other words:

| `z-index` | Layer |
| :--- | :--- |
| -2 | the ground in the colour of the day |
| -1 | light that falls through a window, and the evening sun |
| none | the dark ground of the theatre and of the running computer |
| 5 | strokes of the marker that belongs to the whole page |
| 10 | large letters |
| 15 | the panel under the computer, on phones and tablets |
| 20 | the 3D canvas |
| 30 | words and controls |
| 50 | the pen. The canvas moves up here while the curtain or the paper plane is in front of the words |
| 60 | the menu |
| 70 | the small "Ask this page" bar |
| 100 | the skip link |

In the contact section all words are at 10, because the paper plane flies over them.

### Getting a scene ready

A graphics card can need half a second for one new shader. The page would stand still for that long, just when the scene comes into view. So `prepare.js` does two things beforehand. It compiles the shaders, one material at a time. Then it draws everything once into a single pixel outside the window, and each new shader gets a turn of its own.

The functions that build a scene get `pause`. Call `await pause()` between two heavy steps when you add something. It only waits when the page has been busy for 5 milliseconds, so you can't call it too often.

A scene can also have a `start()`. It is called when the scene can be seen for the first time, and only then should it read its store and begin to move. Somebody who jumps straight to a section arrives before its scene is ready, and would otherwise miss the entrance.

`update(seconds, rect)` runs before every picture. `seconds` is the time since the last one. On a slow computer that can be several seconds, so every movement must be able to take a step that long. Use `damp`, or split the step like `swing()` in `src/lib/curtain.js`.

If the browser takes the graphics card away, the page shows still pictures after 1.5 seconds. It goes back to 3D when the card returns.

## The sections

**Document Analyzer.** `Pen.jsx` marks lines of text. `mark()` returns a GSAP timeline, so words and strokes follow each other in the right order. `strokes.js` finds the lines and draws a slightly uneven stroke over each one. On large windows the page from the top flies here as you scroll: `sheet.js` measures every line of the real page, and `page.js` prints them on the 3D one, so nobody sees them swap.

**Seat booking.** `holds.js` has the same rule as the app's server, `SET hold:seat:C4 <visitor> NX EX 300`. `theatre.js` adds simulated visitors and the race. Between your own windows nothing is simulated: `windowLock.js` asks the browser for a lock with the Web Locks API. The browser frees it when the window closes.

**The curtain.** It closes at the end of the hall and opens on the computer shop, and back again when you scroll up. `curtain.js` in `lib` says how far it is closed at each place, so it always follows your scrolling. Only its hem swings on. The stage behind it changes at once while it is closed. Until then, `.is-waiting` shows the dark hall where the shop will be. While the curtain opens, the title of the shop and the computer stand still, and links to the shop lead to where it is open. Whoever jumps past it doesn't see it. Its folds are laid by a shader, so nothing has to be built while it moves.

**Computer shop.** `fit.js` compares the parts that are in the cabinet and returns one sentence for each one that doesn't fit. `workshop.js` only shows the result: a part clicks into place, or it stops short and turns red. Scrolling decides which part is next, but every part plays its whole move. When the computer runs, it gets dark around it, and the light comes out of the cabinet.

**Tools.** `breakLines` in `letters.js` weighs every possible way to break the list into lines, so that all lines fill the width and the last one isn't shorter.

**Ask this page.** `ask.js` compares the words of a question with the sentences in `facts`. Rare words count for more, and words with the same meaning count as one. `asking.js` then scrolls to the sentence, and the pen marks it. If nothing fits well enough, the page says so, and the pen draws a question mark.

**Contact.** `fold.js` folds the page into a paper plane, the way real paper would: every piece turns around its crease and keeps its shape. Print comes off where the paper is creased, so `plane.js` prepares one print for each fold before anything moves, and then only switches between them. While the plane flies over the address, `wind` tells the letters to duck.

You can throw the plane. `flight.js` then finds its way back. A paper plane can't turn on the spot, so its way is made of parts of circles and straight lines. "Back to the top" sends it ahead of you. It unfolds on the way, and up there `opening.js` takes the flat page over and puts it back in its place.

## Letters that fill the line

The font has a width axis from 75 to 125. `letters.js` measures each letter at three widths and then finds a setting for every letter, so that the line is exactly as wide as the page. If one letter grows, the others make room.

Two things keep this quick. Letters are placed and scaled with transforms, so the browser doesn't lay out the page again. And only every second font width is used, because each new one costs about a millisecond. A stretch of less than three percent makes up for the difference.

## Scrolling

Lenis smooths the mouse wheel, and there is only one instance, in `App.jsx`. It keeps writing its own position for a second or two after a turn of the wheel. A jump that starts in that time is cancelled, also one that uses `scrollIntoView`. So every jump goes through `src/lib/scroll.js`:

- `jump(target)` ends the scroll that is under way, then goes to an element or a position.
- `goTo(id)` goes to a section, puts it into the address and moves the keyboard focus there. With `{ seconds }` it takes that long, and whoever turns the wheel, touches the page or presses a key takes over.
- `followLink` is the click handler for links to a place on this page.
- `followHistory()` makes the browser's Back button return to where you were.

## When something is missing

| Missing | What happens |
| :--- | :--- |
| 3D (no WebGL, or the code doesn't load) | Still pictures, and no curtain. The seats become a grid of buttons |
| Motion (the visitor prefers less) | Everything stands in its final place, and choices still work. There is no curtain, and nothing to throw |
| A graphics card | Many browsers still show 3D. There are fewer pictures, but every movement takes the same time |
| A mouse | All controls work with the keyboard. The hall has a hidden grid of seat buttons for the arrow keys |
| A fast connection | The page opens after five seconds at the latest, and 3D follows |
| Web Locks | The seat demo works in one window only |
| The right to copy | The page says so and shows the address |
| JavaScript | A short text with the resume and the email address |

## Tests

`npm test` covers the logic that works without a browser: the seat rule and the race, the parts, the questions, the letters, the light, the curtain, the pen's strokes, and how the paper plane folds and flies. It also checks that words stay readable on the ground at every hour.

`npm run test:browser` opens the finished page in Chrome, Firefox and WebKit. It tries the demos, the curtain, the paper plane, the keyboard, the phone menu, links and the Back button, windows from 320 to 1920 pixels, and the page without 3D, with less motion and on a slow computer. Every check opens the page with `visit()` from `tests/browser/page.js`, which waits until the page can be used and fails if the page reports an error.

Neither of them knows what looks good, so look at visible changes yourself. The [README](README.md#before-you-publish-a-change) has a short list.
