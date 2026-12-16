"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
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

const CSS = `
/* Light Mode: نوار روشن + Glow تیره فقط روی بخش هم‌پوشان با نوار */
.lgt-bar {
  --lgt-pill-bg: #f8fafc;
  --lgt-pill-border: rgba(15, 23, 42, 0.09);
  --lgt-pill-shadow: 0 18px 42px -8px rgba(15, 23, 42, 0.16), 0 4px 14px -2px rgba(15, 23, 42, 0.08);
  --lgt-lens-shadow: 0 12px 24px -10px rgba(15, 23, 42, 0.24);
  --lgt-glass-tint: linear-gradient(180deg, rgba(15, 23, 42, 0.08) 0%, rgba(15, 23, 42, 0.03) 20%, rgba(15, 23, 42, 0.03) 80%, rgba(255, 255, 255, 0.18) 100%);
  --lgt-band-bg: rgba(241, 245, 249, 0.72);
  --lgt-fringe: rgba(37, 99, 235, 0.65);
  --lgt-glow: rgba(15, 23, 42, 0.34);
  --lgt-rim-border: rgba(15, 23, 42, 0.22);
  --lgt-rim-top: rgba(255, 255, 255, 0.95);
  --lgt-rim-bottom: rgba(15, 23, 42, 0.24);
  --lgt-icon-inactive: #94a3b8;
  --lgt-icon-hover: #475569;
  --lgt-icon-active: #0f172a;
  --lgt-icon-glow: drop-shadow(0 2px 5px rgba(15, 23, 42, 0.2));
}

/* Dark Mode: نوار مشکی + Glow سفید ظریف فقط روی بخش هم‌پوشان با نوار */
.dark .lgt-bar {
  --lgt-pill-bg: #0a0a0a;
  --lgt-pill-border: rgba(255, 255, 255, 0.1);
  --lgt-pill-shadow: 0 20px 48px -6px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.05);
  --lgt-lens-shadow: 0 14px 28px -8px rgba(0, 0, 0, 0.7);
  --lgt-glass-tint: linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(0, 0, 0, 0.07) 20%, rgba(0, 0, 0, 0.08) 80%, rgba(255, 255, 255, 0.12) 100%);
  --lgt-band-bg: rgba(24, 24, 27, 0.65);
  --lgt-fringe: rgba(70, 120, 255, 0.85);
  --lgt-glow: rgba(190, 198, 206, 0.55);
  --lgt-rim-border: rgba(236, 240, 242, 0.48);
  --lgt-rim-top: rgba(255, 255, 255, 0.9);
  --lgt-rim-bottom: rgba(255, 255, 255, 0.58);
  --lgt-icon-inactive: #52525b;
  --lgt-icon-hover: #a1a1aa;
  --lgt-icon-active: #ffffff;
  --lgt-icon-glow: drop-shadow(0 0 3px rgba(255, 255, 255, 0.88)) drop-shadow(0 0 8px rgba(255, 255, 255, 0.35));
}

.lgt-pill {
  position: relative;
  height: 54px;
  border-radius: 9999px;
  background: var(--lgt-pill-bg);
  border: 1px solid var(--lgt-pill-border);
  box-shadow: var(--lgt-pill-shadow);
}

/* لنز بلندتر از نوار (86px در برابر 54px) */
.lgt-lens,
.lgt-rim {
  position: absolute;
  top: -16px;
  left: 0;
  height: 86px;
  border-radius: 32px;
  pointer-events: none;
  will-change: transform, width;
}

.lgt-lens {
  z-index: 10;
  box-shadow: var(--lgt-lens-shadow);
}

.lgt-clip {
  position: absolute;
  inset: 0;
  border-radius: 32px;
  overflow: hidden;
  box-shadow: inset 0 0 10px 1px rgba(0, 0, 0, 0.06);
}

.lgt-glass {
  position: absolute;
  inset: 0;
  background: var(--lgt-glass-tint);
  backdrop-filter: blur(10px) saturate(150%);
  -webkit-backdrop-filter: blur(10px) saturate(150%);
}

/* لایه برش هم‌شکل با نوار اصلی (refr و refr2) */
.lgt-refr {
  position: absolute;
  top: 0;
  left: 0;
  height: 86px;
  border-radius: 27px / 43px;
  overflow: hidden;
  will-change: transform, width;
}

.lgt-refr-wing {
  position: absolute;
  left: 27px;
  right: 27px;
  background: var(--lgt-pill-bg);
}

.lgt-refr-wing-t {
  top: 0;
  height: 17px;
}

.lgt-refr-wing-b {
  bottom: 0;
  height: 17px;
}

.lgt-refr-body {
  position: absolute;
  left: 0;
  right: 0;
  top: 15px;
  height: 56px;
  border-radius: 9999px;
  background: var(--lgt-pill-bg);
}

/* نوارهای شیشه‌ای بالا و پایین که فقط وسط wing را می‌برند تا انحنای ذره‌بینی بماند */
.lgt-band {
  position: absolute;
  left: 17px;
  right: 17px;
  pointer-events: none;
  background: var(--lgt-band-bg);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.lgt-band-t {
  top: 0;
  height: 16px;
  border-radius: 15px 15px 10px 10px / 11px 11px 8px 8px;
}

.lgt-band-b {
  left: 15px;
  right: 15px;
  bottom: 0;
  height: 16px;
  border-radius: 10px 10px 0 0 / 8px 8px 0 0;
}

/* مختصات معکوس داخل refr2 تا fr و glow فقط روی بدنه نوار نمایش داده شوند و روی شیشه آزاد نیفتند */
.lgt-lc {
  position: absolute;
  top: 0;
  left: 0;
  height: 86px;
  will-change: transform, width;
}

/* حاشیه کروماتیک آبی فقط در لبه‌های هم‌پوشان با نوار */
.lgt-fr {
  position: absolute;
  left: 17px;
  right: 17px;
  box-shadow: inset 2px 0 2px -1px var(--lgt-fringe), inset -2px 0 2px -1px var(--lgt-fringe);
  -webkit-mask: linear-gradient(90deg, #000 0 14px, transparent 22px calc(100% - 22px), #000 calc(100% - 14px));
  mask: linear-gradient(90deg, #000 0 14px, transparent 22px calc(100% - 22px), #000 calc(100% - 14px));
}

.lgt-fr-t {
  top: 0;
  height: 16px;
  border-radius: 15px 15px 10px 10px / 11px 11px 8px 8px;
}

.lgt-fr-b {
  left: 15px;
  right: 15px;
  bottom: 0;
  height: 16px;
  border-radius: 10px 10px 0 0 / 8px 8px 0 0;
}

/* درخشش داخلی فقط در لبه‌ی هم‌پوشان با نوار (تیره در روز، روشن در شب) */
.lgt-glow {
  position: absolute;
  inset: 0;
  border-radius: 32px;
  box-shadow: inset 0 0 18px 5px var(--lgt-glow);
  -webkit-mask: linear-gradient(90deg, #000 0 22px, transparent 36px calc(100% - 36px), #000 calc(100% - 22px));
  mask: linear-gradient(90deg, #000 0 22px, transparent 36px calc(100% - 36px), #000 calc(100% - 22px));
}

/* رینگ براق روی لنز */
.lgt-rim {
  z-index: 30;
  box-shadow:
    inset 0 0 0 1.1px var(--lgt-rim-border),
    inset 0 1.5px 1px -0.5px var(--lgt-rim-top),
    inset 0 -1.5px 1px -0.5px var(--lgt-rim-bottom);
}

.lgt-icon {
  color: var(--lgt-icon-inactive);
  transition: transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1), color 0.24s ease, filter 0.24s ease;
}

.lgt-item:hover .lgt-icon {
  color: var(--lgt-icon-hover);
}

.lgt-item[data-active="true"] .lgt-icon {
  transform: translateY(-9px) scale(1.08);
  color: var(--lgt-icon-active);
  filter: var(--lgt-icon-glow);
}

.lgt-label {
  color: var(--lgt-icon-active);
  transition: opacity 0.24s ease, transform 0.24s ease;
}
`;

interface LensMeasure {
  x: number;
  w: number;
  pillW: number;
}

export function LiquidGlassTabBar({
  items,
  activeIndex,
  onChange,
  className,
}: LiquidGlassTabBarProps) {
  const pillRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);
  const refrRef = useRef<HTMLDivElement>(null);
  const refr2Ref = useRef<HTMLDivElement>(null);
  const lcRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const curPosRef = useRef<LensMeasure | null>(null);
  const rafRef = useRef<number>(0);
  const [ready, setReady] = useState(false);

  const measureTarget = (idx: number): LensMeasure | null => {
    const pill = pillRef.current;
    const btn = itemRefs.current[idx];
    if (!pill || !btn) return null;

    const pillRect = pill.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const w = Math.max(106, Math.min(124, btnRect.width + 26));
    const centerX = btnRect.left - pillRect.left + btnRect.width / 2;

    const overhang = 20;
    let x = centerX - w / 2;

    if (idx === 0 || idx === items.length - 1) {
      if (centerX < pillRect.width / 2) {
        x = -overhang;
      } else {
        x = pillRect.width - w + overhang;
      }
    } else {
      x = Math.max(2, Math.min(pillRect.width - w - 2, x));
    }

    return { x, w, pillW: pillRect.width };
  };

  const paintLens = (pos: LensMeasure) => {
    const lens = lensRef.current;
    const rim = rimRef.current;
    const refr = refrRef.current;
    const refr2 = refr2Ref.current;
    const lc = lcRef.current;
    if (!lens || !rim || !refr || !refr2 || !lc) return;

    const transform = `translate3d(${pos.x}px, 0, 0)`;
    const width = `${pos.w}px`;
    lens.style.transform = transform;
    lens.style.width = width;
    rim.style.transform = transform;
    rim.style.width = width;

    const refrTransform = `translate3d(${-pos.x}px, 0, 0)`;
    const refrWidth = `${pos.pillW}px`;
    refr.style.width = refrWidth;
    refr.style.transform = refrTransform;
    refr2.style.width = refrWidth;
    refr2.style.transform = refrTransform;

    // معکوس کردن جابه‌جایی داخل refr2 تا fr و glow روی مختصات لنز بنشینند ولی توسط refr2 برش بخورند
    lc.style.width = width;
    lc.style.transform = transform;
  };

  useEffect(() => {
    const safeIdx = Math.max(0, Math.min(items.length - 1, activeIndex));
    const target = measureTarget(safeIdx);
    if (!target) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!curPosRef.current || reduceMotion) {
      curPosRef.current = target;
      paintLens(target);
      setReady(true);
      return;
    }

    const from = { ...curPosRef.current };
    cancelAnimationFrame(rafRef.current);

    // Damped spring (~14% overshoot, peak ~0.33s)
    const z = 0.53;
    const wn = 11.1;
    const wd = wn * Math.sqrt(1 - z * z);
    const k = z / Math.sqrt(1 - z * z);
    const spring = (t: number) =>
      t <= 0
        ? 0
        : 1 - Math.exp(-z * wn * t) * (Math.cos(wd * t) + k * Math.sin(wd * t));

    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      const p = t > 1.2 ? 1 : spring(t);
      const next: LensMeasure = {
        x: from.x + (target.x - from.x) * p,
        w: from.w + (target.w - from.w) * p,
        pillW: target.pillW,
      };
      curPosRef.current = next;
      paintLens(next);
      if (p !== 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    setReady(true);

    return () => cancelAnimationFrame(rafRef.current);
  }, [activeIndex, items.length]);

  useEffect(() => {
    const pill = pillRef.current;
    if (!pill) return;

    const handleResize = () => {
      const safeIdx = Math.max(0, Math.min(items.length - 1, activeIndex));
      const target = measureTarget(safeIdx);
      if (!target) return;
      curPosRef.current = target;
      paintLens(target);
    };

    const ro = new ResizeObserver(handleResize);
    ro.observe(pill);
    return () => ro.disconnect();
  }, [activeIndex, items.length]);

  return (
    <div
      className={cn(
        "lgt-bar pointer-events-none flex w-full justify-center px-8 pb-3 pt-4",
        className
      )}
    >
      <style>{CSS}</style>

      <div
        ref={pillRef}
        className="lgt-pill pointer-events-auto flex w-full max-w-[360px] items-center px-2"
      >
        {/* Liquid Glass Magnifying Lens */}
        <div
          ref={lensRef}
          aria-hidden="true"
          className={cn(
            "lgt-lens transition-opacity duration-200",
            ready ? "opacity-100" : "opacity-0"
          )}
        >
          <div className="lgt-clip">
            <div className="lgt-glass" />
            <div ref={refrRef} className="lgt-refr">
              <div className="lgt-refr-wing lgt-refr-wing-t" />
              <div className="lgt-refr-body" />
              <div className="lgt-refr-wing lgt-refr-wing-b" />
            </div>
            <div className="lgt-band lgt-band-t" />
            <div className="lgt-band lgt-band-b" />
            <div ref={refr2Ref} className="lgt-refr">
              <div ref={lcRef} className="lgt-lc">
                <div className="lgt-fr lgt-fr-t" />
                <div className="lgt-fr lgt-fr-b" />
                <div className="lgt-glow" />
              </div>
            </div>
          </div>
        </div>

        {/* Tab Buttons */}
        <div
          className="relative z-20 grid h-full w-full items-center"
          style={{
            gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
          }}
        >
          {items.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                data-active={isActive ? "true" : "false"}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                onClick={() => onChange(idx)}
                className="lgt-item relative flex h-full min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue-400/80"
              >
                <div className="lgt-icon relative flex items-center justify-center">
                  {item.icon}
                  {item.badge !== undefined &&
                    item.badge !== null &&
                    item.badge !== "" && (
                      <span className="absolute -end-2 -top-1.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold leading-4 text-destructive-foreground shadow-xs">
                        {item.badge}
                      </span>
                    )}
                </div>

                <span
                  className={cn(
                    "lgt-label pointer-events-none absolute bottom-1 text-[10px] font-medium whitespace-nowrap",
                    isActive
                      ? "translate-y-0 opacity-100"
                      : "translate-y-1 opacity-0"
                  )}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Specular Rim Overlay */}
        <div
          ref={rimRef}
          aria-hidden="true"
          className={cn(
            "lgt-rim transition-opacity duration-200",
            ready ? "opacity-100" : "opacity-0"
          )}
        />
      </div>
    </div>
  );
}

export default LiquidGlassTabBar;
