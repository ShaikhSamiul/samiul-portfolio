// Gets scenes ready before anybody sees them. A graphics card can need half a second for one new shader, and the page would
// stand still for that long just when a scene comes into view. So shaders get ready in the background, and then everything
// is drawn once, a few objects at a time, where nobody sees it.
import { PMREMGenerator } from 'three';
import { studio } from './kit.js';

/** The objects of a scene, grouped by what they are made of. */
function groupsOf(scene) {
  const groups = new Map();
  scene.traverse((object) => { if (object.isMesh) groups.set(object.material, [...(groups.get(object.material) ?? []), object]); });
  return [...groups.values()];
}

export function createPreparer(renderer, { redraw }) {
  const rooms = new Map(), shaders = [];
  let rehearsing = true, closed = false;

  // Reflections have shaders of their own, which three.js builds when it first uses them. So it goes through all the steps once
  // with this renderer, which gets each shader ready instead of drawing. What comes out is an empty room.
  // The other shaders only have to know that there will be one, so they don't have to wait for the real thing.
  const understudy = new Proxy(renderer, {
    get(real, name) {
      if (name === 'render' && rehearsing) return (object, camera) => { shaders.push(real.compileAsync(object, camera)); };
      const value = real[name];
      return typeof value === 'function' ? value.bind(real) : value;
    },
  });
  const generator = new PMREMGenerator(understudy), empty = generator.fromScene(studio()).texture;
  rehearsing = false;

  /** What metal and glass reflect, for a given colour of paper. */
  const room = (ground) => {
    if (!rooms.has(ground)) rooms.set(ground, generator.fromScene(studio({ ground })).texture);
    return rooms.get(ground);
  };

  /** Resolves when the graphics card has done everything so far. Looking at a fence now and then does not hold up the page. */
  const finished = () => new Promise((resolve) => {
    const gl = renderer.getContext(), fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const look = () => {
      // If the page lost the graphics card in the meantime, the fence is gone as well.
      const valid = gl.isSync(fence);
      if (valid && gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.UNSIGNALED) { setTimeout(look, 12); return; }
      if (valid) gl.deleteSync(fence);
      resolve();
    };
    setTimeout(look, 12);
  });

  /** Draws only these objects, into one pixel at the edge of the canvas, which lies outside the window. */
  const drawUnseen = (scene, camera, meshes) => {
    const before = [];
    scene.traverse((object) => {
      before.push([object, object.visible, object.layers.mask, object.frustumCulled]);
      object.visible = true;
      if (object.isMesh) {
        object.layers.mask = meshes.includes(object) ? 1 : 0;
        object.frustumCulled = false;
      }
      if (object.isLight && object.castShadow) object.shadow.needsUpdate = true;
    });
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, 1, 1);
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    for (const [object, visible, mask, culled] of before) {
      object.visible = visible;
      object.layers.mask = mask;
      object.frustumCulled = culled;
    }
    redraw();
  };

  return {
    /** Gets a scene's shaders and reflections ready. `pause` lets the page do something else in between. */
    async compile({ scene, camera, ground }, pause) {
      scene.environment = rooms.get(ground) ?? empty;
      for (const meshes of groupsOf(scene)) {
        for (const mesh of meshes) renderer.compile(mesh, camera, scene);
        await pause();
      }
      await Promise.all([...shaders, renderer.compileAsync(scene, camera)]);
      if (!closed) scene.environment = room(ground);
    },
    /** Draws a scene once where nobody sees it, a little at a time. */
    async rehearse({ scene, camera }, pause) {
      // A shader takes long when it is used for the first time, so each one gets a turn of its own. Everything else is quick and shares a few.
      const known = new Set(), turns = [], rest = [];
      for (const meshes of groupsOf(scene)) {
        const program = renderer.properties.get([meshes[0].material].flat()[0]).currentProgram;
        (known.has(program) ? rest : turns).push(meshes);
        known.add(program);
      }
      while (rest.length) turns.push(rest.splice(0, 6).flat());
      for (const meshes of turns) {
        await pause();
        if (closed) return;
        drawUnseen(scene, camera, meshes);
        await finished();
      }
    },
    /** A phone can take the graphics card away from a page in the background. Afterwards the rooms are blank. */
    renew(views) {
      rooms.clear();
      for (const { scene, ground } of views) {
        scene.environment = room(ground);
        scene.traverse((object) => { if (object.isLight && object.castShadow) object.shadow.needsUpdate = true; });
      }
      redraw();
    },
    dispose() {
      closed = true;
      generator.dispose();
      empty.dispose();
      rooms.forEach((texture) => texture.dispose());
    },
  };
}
