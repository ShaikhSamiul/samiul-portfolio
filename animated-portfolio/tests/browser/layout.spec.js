import { expect, test } from './page.js';

test('nothing sticks out of the window, from a small phone to a large screen', async ({ page, visit }) => {
  await visit();
  for (const width of [320, 360, 390, 600, 768, 1024, 1280, 1920]) {
    await test.step(`${width} pixels`, async () => {
      await page.setViewportSize({ width, height: width < 700 ? 720 : 900 });
      const outside = () => page.evaluate(() => {
        const limit = document.documentElement.clientWidth;
        return [...document.querySelectorAll('main :is(h1, h2, h3, p, li, dt, dd, a, button, input, article, .name-line)')]
          .filter((element) => !element.closest('.is-hidden, .ask-bar, .object-label'))
          .filter((element) => { const { left, right, width: wide } = element.getBoundingClientRect(); return wide > 1 && (left < -1 || right > limit + 1); })
          .map((element) => element.textContent.trim().slice(0, 40));
      });
      // The large letters need a moment to find their new widths.
      await expect.poll(outside).toEqual([]);
    });
  }
});

test('short labels stay on one line', async ({ page, visit }) => {
  await visit();
  const broken = await page.locator('.question, .nav-home, .nav-link, .tool-choice, .object-label, .button').evaluateAll((labels) => labels.filter((label) => {
    const range = document.createRange();
    range.selectNodeContents(label);
    const lines = [...range.getClientRects()].filter(({ width }) => width > 2);
    return lines.some(({ top }) => top > lines[0].top + lines[0].height / 2);
  }).map(({ textContent }) => textContent));
  expect(broken).toEqual([]);
});
