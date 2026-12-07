"use client";

import { useEffect, useRef, useState } from "react";
import { g } from "motion/react-m";
import { useInView, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import styles from "./hero-atmosphere.module.css";

const ParticleGroup = g;

// Ruang koordinat SVG. Dengan preserveAspectRatio="slice" skalanya seragam,
// jadi titik tetap bulat di semua rasio layar (desktop maupun HP portrait).
const VIEW_W = 1000;
const VIEW_H = 700;

// Koordinat tetap agar SSR dan hidrasi identik; tanpa acak per render.
const PARTICLES = Array.from({ length: 18 }, (_, index) => ({
  x: 65 + (index * 173) % 870,
  y: 65 + (index * 137) % 530,
  radius: 1.3 + (index % 3) * 0.4,
  duration: `${18 + index % 7}s`,
  delay: `${-index * 1.7}s`,
}));

function Particle({ point, pointerX, pointerY }: { point: typeof PARTICLES[number]; pointerX: MotionValue<number>; pointerY: MotionValue<number> }) {
  function offset(axis: "x" | "y", values: number[]) {
    const dx = point.x - values[0]!;
    const dy = point.y - values[1]!;
    const distance = Math.hypot(dx, dy);
    if (distance >= 85 || distance < 1) return 0;
    return (axis === "x" ? dx : dy) / distance * (1 - distance / 85) * 10;
  }
  const x = useSpring(useTransform([pointerX, pointerY], (values: number[]) => offset("x", values)), { stiffness: 65, damping: 22 });
  const y = useSpring(useTransform([pointerX, pointerY], (values: number[]) => offset("y", values)), { stiffness: 65, damping: 22 });
  return <ParticleGroup style={{ x, y }} className={styles.particle}>
    <circle cx={point.x} cy={point.y} r={point.radius} className={styles.dot} style={{ animationDuration: point.duration, animationDelay: point.delay }} />
  </ParticleGroup>;
}

export function HeroAtmosphere() {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0 });
  const reduceMotion = usePrefersReducedMotion();
  const [tabVisible, setTabVisible] = useState(true);
  const pointerX = useMotionValue(-1000);
  const pointerY = useMotionValue(-1000);

  useEffect(() => {
    const update = () => setTabVisible(document.visibilityState === "visible");
    update(); document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // Beri tahu hero (dan gelombang di dalamnya) kapan animasi boleh berjalan.
  // CSS di hero-wave.module.css memakai data-paused untuk menjeda animasi.
  useEffect(() => {
    const hero = ref.current?.closest<HTMLElement>(".landing-hero");
    if (!hero) return;
    hero.dataset.paused = String(!(visible && tabVisible));
    return () => { delete hero.dataset.paused; };
  }, [visible, tabVisible]);

  useEffect(() => {
    if (reduceMotion || !visible || !tabVisible || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const hero = ref.current?.closest<HTMLElement>(".landing-hero");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!hero || !finePointer.matches) return;
    let frame = 0;
    let clientX = 0;
    let clientY = 0;
    const reset = () => { cancelAnimationFrame(frame); frame = 0; pointerX.set(-1000); pointerY.set(-1000); };
    const move = (event: PointerEvent) => {
      if (!finePointer.matches || event.pointerType !== "mouse") return;
      clientX = event.clientX; clientY = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const bounds = ref.current?.getBoundingClientRect();
        if (!bounds || !bounds.width || !bounds.height) return;
        // Samakan pemetaan dengan preserveAspectRatio="slice":
        // skala seragam (terbesar), lalu geser agar terpusat.
        const scale = Math.max(bounds.width / VIEW_W, bounds.height / VIEW_H);
        const offsetX = (bounds.width - VIEW_W * scale) / 2;
        const offsetY = (bounds.height - VIEW_H * scale) / 2;
        pointerX.set((clientX - bounds.left - offsetX) / scale);
        pointerY.set((clientY - bounds.top - offsetY) / scale);
      });
    };
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", reset);
    finePointer.addEventListener("change", reset);
    return () => { reset(); hero.removeEventListener("pointermove", move); hero.removeEventListener("pointerleave", reset); finePointer.removeEventListener("change", reset); };
  }, [pointerX, pointerY, reduceMotion, visible, tabVisible]);

  return <div ref={ref} className={styles.atmosphere} aria-hidden="true" data-running={visible && tabVisible && !reduceMotion}>
    <div className={styles.ambient} />
    <svg className={styles.particles} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} preserveAspectRatio="xMidYMid slice" focusable="false">
      {PARTICLES.map((point, index) => <Particle key={index} point={point} pointerX={pointerX} pointerY={pointerY} />)}
    </svg>
  </div>;
}