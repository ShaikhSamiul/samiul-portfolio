import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene, ShaderLib } from 'three';
import { HOURS } from '../src/lib/day.js';
import { day } from '../src/stage/link.js';
import { createSun } from '../src/stage/sun.js';

const shine = () => createSun(new Scene(), { distance: 10, reach: 5, far: 20 });

test('on the sunny ground, lamps throw no shadows', () => {
  const shader = { fragmentShader: ShaderLib.shadow.fragmentShader };
  shine().ground.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /#if NUM_DIR_LIGHT_SHADOWS > 0/);
  // If this fails after an update of three.js, the line that sun.js takes out has a new form.
  assert.doesNotMatch(shader.fragmentShader, /#if NUM_SPOT_LIGHT_SHADOWS > 0|#include <shadowmask/);
});

test('shadows are drawn again when the sun has moved, and not for less', () => {
  const sun = shine(), { shadow } = sun.light;
  const drawn = (hour) => { shadow.needsUpdate = false; day.set({ hour }); sun.update(); return shadow.needsUpdate; };
  assert.deepEqual([HOURS.top, HOURS.top + 0.01, HOURS.top + 0.03, HOURS.top + 0.03, HOURS.contact].map(drawn), [true, false, true, false, true]);
});

test('in the dark there is no sun, and it comes back with its shadows', () => {
  const sun = shine(), { light, ground } = sun;
  day.set({ hour: HOURS['computer-shop'] });
  sun.update(0, 0.2);
  sun.cast();
  assert.equal(light.intensity, 0);
  assert.equal(ground.visible, false);
  assert.equal(light.shadow.needsUpdate, false);
  sun.update(1, 0.2);
  assert.ok(light.intensity > 0 && ground.visible && light.shadow.needsUpdate);
});
