import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * A film that is moved by scrolling instead of playing. The scroll position, slightly eased,
 * sets the video time, and the same number fades each line of text in and out, so words and
 * picture always stay together.
 *
 * Adapted from the "Arrival Palace Scroll" component: same pacing curve, whole-frame seeking
 * and hand-over to the dark page below. Sound was removed, and the film only starts loading
 * when the section is close to the screen.
 *
 * Phones don't get the video at all. Their browsers are slow at jumping around inside one, so
 * they get a tall version of the film as separate pictures, drawn on a canvas.
 */

type Range = readonly [number, number];
export type ScrollScene = {
  key: string;
  /** Share of the scroll (0 to 1) over which it appears. Leave out to show it from the start. */
  enter?: Range;
  /** Share of the scroll over which it leaves. Leave out to keep it to the end. */
  exit?: Range;
  className?: string;
  content: ReactNode;
  /** Shown on the single still screen for people who prefer reduced motion. */
  still?: boolean;
};

type Props = {
  large: string;
  small: string;
  poster: string;
  /** The tall film for phones: one picture per frame, evenly spaced from start to end. */
  frames: readonly string[];
  /** What the film shows, for screen readers. */
  label: string;
  /** Frames a second in the film. */
  fps: number;
  /** [scroll share, film second] points. Flat parts are where text is read. */
  travel: readonly Range[];
  scenes: ScrollScene[];
};

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const settle = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const ease = (t: number) => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};

/** Smooth curve through the points that never runs backwards (monotone cubic). */
function makeCurve(points: readonly Range[]) {
  const n = points.length;
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++)
    slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  const m = points.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    const a = slope[i - 1];
    const b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x: number) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0];
    const t = (x - points[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * points[i][1] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (3 * t2 - 2 * t3) * points[i + 1][1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

const PHONE = "(max-width: 767px)";

/**
 * Loads the pictures in rounds: every 8th one first, then the ones in between. The whole film
 * can be scrolled after the first round and only gets smoother from there.
 */
function loadFrames(urls: readonly string[]) {
  const images: (HTMLImageElement | undefined)[] = new Array(urls.length);
  const order: number[] = [];
  for (const gap of [8, 4, 2, 1])
    for (let i = 0; i < urls.length; i += gap) if (!order.includes(i)) order.push(i);
  let stopped = false;
  const next = async (): Promise<void> => {
    const i = order.shift();
    if (stopped || i === undefined) return;
    const img = new Image();
    img.src = urls[i];
    try {
      await img.decode();
      images[i] = img;
    } catch {
      // A missing picture is skipped; the nearest one is shown instead.
    }
    return next();
  };
  for (let i = 0; i < 6; i++) void next();
  return {
    nearest(i: number) {
      for (let d = 0; d < images.length; d++) {
        const img = images[i - d] ?? images[i + d];
        if (img) return img;
      }
      return undefined;
    },
    stop() {
      stopped = true;
    },
  };
}

// An s-curve in steps, so the film melts into the page colour without a visible edge.
const fadeOut = `linear-gradient(to bottom, ${Array.from({ length: 13 }, (_, i) => {
  const t = i / 12;
  return `color-mix(in oklab, var(--background) ${Math.round(ease(t) * 1000) / 10}%, transparent) ${Math.round(t * 94)}%`;
}).join(", ")}, var(--background) 100%)`;

const wash = (to: string, strength: number, reach: number) =>
  `linear-gradient(${to}, ${Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    return `rgb(4 9 24 / ${(strength * (1 - t) * (1 - t)).toFixed(3)}) ${Math.round(t * reach)}%`;
  }).join(", ")})`;
const washes = [wash("to bottom", 0.4, 34), wash("to top", 0.7, 50), wash("to right", 0.5, 55)];

export function ScrollFilm({ large, small, poster, frames, label, fps, travel, scenes }: Props) {
  // Read after the first render, so the server's HTML and the browser's always match.
  const [calm, setCalm] = useState(false);
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = matchMedia(PHONE);
    const read = () => {
      setCalm(query.matches);
      setPhone(narrow.matches);
    };
    read();
    query.addEventListener("change", read);
    narrow.addEventListener("change", read);
    return () => {
      query.removeEventListener("change", read);
      narrow.removeEventListener("change", read);
    };
  }, []);
  const track = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const dusk = useRef<HTMLDivElement>(null);
  const parts = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const el = track.current;
    const box = frame.current;
    const v = video.current;
    const cv = canvas.current;
    const pic = picture.current;
    if (calm || !el || !box || !v || !cv || !pic) return;

    const filmTime = makeCurve(travel);
    const filmEnd = travel[travel.length - 1][0];
    const halt = travel[travel.length - 1][1];
    let raf = 0;
    let running = false;
    let now = -1;
    let zoom = 0;
    let last = 0;

    // Phone film: draw the picture that belongs to this moment, filling the screen.
    const ctx = phone ? cv.getContext("2d", { alpha: false }) : null;
    let film: ReturnType<typeof loadFrames> | undefined;
    let drawn: HTMLImageElement | undefined;
    const draw = (share: number) => {
      const img = film?.nearest(Math.round(share * (frames.length - 1)));
      if (!ctx || !img) return;
      const density = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(cv.clientWidth * density);
      const h = Math.round(cv.clientHeight * density);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      } else if (img === drawn) return;
      const fit = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const iw = img.naturalWidth * fit;
      const ih = img.naturalHeight * fit;
      ctx.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
      drawn = img;
      cv.style.opacity = "1";
    };

    // Tablets only fetch and show a video once it has been started, so start it muted and stop it.
    let awake = false;
    const wake = () => {
      if (awake || !v.src) return;
      v.muted = true;
      v.play()
        .then(() => {
          awake = true;
          v.pause();
        })
        .catch(() => {});
    };
    const show = (src: string) => {
      v.src = src;
      v.preload = "auto";
      v.load();
      wake();
    };
    // The whole file is fetched first and played from memory. Jumping to any frame is then
    // instant, and works even on servers that can't send a video in pieces.
    const stop = new AbortController();
    let asked = false;
    let blobUrl = "";
    const load = async () => {
      if (asked) return;
      asked = true;
      if (phone) {
        film = loadFrames(frames);
        return;
      }
      const url = matchMedia("(min-width: 1000px)").matches ? large : small;
      try {
        const res = await fetch(url, { signal: stop.signal });
        if (!res.ok) throw new Error(`Film request failed: ${res.status}`);
        const blob = await res.blob();
        if (stop.signal.aborted) return;
        blobUrl = URL.createObjectURL(blob);
        show(blobUrl);
      } catch {
        if (!stop.signal.aborted) show(url);
      }
    };

    const step = (time: number) => {
      if (!running) return;
      raf = requestAnimationFrame(step);
      const dt = last ? Math.min(64, time - last) : 16.7;
      last = time;
      const follow = 1 - Math.pow(0.88, dt / 16.7);

      const high = box.clientHeight;
      const rect = el.getBoundingClientRect();
      const range = Math.max(1, rect.height - high);
      const goal = clamp(-rect.top / range);
      if (now < 0) now = goal;
      now += (goal - now) * follow;
      if (Math.abs(goal - now) < 0.0004) now = goal;

      // Ask for the middle of a whole frame, and never while the last seek is still running.
      const moment = filmTime(now);
      const wanted = Math.min((Math.floor(moment * fps) + 0.5) / fps, halt);
      if (phone) draw(clamp(moment / halt));
      else if (v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - wanted) > 0.5 / fps)
        v.currentTime = wanted;

      // After the last frame the picture keeps coming a little closer.
      const zoomGoal = clamp((-rect.top - filmEnd * range) / ((1 - filmEnd) * range + high));
      zoom += (zoomGoal - zoom) * follow;
      pic.style.transform = `scale(${(1 + 0.055 * zoom).toFixed(4)})`;

      let shade = 0;
      scenes.forEach((s, i) => {
        const part = parts.current[i];
        if (!part) return;
        const into = s.enter ? settle((now - s.enter[0]) / (s.enter[1] - s.enter[0])) : 1;
        const out = s.exit ? ease((now - s.exit[0]) / (s.exit[1] - s.exit[0])) : 0;
        const seen = into * (1 - out);
        part.style.opacity = seen.toFixed(3);
        part.style.transform = `translate3d(0, ${((1 - into) * 22 - out * 10).toFixed(2)}px, 0)`;
        part.style.visibility = seen < 0.01 ? "hidden" : "visible";
        if (s.enter) shade = Math.max(shade, seen);
      });
      if (dusk.current) dusk.current.style.opacity = (shade * (phone ? 0.5 : 0.34)).toFixed(3);
    };

    const near = new IntersectionObserver(([e]) => e.isIntersecting && void load(), {
      rootMargin: "120% 0px",
    });
    const view = new IntersectionObserver(
      ([e]) => {
        running = e.isIntersecting;
        cancelAnimationFrame(raf);
        last = 0;
        if (running) raf = requestAnimationFrame(step);
      },
      { rootMargin: "20% 0px" },
    );
    near.observe(el);
    view.observe(el);
    window.addEventListener("touchend", wake, { passive: true });
    window.addEventListener("pointerup", wake, { passive: true });
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      stop.abort();
      film?.stop();
      cv.style.opacity = "0";
      if (blobUrl) {
        v.removeAttribute("src");
        v.load();
        URL.revokeObjectURL(blobUrl);
      }
      near.disconnect();
      view.disconnect();
      window.removeEventListener("touchend", wake);
      window.removeEventListener("pointerup", wake);
    };
  }, [calm, fps, frames, large, phone, scenes, small, travel]);

  return (
    <div ref={track} className="relative isolate h-[380svh] motion-reduce:h-svh! md:h-[560svh]">
      <div ref={frame} className="sticky top-0 h-lvh w-full overflow-hidden md:h-svh">
        {/* The first picture sits underneath until the film is ready. */}
        <div ref={picture} className="absolute inset-0">
          <picture>
            <source media={PHONE} srcSet={frames[0]} />
            <img
              src={poster}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </picture>
          <video
            ref={video}
            preload="none"
            muted
            playsInline
            disablePictureInPicture
            aria-hidden="true"
            tabIndex={-1}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover max-md:hidden"
          />
          <canvas
            ref={canvas}
            role="img"
            aria-label={label}
            className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
          />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: washes.join(", ") }}
        />
        <div
          ref={dusk}
          aria-hidden="true"
          className="absolute inset-0 bg-[rgb(4_9_24)]"
          style={{ opacity: calm ? 0.3 : 0 }}
        />
        {scenes.map((s, i) =>
          calm && !s.still ? null : (
            <div
              key={s.key}
              ref={(node) => {
                parts.current[i] = node;
              }}
              className={cn("absolute inset-x-6 md:inset-x-[6vw]", s.className)}
              style={calm || !s.enter ? undefined : { opacity: 0, visibility: "hidden" }}
            >
              {s.content}
            </div>
          ),
        )}
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-1 h-[44svh]"
        style={{ background: fadeOut }}
      />
    </div>
  );
}
