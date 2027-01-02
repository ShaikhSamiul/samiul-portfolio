// What all browser checks share.
import { expect, test as base } from '@playwright/test';

export { expect };

/** Browsers complain when there is no graphics card. That says something about the computer, not about the page. */
const ABOUT_GRAPHICS = /webgl|gpu|three\./i;
/** The large letters change their own height when the window gets a new width. Safari mentions it, and nothing is missing. */
const RESIZED_ITSELF = 'ResizeObserver loop completed with undelivered notifications.';

export const test = base.extend({
  /** Milliseconds from one picture to the next. A slow computer without a graphics card needs about 500. 0 means as fast as this one can. */
  pictureTime: [0, { option: true }],
  /** Opens the page, or the section in `hash`, and waits until it can be used. Any error on the page fails the check. */
  visit: async ({ page, pictureTime }, provide) => {
    const errors = [];
    if (pictureTime) await page.addInitScript((time) => {
      window.requestAnimationFrame = (draw) => setTimeout(() => draw(performance.now()), time);
      window.cancelAnimationFrame = (id) => clearTimeout(id);
    }, pictureTime);
    await provide(async (hash = '', tab = page) => {
      tab.on('pageerror', ({ message }) => { if (message !== RESIZED_ITSELF) errors.push(message); });
      tab.on('console', (message) => { if (message.type() === 'error' && !ABOUT_GRAPHICS.test(message.text())) errors.push(message.text()); });
      await tab.goto(`/${hash}`);
      // The preloader holds the page until the first picture is there, but not longer than five seconds.
      await expect(tab.locator('html:not(.lenis-stopped) .nav.is-shown')).toBeVisible({ timeout: 40_000 });
      return tab;
    });
    expect(errors, 'errors on the page').toEqual([]);
  },
});

export const scrollTo = (page, y) => page.evaluate((top) => window.scrollTo(0, top), y);
export const scrolled = (page) => page.evaluate(() => Math.round(window.scrollY));

/** A section has arrived where its links lead, and nothing pulls it away again. For most of them, that is the top of the window. */
export async function expectOnTop(page, id) {
  const top = () => page.evaluate((name) => {
    const section = document.getElementById(name);
    return Math.round(Math.abs(section.getBoundingClientRect().top - parseFloat(getComputedStyle(section).scrollMarginTop)));
  }, id);
  await expect.poll(top, `#${id} should be at the top of the window`).toBeLessThan(6);
  await page.waitForTimeout(400);
  expect(await top(), `#${id} should stay there`).toBeLessThan(6);
}
