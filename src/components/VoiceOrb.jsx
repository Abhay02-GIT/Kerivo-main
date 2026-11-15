import { useEffect, useRef } from "react";
import { gsap, reducedMotion } from "../lib/gsap";
import { noise3 } from "../lib/noise";

const POINTS = 96;
const TAU = Math.PI * 2;
/** The canvas is this much larger than the orb so the blob can bulge and glow. */
export const ORB_BLEED = 1.45;

// Offset translucent copies behind the solid blob give the liquid look.
const LAYERS = [
  { scale: 1.07, k: 1.6, seed: 11, alpha: 0.28 },
  { scale: 1.03, k: 1.25, seed: 37, alpha: 0.5 },
  { scale: 1, k: 1, seed: 0, alpha: 1 },
];

function parseRgb(str) {
  const m = str.match(/[\d.]+/g);
  return m && m.length >= 3 ? [Number(m[0]), Number(m[1]), Number(m[2])] : null;
}

/**
 * The voice orb as a living blob: a noise-deformed circle that breathes when
 * idle and swells with `level` (0..1). Its colour is the canvas's own CSS
 * `color`, so callers theme it with a token and state changes cross-fade.
 * `levelRef` (a `{ current }` number) is read per frame in preference to
 * `level`, for callers that animate the level without re-rendering.
 */
export default function VoiceOrb({ level = 0, levelRef, className = "" }) {
  const ref = useRef(null);
  const propLevel = useRef(level);
  propLevel.current = level;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const still = reducedMotion();
    let size = 0;
    let dpr = 1;
    let t = 0;
    let smooth = 0;
    let frame = 0;
    let visible = true;
    let rgb = parseRgb(getComputedStyle(canvas).color) || [224, 113, 47];

    const trace = (R, layer, amp) => {
      const c = size / 2;
      const pts = [];
      for (let i = 0; i < POINTS; i++) {
        const a = (i / POINTS) * TAU;
        const cx = Math.cos(a);
        const cy = Math.sin(a);
        const n =
          noise3(cx * 1.1 + layer.seed, cy * 1.1, t) +
          0.5 * noise3(cx * 2.3, cy * 2.3 + layer.seed, t * 1.6);
        const r = R * layer.scale * (1 + amp * layer.k * n);
        pts.push(c + cx * r, c + cy * r);
      }
      ctx.beginPath();
      const last = pts.length - 2;
      ctx.moveTo((pts[last] + pts[0]) / 2, (pts[last + 1] + pts[1]) / 2);
      for (let i = 0; i < pts.length; i += 2) {
        const nx = pts[(i + 2) % pts.length];
        const ny = pts[(i + 3) % pts.length];
        ctx.quadraticCurveTo(pts[i], pts[i + 1], (pts[i] + nx) / 2, (pts[i + 1] + ny) / 2);
      }
      ctx.closePath();
    };

    const draw = () => {
      if (!size) return;
      const c = size / 2;
      const R = c / ORB_BLEED;
      const amp = 0.035 + 0.11 * smooth;
      const col = `${rgb[0] | 0}, ${rgb[1] | 0}, ${rgb[2] | 0}`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const glow = ctx.createRadialGradient(c, c, R * 0.6, c, c, c);
      glow.addColorStop(0, `rgba(${col}, ${0.3 + 0.2 * smooth})`);
      glow.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      for (const layer of LAYERS) {
        trace(R, layer, amp);
        ctx.fillStyle = `rgba(${col}, ${layer.alpha})`;
        ctx.fill();
      }

      // Highlight and shade, clipped to the front blob (still the current path).
      ctx.save();
      ctx.clip();
      const hi = ctx.createRadialGradient(c - R * 0.3, c - R * 0.4, 0, c - R * 0.3, c - R * 0.4, R * 1.1);
      hi.addColorStop(0, "rgba(255, 255, 255, 0.5)");
      hi.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = hi;
      ctx.fillRect(0, 0, size, size);
      const shade = ctx.createLinearGradient(0, c + R * 0.1, 0, c + R * 1.15);
      shade.addColorStop(0, "rgba(0, 0, 0, 0)");
      shade.addColorStop(1, "rgba(0, 0, 0, 0.34)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();
    };

    const resize = () => {
      const next = canvas.offsetWidth;
      if (!next || next === size) return;
      size = next;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = canvas.height = Math.round(size * dpr);
      draw();
    };

    const tick = (_, deltaMs) => {
      if (!visible) return;
      // The CSS colour may itself be mid-transition, so keep sampling it.
      if (frame++ % 6 === 0) {
        const target = parseRgb(getComputedStyle(canvas).color);
        if (target) rgb = rgb.map((v, i) => v + (target[i] - v) * 0.5);
      }
      const raw = levelRef ? levelRef.current : propLevel.current;
      smooth += (Math.min(1, Math.max(0, raw || 0)) - smooth) * 0.12;
      t += (Math.min(deltaMs, 50) / 1000) * (0.25 + 0.9 * smooth);
      draw();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);
    if (!still) gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      ro.disconnect();
      io.disconnect();
    };
  }, [levelRef]);

  return <canvas ref={ref} className={`voice-orb ${className}`} aria-hidden="true" />;
}
