"use client";

// Elemen gaya diadaptasi dari "Corbel — Sales Analytics Dashboard" oleh Code and Chill
// (codeandchill.store/templates/corbel): pill tab yang meregang, angka yang menghitung naik, dan gauge.
// Warna memakai palet LMS (globals.css), bukan palet Corbel.

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";

export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Angka yang menghitung naik ke nilainya sekali saat muncul. */
export function Count({ value, suffix = "", duration = 1.2, delay = 0.2 }: { value: number; suffix?: string; duration?: number; delay?: number }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString("id-ID") + suffix);
  useEffect(() => {
    if (reduce) { mv.set(value); return; }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span>{text}</motion.span>;
}

export interface PillLink { href: string; label: string; current: boolean }

/** Tab berbentuk pill: kedua tepinya bergerak sendiri-sendiri, jadi pill meregang ke tab baru,
    dan label berubah putih tepat di tepi pill (salinan label di-clip). */
export function PillTabs({ items, label }: { items: PillLink[]; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0), r = useMotionValue(0), t = useMotionValue(0), b = useMotionValue(0), op = useMotionValue(0);
  const clip = useTransform([l, r, t, b], ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`);
  const prev = useRef<[number, number] | null>(null);
  const reduce = useReducedMotion();
  const active = items.findIndex((it) => it.current);
  const place = useCallback((animated: boolean) => {
    const box = track.current;
    const el = box?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (!box || !el || !el.offsetWidth) { op.set(0); prev.current = null; return; }
    const L0 = el.offsetLeft, R0 = box.scrollWidth - (el.offsetLeft + el.offsetWidth);
    t.set(el.offsetTop); b.set(box.offsetHeight - (el.offsetTop + el.offsetHeight));
    const p = prev.current;
    prev.current = [L0, R0];
    if (!animated || reduce || !p) { l.set(L0); r.set(R0); op.set(1); return; }
    const right = L0 > p[0];
    animate(l, L0, { duration: right ? 0.55 : 0.36, ease: right ? IN_OUT : CALM });
    animate(r, R0, { duration: right ? 0.36 : 0.55, ease: right ? CALM : IN_OUT });
  }, [active, reduce, l, r, t, b, op]);
  useLayoutEffect(() => { place(true); }, [place]);
  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [place]);
  return (
    <nav aria-label={label} className="cb-tabs">
      <div ref={track} className="cb-tabs-track">
        {items.map((it, i) => (
          <Link key={it.href} href={it.href} data-tab={i} aria-current={it.current ? "page" : undefined} className="cb-tab">{it.label}</Link>
        ))}
        <motion.span aria-hidden="true" className="cb-tabs-ink" style={{ clipPath: clip, opacity: op }}>
          {items.map((it) => <span key={it.href} className="cb-tab">{it.label}</span>)}
        </motion.span>
      </div>
    </nav>
  );
}

const TICKS = 31;
const ARC = "M30 125 A90 90 0 0 1 210 125";
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104, r2 = i % 5 === 0 ? 113 : 109;
  // Dibulatkan agar server dan browser menghasilkan angka yang sama (hindari hydration mismatch).
  const f = (n: number) => Math.round(n * 100) / 100;
  return { x1: f(120 + r1 * Math.cos(a)), y1: f(125 - r1 * Math.sin(a)), x2: f(120 + r2 * Math.cos(a)), y2: f(125 - r2 * Math.sin(a)) };
});

/** Satu nilai yang di-tween menggerakkan busur, kenop, garis skala, dan angka. */
export function Gauge({ value, total, label, caption }: { value: number; total: number; label: string; caption?: ReactNode }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  const reduce = useReducedMotion();
  const v = useMotionValue(reduce ? pct : 0);
  useEffect(() => {
    if (reduce) { v.set(pct); return; }
    const c = animate(v, pct, { duration: 1.7, delay: 0.35, ease: IN_OUT });
    return () => c.stop();
  }, [pct, reduce, v]);
  const len = useTransform(v, (x) => Math.max(0.001, x / 100));
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => Math.round(x) + "%");
  const [lit, setLit] = useState(-1);
  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((p) => (p === n ? p : n));
  });
  return (
    <figure className="cb-gauge">
      <svg viewBox="0 0 240 136" role="img" aria-label={`${label}: ${value} dari ${total} (${pct}%)`}>
        {TICK_LINES.map((tk, i) => (
          <line key={i} {...tk} className="cb-gauge-tick" style={{ opacity: i <= lit ? 0.85 : 0.16 }} />
        ))}
        <path d={ARC} className="cb-gauge-track" />
        <motion.path d={ARC} className="cb-gauge-value" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} className="cb-gauge-knob" />
        <motion.circle r={4} cx={kx} cy={ky} className="cb-gauge-dot" />
      </svg>
      <figcaption>
        <motion.strong>{txt}</motion.strong>
        <span>{caption ?? `${value} dari ${total}`}</span>
      </figcaption>
    </figure>
  );
}
