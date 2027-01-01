// The name: each letter is as tall as it wants, and all of them share the full width of the line.
// The font has a width axis from 75 to 125, so letters get narrower or wider without being stretched.

const STOPS = [75, 100, 125];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Measures letters or words at three widths, in parts of the font size. */
export function measureLetters(letters, host) {
  const different = [...new Set(letters)], probe = document.createElement('span');
  probe.className = 'name-probe';
  probe.setAttribute('aria-hidden', 'true');
  // All of them at once, so that the browser lays out the page once and not once for each letter.
  for (const letter of different) for (const stop of STOPS) {
    const item = document.createElement('span');
    item.textContent = letter === ' ' ? '\u00a0' : letter;
    item.style.fontStretch = `${stop}%`;
    probe.append(item);
  }
  host.append(probe);
  const widths = Array.from(probe.children, (item) => item.getBoundingClientRect().width / 100);
  probe.remove();
  return letters.map((letter) => {
    const at = different.indexOf(letter) * STOPS.length;
    return widths.slice(at, at + STOPS.length);
  });
}

/** Width of one letter, in parts of the font size, for a setting between 75 and 125. */
export function widthAt([narrow, normal, wide], setting) {
  const s = clamp(setting, 75, 125);
  return s < 100 ? narrow + ((normal - narrow) * (s - 75)) / 25 : normal + ((wide - normal) * (s - 100)) / 25;
}

/**
 * Every new font width costs the browser about a millisecond, and a letter that grows would need one in every frame.
 * So only every second width is used, and a small stretch, less than three per cent, makes up for the difference.
 */
export function roundWidth(size, setting) {
  const stretch = 75 + Math.round((clamp(setting, 75, 125) - 75) / 2) * 2;
  return { stretch, scale: widthAt(size, setting) / widthAt(size, stretch) };
}

const total = (sizes, setting) => sizes.reduce((sum, size) => sum + widthAt(size, setting), 0);

/** The font size at which a line fills `width` with every letter at `setting`. */
export const sizeFor = (sizes, width, setting) => width / total(sizes, setting);

/**
 * Breaks a row of items into lines that all come close to `width`. `sizes` are measured like letters, for a font size of 1.
 * Every possible break is weighed, so the last line is as full as the others. Returns lists of positions and how far
 * the lines are from ideal, so that callers can compare font sizes.
 */
export function breakLines(sizes, { size, gap, width, setting = 80 }) {
  const best = [{ cost: 0, from: 0 }];
  for (let end = 1; end <= sizes.length; end += 1) {
    best[end] = { cost: Infinity, from: end - 1 };
    for (let from = end - 1; from >= 0; from -= 1) {
      const row = sizes.slice(from, end), room = width - gap * (row.length - 1), wide = (value) => total(row, value) * size;
      const alone = row.length === 1;
      if (wide(75) > room && !alone) break;
      // Lines that cannot fill the width even with the widest letters are a last resort.
      const short = Math.max(0, room - wide(125)) / width;
      const cost = best[from].cost + ((wide(setting) - room) / width) ** 2 + short * 10;
      if (cost < best[end].cost) best[end] = { cost, from };
    }
  }
  const lines = [];
  for (let end = sizes.length; end > 0; end = best[end].from) lines.unshift(Array.from({ length: end - best[end].from }, (_, i) => best[end].from + i));
  return { lines, cost: best.at(-1).cost };
}

/**
 * Finds a setting for each letter so that the line is exactly `width` wide.
 * `heights` are font sizes, `extra` makes single letters wider (0 to 50) at the cost of the others.
 */
export function fillLine(sizes, width, heights, extra = []) {
  let low = 25, high = 175;
  const settings = (base) => sizes.map((_, i) => clamp(base + (extra[i] ?? 0), 75, 125));
  const reach = (base) => settings(base).reduce((sum, setting, i) => sum + widthAt(sizes[i], setting) * heights[i], 0);
  for (let i = 0; i < 18; i += 1) {
    const middle = (low + high) / 2;
    if (reach(middle) > width) high = middle;
    else low = middle;
  }
  return settings(low);
}
