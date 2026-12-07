"use client";

import { useEffect, useRef, useState } from "react";

type NetInfo = { saveData?: boolean; effectiveType?: string };

/** The clip behind the home hero (public/video). */
const VIDEO = { webm: "/video/home-bg.webm", mp4: "/video/home-bg.mp4", poster: "/video/home-bg.jpg" };

/**
 * A calm looping clip behind the home hero: muted, inline, no controls. The poster shows first, and
 * stays instead of the video on slow connections, with data saver on, or with reduced motion.
 */
export default function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: NetInfo }).connection;
    const slow = !!conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "");
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlay(!slow && !calm.matches);
    const onChange = () => setPlay(!slow && !calm.matches);
    calm.addEventListener("change", onChange);
    return () => calm.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (play) v.play().catch(() => setPlay(false));
    else v.pause();
  }, [play]);

  return (
    <div className="hero-media" aria-hidden="true">
      {play ? (
        <video ref={ref} className="hero-vid" muted loop playsInline autoPlay preload="auto" poster={VIDEO.poster} disablePictureInPicture>
          <source src={VIDEO.webm} type="video/webm" />
          <source src={VIDEO.mp4} type="video/mp4" />
        </video>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hero-vid" src={VIDEO.poster} alt="" />
      )}
      <span className="hero-shade" />
    </div>
  );
}
