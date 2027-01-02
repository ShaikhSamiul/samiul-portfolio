import { platform } from 'node:process';
import { facts, savedAnswers } from '../../src/data.js';
import { expect, expectOnTop, scrolled, test } from './page.js';

/** What the keyboard is on, in the words of a screen reader. */
const focused = (page) => page.evaluate(() => {
  const control = document.activeElement;
  return (control.ariaLabel || control.labels?.[0]?.textContent || control.textContent).trim();
});

/** In Safari, Tab only stops at links if you switch that on in the settings. Outside of Linux, its engine does the same here. */
const needsLinks = (browserName) => test.skip(browserName === 'webkit' && platform !== 'linux', 'Here, Tab leaves out links in this browser.');

test('the first stop leads past the menu', async ({ page, browserName, visit }) => {
  needsLinks(browserName);
  await visit();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to my work' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expectOnTop(page, 'work');
});

test('Tab reaches everything, from the menu to the last link', async ({ page, browserName, visit }) => {
  needsLinks(browserName);
  await visit();
  const stops = [];
  while (stops.length < 90 && stops.at(-1) !== 'Back to the top') {
    await page.keyboard.press('Tab');
    stops.push(await focused(page));
  }
  // In this order, with other controls in between.
  const expected = [
    'Skip to my work', 'Work', 'Tools', 'About', 'Contact', 'Resume', 'See my work', 'Open my resume',
    ...savedAnswers.map(({ question }) => question), 'Open Document Analyzer',
    'Race for a seat', 'Open Seat booking', 'Open a second window', 'Open the computer shop',
    'Your question', 'Find the answer', 'Write an email', 'Copy the address', 'See my GitHub', 'LinkedIn', 'Back to the top',
  ];
  let reached = 0;
  for (const stop of stops) if (stop === expected[reached]) reached += 1;
  expect(expected.slice(reached), `not reached in this order. Tab stopped at: ${stops.join(' | ')}`).toEqual([]);
});

test('a question leads to its sentence, and Back returns', async ({ page, visit }) => {
  await visit();
  await page.keyboard.press('/');
  await expect(page.locator('#quick-question')).toBeFocused();
  await page.keyboard.type('do you write tests');
  await page.keyboard.press('Enter');
  const sentence = page.getByText(facts.tests.text, { exact: true }).and(page.locator('[data-fact]'));
  await expect(sentence).toHaveClass(/is-found/);
  await expect(sentence).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.page-pen .pen-strokes > path')).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect.poll(() => scrolled(page)).toBe(0);
});

test('whoever types on right away does not lose a letter', async ({ page, visit }) => {
  await visit();
  const field = page.locator('#quick-question');
  /** All keys at once, so most of them come before the browser draws its next picture. */
  const type = (first, text) => Promise.all([first, ...text].map((key) => page.keyboard.press(key)));
  await type('/', 'redis');
  await expect(field).toHaveValue('redis');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Ask again' }).focus();
  await type('Enter', 'mca');
  await expect(field).toHaveValue('mca');
});

test('arrow keys move between the seats, and Enter takes one', async ({ page, visit }) => {
  await visit('#seat-booking');
  const seat = page.locator('[data-seat]:focus');
  await page.locator('[data-seat="C4"]').focus();
  // Simulated visitors take seats too, so go on until one is free.
  do await page.keyboard.press('ArrowRight'); while (await seat.getAttribute('data-status') !== 'free');
  const name = await seat.getAttribute('data-seat');
  await page.keyboard.press('Enter');
  await expect(seat).toHaveAttribute('data-status', 'mine');
  await expect(page.locator('.hall-status').getByRole('status')).toHaveText(`Nobody else can take ${name} until the time is up.`);
});
