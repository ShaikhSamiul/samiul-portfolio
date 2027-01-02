import { useEffect, useRef } from 'react';
import { curtain, stage } from '../stage/link.js';

/** One transparent canvas behind the words. The 3D code is loaded after the first paint and drives itself. */
export default function Stage({ theatre }) {
  const canvas = useRef(null);
  useEffect(() => {
    let cancelled = false, running = null;
    const fonts = Promise.all(['900 40px "Portfolio Sans"', '700 40px "Portfolio Sans"', '400 16px "Portfolio Serif"'].map((font) => document.fonts.load(font)));
    fonts.then(() => stage.set((state) => ({ progress: Math.max(state.progress, 0.3) }))).catch(() => {});
    import('../stage/stage.js')
      .then(async ({ createStage }) => {
        stage.set((state) => ({ progress: Math.max(state.progress, 0.6) }));
        await fonts.catch(() => {});
        if (cancelled) return;
        running = await createStage(canvas.current, { theatre });
        if (cancelled) running.dispose();
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn('The 3D stage could not start, so the page shows still pictures.', error);
        curtain.set({ hangs: false });
        stage.set({ status: 'off', progress: 1 });
      });
    return () => {
      cancelled = true;
      running?.dispose();
    };
  }, [theatre]);
  return <canvas ref={canvas} className="stage" aria-hidden="true" />;
}
