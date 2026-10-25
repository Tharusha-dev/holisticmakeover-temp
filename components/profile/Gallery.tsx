"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Portfolio grid with a keyboard-operable lightbox. */
export default function Gallery({ name, images }: { name: string; images: { thumb: string; full: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const close = useCallback(() => {
    setOpen(null);
    opener.current?.focus();
  }, []);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + images.length) % images.length)), [images.length]);

  useEffect(() => {
    if (open === null) return;
    closeRef.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close, step]);

  return (
    <>
      <div className="gallery">
        {images.map((img, i) => (
          <button
            key={img.full}
            type="button"
            aria-label={`Open photo ${i + 1} of ${images.length}`}
            onClick={(e) => {
              opener.current = e.currentTarget;
              setOpen(i);
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.thumb} alt={`${name}, photo ${i + 1}`} loading="lazy" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="lb" role="dialog" aria-modal="true" aria-label={`${name} photos`} onClick={(e) => e.target === e.currentTarget && close()}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={images[open].full} alt={`${name}, photo ${open + 1}`} />
          <button ref={closeRef} type="button" className="lb-x" aria-label="Close" onClick={close}>
            ×
          </button>
          {images.length > 1 && (
            <>
              <button type="button" className="lb-p" aria-label="Previous photo" onClick={() => step(-1)}>
                ‹
              </button>
              <button type="button" className="lb-n" aria-label="Next photo" onClick={() => step(1)}>
                ›
              </button>
            </>
          )}
          <div className="lb-c">
            {open + 1} / {images.length}
          </div>
        </div>
      )}
    </>
  );
}
