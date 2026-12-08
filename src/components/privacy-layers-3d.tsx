"use client";

import { useRef } from "react";
import { div as MotionDiv } from "motion/react-m";
import { useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { Fingerprint, KeyRound, ShieldCheck, type LucideIcon } from "lucide-react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

type Layer = { n: string; label: string; icon: LucideIcon; tone: string };

// Urutan dari lapisan paling bawah ke paling atas (kedalaman z naik).
const layers: Layer[] = [
  { n: "03", label: "Audit tercatat", icon: ShieldCheck, tone: "border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-100 text-emerald-800" },
  { n: "02", label: "Akses sesuai kewenangan", icon: KeyRound, tone: "border-emerald-300 bg-gradient-to-br from-emerald-100 to-emerald-300 text-emerald-900" },
  { n: "01", label: "Identitas disamarkan", icon: Fingerprint, tone: "border-emerald-700 bg-gradient-to-br from-emerald-800 to-emerald-950 text-emerald-50" },
];

const PLATE_W = 208;
const PLATE_H = 132;

function Plate({ layer, index, progress, reduce }: { layer: Layer; index: number; progress: MotionValue<number>; reduce: boolean }) {
  // Lapisan saling menjauh saat section masuk layar: tersusun rapat lalu terbuka.
  const spread = useTransform(progress, [0, 1], [index * 6, index * 56]);
  return <MotionDiv
    className={`absolute flex flex-col justify-between rounded-2xl border p-4 shadow-[0_22px_40px_-22px_rgba(6,78,59,.6)] ${layer.tone}`}
    style={{ z: reduce ? index * 36 : spread, left: "50%", top: "50%", width: PLATE_W, height: PLATE_H, marginLeft: -PLATE_W / 2, marginTop: -PLATE_H / 2 }}
  >
    <layer.icon size={24} strokeWidth={1.4} aria-hidden="true" />
    <span className="self-end font-mono text-2xl font-semibold opacity-70">{layer.n}</span>
  </MotionDiv>;
}

/**
 * Tiga lapisan perlindungan dalam tampilan isometrik yang terbuka saat di-scroll.
 * Menggantikan <PrivacyIllustration /> di section Privasi.
 *
 * Memakai kelas bingkai yang sudah ada di landing-premium.css
 * (.landing-privacy-visual, -header, -bottom, .landing-small-label)
 * supaya serasi dengan kartu-kartu di sebelahnya.
 * Teks lengkap tiap lapisan sudah ada di tiga kartu di kolom kanan, jadi di sini
 * cukup ikon, nomor, dan legenda 2D.
 */
export function PrivacyLayers3D() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 92%", "center 55%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 80, damping: 24, restDelta: 0.001 });
  const rotateX = useTransform(progress, [0, 1], [64, 56]);
  const rotateZ = useTransform(progress, [0, 1], [-50, -34]);

  return <div
    ref={ref}
    role="img"
    aria-label="Ilustrasi tiga lapisan perlindungan: identitas disamarkan, akses sesuai kewenangan, dan audit tercatat."
    className="landing-privacy-visual"
  >
    <div className="landing-privacy-header" aria-hidden="true"><span className="landing-small-label">Privasi dalam setiap proses</span><ShieldCheck size={18} /></div>
    <div className="relative h-[250px] sm:h-[270px]" style={{ perspective: 1200 }} aria-hidden="true">
      <div className="absolute inset-12 rounded-full bg-emerald-200/50 blur-3xl" />
      <MotionDiv
        className="absolute inset-0"
        style={reduce ? { rotateX: 58, rotateZ: -40, transformStyle: "preserve-3d" } : { rotateX, rotateZ, transformStyle: "preserve-3d" }}
      >
        {layers.map((layer, index) => <Plate key={layer.n} layer={layer} index={index} progress={progress} reduce={reduce} />)}
      </MotionDiv>
    </div>
    <ul className="flex flex-wrap gap-x-5 gap-y-1 px-6 pb-4 text-[13px] text-emerald-900/80" aria-hidden="true">
      {[...layers].reverse().map((layer) => <li key={layer.n} className="flex items-center gap-2"><span className="font-mono text-emerald-700">{layer.n}</span>{layer.label}</li>)}
    </ul>
    <div className="landing-privacy-bottom" aria-hidden="true"><span>Identitas pada tiket</span><strong><Fingerprint size={14} />Pseudonim</strong></div>
  </div>;
}