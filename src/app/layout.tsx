import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";

import { MotionProvider } from "@/components/motion-provider";

import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Fallback ke domain produksi, bukan localhost, supaya URL OG tidak salah
// kalau NEXT_PUBLIC_APP_URL lupa di-set saat build.
const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://triasenet.web.id";

const title = "TRIASE-Net — Layanan Aduan Mahasiswa yang Aman";
const shortDescription =
  "Enkripsi adaptif, Zero Trust Network Access, dan audit yang tidak dapat disunting untuk setiap aduan mahasiswa.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: title,
    template: "%s | TRIASE-Net",
  },
  description:
    "Sistem komunikasi aman untuk layanan aduan mahasiswa. Enkripsi adaptif, Zero Trust Network Access, dan audit yang tidak dapat disunting.",
  keywords: [
    "layanan aduan mahasiswa",
    "zero trust network access",
    "enkripsi adaptif",
    "keamanan informasi kampus",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "TRIASE-Net",
    url: "/",
    title,
    description: shortDescription,
    // File ini harus Anda buat: 1200x630 px, simpan di public/images/og-triase.png
    images: [{ url: "/images/og-triase.png", width: 1200, height: 630, alt: "TRIASE-Net — Layanan Aduan Mahasiswa" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description: shortDescription,
    images: ["/images/og-triase.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#064e3b",
};

// Menandai sesi yang sudah melihat splash sebelum React hidrasi,
// agar splash tidak sempat berkedip untuk pengunjung yang kembali.
const splashFlag = `try{if(sessionStorage.getItem("triase-splash")==="1")document.documentElement.dataset.splash="seen"}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: atribut data-splash ditambahkan skrip sebelum hidrasi.
    <html lang="id" suppressHydrationWarning className={`scroll-smooth ${plusJakarta.variable} ${inter.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: splashFlag }} />
        {/* Motion merender state `hidden` sebagai inline `opacity: 0` dari
            server. Tanpa JavaScript, section yang dibungkus `Reveal` tidak
            akan pernah terlihat. `!important` hanya berlaku saat scripting mati. */}
        <noscript>
          <style>{`[data-reveal]{opacity:1!important;transform:none!important;filter:none!important}.home-splash{display:none!important}`}</style>
        </noscript>
      </head>
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}