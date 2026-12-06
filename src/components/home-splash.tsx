"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";

export function HomeSplash({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const exitTimer = window.setTimeout(() => setLeaving(true), reducedMotion ? 100 : 1_250);
    const removeTimer = window.setTimeout(() => setVisible(false), reducedMotion ? 180 : 1_700);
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
            <Image src="/images/triase-student-services.png" alt="" width={1536} height={1024} priority className="brand-logo-art" />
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
