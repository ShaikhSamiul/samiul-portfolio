import { facts } from '../../src/data.js';
import { expect, test } from './page.js';

test('the headings form an outline without gaps', async ({ page, visit }) => {
  await visit();
  const levels = await page.locator('h1, h2, h3').evaluateAll((headings) => headings.map(({ tagName }) => Number(tagName[1])));
  expect(levels.filter((level) => level === 1)).toHaveLength(1);
  levels.forEach((level, i) => expect(level, `heading ${i + 1}`).toBeLessThanOrEqual((levels[i - 1] ?? 0) + 1));
});

test('a screen reader can name everything', async ({ page, visit }) => {
  await visit();
  const nameless = await page.evaluate(() => {
    const all = (selector) => [...document.querySelectorAll(selector)], ids = all('[id]').map(({ id }) => id);
    return {
      pictures: all('img').filter((image) => !image.hasAttribute('alt')).length,
      fields: all('input').filter((input) => !input.labels.length && !input.ariaLabel).length,
      controls: all('button, a').filter((control) => !control.textContent.trim() && !control.ariaLabel).length,
      repeatedIds: ids.filter((id, i) => ids.indexOf(id) !== i),
    };
  });
  expect(nameless).toEqual({ pictures: 0, fields: 0, controls: 0, repeatedIds: [] });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('links that open a new tab do not say where you came from', async ({ page, visit }) => {
  await visit();
  const rels = await page.locator('a[target=_blank]').evaluateAll((links) => links.map(({ rel }) => rel));
  expect(rels.length).toBeGreaterThan(0);
  expect(rels.filter((rel) => !rel.includes('noreferrer'))).toEqual([]);
});

test('every sentence that "Ask this page" can find is on the page once', async ({ page, visit }) => {
  await visit();
  const shown = await page.locator('[data-fact]').evaluateAll((sentences) => sentences.map(({ dataset }) => dataset.fact));
  expect(shown.toSorted()).toEqual(Object.keys(facts).toSorted());
});
