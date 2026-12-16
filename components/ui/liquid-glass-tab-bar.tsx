"use client";

import * as React from "react";
import { useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/core/utils";

export interface LiquidGlassTabItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number | null;
}

export interface LiquidGlassTabBarProps {
  items: LiquidGlassTabItem[];
  activeIndex: number;
  onChange: (index: number) => void;
  className?: string;
}

// Stage coordinates matching the original LiquidGlassTabBar geometry
const STAGE_W = 1800;
const STAGE_H = 490;
const PL = 120;
const PILL_W = 1560;
const PILL_H = 292;
const PILL_TOP = 97;
const LENS_W = 490;
const LENS_H = 410;
const LENS_TOP = 40; // PILL_TOP - 57

const CSS = `
/* Light Mode: نوار روشن + شیشه شفاف + Glow تیره زیر لنز */
.lgt-root {
  --lgt-pill-bg: #f8fafc;
  --lgt-pill-border: rgba(15, 23, 42, 0.12);
  --lgt-pill-shadow: 0 40px 120px 4px rgba(28, 34, 42, 0.16), 0 8px 24px -8px rgba(0, 0, 0, 0.1);
  --lgt-lens-shadow: 0 18px 34px -16px rgba(10, 14, 20, 0.22);
  --lgt-glass-bg: linear-gradient(rgba(15, 23, 42, 0.08) 0, rgba(15, 23, 42, 0.03) 57px, rgba(15, 23, 42, 0.03) 349px, rgba(255, 255, 255, 0.22) 410px);
  --lgt-fringe: rgba(59, 130, 246, 0.35);
  --lgt-glow: rgba(15, 23, 42, 0.28);
  --lgt-rim-border: rgba(15, 23, 42, 0.22);
  --lgt-rim-top: rgba(255, 255, 255, 0.96);
  --lgt-rim-bottom: rgba(15, 23, 42, 0.24);
  --lgt-icon-off: #94a3b8;
  --lgt-icon-on: #0f172a;
  --lgt-icon-glow: drop-shadow(0 0 6px rgba(15, 23, 42, 0.18));
  --lgt-sides: linear-gradient(90deg, #000 0 92px, transparent 142px calc(100% - 142px), #000 calc(100% - 92px));
}

/* Dark Mode: دقیقاً مشابه نمونه اصلی */
.dark .lgt-root {
  --lgt-pill-bg: #0a0a0a;
  --lgt-pill-border: rgba(255, 255, 255, 0.14);
  --lgt-pill-shadow: 0 40px 120px 4px rgba(0, 0, 0, 0.58), 0 8px 24px -8px rgba(0, 0, 0, 0.42);
  --lgt-lens-shadow: 0 18px 34px -16px rgba(0, 0, 0, 0.55);
  --lgt-glass-bg: linear-gradient(rgba(0, 0, 0, 0.16) 0, rgba(0, 0, 0, 0.1) 57px, rgba(0, 0, 0, 0.1) 349px, rgba(255, 255, 255, 0.14) 410px);
  --lgt-fringe: rgba(70, 120, 255, 0.55);
  --lgt-glow: rgba(165, 170, 175, 0.55);
  --lgt-rim-border: rgba(236, 240, 242, 0.55);
  --lgt-rim-top: rgba(255, 255, 255, 0.92);
  --lgt-rim-bottom: rgba(255, 255, 255, 0.65);
  --lgt-icon-off: #52525b;
  --lgt-icon-on: #ffffff;
  --lgt-icon-glow: drop-shadow(0 0 3px rgba(255, 255, 255, 0.9)) drop-shadow(0 0 10px rgba(255, 255, 255, 0.45));
}

.lgt-root * {
  box-sizing: border-box;
}

.lgt-stage {
  position: absolute;
  top: 0;
  left: 0;
  width: ${STAGE_W}px;
  height: ${STAGE_H}px;
  transform-origin: 0 0;
}

.lgt-root .lgt-pill {
  position: absolute;
  left: ${PL}px;
  top: ${PILL_TOP}px;
  width: ${PILL_W}px;
  height: ${PILL_H}px;
  border-radius: 146px;
  background: var(--lgt-pill-bg);
  border: 4px solid var(--lgt-pill-border);
  z-index: 1;
  box-shadow: var(--lgt-pill-shadow);
}

.lgt-root .lgt-lens {
  position: absolute;
  top: ${LENS_TOP}px;
  left: 65px;
  width: ${LENS_W}px;
  height: ${LENS_H}px;
  border-radius: 150px;
  z-index: 2;
  pointer-events: none;
  box-shadow: var(--lgt-lens-shadow);
}

.lgt-root .lgt-clip {
  position: absolute;
  inset: 0;
  border-radius: 150px;
  overflow: hidden;
  box-shadow: inset 0 0 14px 1px rgba(0, 0, 0, 0.06);
}

.lgt-root .lgt-glass {
  position: absolute;
  inset: 0;
  background: var(--lgt-glass-bg);
  backdrop-filter: blur(12px) saturate(160%);
  -webkit-backdrop-filter: blur(12px) saturate(160%);
}

/* Pure CSS mask: keeps only the outer liquid meniscus corners while center stays 100% transparent */
.lgt-root .lgt-wing-mask {
  position: absolute;
  inset: 0;
  -webkit-mask-image: linear-gradient(
    90deg,
    #000 0px,
    #000 84px,
    transparent 112px,
    transparent calc(100% - 112px),
    #000 calc(100% - 84px),
    #000 100%
  );
  mask-image: linear-gradient(
    90deg,
    #000 0px,
    #000 84px,
    transparent 112px,
    transparent calc(100% - 112px),
    #000 calc(100% - 84px),
    #000 100%
  );
}

.lgt-root .lgt-refr {
  position: absolute;
  top: 0;
  left: 55px;
  width: ${PILL_W}px;
  height: ${LENS_H}px;
  border-radius: 146px / 205px;
  overflow: hidden;
}

.lgt-root .lgt-wing {
  position: absolute;
  left: 146px;
  right: 146px;
  background: var(--lgt-pill-bg);
}

.lgt-root .lgt-wing.t {
  top: 0;
  height: 58px;
}

.lgt-root .lgt-wing.b {
  top: 348px;
  bottom: 0;
}

.lgt-root .lgt-body {
  position: absolute;
  left: 0;
  right: 0;
  top: 57px;
  height: ${PILL_H}px;
  border-radius: 146px;
  background: var(--lgt-pill-bg);
  border: 4px solid var(--lgt-pill-border);
}

.lgt-root .lgt-lc {
  position: absolute;
  top: 0;
  left: -55px;
  width: ${LENS_W}px;
  height: ${LENS_H}px;
}

.lgt-root .lgt-fr {
  position: absolute;
  left: 87px;
  right: 87px;
  box-shadow:
    inset 2px 0 2px -1px var(--lgt-fringe),
    inset -2px 0 2px -1px var(--lgt-fringe);
  -webkit-mask: linear-gradient(90deg, #000 0 22px, transparent 38px calc(100% - 38px), #000 calc(100% - 22px));
  mask: linear-gradient(90deg, #000 0 22px, transparent 38px calc(100% - 38px), #000 calc(100% - 22px));
}

.lgt-root .lgt-fr.t {
  top: 0;
  height: 57px;
  border-radius: 46px 46px 30px 30px / 31px 31px 26px 26px;
}

.lgt-root .lgt-fr.b {
  left: 78px;
  right: 78px;
  top: 349px;
  height: 61px;
  border-radius: 26px 26px 0 0 / 22px 22px 0 0;
}

.lgt-root .lgt-glow {
  position: absolute;
  inset: 0;
  border-radius: 150px;
  box-shadow: inset 0 0 26px 4px var(--lgt-glow);
  -webkit-mask: var(--lgt-sides);
  mask: var(--lgt-sides);
}

.lgt-root .lgt-rim {
  position: absolute;
  top: ${LENS_TOP}px;
  left: 65px;
  width: ${LENS_W}px;
  height: ${LENS_H}px;
  border-radius: 150px;
  z-index: 4;
  pointer-events: none;
  box-shadow:
    inset 0 0 0 4px var(--lgt-rim-border),
    inset 0 5px 3px -2px var(--lgt-rim-top),
    inset 0 -5px 3px -2px var(--lgt-rim-bottom);
}

.lgt-root .lgt-item {
  all: unset;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  position: absolute;
  top: ${PILL_TOP + 96}px;
  width: 280px;
  margin-left: -140px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  transition: transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.lgt-root .lgt-ic {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--lgt-icon-off);
  transition: color 0.24s ease, filter 0.24s ease;
}

.lgt-root .lgt-ic svg {
  width: 96px;
  height: 96px;
  stroke-width: 2;
}

.lgt-root .lgt-badge {
  position: absolute;
  top: -22px;
  right: -28px;
  min-width: 72px;
  height: 72px;
  padding: 0 18px;
  border-radius: 9999px;
  background: #ef4444;
  color: #ffffff;
  font-size: 40px;
  font-weight: 700;
  line-height: 72px;
  text-align: center;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.28);
}

.lgt-root .lgt-lbl {
  margin-top: 24px;
  font-size: 46px;
  line-height: 48px;
  font-weight: 600;
  color: var(--lgt-icon-on);
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.24s ease;
}

.lgt-root .lgt-item:focus-visible .lgt-ic {
  outline: 6px solid rgba(70, 120, 255, 0.9);
  outline-offset: 14px;
  border-radius: 20px;
}

.lgt-root .lgt-item.on {
  transform: translateY(-38px);
}

.lgt-root .lgt-item.on .lgt-ic {
  color: var(--lgt-icon-on);
  filter: var(--lgt-icon-glow);
}

.lgt-root .lgt-item.on .lgt-lbl {
  opacity: 1;
}
`;

interface TabState {
  lens: number;
  x: number[];
}

function buildStates(count: number): TabState[] {
  const n = Math.max(1, count);
  const leftEdgeCenter = PL + 190; // 310 -> lens left = 65 (55px overhang)
  const rightEdgeCenter = PL + PILL_W - 190; // 1490 -> lens right = 1735 (55px overhang)

  // RTL order: index 0 ("خانه") is rightmost, index n-1 ("پروفایل") is leftmost
  const baseCenters = Array.from({ length: n }, (_, idx) => {
    if (n === 1) return (leftEdgeCenter + rightEdgeCenter) / 2;
    const t = idx / (n - 1);
    return rightEdgeCenter - t * (rightEdgeCenter - leftEdgeCenter);
  });

  return baseCenters.map((lensCenter, activeIdx) => {
    const x = baseCenters.map((bx, j) => {
      if (j === activeIdx) {
        if (j === 0) return bx - 16;
        if (j === n - 1) return bx + 16;
        return bx;
      }
      const diff = bx - lensCenter;
      const dir = diff === 0 ? 0 : Math.sign(diff);
      const dist = Math.abs(diff);
      const nudge = dist < 500 ? 22 : 10;
      return bx + dir * nudge;
    });

    return { lens: lensCenter, x };
  });
}

export function LiquidGlassTabBar({
  items,
  activeIndex,
  onChange,
  className,
}: LiquidGlassTabBarProps) {
  const states = useMemo(() => buildStates(items.length), [items.length]);
  const safeIndex = Math.max(0, Math.min(items.length - 1, activeIndex));

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);
  const refrWingsRef = useRef<HTMLDivElement>(null);
  const refrBodyRef = useRef<HTMLDivElement>(null);
  const refr2Ref = useRef<HTMLDivElement>(null);
  const lcRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const curRef = useRef<TabState | null>(null);
  const rafRef = useRef<number>(0);

  const paint = (st: TabState) => {
    const lens = lensRef.current;
    const rim = rimRef.current;
    const refrWings = refrWingsRef.current;
    const refrBody = refrBodyRef.current;
    const refr2 = refr2Ref.current;
    const lc = lcRef.current;
    if (!lens || !rim || !refrWings || !refrBody || !refr2 || !lc) return;

    const L = st.lens - LENS_W / 2;
    lens.style.left = `${L}px`;
    rim.style.left = `${L}px`;
    const refrLeft = `${PL - L}px`;
    refrWings.style.left = refrLeft;
    refrBody.style.left = refrLeft;
    refr2.style.left = refrLeft;
    lc.style.left = `${L - PL}px`;
    itemRefs.current.forEach((el, j) => {
      if (el && st.x[j] !== undefined) {
        el.style.left = `${st.x[j]}px`;
      }
    });
  };

  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage) return;

    const fit = () => {
      const s = root.clientWidth / STAGE_W;
      stage.style.transform = `scale(${s})`;
    };
    const ro = new ResizeObserver(fit);
    ro.observe(root);
    fit();

    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const target = states[safeIndex];
    if (!target) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (
      !curRef.current ||
      curRef.current.x.length !== target.x.length ||
      reduce
    ) {
      curRef.current = { lens: target.lens, x: [...target.x] };
      paint(curRef.current);
      return;
    }

    const from = { lens: curRef.current.lens, x: [...curRef.current.x] };
    cancelAnimationFrame(rafRef.current);

    // Damped spring: ~14% overshoot, peak at 0.33s (exact original curve)
    const z = 0.53;
    const wn = 11.1;
    const wd = wn * Math.sqrt(1 - z * z);
    const k = z / Math.sqrt(1 - z * z);
    const sp = (t: number) =>
      t <= 0
        ? 0
        : 1 - Math.exp(-z * wn * t) * (Math.cos(wd * t) + k * Math.sin(wd * t));

    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      const p = t > 1.2 ? 1 : sp(t);
      const next: TabState = {
        lens: from.lens + (target.lens - from.lens) * p,
        x: from.x.map((v, j) => v + (target.x[j] - v) * p),
      };
      curRef.current = next;
      paint(next);
      if (p !== 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [safeIndex, states]);

  return (
    <div
      className={cn(
        "pointer-events-none flex w-full justify-center px-3",
        className
      )}
    >
      <div
        ref={rootRef}
        dir="ltr"
        className="lgt-root pointer-events-auto relative w-full max-w-[390px]"
        style={{ aspectRatio: `${STAGE_W} / ${STAGE_H}` }}
      >
        <style>{CSS}</style>

        <div ref={stageRef} className="lgt-stage">
          <div className="lgt-pill" />

          <div ref={lensRef} className="lgt-lens">
            <div className="lgt-clip">
              <div className="lgt-glass" />

              {/* Pure CSS masked wings: keeps only outer meniscus corners */}
              <div className="lgt-wing-mask">
                <div ref={refrWingsRef} className="lgt-refr">
                  <div className="lgt-wing t" />
                  <div className="lgt-wing b" />
                </div>
              </div>

              {/* Pill body inside the lens with intact border */}
              <div ref={refrBodyRef} className="lgt-refr">
                <div className="lgt-body" />
              </div>

              {/* Chromatic fringe & side glow strictly clipped to the pill */}
              <div ref={refr2Ref} className="lgt-refr">
                <div ref={lcRef} className="lgt-lc">
                  <div className="lgt-fr t" />
                  <div className="lgt-fr b" />
                  <div className="lgt-glow" />
                </div>
              </div>
            </div>
          </div>

          {items.map((item, idx) => {
            const isActive = idx === safeIndex;
            const initialX = states[safeIndex]?.x[idx] ?? PL + PILL_W / 2;
            return (
              <button
                key={item.id}
                type="button"
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                className={`lgt-item${isActive ? " on" : ""}`}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                style={{ left: `${initialX}px` }}
                onClick={() => onChange(idx)}
              >
                <span className="lgt-ic">
                  {item.icon}
                  {item.badge !== undefined &&
                    item.badge !== null &&
                    item.badge !== "" && (
                      <span className="lgt-badge">{item.badge}</span>
                    )}
                </span>
                <span dir="rtl" className="lgt-lbl">
                  {item.label}
                </span>
              </button>
            );
          })}

          <div ref={rimRef} className="lgt-rim" />
        </div>
      </div>
    </div>
  );
}

export default LiquidGlassTabBar;