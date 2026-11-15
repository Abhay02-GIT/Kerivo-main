import { useEffect, useRef } from "react";
import { gsap, reducedMotion } from "../lib/gsap";
import { noise3 } from "../lib/noise";

const MAX_DOTS = 4500;
const BLOOM_RADIUS = 150;
const TAU = Math.PI * 2;

const smoothstep = (a, b, v) => {
  const x = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/**
 * A halftone backdrop: a grid of dots whose size follows a slowly drifting
 * noise field, like ink tides on paper — it rhymes with the dotted globe.
 * Dots take the section's ink channel (`--w`), so it works on cream and navy
 * alike. With `interactive`, dots swell a little near a fine pointer. Edge
 * fades belong to the caller (a CSS mask on `className`).
 */
export default function HalftoneField({ className = "", spacing = 14, maxRadius = 2.6, alpha = 0.14, interactive = true }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const still = reducedMotion();
    const hover = interactive && !still && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let gap = spacing;
    let ink = "28, 35, 51";
    let t = 0;
    let frame = 0;
    let visible = true;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, target: 0 };

    const draw = () => {
      if (!w || !h) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = `rgba(${ink}, ${alpha})`;
      ctx.beginPath();
      const z = t * 0.06;
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          let r = maxRadius * smoothstep(-0.35, 0.75, noise3(x * 0.0035, y * 0.0035, z));
          if (pointer.on > 0.01) {
            const dx = x - pointer.x;
            const dy = y - pointer.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < BLOOM_RADIUS * BLOOM_RADIUS) {
              const f = 1 - Math.sqrt(d2) / BLOOM_RADIUS;
              r += 1.6 * f * f * pointer.on;
            }
          }
          if (r < 0.35) continue;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, TAU);
        }
      }
      ctx.fill();
    };

    const resize = () => {
      w = canvas.offsetWidth;
      h = canvas.offsetHeight;
      if (!w || !h) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gap = Math.max(spacing, Math.sqrt((w * h) / MAX_DOTS));
      ink = getComputedStyle(canvas).getPropertyValue("--w").trim() || ink;
      draw();
    };

    // ~30 fps is plenty for a slow drift.
    const tick = (_, deltaMs) => {
      t += Math.min(deltaMs, 50) / 1000;
      if (!visible || frame++ % 2) return;
      pointer.x += (pointer.tx - pointer.x) * 0.2;
      pointer.y += (pointer.ty - pointer.y) * 0.2;
      pointer.on += (pointer.target - pointer.on) * 0.14;
      draw();
    };

    const onMove = (e) => {
      if (!visible) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      pointer.target = inside ? 1 : 0;
      if (!inside) return;
      // Jump straight to the pointer when it re-enters, rather than sweeping in.
      if (pointer.on < 0.02) {
        pointer.x = x;
        pointer.y = y;
      }
      pointer.tx = x;
      pointer.ty = y;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);
    if (!still) gsap.ticker.add(tick);
    if (hover) window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      gsap.ticker.remove(tick);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [spacing, maxRadius, alpha, interactive]);

  return <canvas ref={ref} className={`halftone ${className}`} aria-hidden="true" />;
}
