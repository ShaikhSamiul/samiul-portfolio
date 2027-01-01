import { expect, expectOnTop, scrolled, scrollTo, test } from './page.js';

for (const id of ['work', 'document-analyzer', 'seat-booking', 'computer-shop', 'tools', 'about', 'ask', 'contact']) {
  test(`#${id} in the address opens that section`, async ({ page, visit }) => {
    await visit(`#${id}`);
    await expectOnTop(page, id);
  });
}

// On large windows the page from the top flies to the real one. Whoever skips the flight must find it there all the same.
test('the printed page is there when you open its section directly', async ({ page, visit }) => {
  await visit('#document-analyzer');
  await expect(page.locator('.sheet')).toHaveCSS('opacity', '1');
});

test('the printed page is there when you come from below', async ({ page, visit }) => {
  await visit('#tools');
  await scrollTo(page, await page.locator('#document-analyzer').evaluate(({ offsetTop }) => offsetTop + 200));
  await expect(page.locator('.sheet')).toHaveCSS('opacity', '1');
});

test('Back and Forward lead to the places you left', async ({ page, visit }) => {
  await visit();
  await scrollTo(page, 1600);
  await page.locator('.nav').getByRole('link', { name: 'About' }).evaluate((link) => link.click());
  await expectOnTop(page, 'about');
  await page.goBack();
  await expect.poll(() => scrolled(page)).toBe(1600);
  await page.goForward();
  await expectOnTop(page, 'about');
});

test.describe('while the page is still moving after a turn of the wheel', () => {
  test.beforeEach(async ({ page, visit }) => {
    await visit();
    await page.mouse.move(700, 500);
    await scrollTo(page, 1600);
    for (let i = 0; i < 4; i += 1) await page.mouse.wheel(0, -90);
    await expect.poll(() => scrolled(page)).toBeLessThan(1600);
  });

  test('a link still leads to its section', async ({ page }) => {
    await page.locator('.nav').getByRole('link', { name: 'About' }).evaluate((link) => link.click());
    await expectOnTop(page, 'about');
  });

  test('a question still leads to its sentence', async ({ page }) => {
    await page.keyboard.press('/');
    await expect(page.locator('#quick-question')).toBeFocused();
    await page.keyboard.type('where do you live');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-fact="who"]')).toHaveClass(/is-found/);
    await expect(page.locator('[data-fact="who"]')).toBeInViewport({ ratio: 1 });
  });
});
