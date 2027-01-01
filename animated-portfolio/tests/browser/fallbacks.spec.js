import { expect, test } from './page.js';

test('the 3D scenes start where the browser can draw them', async ({ page, visit }) => {
  await visit();
  const able = await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2')));
  test.skip(!able, 'This computer cannot draw 3D in this browser.');
  await expect(page.locator('.opening')).not.toHaveClass(/is-still/);
  // The scene shows this name when the graphics card has landed.
  await expect(page.locator('[data-label="card"]')).toBeVisible();
});

test.describe('without 3D', () => {
  test.beforeEach(({ page }) => page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(kind, ...rest) { return kind.startsWith('webgl') ? null : real.call(this, kind, ...rest); };
  }));

  test('still pictures take the place of the scenes', async ({ page, visit }) => {
    await visit();
    for (const picture of ['opening', 'computer', 'plane']) {
      const image = page.locator(`img[src="/stills/${picture}.webp"]`);
      await image.scrollIntoViewIfNeeded();
      await expect(image).toBeVisible();
      await expect.poll(() => image.evaluate(({ naturalWidth }) => naturalWidth)).toBeGreaterThan(0);
    }
  });

  test('the seats are buttons', async ({ page, visit }) => {
    await visit('#seat-booking');
    const seat = page.locator('.seat-map [data-status="free"]').first(), name = await seat.getAttribute('data-seat');
    await seat.click();
    await expect(page.getByRole('button', { name: `Seat ${name}, yours` })).toBeVisible();
  });
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing waits for an animation', async ({ page, visit }) => {
    await visit();
    for (const sentence of await page.locator('[data-fact], .ask-field, .object-label').all()) {
      await sentence.scrollIntoViewIfNeeded();
      await expect(sentence).toBeVisible();
      const faded = () => sentence.evaluate((element) => {
        for (let part = element; part; part = part.parentElement) if (Number(getComputedStyle(part).opacity) < 1) return part.className;
        return null;
      });
      await expect.poll(faded).toBe(null);
    }
  });
});
