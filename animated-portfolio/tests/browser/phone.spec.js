import { expect, expectOnTop, test } from './page.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('the menu keeps the focus until it is closed', async ({ page, visit }) => {
  await visit();
  const button = page.locator('.nav-toggle'), menu = page.locator('#menu');
  await button.tap();
  for (const name of ['Work', 'Tools', 'About', 'Ask this page', 'Contact', 'Resume']) {
    await expect(menu.getByRole('link', { name })).toBeFocused();
    await page.keyboard.press('Tab');
  }
  await expect(button).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
});

test('Tab works while the menu is still opening', async ({ page, visit }) => {
  await visit();
  // The entries appear within a quarter of a second. A key press from outside would often come too late to notice a problem.
  const reached = await page.evaluate(async () => {
    document.querySelector('.nav-toggle').click();
    await new Promise((done) => { setTimeout(done); });
    return [...document.querySelectorAll('#menu a')].map(() => {
      const stop = document.activeElement;
      stop.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      return stop.textContent;
    });
  });
  expect(reached).toEqual(['Work', 'Tools', 'About', 'Ask this page', 'Contact', 'Resume']);
});

test('a link in the menu leads to its section', async ({ page, visit }) => {
  await visit();
  await page.locator('.nav-toggle').tap();
  await page.locator('#menu').getByRole('link', { name: 'Contact' }).tap();
  await expectOnTop(page, 'contact');
  await expect(page).toHaveURL(/#contact$/);
});

test('everything is large enough for a finger', async ({ page, visit }) => {
  await visit();
  const small = await page.locator('a, button, label').evaluateAll((controls) => controls.filter((control) => {
    const { width, height } = control.getBoundingClientRect(), { display } = getComputedStyle(control);
    return width > 1 && height > 1 && height < 24 && display !== 'inline' && !control.closest('[inert], .is-hidden');
  }).map(({ textContent }) => textContent.trim()));
  expect(small, 'lower than 24 pixels').toEqual([]);
});
