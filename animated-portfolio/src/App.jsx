import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import About from './components/About.jsx';
import { AskBar, AskSection } from './components/Ask.jsx';
import ComputerShop from './components/ComputerShop.jsx';
import Contact from './components/Contact.jsx';
import Daylight from './components/Daylight.jsx';
import DocumentAnalyzer from './components/DocumentAnalyzer.jsx';
import Nav from './components/Nav.jsx';
import Opening from './components/Opening.jsx';
import Preloader from './components/Preloader.jsx';
import SeatBooking from './components/SeatBooking.jsx';
import Stage from './components/Stage.jsx';
import Tools from './components/Tools.jsx';
import Work from './components/Work.jsx';
import { followHistory, goTo, lendLenis, reducedMotion } from './lib/scroll.js';
import { createTheatre } from './lib/theatre.js';
import { opening } from './stage/link.js';

gsap.registerPlugin(ScrollTrigger);
const theatre = createTheatre();

export default function App() {
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const lenis = useRef(null), main = useRef(null);

  useEffect(() => {
    // The page always starts at the top, or at the section in the address once it has loaded.
    window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    const scroller = new Lenis({ autoRaf: false, lerp: 0.12, smoothWheel: !reducedMotion() });
    lenis.current = scroller;
    lendLenis(scroller);
    scroller.on('scroll', ScrollTrigger.update);
    scroller.stop();
    // Lenis, GSAP and the 3D stage share one clock, so they never drift apart.
    const tick = (time) => scroller.raf(time * 1000);
    gsap.ticker.add(tick, false, true);
    gsap.ticker.lagSmoothing(0);
    // Tab moves the page to the next control. A scroll that is still under way would pull it back.
    const settle = ({ key }) => { if (key === 'Tab') scroller.reset(); };
    window.addEventListener('keydown', settle);
    const stopHistory = followHistory();
    return () => {
      stopHistory();
      window.removeEventListener('keydown', settle);
      gsap.ticker.remove(tick);
      lendLenis(null);
      scroller.destroy();
      lenis.current = null;
    };
  }, []);

  const reveal = useCallback(() => {
    setRevealed(true);
    opening.set({ raised: true });
  }, []);

  const complete = useCallback(() => {
    setLoading(false);
    lenis.current?.start();
    ScrollTrigger.refresh();
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id && id !== 'top') goTo(id, { remember: false, smooth: false });
  }, []);

  const pause = useCallback((paused) => (paused ? lenis.current?.stop() : lenis.current?.start()), []);

  return (
    <>
      <a href="#work" className="skip-link">Skip to my work</a>
      <Nav shown={revealed} onMenu={pause} />
      <main ref={main} className="relative isolate overflow-clip">
        <Stage theatre={theatre} />
        <Opening>{loading && <Preloader onReveal={reveal} onComplete={complete} />}</Opening>
        <Work />
        <DocumentAnalyzer />
        <SeatBooking theatre={theatre} />
        <ComputerShop />
        <Tools />
        <About />
        <AskSection />
        <Contact />
        <AskBar frame={main} />
        <Daylight />
      </main>
    </>
  );
}
