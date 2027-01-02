import { useEffect, useRef } from "react";
import { landRows } from "@/constants/globe-land";
import { cn } from "@/lib/utils";

/*
 * Dotted globe for the contact page, after the globe in the "Contact with Globe" component.
 * Drawn on one canvas with plain sphere maths, so it needs no map library and no network request.
 * It sways around the marked place, can be dragged, and stops while it is off screen.
 */

const RAD = Math.PI / 180;

// Unit-sphere position of every land dot: x to the east, y up, z towards longitude 0.
const toVector = (lat: number, lon: number) => {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
};
const buildDots = () => {
  const out: number[] = [];
  for (const [lat, count, runs] of landRows)
    for (let r = 0; r < runs.length; r += 2)
      for (let i = runs[r]; i < runs[r] + runs[r + 1]; i++)
        out.push(...toVector(lat, -180 + (360 * i) / count));
  return Float32Array.from(out);
};

type Props = {
  /** Latitude and longitude of the marked place. */
  marker: [number, number];
  label: string;
  className?: string;
};

export function DottedGlobe({ marker, label, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [lat, lon] = marker;

  useEffect(() => {
    const canvas = canvasRef.current;
    const tag = labelRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !tag || !ctx) return;

    const dots = buildDots();
    const pin = toVector(lat, lon);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tilt = 8 * RAD;
    let size = 0;
    let raf = 0;
    let visible = false;
    let time = 0;
    let last = 0;
    let turn = 0; // extra rotation from dragging, in radians
    let speed = 0;
    let dragX: number | null = null;
    let dotColor = "";
    let pinColor = "";

    const readColors = () => {
      const s = getComputedStyle(canvas);
      dotColor = s.color;
      pinColor = s.getPropertyValue("--destructive").trim() || "red";
    };

    const draw = () => {
      const R = size / 2 - 2;
      const c = size / 2;
      const spin = -lon * RAD + Math.sin(time * 0.22) * 0.6 + turn;
      const cs = Math.cos(spin);
      const sn = Math.sin(spin);
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const project = (x: number, y: number, z: number) => {
        const x1 = x * cs + z * sn;
        const z1 = z * cs - x * sn;
        return [x1, y * ct - z1 * st, z1 * ct + y * st];
      };
      ctx.clearRect(0, 0, size, size);

      const glow = ctx.createRadialGradient(c, c * 0.7, R * 0.1, c, c, R);
      glow.addColorStop(0, "transparent");
      glow.addColorStop(1, dotColor);
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = dotColor;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = dotColor;
      const base = Math.max(0.8, size / 330);
      for (let i = 0; i < dots.length; i += 3) {
        const [x, y, z] = project(dots[i], dots[i + 1], dots[i + 2]);
        if (z < 0.02) continue;
        const r = base * (0.55 + 0.45 * z);
        ctx.globalAlpha = 0.2 + 0.75 * z;
        ctx.fillRect(c + x * R - r, c - y * R - r, r * 2, r * 2);
      }

      const [px, py, pz] = project(pin[0], pin[1], pin[2]);
      const show = pz > 0.15;
      if (show) {
        const wave = reduce ? 0.4 : (time * 0.55) % 1;
        ctx.fillStyle = ctx.strokeStyle = pinColor;
        ctx.globalAlpha = (1 - wave) * 0.8;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(c + px * R, c - py * R, 5 + wave * 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(c + px * R, c - py * R, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      tag.style.opacity = show ? "1" : "0";
      tag.style.transform = `translate(${c + px * R}px, ${c - py * R - 16}px) translate(-50%, -100%)`;
    };

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (dragX === null) {
        time += dt;
        // Keep a little spin after a drag, then ease back to the marked place.
        turn += speed * dt;
        speed *= Math.exp(-dt * 3);
        turn *= Math.exp(-dt * 0.5);
      }
      draw();
      raf = visible ? requestAnimationFrame(frame) : 0;
    };

    const resize = () => {
      size = canvas.clientWidth;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const down = (e: PointerEvent) => {
      dragX = e.clientX;
      speed = 0;
      canvas.setPointerCapture(e.pointerId);
    };
    let moved = 0;
    const move = (e: PointerEvent) => {
      if (dragX === null) return;
      const d = (e.clientX - dragX) / (size / 2);
      const dt = Math.max(8, e.timeStamp - moved) / 1000;
      moved = e.timeStamp;
      dragX = e.clientX;
      turn = (turn + d) % (Math.PI * 2);
      speed = Math.max(-4, Math.min(4, d / dt));
      if (reduce) draw();
    };
    const up = () => {
      dragX = null;
      if (reduce) speed = 0;
    };

    readColors();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const theme = new MutationObserver(() => {
      readColors();
      draw();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !reduce;
      if (visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(canvas);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    return () => {
      visible = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      theme.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, [lat, lon]);

  return (
    <div className={cn("relative aspect-square", className)} aria-hidden="true">
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab touch-pan-y text-primary active:cursor-grabbing"
      />
      <div
        ref={labelRef}
        className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-card-foreground opacity-0 shadow-md"
      >
        {label}
      </div>
    </div>
  );
}
