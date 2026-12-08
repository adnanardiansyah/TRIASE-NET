"use client";

import { useEffect, useRef } from "react";
import { div as MotionDiv } from "motion/react-m";
import { useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import { ArrowRight, Check, FileText, Fingerprint, LockKeyhole, ShieldCheck } from "lucide-react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * Ilustrasi UI dekoratif; seluruh status di dalamnya menjelaskan alur, bukan tiket nyata.
 *
 * Tambahan interaksi (markup di bawah tidak diubah):
 * - Adegan miring ke arah kursor (hanya mouse) dengan spring.
 * - Saat halaman di-scroll, adegan berputar pelan menjauh.
 * Kedalaman antar lapisan (kartu melayang, backplate) SUDAH ada di landing-premium.css
 * (translateZ pada keyframes dan transform), jadi tidak ada CSS tambahan.
 */
export function LandingHeroVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const { scrollY } = useScroll();
  const verticalShift = useSpring(useTransform(scrollYProgress, [0, 1], [18, -22]), { stiffness: 70, damping: 24 });
  const reducedMotion = usePrefersReducedMotion();

  // Posisi kursor relatif terhadap hero, rentang -0.5 sampai 0.5.
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const spring = { stiffness: 90, damping: 20, mass: 0.7 };
  // Sudut sengaja kecil: .landing-hero-scene di CSS sudah miring rotateY(-8deg)
  // dan .landing-hero-visual sudah punya perspective, jadi ini hanya tambahan halus.
  const tiltY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-5, 5]), spring);
  const tiltX = useSpring(useTransform(pointerY, [-0.5, 0.5], [4, -4]), spring);
  const scrollTilt = useTransform(scrollY, [0, 600], [0, -8]);
  const rotateY = useTransform([tiltY, scrollTilt], (values: number[]) => values[0]! + values[1]!);

  useEffect(() => {
    if (reducedMotion) return;
    const hero = ref.current?.closest<HTMLElement>(".landing-hero");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!hero || !finePointer.matches) return;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const bounds = hero.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      pointerX.set((event.clientX - bounds.left) / bounds.width - 0.5);
      pointerY.set((event.clientY - bounds.top) / bounds.height - 0.5);
    };
    const reset = () => { pointerX.set(0); pointerY.set(0); };
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", reset);
    return () => {
      reset();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
    };
  }, [pointerX, pointerY, reducedMotion]);

  return <div ref={ref} className="landing-hero-visual" role="img" aria-label="Ilustrasi layanan TRIASE-Net: laporan berpseudonim, akses sesuai kewenangan, dan alur penanganan yang dapat diikuti.">
    <div className="landing-hero-visual-grid" aria-hidden="true" />
    <div className="landing-hero-orbit landing-hero-orbit-outer" aria-hidden="true" />
    <div className="landing-hero-orbit landing-hero-orbit-inner" aria-hidden="true" />
    <MotionDiv
      className="landing-hero-visual-shift"
      style={reducedMotion ? undefined : { y: verticalShift, rotateX: tiltX, rotateY }}
    >
      <div className="landing-hero-scene" aria-hidden="true">
        <div className="landing-hero-backplate" />
        <article className="landing-hero-ui-card">
          <header className="landing-hero-ui-header">
            <span className="landing-hero-ui-brand"><span><ShieldCheck size={16} /></span><strong>TRIASE-Net</strong></span>
            <span className="landing-hero-ui-secure"><LockKeyhole size={11} />RUANG TERLINDUNGI</span>
          </header>
          <div className="landing-hero-ui-body">
            <div className="landing-hero-ui-overline"><span>LAYANAN ADUAN</span><span>PRIVASI AKTIF</span></div>
            <h2>Satu ruang aman<br />untuk bercerita.</h2>
            <p className="landing-hero-ui-copy">Aduan diteruskan sesuai kategori dan kewenangan petugas.</p>
            <div className="landing-hero-identity-row">
              <span className="landing-hero-identity-icon"><Fingerprint size={18} /></span>
              <span><strong>Identitas pelapor</strong><small>Ditampilkan sebagai pseudonim</small></span>
              <span className="landing-hero-identity-check"><Check size={12} /></span>
            </div>
            <div className="landing-hero-flow-label"><span>ALUR PENANGANAN</span><span>Ikuti melalui tiket</span></div>
            <div className="landing-hero-flow">
              <span className="is-current"><i><FileText size={12} /></i>Disampaikan</span>
              <b aria-hidden="true" />
              <span><i><ShieldCheck size={12} /></i>Ditinjau</span>
              <b aria-hidden="true" />
              <span><i><ArrowRight size={12} /></i>Ditindaklanjuti</span>
            </div>
          </div>
          <footer className="landing-hero-ui-footer"><span><i />Identitas tetap terlindungi</span><span>TRIASE / LAYANAN</span></footer>
        </article>
        <div className="landing-hero-float-card landing-hero-float-identity">
          <span className="landing-hero-float-icon"><Fingerprint size={19} /></span>
          <span><strong>Identitas disamarkan</strong><small>Pseudonim pada tiket</small></span>
          <span className="landing-hero-float-check"><Check size={11} /></span>
        </div>
        <div className="landing-hero-float-card landing-hero-float-access">
          <span className="landing-hero-float-icon"><LockKeyhole size={17} /></span>
          <span><strong>Akses terarah</strong><small>Sesuai kewenangan petugas</small></span>
          <ShieldCheck className="landing-hero-access-mark" size={16} />
        </div>
        <span className="landing-hero-orbit-point landing-hero-orbit-point-one" />
        <span className="landing-hero-orbit-point landing-hero-orbit-point-two" />
      </div>
    </MotionDiv>
  </div>;
}