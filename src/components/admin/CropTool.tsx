"use client";
/**
 * Crop tool: drag the box to move it, drag a corner to resize it, or pick a shape.
 * Reports the chosen area in the image's real pixels (null = keep the whole image).
 */
import { useCallback, useEffect, useRef, useState } from "react";

export type CropArea = { left: number; top: number; width: number; height: number };

const SHAPES: { label: string; ratio: number | null }[] = [
  { label: "Whole image", ratio: 0 },
  { label: "Free", ratio: null },
  { label: "Wide 16:9", ratio: 16 / 9 },
  { label: "Photo 4:3", ratio: 4 / 3 },
  { label: "Card 16:10", ratio: 16 / 10 },
  { label: "Strip 3:1", ratio: 3 },
  { label: "Square", ratio: 1 },
];

type Box = { x: number; y: number; w: number; h: number }; // in 0..1 of the image
type Drag = { mode: "move" | "nw" | "ne" | "sw" | "se"; start: { x: number; y: number }; box: Box };

export function CropTool({ src, onChange }: { src: string; onChange: (c: CropArea | null) => void }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [shape, setShape] = useState(0);
  const [box, setBox] = useState<Box>({ x: 0, y: 0, w: 1, h: 1 });
  const drag = useRef<Drag | null>(null);
  const whole = SHAPES[shape].ratio === 0;

  /** Largest centred box of the given shape. */
  const fit = useCallback((ratio: number | null, n = nat): Box => {
    if (!n || ratio === null || ratio === 0) return { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
    const imgRatio = n.w / n.h;
    let w = 1, h = 1;
    if (ratio > imgRatio) h = imgRatio / ratio; else w = ratio / imgRatio;
    w *= 0.9; h *= 0.9;
    return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
  }, [nat]);

  useEffect(() => {
    if (!nat) return;
    if (whole) { onChange(null); return; }
    onChange({ left: Math.round(box.x * nat.w), top: Math.round(box.y * nat.h), width: Math.max(1, Math.round(box.w * nat.w)), height: Math.max(1, Math.round(box.h * nat.h)) });
  }, [box, nat, whole, onChange]);

  const point = (e: PointerEvent | React.PointerEvent) => {
    const r = imgRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || !nat) return;
      const p = point(e);
      const dx = p.x - d.start.x, dy = p.y - d.start.y;
      const ratio = SHAPES[shape].ratio;
      const r = ratio ? ratio * (nat.h / nat.w) : null; // ratio in 0..1 box units (w/h)
      let { x, y, w, h } = d.box;
      const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
      if (d.mode === "move") {
        x = clamp(x + dx, 0, 1 - w); y = clamp(y + dy, 0, 1 - h);
      } else {
        const right = x + w, bottom = y + h;
        if (d.mode.includes("w")) x = clamp(x + dx, 0, right - 0.05);
        if (d.mode.includes("e")) w = clamp(w + dx, 0.05, 1 - x);
        if (d.mode.includes("n")) y = clamp(y + dy, 0, bottom - 0.05);
        if (d.mode.includes("s")) h = clamp(h + dy, 0.05, 1 - y);
        if (d.mode.includes("w")) w = right - x;
        if (d.mode.includes("n")) h = bottom - y;
        if (r) {
          // Keep the shape: follow the width, adjust the height (and fit inside the image).
          h = w / r;
          if (d.mode.includes("n")) y = bottom - h;
          if (y < 0) { y = 0; h = bottom - y; w = h * r; if (d.mode.includes("w")) x = right - w; }
          if (y + h > 1) { h = 1 - y; w = h * r; if (d.mode.includes("w")) x = right - w; }
        }
      }
      setBox({ x, y, w, h });
    };
    const up = () => { drag.current = null; };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [nat, shape]);

  const start = (mode: Drag["mode"]) => (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    drag.current = { mode, start: point(e), box };
  };
  const pct = (v: number) => `${v * 100}%`;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Crop shape">
        {SHAPES.map((s, i) => (
          <button key={s.label} type="button" role="radio" aria-checked={shape === i}
            onClick={() => { setShape(i); setBox(fit(s.ratio)); }}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${shape === i ? "border-cta bg-cta text-white" : "border-border bg-white text-navy hover:bg-light"}`}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="relative inline-block max-w-full select-none touch-none bg-[repeating-conic-gradient(#eef2f5_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={imgRef} src={src} alt="" draggable={false} className="block max-h-[420px] max-w-full"
          onLoad={(e) => { const n = { w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight }; setNat(n); }} />
        {!whole && nat && (
          <div className="absolute inset-0">
            <div className="absolute cursor-move border-2 border-white shadow-[0_0_0_9999px_rgba(11,59,82,0.55)] outline outline-1 outline-navy/40"
              style={{ left: pct(box.x), top: pct(box.y), width: pct(box.w), height: pct(box.h) }} onPointerDown={start("move")}>
              {(["nw", "ne", "sw", "se"] as const).map((c) => (
                <span key={c} onPointerDown={start(c)} aria-hidden
                  className={`absolute size-4 rounded-full border-2 border-white bg-cta ${c.includes("n") ? "-top-2" : "-bottom-2"} ${c.includes("w") ? "-left-2" : "-right-2"} ${c === "nw" || c === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize"}`} />
              ))}
            </div>
          </div>
        )}
      </div>
      {nat && (
        <p className="mt-2 text-xs text-grey">
          {whole ? `Keeping the whole image (${nat.w} × ${nat.h} px).` : `Keeping ${Math.round(box.w * nat.w)} × ${Math.round(box.h * nat.h)} px. Drag the box to move it, drag a corner to resize.`}
        </p>
      )}
    </div>
  );
}
