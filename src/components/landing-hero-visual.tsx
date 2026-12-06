"use client";

import { useRef } from "react";
import { div as MotionDiv } from "motion/react-m";
import { useScroll, useSpring, useTransform } from "motion/react";
import { ArrowRight, Check, FileText, Fingerprint, LockKeyhole, ShieldCheck } from "lucide-react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/** Ilustrasi UI dekoratif; seluruh status di dalamnya menjelaskan alur, bukan tiket nyata. */
export function LandingHeroVisual() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const verticalShift = useSpring(useTransform(scrollYProgress, [0, 1], [18, -22]), { stiffness: 70, damping: 24 });
  const reducedMotion = usePrefersReducedMotion();

  return <div ref={ref} className="landing-hero-visual" role="img" aria-label="Ilustrasi layanan TRIASE-Net: laporan berpseudonim, akses sesuai kewenangan, dan alur penanganan yang dapat diikuti.">
    <div className="landing-hero-visual-grid" aria-hidden="true" />
    <div className="landing-hero-orbit landing-hero-orbit-outer" aria-hidden="true" />
    <div className="landing-hero-orbit landing-hero-orbit-inner" aria-hidden="true" />
    <MotionDiv className="landing-hero-visual-shift" style={reducedMotion ? undefined : { y: verticalShift }}>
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
