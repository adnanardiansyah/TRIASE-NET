"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

const SPLASH_KEY = "triase-splash";

/**
 * Splash hanya tampil sekali per sesi tab dan singkat (~0,95 dtk).
 * Pengunjung yang kembali langsung melihat hero.
 * Skrip kecil di <head> (layout.tsx) menandai html[data-splash="seen"]
 * sehingga CSS menyembunyikan splash sebelum hidrasi (tanpa kedip).
 */
export function HomeSplash({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SPLASH_KEY) === "1";
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // Storage diblokir: anggap belum pernah tampil.
    }
    if (seen) {
      setVisible(false);
      return;
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const exitTimer = window.setTimeout(() => setLeaving(true), reducedMotion ? 100 : 600);
    const removeTimer = window.setTimeout(() => setVisible(false), reducedMotion ? 180 : 950);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  return <>
    {visible && <div className={`home-splash${leaving ? " is-leaving" : ""}`} role="status" aria-label="Memuat TRIASE-Net" aria-live="polite">
      <div className="home-splash-glow home-splash-glow-one" aria-hidden="true" />
      <div className="home-splash-glow home-splash-glow-two" aria-hidden="true" />
      <div className="home-splash-grid" aria-hidden="true" />
      <div className="home-splash-content">
        <div className="home-splash-mark-wrap">
          <div className="brand-logo home-splash-mark" role="img" aria-label="Logo TRIASE-Net">
            <Image
              src="/images/triase-student-services.png"
              alt=""
              width={1536}
              height={1024}
              sizes="(max-width: 640px) 160px, 220px"
              priority
              className="brand-logo-art"
            />
          </div>
        </div>
        <p className="home-splash-wordmark">TRIASE<span>-Net</span></p>
        <p className="home-splash-caption">LAYANAN ADUAN MAHASISWA</p>
        <div className="home-splash-divider" aria-hidden="true"><span /></div>
        <div className="home-splash-loader" aria-hidden="true"><span className="home-splash-loader-ring" /><span className="home-splash-loader-core" /></div>
        <p className="home-splash-message">Menyiapkan ruang aman Anda</p>
        <div className="home-splash-progress" aria-hidden="true"><span /></div>
      </div>
      <span className="home-splash-footer" aria-hidden="true">PRIVASI PELAPOR, PRIORITAS BERSAMA</span>
    </div>}
    {children}
  </>;
}