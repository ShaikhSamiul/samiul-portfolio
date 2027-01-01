import { savedAnswers } from '../../src/data.js';
import { expect, test } from './page.js';

test('the pen marks the sentence behind an answer', async ({ page, visit }) => {
  await visit('#document-analyzer');
  const { question } = savedAnswers.find(({ answer }) => answer.includes('[1s]'));
  await page.getByRole('button', { name: question }).click();
  await expect(page.locator('.answer > p:not([aria-hidden])')).toContainText('190 euros per night');
  const source = page.locator('[data-tag="1s"]'), stroke = page.locator('.analyzer-page .pen-strokes > path').last();
  // The pen comes in from the side and takes a moment.
  await expect(async () => {
    const line = await source.boundingBox(), mark = await stroke.boundingBox();
    expect(Math.abs(mark.y + mark.height / 2 - line.y - line.height / 2)).toBeLessThan(line.height / 2);
  }).toPass();
  await expect(page.getByRole('button', { name: 'Show sentence 1s' })).toBeVisible();
});

test('two windows never hold the same seat', async ({ context, visit }) => {
  const first = await visit('#seat-booking'), second = await visit('#seat-booking', await context.newPage());
  const seatIn = (tab, name) => tab.locator(`[data-seat="${name}"]`);
  // Each window has its own simulated visitors, so look for a seat that is free in both.
  const free = (tab) => tab.locator('[data-status="free"]').evaluateAll((seats) => seats.map(({ dataset }) => dataset.seat));
  const also = await free(second), name = (await free(first)).find((seat) => also.includes(seat));
  const pick = (tab) => seatIn(tab, name).evaluate((seat) => seat.click());

  await pick(first);
  await expect(seatIn(first, name)).toHaveAttribute('data-status', 'mine');
  await expect(seatIn(second, name)).toHaveAttribute('data-status', 'taken');
  await pick(second);
  await expect(second.locator('.hall-status').getByRole('status')).toHaveText(`You already hold ${name} in another window.`);
  await first.close();
  await expect(seatIn(second, name)).toHaveAttribute('data-status', 'free');
  await pick(second);
  await expect(seatIn(second, name)).toHaveAttribute('data-status', 'mine');
});

test('a part that does not fit is turned down with a reason', async ({ page, visit }) => {
  await visit('#computer-shop');
  const processor = page.locator('[data-part="processor"]');
  await processor.getByRole('radio', { name: '14 cores, LGA1851' }).check();
  await expect(processor.getByRole('status')).toHaveText('This processor needs an LGA1851 board. The board you chose has an AM5 socket.');
  await processor.getByRole('radio', { name: '8 cores, AM5' }).check();
  await expect(processor.getByRole('status')).toBeEmpty();
});

test('the computer can be switched on when everything fits', async ({ page, visit }) => {
  await visit('#computer-shop');
  const button = page.locator('.part-end').getByRole('button');
  await button.scrollIntoViewIfNeeded();
  await expect(button).toHaveText('Switch it on');
  await button.click();
  await expect(button).toHaveText('Switch it off');
  await expect(page.getByText('It runs.')).toBeVisible();
});

test('a project shows its tools and what they do', async ({ page, visit }) => {
  await visit('#tools');
  await page.locator('#tools').getByText('Seat booking', { exact: true }).click();
  await expect(page.locator('[data-tech="Redis"]')).toHaveClass(/is-used/);
  await expect(page.locator('[data-tech="Python"]')).not.toHaveClass(/is-used/);
  await expect(page.getByText('holds a seat for five minutes')).toBeVisible();
});
