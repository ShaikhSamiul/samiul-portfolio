// The 3D stage: one canvas that follows the scroll position, and several scenes drawn into it.
// Each scene belongs to an element on the page. Its camera is set so that the scene sits exactly where the element is.
import { NeutralToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import gsap from 'gsap';
import { reducedMotion } from '../lib/scroll.js';
import { opening, stage } from './link.js';
import { createAuditorium } from './auditorium.js';
import { createClosing } from './closing.js';
import { createCurtain } from './curtain.js';
import { createOpening } from './opening.js';
import { createPreparer } from './prepare.js';
import { createWorkshop } from './workshop.js';

/** The canvas is a bit taller than the window, so fast scrolling on phones never shows its edge. */
const SPARE = 0.12;

/** Sets a camera so that `frame` (width and height in scene units, around a point) fits an element. */
export function aim(camera, frame, rect, { yaw = 0, pitch = 0 } = {}) {
  const aspect = rect.width / rect.height;
  const tall = Math.max(frame.height, frame.width / aspect);
  const distance = tall / 2 / Math.tan((camera.fov * Math.PI) / 360);
  const [x, y, z] = frame.at;
  const a = (frame.yaw ?? 0) + yaw, b = (frame.pitch ?? 0) + pitch;
  camera.aspect = aspect;
  camera.position.set(x + Math.sin(a) * Math.cos(b) * distance, y + Math.sin(b) * distance, z + Math.cos(a) * Math.cos(b) * distance);
  camera.lookAt(x, y, z);
  return distance;
}

export async function createStage(canvas, { theatre }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Asking for errors makes the page wait for the graphics card, so only developers do it.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const quiet = reducedMotion();
  const size = { width: 0, height: 0, top: 0, ratio: 1 };
  const pointer = { x: -1, y: -1, inside: false, moved: false };
  let stale = true, disposed = false, quality = 1, complete = false;

  const resize = () => {
    // The document's width leaves out the scroll bar.
    size.width = document.documentElement.clientWidth;
    size.height = window.innerHeight;
    size.top = Math.round(size.height * SPARE);
    size.ratio = Math.min(window.devicePixelRatio || 1, 1.75) * quality;
    renderer.setPixelRatio(size.ratio);
    renderer.setSize(size.width, size.height + size.top * 2);
    stale = true;
  };
  resize();

  const redraw = () => { stale = true; };
  const tools = { renderer, quiet, pointer, size, aim, theatre, redraw };
  const views = [], preparer = createPreparer(renderer, { redraw });
  /** Builds a scene step by step. If it is not in view yet, it is also drawn unseen, so that nothing stops when it comes up. */
  const add = async (create, pause, { unseen = true } = {}) => {
    const view = await create({ ...tools, pause });
    if (!view) return;
    aim(view.camera, { at: [0, 0, 0], width: 1, height: 1 }, { width: 1, height: 1 });
    await preparer.compile(view, pause);
    if (unseen) await preparer.rehearse(view, pause);
    if (disposed) { view.dispose?.(); return; }
    views.push(view);
    // Only now can anybody see it, so only now does it follow the page. Otherwise a visitor who jumps here would miss its entrance.
    view.start?.();
    redraw();
  };

  const observer = new ResizeObserver(() => {
    views.forEach((view) => view.measure?.());
    redraw();
  });
  observer.observe(document.body);
  let width = window.innerWidth, height = window.innerHeight;
  const onResize = () => {
    // On phones the address bar slides away while scrolling. That alone is no reason to start over.
    if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 140 && 'ontouchstart' in window) return;
    width = window.innerWidth;
    height = window.innerHeight;
    resize();
    views.forEach((view) => view.resize?.());
  };
  window.addEventListener('resize', onResize);
  const onMove = (event) => {
    if (event.pointerType === 'touch') return;
    Object.assign(pointer, { x: event.clientX, y: event.clientY, inside: true, moved: true });
  };
  const onLeave = () => { pointer.inside = false; pointer.moved = true; };
  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);

  // Without a graphics card for more than a moment, the page shows still pictures.
  let lost = 0;
  const onLost = () => { lost = setTimeout(() => stage.set({ status: 'off' }), 1500); };
  const onRestored = () => {
    clearTimeout(lost);
    preparer.renew(views);
    stage.set({ status: 'ready' });
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  /** Lowers the resolution a little when drawing cannot keep up. While scenes are still being built, slow frames say nothing. */
  const watch = { slow: 0, frames: 0 };
  const judge = (delta) => {
    if (!complete) return;
    watch.frames += 1;
    if (delta > 24) watch.slow += 1;
    if (watch.frames < 45) return;
    if (watch.slow > 24 && quality > 0.6) {
      quality -= 0.15;
      resize();
    }
    watch.frames = watch.slow = 0;
  };

  let lastScroll = -1, drew = false, lastDrawn = 0, raised = false;
  const draw = (_, delta) => {
    if (disposed || document.hidden) return;
    // Scenes keep time, no matter how long a picture takes. Otherwise a slow computer would show everything in slow motion.
    // After five seconds every movement is over, so nobody has to catch up on more when they come back to this tab.
    const seconds = Math.min(delta, 5000) / 1000, scroll = window.scrollY;
    const active = [];
    for (const view of views) {
      const rect = view.frame?.() ?? view.element.getBoundingClientRect();
      const near = view.wanted ? view.wanted(rect, size, seconds) : rect.bottom > -size.top && rect.top < size.height + size.top && rect.width > 0;
      if (!near || view.hidden) {
        if (view.rect) { view.rect = null; view.leave?.(); stale = true; }
        continue;
      }
      view.rect = rect;
      if (view.update(seconds, rect)) stale = true;
      active.push(view);
    }
    pointer.moved = false;
    if (!stale && scroll === lastScroll) { drew = false; return; }
    // Usually the canvas lies behind the words. When something is in front of everything, so is the canvas.
    const front = active.some((view) => view.front);
    if (front !== raised) { raised = front; canvas.style.zIndex = front ? 50 : ''; }
    if (front) active.sort((a, b) => Number(Boolean(a.front)) - Number(Boolean(b.front)));
    if (drew && !front) judge(delta);
    drew = true;
    lastDrawn = performance.now();
    stale = false;
    lastScroll = scroll;
    canvas.style.transform = `translate3d(0, ${scroll - size.top}px, 0)`;
    renderer.setScissorTest(false);
    renderer.clear();
    const tall = size.height + size.top * 2;
    for (const view of active) {
      const { rect, camera } = view;
      camera.setViewOffset(rect.width, rect.height, -rect.left, -size.top - rect.top, size.width, tall);
      if (view.clip) {
        const top = Math.max(-size.top, rect.top), bottom = Math.min(size.height + size.top, rect.bottom);
        renderer.setScissorTest(true);
        renderer.setScissor(rect.left, size.height + size.top - bottom, rect.width, Math.max(0, bottom - top));
      } else {
        renderer.setScissorTest(false);
      }
      renderer.clearDepth();
      renderer.render(view.scene, camera);
    }
    renderer.setScissorTest(false);
  };

  const breathe = () => new Promise((resolve) => { setTimeout(resolve); });
  await add(createOpening, breathe, { unseen: false });
  gsap.ticker.add(draw);
  // Two frames, so that the first picture is on the screen before the page is shown.
  await new Promise((resolve) => { requestAnimationFrame(() => requestAnimationFrame(resolve)); });
  stage.set({ status: 'ready', progress: 1 });

  // The other scenes are built while the browser has nothing better to do, the nearest one first.
  // They wait until the objects at the top have landed, unless somebody is already on the way down.
  // Small steps are done together, and there is less waiting once somebody scrolls. Otherwise they could overtake the work.
  let resumed = 0;
  const idle = () => (performance.now() - resumed < 5 ? null : new Promise((resolve) => {
    const next = window.requestIdleCallback ?? ((run) => setTimeout(run, 60));
    // Without a graphics card there is nothing to build with, so wait for it to come back.
    const look = () => {
      if (renderer.getContext().isContextLost() && !disposed) { setTimeout(look, 200); return; }
      resumed = performance.now();
      resolve();
    };
    next(look, { timeout: window.scrollY > 40 ? 100 : 600 });
  }));
  const calm = () => new Promise((resolve) => {
    const from = performance.now();
    const look = () => {
      const now = performance.now(), still = opening.get().raised && now - lastDrawn > 300;
      if (still || window.scrollY > 40 || now - from > 8000 || disposed) resolve();
      else setTimeout(look, 100);
    };
    look();
  });
  const rest = [['hall', createAuditorium], ['curtain', createCurtain], ['bench', createWorkshop], ['closing', createClosing]];
  const away = ([name]) => {
    const rect = document.querySelector(`[data-stage="${name}"]`)?.getBoundingClientRect();
    return rect ? Math.max(0, rect.top - size.height, -rect.bottom) : Infinity;
  };
  (async () => {
    await calm();
    while (rest.length && !disposed) {
      rest.sort((a, b) => away(a) - away(b));
      const [name, create] = rest.shift();
      await add(create, idle).catch((error) => console.warn(`The scene "${name}" could not be built.`, error));
    }
    complete = true;
  })();

  return {
    dispose() {
      disposed = true;
      gsap.ticker.remove(draw);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      clearTimeout(lost);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      views.forEach((view) => view.dispose?.());
      preparer.dispose();
      renderer.dispose();
    },
  };
}
