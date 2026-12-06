"use client";

import React, { useRef, useEffect, FC, ReactNode, useState } from "react";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import gsap from "gsap";

// Pengganti paket `vecteur`: hanya butuh lerp/clone/sub/copy untuk vektor 2D.
type Vec2 = { x: number; y: number };
const vec2 = (x: number, y: number): Vec2 => ({ x, y });
const lerpTo = (a: Vec2, b: Vec2, t: number) => { a.x += (b.x - a.x) * t; a.y += (b.y - a.y) * t; };

interface MagneticCursorProps {
  children: ReactNode;
  magneticFactor?: number;
  lerpAmount?: number;
  hoverPadding?: number;
  hoverAttribute?: string;
  /** Selektor CSS tambahan untuk elemen magnetik, mis. ".button". */
  extraSelector?: string;
  cursorSize?: number;
  cursorColor?: string;
  blendMode?: "difference" | "exclusion" | "normal" | "screen" | "overlay" | "multiply";
  cursorClassName?: string;
  shape?: "circle" | "square" | "rounded-square";
  disableOnTouch?: boolean;
  speedMultiplier?: number;
  maxScaleX?: number;
  maxScaleY?: number;
  /** Menaikkan kontras latar sebelum di-blend. 1 = mati. */
  contrastBoost?: number;
}

interface CursorState {
  el: HTMLDivElement | null;
  pos: { current: Vec2; target: Vec2; previous: Vec2 };
  hover: { isHovered: boolean };
  isDetaching: boolean;
}

/**
 * Kursor magnetik (diadaptasi dari komponen 21st.dev). Bulatan mengikuti pointer dengan
 * efek regang sesuai kecepatan; elemen ber-atribut `data-magnetic` menarik kursor dan ikut
 * bergeser sedikit. Kursor bawaan tetap tampil, perangkat sentuh tidak terpengaruh, dan
 * elemen dipindai ulang setiap pindah halaman.
 */
export const MagneticCursor: FC<MagneticCursorProps> = ({
  children,
  lerpAmount = 0.1,
  magneticFactor = 0.2,
  hoverPadding = 12,
  hoverAttribute = "data-magnetic",
  extraSelector = "",
  cursorSize = 24,
  cursorColor = "white",
  blendMode = "exclusion",
  cursorClassName = "",
  shape = "circle",
  disableOnTouch = true,
  speedMultiplier = 0.02,
  maxScaleX = 1,
  maxScaleY = 0.3,
  contrastBoost = 1.5,
}) => {
  const pathname = usePathname();
  const cursorRef = useRef<HTMLDivElement>(null);
  const cursorStateRef = useRef<CursorState | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [mounted, setMounted] = useState(false);

  const configRef = useRef({ magneticFactor, speedMultiplier, maxScaleX, maxScaleY, cursorSize, lerpAmount, hoverPadding });

  useEffect(() => {
    configRef.current = { magneticFactor, speedMultiplier, maxScaleX, maxScaleY, cursorSize, lerpAmount, hoverPadding };
  }, [magneticFactor, speedMultiplier, maxScaleX, maxScaleY, cursorSize, lerpAmount, hoverPadding]);

  useEffect(() => {
    setIsTouchDevice("ontouchstart" in window || navigator.maxTouchPoints > 0);
    setMounted(true);
  }, []);

  useEffect(() => {
    if (disableOnTouch && isTouchDevice) return;
    const cursorEl = cursorRef.current;
    if (!cursorEl) return;

    gsap.set(cursorEl, { xPercent: -50, yPercent: -50 });

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const detachDuration = prefersReducedMotion ? 0.1 : 0.35;

    if (!cursorStateRef.current) {
      cursorStateRef.current = {
        el: cursorEl,
        pos: { current: vec2(-100, -100), target: vec2(-100, -100), previous: vec2(-100, -100) },
        hover: { isHovered: false },
        isDetaching: false,
      };
    }

    const update = () => {
      const state = cursorStateRef.current;
      if (!state || state.hover.isHovered) return;

      const { speedMultiplier, maxScaleX, maxScaleY, lerpAmount } = configRef.current;
      lerpTo(state.pos.current, state.pos.target, prefersReducedMotion ? 1 : lerpAmount);
      const dx = state.pos.current.x - state.pos.previous.x;
      const dy = state.pos.current.y - state.pos.previous.y;
      state.pos.previous.x = state.pos.current.x;
      state.pos.previous.y = state.pos.current.y;

      if (state.isDetaching || prefersReducedMotion) {
        gsap.set(state.el, { x: state.pos.current.x, y: state.pos.current.y, scaleX: 1, scaleY: 1, rotate: 0, overwrite: "auto" });
      } else {
        const speed = Math.sqrt(dx * dx + dy * dy) * speedMultiplier;
        gsap.set(state.el, {
          x: state.pos.current.x,
          y: state.pos.current.y,
          rotate: Math.atan2(dy, dx) * (180 / Math.PI),
          scaleX: 1 + Math.min(speed, maxScaleX),
          scaleY: 1 - Math.min(speed, maxScaleY),
          overwrite: "auto",
        });
      }
    };

    const initializePosition = (event: PointerEvent) => {
      const state = cursorStateRef.current;
      if (!state) return;
      const { clientX: x, clientY: y } = event;
      state.pos.current = vec2(x, y);
      state.pos.target = vec2(x, y);
      state.pos.previous = vec2(x, y);
      gsap.set(cursorEl, { x, y, opacity: 1 });
    };

    const onMouseMove = (event: PointerEvent) => {
      const state = cursorStateRef.current;
      if (!state || event.pointerType !== "mouse") return;
      state.pos.target.x = event.clientX;
      state.pos.target.y = event.clientY;

      const isInViewport = event.clientX >= 0 && event.clientX <= window.innerWidth && event.clientY >= 0 && event.clientY <= window.innerHeight;
      gsap.to(cursorEl, { opacity: isInViewport ? 1 : 0, duration: 0.2, overwrite: "auto" });

      const target = event.target as HTMLElement;
      const isTextContent =
        ["P", "SPAN", "H1", "H2", "H3", "H4", "H5", "H6"].includes(target.tagName) ||
        window.getComputedStyle(target).cursor === "text";
      if (isTextContent && !state.hover.isHovered && !state.isDetaching && !prefersReducedMotion) {
        gsap.to(cursorEl, { scaleX: 0.5, scaleY: 1.5, duration: 0.3, overwrite: "auto" });
      }
    };

    const handleMouseLeave = () => gsap.to(cursorEl, { opacity: 0, duration: 0.3 });
    const handleMouseEnter = () => gsap.to(cursorEl, { opacity: 1, duration: 0.3 });

    gsap.ticker.add(update);
    window.addEventListener("pointermove", onMouseMove);
    window.addEventListener("pointermove", initializePosition, { once: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("mouseenter", handleMouseEnter);

    const cleanupFunctions: (() => void)[] = [];

    const magneticElements = gsap.utils.toArray<HTMLElement>(`[${hoverAttribute}]` + (extraSelector ? ", " + extraSelector : ""));
    magneticElements.forEach((el) => {
      // data-magnetic-strength menimpa magneticFactor untuk elemen besar (mis. kartu): tarikan kecil, tanpa pantulan elastis.
      const strength = el.dataset.magneticStrength ? Number(el.dataset.magneticStrength) : null;
      const ease = strength === null ? "elastic.out(1, 0.3)" : "power3.out";
      const xTo = gsap.quickTo(el, "x", { duration: strength === null ? 1 : 0.6, ease });
      const yTo = gsap.quickTo(el, "y", { duration: strength === null ? 1 : 0.6, ease });

      const handlePointerEnter = () => {
        const state = cursorStateRef.current;
        if (!state) return;
        const { magneticFactor, hoverPadding } = configRef.current;
        state.hover.isHovered = true;
        state.isDetaching = false;

        const bounds = el.getBoundingClientRect();
        const magneticColor = el.getAttribute("data-magnetic-color") || cursorColor;
        const dynamicPadding = hoverPadding * (1 + magneticFactor);

        gsap.killTweensOf(cursorEl);
        gsap.to(cursorEl, {
          x: bounds.left + bounds.width / 2,
          y: bounds.top + bounds.height / 2,
          width: bounds.width + dynamicPadding * 2,
          height: bounds.height + dynamicPadding * 2,
          borderRadius: window.getComputedStyle(el).borderRadius,
          backgroundColor: magneticColor,
          scaleX: 1,
          scaleY: 1,
          rotate: 0,
          duration: 0.3,
          ease: "power3.out",
          overwrite: true,
        });
      };

      const handlePointerLeave = () => {
        const state = cursorStateRef.current;
        if (!state) return;
        const x = gsap.getProperty(cursorEl, "x") as number;
        const y = gsap.getProperty(cursorEl, "y") as number;
        state.pos.current = vec2(x, y);
        state.pos.previous = vec2(x, y);
        state.hover.isHovered = false;
        state.isDetaching = true;

        gsap.killTweensOf(cursorEl);
        gsap.to(cursorEl, {
          width: configRef.current.cursorSize,
          height: configRef.current.cursorSize,
          borderRadius: shape === "circle" ? "50%" : shape === "square" ? "0" : "8px",
          backgroundColor: cursorColor,
          scaleX: 1,
          scaleY: 1,
          duration: detachDuration,
          ease: "power3.out",
          overwrite: true,
          onComplete: () => { state.isDetaching = false; },
        });
      };

      let rafId: number | null = null;
      const handlePointerMove = (event: PointerEvent) => {
        if (rafId || prefersReducedMotion) return;
        rafId = requestAnimationFrame(() => {
          const { height, width, left, top } = el.getBoundingClientRect();
          const factor = strength ?? configRef.current.magneticFactor;
          xTo((event.clientX - (left + width / 2)) * factor);
          yTo((event.clientY - (top + height / 2)) * factor);
          rafId = null;
        });
      };
      const handlePointerOut = () => { xTo(0); yTo(0); };

      el.addEventListener("pointerenter", handlePointerEnter);
      el.addEventListener("pointerleave", handlePointerLeave);
      el.addEventListener("pointermove", handlePointerMove);
      el.addEventListener("pointerout", handlePointerOut);
      cleanupFunctions.push(() => {
        el.removeEventListener("pointerenter", handlePointerEnter);
        el.removeEventListener("pointerleave", handlePointerLeave);
        el.removeEventListener("pointermove", handlePointerMove);
        el.removeEventListener("pointerout", handlePointerOut);
        gsap.set(el, { x: 0, y: 0 });
      });
    });

    return () => {
      gsap.ticker.remove(update);
      window.removeEventListener("pointermove", onMouseMove);
      window.removeEventListener("pointermove", initializePosition);
      document.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("mouseenter", handleMouseEnter);
      cleanupFunctions.forEach((cleanup) => cleanup());
      // Elemen yang tadi di-hover bisa saja hilang saat pindah halaman: lepaskan kursor.
      if (cursorStateRef.current) cursorStateRef.current.hover.isHovered = false;
      gsap.set(cursorEl, { width: configRef.current.cursorSize, height: configRef.current.cursorSize, backgroundColor: cursorColor });
    };
  }, [disableOnTouch, isTouchDevice, mounted, hoverPadding, hoverAttribute, extraSelector, cursorColor, shape, pathname]);

  if (disableOnTouch && isTouchDevice) return <>{children}</>;

  const styles: React.CSSProperties = {
    position: "fixed",
    top: 0,
    left: 0,
    zIndex: 9999,
    pointerEvents: "none",
    opacity: 0,
    willChange: "transform, width, height, border-radius",
    backgroundColor: cursorColor,
    mixBlendMode: blendMode,
    width: cursorSize,
    height: cursorSize,
    borderRadius: shape === "circle" ? "50%" : shape === "square" ? "0" : "8px",
    backdropFilter: contrastBoost !== 1 ? `contrast(${contrastBoost})` : "none",
    WebkitBackdropFilter: contrastBoost !== 1 ? `contrast(${contrastBoost})` : "none",
  };

  return (
    <>
      {/* Dirender ke <body>: induk yang punya transform (animasi masuk) membuat position:fixed tidak lagi relatif ke layar. */}
      {mounted && createPortal(<div ref={cursorRef} aria-hidden="true" className={`magnetic-cursor ${cursorClassName}`} style={styles} />, document.body)}
      {children}
    </>
  );
};
