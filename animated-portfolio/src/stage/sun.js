// The sun of a 3D scene and the ground that catches its shadows. Both change with the time of day on the page.
import { DirectionalLight, Mesh, PlaneGeometry, ShaderChunk, ShadowMaterial, SRGBColorSpace, Vector3 } from 'three';
import { lightAt, sunAt } from '../lib/day.js';
import { lerp } from './kit.js';
import { day } from './link.js';

/** Shadows are drawn again when the sun has moved by about a pixel, and not for less. */
const STEP = 0.02;
/** Paper that lies flat gets three times as much light at noon as in the evening. Our eyes get used to that, so seen from above it stays the same. */
const LOWEST = Math.sin((17 * Math.PI) / 180);

/** What is added up on the ground. three.js counts the shadows of all lamps, even when they are switched off. In the sun, only the sun counts. */
const SHADOWS = ShaderChunk.shadowmask_pars_fragment.replace('#if NUM_SPOT_LIGHT_SHADOWS > 0', '#if 0');

/**
 * `reach` is how far around the target things cast shadows, `far` how far away the light can still find the ground.
 * In scenes that we look at from above, the ground is the page itself.
 */
export function createSun(scene, { distance, reach, far, size = far * 3, map = 2048, radius = 2, bias = -0.0005, normalBias = 0.02, above = false }) {
  const light = new DirectionalLight('#ffffff', 0), direction = new Vector3();
  light.castShadow = true;
  light.shadow.mapSize.set(map, map);
  Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far });
  Object.assign(light.shadow, { radius, bias, normalBias, autoUpdate: false });
  const shape = new PlaneGeometry(size, size);
  const ground = new Mesh(above ? shape : shape.rotateX(-Math.PI / 2), new ShadowMaterial({ transparent: true }));
  ground.material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmask_pars_fragment>', SHADOWS); };
  ground.receiveShadow = true;
  scene.add(light, light.target, ground);

  let hour = null, strength = null, drawn = null;
  const place = () => {
    light.position.copy(light.target.position).addScaledVector(direction, distance);
    light.target.updateMatrixWorld();
  };
  return {
    light,
    ground,
    /** Moves the light to what it shines on. */
    aim(point) {
      light.target.position.copy(point);
      place();
    },
    /**
     * Follows the time of day. `up` goes down to 0 when it gets dark inside a scene, and then only `glow` is left.
     * Returns whether the light has changed.
     */
    update(up = 1, glow = 0) {
      const now = day.get().hour;
      if (now === hour && up === strength) return false;
      const state = lightAt(now);
      hour = now;
      strength = up;
      light.color.setRGB(...state.sun, SRGBColorSpace);
      light.intensity = state.power * up * (above ? LOWEST / Math.sin((state.height * Math.PI) / 180) : 1);
      direction.set(...sunAt(state, { above }));
      place();
      ground.material.color.setRGB(...state.shade, SRGBColorSpace);
      ground.material.opacity = state.depth * up;
      ground.visible = up > 0.02;
      scene.environmentIntensity = lerp(glow, state.sky, up);
      if (drawn === null || Math.abs(now - drawn) >= STEP) this.cast();
      return true;
    },
    /** Something has moved, so its shadow has to be drawn again. In the dark there is none. */
    cast() {
      drawn = strength > 0.02 ? hour : null;
      if (drawn !== null) light.shadow.needsUpdate = true;
    },
  };
}
