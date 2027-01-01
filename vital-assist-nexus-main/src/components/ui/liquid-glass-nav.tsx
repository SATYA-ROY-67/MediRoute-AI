import { useEffect, useLayoutEffect, useRef } from "react";
import { Link, useRouterState } from "@tanstack/react-router";

/*
 * Header navigation with a liquid glass lens over the current page.
 * Adapted from the "Liquid Glass Tab Bar" component: same dark pill, lens look and spring,
 * rebuilt for any number of text links at header size.
 */

export type GlassNavItem = { label: string; to: string };

const CSS = `
.lgn{position:relative;align-items:center;height:42px;padding:0 5px;border-radius:21px;background:#0a0a0a;
  box-shadow:0 10px 28px -10px rgba(10,14,20,.5),inset 0 0 0 1px rgba(255,255,255,.07)}
.lgn-lens{position:absolute;top:-6px;left:0;height:54px;border-radius:25px;opacity:0;pointer-events:none;will-change:transform,width;
  background:linear-gradient(rgba(255,255,255,.3),rgba(255,255,255,.07) 24%,rgba(255,255,255,.07) 76%,rgba(255,255,255,.24));
  -webkit-backdrop-filter:blur(2px) saturate(170%) brightness(1.15);backdrop-filter:blur(2px) saturate(170%) brightness(1.15);
  box-shadow:0 8px 16px -8px rgba(10,14,20,.55),inset 0 0 0 1px rgba(236,240,242,.5),inset 0 1.5px 1px -.5px rgba(255,255,255,.95),
    inset 0 -1.5px 1px -.5px rgba(255,255,255,.7),inset 0 0 12px 1px rgba(165,175,190,.35)}
.lgn-lens::after{content:"";position:absolute;inset:2px;border-radius:23px;
  box-shadow:inset 2px 0 2px -1px rgba(70,120,255,.95),inset -2px 0 2px -1px rgba(70,120,255,.95)}
.lgn-link{position:relative;z-index:1;display:flex;align-items:center;height:42px;padding:0 15px;border-radius:21px;white-space:nowrap;
  font-size:14px;font-weight:500;color:#a9afb8;transition:color .24s ease,text-shadow .24s ease}
.lgn-link:hover{color:#fff}
.lgn-link[data-on=true]{color:#fff;font-weight:600;text-shadow:0 0 10px rgba(255,255,255,.55)}
.lgn-link:focus-visible{outline:2px solid #4678ff;outline-offset:2px}
`;

// Damped spring: about 14% overshoot, peak at 0.33 s.
const Z = 0.53;
const WN = 11.1;
const WD = WN * Math.sqrt(1 - Z * Z);
const K = Z / Math.sqrt(1 - Z * Z);
const spring = (t: number) =>
  t > 1.2 ? 1 : 1 - Math.exp(-Z * WN * t) * (Math.cos(WD * t) + K * Math.sin(WD * t));

type Box = { x: number; w: number };
// Every page renders its own header, so the last lens position is kept here.
// That lets the lens keep gliding from the old link to the new one after the page changes.
let lastBox: Box | null = null;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function LiquidGlassNav({
  items,
  className = "",
}: {
  items: GlassNavItem[];
  className?: string;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const active = items.findIndex((i) => i.to === pathname);
  const navRef = useRef<HTMLElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    const nav = navRef.current;
    const lens = lensRef.current;
    if (!nav || !lens) return;
    let raf = 0;

    const paint = (b: Box) => {
      lens.style.transform = `translateX(${b.x}px)`;
      lens.style.width = `${b.w}px`;
      lastBox = b;
    };
    const target = (): Box | null => {
      const el = nav.querySelectorAll<HTMLElement>(".lgn-link")[active];
      return el && el.offsetWidth ? { x: el.offsetLeft - 2, w: el.offsetWidth + 4 } : null;
    };

    const to = target();
    if (!to) {
      // A page that is not in the menu, or the menu is hidden on a small screen.
      lens.style.opacity = "0";
      lastBox = null;
    } else {
      lens.style.opacity = "1";
      const from = lastBox;
      if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) paint(to);
      else {
        paint(from);
        const t0 = performance.now();
        const tick = (now: number) => {
          const p = spring(Math.max(0, now - t0) / 1000);
          paint({ x: from.x + (to.x - from.x) * p, w: from.w + (to.w - from.w) * p });
          raf = p === 1 ? 0 : requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      }
    }

    // Follow size changes (fonts loading, window resize) without animating.
    const ro = new ResizeObserver(() => {
      if (raf) return;
      const t = target();
      lens.style.opacity = t ? "1" : "0";
      if (t) paint(t);
    });
    ro.observe(nav);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [active]);

  return (
    <nav ref={navRef} className={`lgn ${className}`} aria-label="Main">
      <style>{CSS}</style>
      <span ref={lensRef} className="lgn-lens" aria-hidden="true" />
      {items.map((item, i) => (
        <Link key={item.to} to={item.to} className="lgn-link" data-on={i === active}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
