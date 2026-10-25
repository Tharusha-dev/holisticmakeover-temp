"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deleteImage, getUploadTicket, reorderImages, saveImage } from "@/app/actions/vendor";
import { Alert, confirmAction, useAction } from "@/components/ui/form";
import { IMAGE_TYPES, imageUrl, MAX_IMAGE_BYTES, MAX_PORTFOLIO } from "@/lib/image-url";
import { getBrowserClient } from "@/lib/supabase/browser";
import type { PortfolioImage } from "@/lib/vendors";

type Kind = "profile" | "portfolio";

function checkFile(f: File) {
  if (!IMAGE_TYPES.includes(f.type)) return "Use a JPEG, PNG or WebP image.";
  if (f.size > MAX_IMAGE_BYTES) return "Images can be up to 10 MB.";
  return null;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read the image."));
    img.src = src;
  });
}

/** Uploads straight from the browser using a one-time URL the server issued for this vendor. */
async function upload(kind: Kind, blob: Blob, width: number, height: number, vendorId?: string) {
  const t = await getUploadTicket(kind, vendorId);
  if (!t.ok || !t.data) throw new Error(t.ok ? "No upload URL." : t.error);
  const ticket = t.data;
  if (ticket.provider === "cloudflare") {
    const form = new FormData();
    form.append("file", blob, "upload");
    const res = await fetch(ticket.uploadUrl, { method: "POST", body: form });
    if (!res.ok) throw new Error("The upload failed. Please try again.");
  } else {
    const { error } = await getBrowserClient().storage.from("vendor-images").uploadToSignedUrl(ticket.path, ticket.token, blob, { contentType: blob.type });
    if (error) throw new Error("The upload failed. Please try again.");
  }
  const s = await saveImage({ kind, imageId: ticket.imageId, width, height }, vendorId);
  if (!s.ok) throw new Error(s.error);
}

export default function PhotosManager({
  profileImageId,
  portfolio,
  vendorId,
}: {
  profileImageId: string | null;
  portfolio: PortfolioImage[];
  vendorId?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [order, setOrder] = useState(portfolio);
  const { result, run, pending } = useAction();
  const pfInput = useRef<HTMLInputElement>(null);
  const ppInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrder(portfolio);
  }, [portfolio]);

  const pickProfile = (f: File | undefined) => {
    if (!f) return;
    const err = checkFile(f);
    if (err) return setError(err);
    setError("");
    setCropSrc(URL.createObjectURL(f));
  };

  const addPortfolio = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_PORTFOLIO - order.length;
    const list = Array.from(files).slice(0, room);
    setError(files.length > room ? `Only ${room} more image${room === 1 ? "" : "s"} can be added (up to ${MAX_PORTFOLIO}).` : "");
    for (const f of list) {
      const err = checkFile(f);
      if (err) {
        setError(err);
        continue;
      }
      setBusy(`Uploading ${f.name}…`);
      try {
        const url = URL.createObjectURL(f);
        const img = await loadImage(url);
        URL.revokeObjectURL(url);
        await upload("portfolio", f, img.naturalWidth, img.naturalHeight, vendorId);
      } catch (e) {
        setError(e instanceof Error ? e.message : "The upload failed.");
      }
    }
    setBusy(null);
    if (pfInput.current) pfInput.current.value = "";
    router.refresh();
  };

  const move = (i: number, d: number) => {
    const next = [...order];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    setOrder(next);
    run(() => reorderImages(next.map((p) => p.id), vendorId), () => router.refresh());
  };

  const pp = imageUrl(profileImageId, "thumbnail");

  return (
    <div className="stack">
      <section className="panel">
        <h2>Profile picture</h2>
        <p className="lead2">Required to go live. It is cropped to a square. JPEG, PNG or WebP, up to 10 MB.</p>
        {cropSrc ? (
          <Cropper
            src={cropSrc}
            onCancel={() => {
              URL.revokeObjectURL(cropSrc);
              setCropSrc(null);
            }}
            onDone={async (blob, size) => {
              setBusy("Uploading your profile picture…");
              setError("");
              try {
                await upload("profile", blob, size, size, vendorId);
                URL.revokeObjectURL(cropSrc);
                setCropSrc(null);
                router.refresh();
              } catch (e) {
                setError(e instanceof Error ? e.message : "The upload failed.");
              }
              setBusy(null);
            }}
          />
        ) : (
          <div className="pp">
            <div className="pp-img">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {pp ? <img src={pp} alt="Your profile picture" /> : "No picture"}
            </div>
            <div className="inline">
              <button type="button" className="btn-p" disabled={!!busy} onClick={() => ppInput.current?.click()}>
                {pp ? "Replace picture" : "Upload picture"}
              </button>
              <input ref={ppInput} type="file" accept={IMAGE_TYPES.join(",")} hidden onChange={(e) => pickProfile(e.target.files?.[0])} />
            </div>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Portfolio</h2>
        <p className="lead2">
          Up to {MAX_PORTFOLIO} images of your work. Use the arrows to change the order. ({order.length} of {MAX_PORTFOLIO})
        </p>
        <div className="ph-grid">
          {order.map((p, i) => (
            <div className="ph" key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(p.cfImageId, "thumbnail")!} alt={`Portfolio image ${i + 1}`} />
              <div className="ph-bar">
                <span className="inline" style={{ gap: 4 }}>
                  <button type="button" aria-label="Move earlier" disabled={i === 0 || pending} onClick={() => move(i, -1)}>
                    ←
                  </button>
                  <button type="button" aria-label="Move later" disabled={i === order.length - 1 || pending} onClick={() => move(i, 1)}>
                    →
                  </button>
                </span>
                <button
                  type="button"
                  aria-label="Delete image"
                  disabled={pending}
                  onClick={() => {
                    if (confirmAction("Delete this image?")) run(() => deleteImage(p.id, vendorId), () => router.refresh());
                  }}
                >
                  🗑
                </button>
              </div>
            </div>
          ))}
          {order.length < MAX_PORTFOLIO && (
            <button type="button" className="ph-add" disabled={!!busy} onClick={() => pfInput.current?.click()}>
              + Add images
            </button>
          )}
        </div>
        <input ref={pfInput} type="file" accept={IMAGE_TYPES.join(",")} multiple hidden onChange={(e) => addPortfolio(e.target.files)} />
      </section>

      {busy && (
        <div className="alert info" role="status">
          {busy}
        </div>
      )}
      {error && (
        <div className="alert err" role="alert">
          {error}
        </div>
      )}
      <Alert result={result} />
    </div>
  );
}

/** Square crop: drag to position, slider to zoom. Exports a JPEG of up to 1200 × 1200. */
function Cropper({ src, onCancel, onDone }: { src: string; onCancel: () => void; onDone: (b: Blob, size: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const VIEW = 480;

  useEffect(() => {
    loadImage(src).then(setImg).catch(() => onCancel());
  }, [src, onCancel]);

  // crop square in source pixels for the current zoom and position
  const crop = () => {
    if (!img) return null;
    const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
    const x = (img.naturalWidth - side) * pos.x;
    const y = (img.naturalHeight - side) * pos.y;
    return { x, y, side };
  };

  useEffect(() => {
    const c = canvas.current;
    const r = crop();
    if (!c || !img || !r) return;
    const ctx = c.getContext("2d")!;
    c.width = VIEW;
    c.height = VIEW;
    ctx.drawImage(img, r.x, r.y, r.side, r.side, 0, 0, VIEW, VIEW);
  });

  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.type === "pointerdown") {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
    } else if (e.type === "pointermove" && drag.current && img) {
      const r = crop()!;
      const scale = r.side / e.currentTarget.clientWidth;
      const spanX = img.naturalWidth - r.side || 1;
      const spanY = img.naturalHeight - r.side || 1;
      setPos({
        x: Math.min(1, Math.max(0, drag.current.px - ((e.clientX - drag.current.x) * scale) / spanX)),
        y: Math.min(1, Math.max(0, drag.current.py - ((e.clientY - drag.current.y) * scale) / spanY)),
      });
    } else drag.current = null;
  };

  const finish = () => {
    const r = crop();
    if (!img || !r) return;
    const out = Math.min(1200, Math.round(r.side));
    const c = document.createElement("canvas");
    c.width = out;
    c.height = out;
    c.getContext("2d")!.drawImage(img, r.x, r.y, r.side, r.side, 0, 0, out, out);
    c.toBlob((b) => b && onDone(b, out), "image/jpeg", 0.9);
  };

  return (
    <div className="crop">
      <canvas
        ref={canvas}
        aria-label="Drag to position the picture"
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onPointerUp={onPointer}
        onPointerCancel={onPointer}
        onKeyDown={(e) => {
          const d = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key];
          if (d) {
            e.preventDefault();
            setPos((p) => ({ x: Math.min(1, Math.max(0, p.x + d[0])), y: Math.min(1, Math.max(0, p.y + d[1])) }));
          }
        }}
        tabIndex={0}
      />
      <label className="small" htmlFor="crop-zoom">
        Zoom
      </label>
      <input id="crop-zoom" type="range" min={1} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
      <div className="inline">
        <button type="button" className="btn-p" onClick={finish} disabled={!img}>
          Use this picture
        </button>
        <button type="button" className="btn-s" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
