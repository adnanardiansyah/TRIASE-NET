"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

const SPLASH_KEY = "triase-splash";

/**
 * Splash tampil sekali per sesi tab, total sekitar 1 detik:
 * animasi masuk 450 ms, tampil, lalu memudar 300 ms (lihat splash.css).
 * Penanda sesi disimpan SETELAH splash selesai, bukan di awal, supaya React
 * Strict Mode di mode dev (efek dijalankan dua kali) tidak menyembunyikannya.
 * Skrip kecil di <head> (layout.tsx) menandai html[data-splash="seen"] untuk
 * pengunjung yang kembali, dan splash.css menyembunyikannya sebelum hidrasi.
 */
export function HomeSplash({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SPLASH_KEY) === "1";
    } catch {
      // Storage diblokir: anggap belum pernah tampil.
    }
    if (seen) {
      setVisible(false);
      return;
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const exitTimer = window.setTimeout(() => setLeaving(true), reducedMotion ? 100 : 700);
    const removeTimer = window.setTimeout(() => {
      setVisible(false);
      try { sessionStorage.setItem(SPLASH_KEY, "1"); } catch { /* abaikan */ }
    }, reducedMotion ? 180 : 1_020);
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
            {/* Gambar sumber dipotong CSS (lebar 246% dari kotak 100-112px),
                jadi lebar tampilnya sekitar 250-280px, bukan 160-220px. */}
            <Image
              src="/images/triase-student-services.png"
              alt=""
              width={1536}
              height={1024}
              sizes="(max-width: 480px) 250px, 280px"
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