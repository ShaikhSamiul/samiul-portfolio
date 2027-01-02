import { facts } from '../../src/data.js';
import { expect, scrolled, test } from './page.js';

/** Scrolls until the top of a section is at `place`, in windows from the top of the window. The last part goes as slowly as people scroll. */
const walk = (page, id, place) => page.evaluate(([name, to]) => new Promise((done) => {
  const tall = window.innerHeight, goal = window.scrollY + document.getElementById(name).getBoundingClientRect().top - to * tall;
  if (Math.abs(goal - window.scrollY) > tall * 2) window.scrollTo(0, goal - Math.sign(goal - window.scrollY) * tall * 0.3);
  let last = performance.now();
  const go = (now) => {
    const left = goal - window.scrollY, step = Math.max(0, now - last) * 0.002 * tall;
    last = now;
    window.scrollTo(0, window.scrollY + Math.sign(left) * Math.min(Math.abs(left), step));
    if (Math.abs(left) > step) requestAnimationFrame(go); else done();
  };
  requestAnimationFrame(go);
}), [id, place]);

/** These checks are about the 3D scenes. Without a graphics card, a computer needs much longer for them. */
const needs3D = async (page) => {
  test.slow();
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'This computer cannot draw 3D in this browser.');
};

const shop = (page) => page.locator('#computer-shop');
/** The canvas comes to the front for everything that is in front of the words. */
const inFront = (page) => page.locator('.stage').evaluate((canvas) => canvas.style.zIndex === '50');

test('shadows turn and grow in the course of the day', async ({ page, visit }) => {
  await visit('#document-analyzer');
  /** How far to the right and down a shadow falls, for each unit of height. */
  const shadowOf = (name) => page.locator(name).evaluate((thing) => ['--shadow-x', '--shadow-y'].map((side) => parseFloat(getComputedStyle(thing).getPropertyValue(side)) / thing.dataset.height));
  const ground = () => page.locator('.daylight').evaluate((layer) => getComputedStyle(layer).backgroundColor);
  const early = await shadowOf('.sheet'), bright = await ground();
  await page.evaluate(() => document.getElementById('about').scrollIntoView());
  // Until the sun gets there, the ruler still has the shadow it started with.
  await expect.poll(async () => {
    const [right, down] = await shadowOf('.ruler');
    return { longer: right > early[0] * 2, further: down / right < early[1] / early[0] };
  }, 'the shadow is longer and points further to the right').toEqual({ longer: true, further: true });
  expect(await ground()).not.toBe(bright);
});

test('the curtain closes after the hall and opens on the computer shop, in both directions', async ({ page, visit }) => {
  await visit();
  await needs3D(page);
  // Once the curtain is ready, the shop waits behind it.
  await expect(shop(page)).toHaveClass(/is-waiting/, { timeout: 60_000 });
  const title = page.locator('.shop-intro');

  for (const [place, waiting, closed] of [[0.9, true, false], [-0.2, true, true], [-0.25, false, true], [-0.95, false, false], [-0.25, false, true], [-0.2, true, true], [0.9, true, false]]) {
    await test.step(`the shop is at ${place}`, async () => {
      await walk(page, 'computer-shop', place);
      await expect.poll(() => inFront(page)).toBe(closed);
      await expect(title).toHaveCSS('opacity', waiting ? '0' : '1');
      if (closed) await expect(page.locator('.nav')).toHaveAttribute('data-covered', 'true');
    });
  }
});

test.describe('on a slow computer', () => {
  test.use({ pictureTime: 500 });

  test('the curtain is out of the way just as soon', async ({ page, visit }) => {
    await visit();
    await needs3D(page);
    await expect(shop(page)).toHaveClass(/is-waiting/, { timeout: 60_000 });
    await walk(page, 'contact', 0.1);
    await expect(shop(page)).not.toHaveClass(/is-waiting/);
    // Somebody jumps back to the place right before the shop. The stage has to change there, so the curtain closes once and opens again.
    await walk(page, 'computer-shop', 0.9);
    // Without a graphics card, one picture of the cloth can take seconds. So this counts pictures.
    const pictures = await shop(page).evaluate((room) => new Promise((done) => {
      let count = 0;
      const look = () => {
        count += 1;
        const open = room.classList.contains('is-waiting') && document.querySelector('.stage').style.zIndex !== '50';
        if (open || count === 30) done(count); else requestAnimationFrame(look);
      };
      look();
    }));
    expect(pictures, 'pictures until the curtain is open again').toBeLessThan(15);
  });
});

test('an answer behind the curtain is shown with the curtain open', async ({ page, visit }) => {
  await visit();
  await page.keyboard.press('/');
  await page.keyboard.type('what does ams do');
  await page.keyboard.press('Enter');
  const sentence = page.locator('[data-fact="shop"]'), strokes = page.locator('.page-pen .pen-strokes > path');
  await expect(sentence).toHaveClass(/is-found/);
  await expect(sentence).toBeInViewport({ ratio: 1 });
  await expect(shop(page)).not.toHaveClass(/is-waiting/);
  await expect.poll(() => inFront(page)).toBe(false);
  await expect(strokes).not.toHaveCount(0);
  // The title stands still while the curtain closes again. The strokes have to stand still with it.
  const apart = async () => { const text = await sentence.boundingBox(), stroke = await strokes.first().boundingBox(); return Math.abs(text.y - stroke.y); };
  await expect.poll(apart).toBeLessThan(12);
  await page.evaluate(() => window.scrollBy(0, -80));
  await expect.poll(apart).toBeLessThan(12);
});

test('it gets dark around the computer while it runs', async ({ page, visit }) => {
  await visit('#computer-shop');
  await needs3D(page);
  const button = page.locator('.part-end').getByRole('button');
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeEnabled();
  const day = await shop(page).evaluate((room) => getComputedStyle(room).backgroundColor);
  await button.click();
  await expect(shop(page)).toHaveCSS('background-color', 'rgb(13, 18, 25)');
  await expect(page.locator('.part-end .part-name')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await button.click();
  await expect(shop(page)).toHaveCSS('background-color', day);
});

test('without an answer, the pen draws a question mark', async ({ page, visit }) => {
  await visit('#ask');
  await page.locator('#question').fill('What is the capital of France?');
  await page.keyboard.press('Enter');
  const section = page.locator('#ask');
  await expect(section.getByRole('status')).toContainText('Nothing on this page answers that.');
  await expect(section.locator('.ask-doubt .pen-strokes > path')).toHaveCount(2);
  await expect(section.locator('.ask-doubt .pen-strokes > path').last()).toHaveAttribute('d', /Z$/);
  // The pen leaves, and the next question takes the mark away.
  await expect(section.locator('.ask-doubt .pen')).toHaveCSS('opacity', '0');
  await page.locator('#question').fill('where do you live');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-fact="who"]')).toHaveClass(/is-found/);
  await expect(section.locator('.ask-doubt')).toHaveCount(0);
});

test.describe('the paper plane', () => {
  let plane;
  test.beforeEach(async ({ page, visit }) => {
    await visit('#contact');
    await needs3D(page);
    plane = page.getByRole('button', { name: 'Throw the plane' });
    await expect(plane).toHaveClass(/is-resting/, { timeout: 60_000 });
  });

  /** Lets `launch` throw the plane, and waits until it has left and rests again. On a slow computer a short flight is over before a check looks, so the page itself notes the take-off. */
  async function thereAndBack(launch) {
    await plane.evaluate((handle) => new MutationObserver((changes, observer) => {
      if (handle.classList.contains('is-resting')) return;
      handle.dataset.left = 'true';
      observer.disconnect();
    }).observe(handle, { attributeFilter: ['class'] }));
    await launch();
    await expect(plane).toHaveAttribute('data-left', 'true');
    await expect(plane).toHaveClass(/is-resting/);
  }

  test('flies and comes back, thrown with the keyboard', async ({ page }) => {
    await plane.focus();
    await thereAndBack(() => page.keyboard.press('Enter'));
    await expect(plane).toBeFocused();
  });

  test('flies and comes back, thrown by hand', async ({ page }) => {
    const { x, y, width, height } = await plane.boundingBox(), middle = [x + width / 2, y + height / 2];
    await thereAndBack(async () => {
      await page.mouse.move(...middle);
      await page.mouse.down();
      for (let i = 1; i <= 8; i += 1) await page.mouse.move(middle[0] - i * 40, middle[1] - i * 12);
      await page.mouse.up();
    });
  });

  test.describe('on a slow computer', () => {
    test.use({ pictureTime: 500 });

    test('comes back just as soon', async ({ page }) => {
      await plane.focus();
      await thereAndBack(() => page.keyboard.press('Enter'));
    });
  });

  test('takes you back to the top and becomes the page again', async ({ page }) => {
    await page.getByRole('link', { name: 'Back to the top' }).click();
    await expect.poll(() => scrolled(page)).toBe(0);
    await expect(page).toHaveURL(/#top$/);
    await expect(page.locator('#top')).toBeFocused();
    // The name of the page shows up when it stands in its place.
    await expect(page.locator('[data-label="page"]')).toBeVisible();
    await expect.poll(() => inFront(page)).toBe(false);
  });

  test('flies on alone when somebody turns the wheel on the way', async ({ page }) => {
    await page.mouse.move(700, 450);
    const end = await scrolled(page);
    await page.getByRole('link', { name: 'Back to the top' }).evaluate((link) => link.click());
    await page.waitForFunction((limit) => window.scrollY < limit, end - 300);
    await page.mouse.wheel(0, 120);
    // Nothing stays in front of the words. Only the curtain may, for somebody who happens to stop right there.
    const curtain = () => page.locator('.nav').evaluate((nav) => nav.hasAttribute('data-covered'));
    await expect.poll(async () => await inFront(page) && !await curtain()).toBe(false);
    const stopped = await scrolled(page);
    expect(stopped).toBeGreaterThan(0);
    await page.waitForTimeout(800);
    expect(Math.abs(await scrolled(page) - stopped), 'nothing pulls the page further up').toBeLessThan(200);
    // At the end of the page it lands again, ready for the next throw.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(plane).toHaveClass(/is-resting/, { timeout: 40_000 });
  });
});

test.describe('with less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('no curtain hangs in the way, and the question mark is there at once', async ({ page, visit }) => {
    await visit('#ask');
    await expect(page.locator('.shop-stand')).toHaveCount(0);
    await expect(shop(page)).not.toHaveClass(/has-curtain|is-waiting/);
    await page.locator('#question').fill('What is the capital of France?');
    await page.keyboard.press('Enter');
    await expect(page.locator('.ask-doubt .pen-strokes > path')).toHaveCount(2);
    await expect(page.locator('.ask-doubt .pen')).toHaveCSS('visibility', 'hidden');
    await page.locator('.nav').getByRole('link', { name: 'Work' }).evaluate((link) => link.click());
    await expect(page.getByText(facts.shop.text)).toHaveCSS('opacity', '1');
  });
});
