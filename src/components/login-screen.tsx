"use client";

import Link from "next/link";
import Image from "next/image";
import { Reveal } from "./reveal";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown, Eye, EyeOff, Fingerprint, KeyRound, Loader2, LockKeyhole, Mail, Monitor, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { Brand } from "./brand";
import { getRoleHomePath, isAllowedForRole } from "@/lib/auth/guard";
import type { SessionRole } from "@/lib/auth/jwt";
import { ADUAN_CATEGORY, type AduanCategory } from "@/lib/domain/enums";
import { UNKNOWN_TRANSPORT, assessLoginContext, collectDeviceSignals, parseTransportContext, type ContextAssessment } from "@/lib/ztna/device-context";

type LoginResult = { ok?: boolean; message?: string; mfaRequired?: boolean; enrollmentSecret?: string; recoveryCodes?: string[]; challengeId?: string; user?: { role?: SessionRole } };

function redirectAfterLogin(role: SessionRole) {
  const home = getRoleHomePath(role);
  const params = new URLSearchParams(window.location.search);
  const requested = params.get("redirect");
  if (requested?.startsWith("/") && !requested.startsWith("//") && !requested.includes("\\")) {
    const url = new URL(requested, window.location.origin);
    if (url.origin === window.location.origin && url.pathname !== "/login" && isAllowedForRole(url.pathname, role)) return window.location.assign(url.pathname + url.search + url.hash);
  }
  const category = params.get("category");
  if (category && ADUAN_CATEGORY.includes(category as AduanCategory) && isAllowedForRole("/aduan/baru", role)) {
    return window.location.assign(`/aduan/baru?category=${encodeURIComponent(category)}`);
  }
  window.location.assign(home);
}

export function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [otp, setOtp] = useState("");
  const [recoveryMode,setRecoveryMode]=useState(false);
  const [recoveryCode,setRecoveryCode]=useState("");
  const [savedCodes,setSavedCodes]=useState<string[]>([]);
  const [loginRole,setLoginRole]=useState<SessionRole|null>(null);
  const [enrollmentSecret, setEnrollmentSecret] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [context, setContext] = useState<ContextAssessment | null>(null);
  const [assessing, setAssessing] = useState(false);
  const [contextError, setContextError] = useState(false);
  const [seconds, setSeconds] = useState(30);
  const [expiresAt, setExpiresAt] = useState(0);
  const [expired, setExpired] = useState(false);
  const otpInput = useRef<HTMLInputElement>(null);
  const assess = useCallback(async (signal?: AbortSignal) => {
    setAssessing(true); setContextError(false);
    let transport = UNKNOWN_TRANSPORT;
    try { const response = await fetch("/api/ztna/context", { cache: "no-store", signal }); if (!response.ok) throw new Error(); transport = parseTransportContext(await response.json()); }
    catch { if (signal?.aborted) return; setContextError(true); }
    setContext(assessLoginContext(collectDeviceSignals(), transport, false)); setAssessing(false);
  }, []);
  useEffect(() => { const controller = new AbortController(); void assess(controller.signal); return () => controller.abort(); }, [assess]);
  useEffect(() => {
    if (!challenge) return;
    otpInput.current?.focus();
    const tick = () => { setSeconds(30 - Math.floor(Date.now() / 1000) % 30); setExpired(Date.now() >= expiresAt); };
    tick(); const timer = setInterval(tick, 1000); return () => clearInterval(timer);
  }, [challenge, expiresAt]);
  const reset = () => { setRecoveryMode(false);setRecoveryCode("");setChallenge(""); setEnrollmentSecret(""); setOtp(""); setError(""); setExpired(false); };
  async function submit(event: FormEvent) {
    event.preventDefault(); if (pending || expired) return;
    setPending(true); setError("");
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(challenge ? recoveryMode ? {challengeId:challenge,recoveryCode} : { challengeId: challenge, otp } : { email: email.trim(), password }) });
      let data: LoginResult;
      try { data = await response.json(); } catch { throw new Error("Layanan login belum dapat memberikan respons. Coba lagi."); }
      if (!response.ok || !data.ok) { setError(data.message ?? "Login belum berhasil."); return; }
      if (data.mfaRequired && data.challengeId) { setRecoveryMode(false);setRecoveryCode("");setChallenge(data.challengeId); setEnrollmentSecret(data.enrollmentSecret ?? ""); setExpiresAt(Date.now() + 5 * 60_000); setOtp(""); return; }
      const actualRole = data.user?.role;
      if(data.recoveryCodes?.length && actualRole){setSavedCodes(data.recoveryCodes);setLoginRole(actualRole);setEnrollmentSecret("");return;}
      if (actualRole && ["MAHASISWA", "SATGAS", "ADMIN"].includes(actualRole)) { redirectAfterLogin(actualRole); return; }
      setError("Respons login tidak lengkap. Silakan masuk ulang.");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Tidak dapat menghubungi server."); }
    finally { setPending(false); }
  }

  if(savedCodes.length && loginRole) return <main className="premium-login login-screen min-h-svh px-5 py-12"><section className="login-form-card login-recovery-card mx-auto max-w-lg space-y-6 p-8"><Brand/><h1 className="text-2xl font-semibold">Simpan kode pemulihan Anda</h1><p className="text-sm leading-7">Kode hanya ditampilkan sekali. Simpan di tempat pribadi di luar perangkat autentikator. Setiap kode sekali pakai dan tetap membutuhkan password untuk memulihkan autentikator.</p><pre className="select-all whitespace-pre-wrap rounded-xl bg-emerald-50 p-4 text-sm">{savedCodes.join("\n")}</pre><button className="ui-btn ui-btn-primary" onClick={()=>{const role=loginRole;setSavedCodes([]);redirectAfterLogin(role);}}>Saya sudah menyimpan kode</button></section></main>;
  return <main className="premium-login login-screen grid min-h-svh lg:grid-cols-[.92fr_1.08fr]">
    <aside className="login-story relative hidden min-h-svh flex-col justify-between p-10 text-white lg:flex xl:p-14"><Image src="/images/campus.jpg" alt="" fill priority sizes="50vw" className="login-story-photo" aria-hidden="true" /><div className="login-story-overlay" aria-hidden="true" /><div className="login-story-top"><Brand light /><Link href="/" className="login-back-home"><ArrowLeft size={14} />Kembali ke beranda</Link></div><Reveal trigger="mount" distance={22} duration={0.75} className="relative z-10 max-w-md py-16 login-story-copy"><p className="login-story-kicker">RUANG UNTUK SUARA ANDA</p><h2>Perubahan yang baik<br />dimulai dari keberanian<br />untuk bercerita.</h2><p className="login-story-description">Sampaikan aduan, ikuti penanganannya, dan tetap terhubung dengan petugas melalui satu tiket.</p><div className="login-story-card"><span className="login-story-card-icon"><Fingerprint size={25} strokeWidth={1.3} /></span><div><p>Suara Anda layak didengar.</p><span>Privasi menjadi bagian dari setiap proses.</span></div><ArrowUpRight size={18} /></div></Reveal><div className="login-story-trust"><span className="inline-flex items-center gap-2"><Fingerprint size={14} />Identitas berpseudonim</span><span className="inline-flex items-center gap-2"><ShieldCheck size={14} />Akses terverifikasi</span></div></aside>
    <div className="login-form-side flex min-w-0 flex-col px-5 py-6 sm:px-10 lg:px-14">
      <div className="login-topbar"><div className="lg:hidden"><Brand compact /></div><div className="login-topbar-actions"><span className="login-topbar-secure"><ShieldCheck size={14} />Akses terlindungi</span><Link href="/#bantuan">Pusat bantuan<ArrowRight size={12} /></Link></div></div>
      <Reveal trigger="mount" distance={20} duration={0.65} delay={0.1} className="login-form-card mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10 lg:py-12">
        <div className="login-form-heading"><span className="login-icon-badge">{challenge ? <Smartphone size={21} strokeWidth={1.5} /> : <KeyRound size={21} strokeWidth={1.5} />}</span><div className="login-stepper" aria-label={challenge ? "Langkah 2 dari 2: verifikasi" : "Langkah 1 dari 2: akun"}><span className={challenge ? "is-complete" : "is-current"}><i>{challenge ? <Check size={10} /> : "1"}</i>Akun</span><b /><span className={challenge ? "is-current" : ""}><i>2</i>Verifikasi</span></div><p className="login-form-kicker">{challenge ? "LAPISAN KEAMANAN" : "RUANG ADUAN TRIASE-NET"}</p><h1>{challenge ? "Verifikasi akun Anda" : "Selamat datang kembali."}</h1><p className="login-form-description">{challenge ? "Masukkan kode 6 digit dari autentikator untuk melanjutkan." : "Masuk untuk melanjutkan ke ruang kerja Anda."}</p></div>
        {error && <p role="alert" className="animate-in fade-in slide-in-from-bottom-1 duration-200 ease-out motion-reduce:animate-none ui-alert mb-5">{error}</p>}
        {expired && <p role="alert" className="animate-in fade-in slide-in-from-bottom-1 duration-200 ease-out motion-reduce:animate-none ui-alert mb-5">Sesi verifikasi berakhir. Kembali ke langkah akun untuk masuk ulang.</p>}
        {!challenge ? <form key="account" onSubmit={submit} className="login-account-form animate-in fade-in slide-in-from-bottom-1 duration-200 ease-out motion-reduce:animate-none space-y-5">
          <div className="login-field"><label htmlFor="login-email" className="ui-label">Email</label><div className="login-input-wrap"><Mail size={17} aria-hidden="true" /><input id="login-email" type="email" autoComplete="username" required maxLength={254} value={email} disabled={pending} onChange={(event) => setEmail(event.target.value)} className="ui-input login-field-input" placeholder="nama@email.com" /></div></div>
          <div className="login-field"><div className="login-label-row"><label htmlFor="login-password" className="ui-label">Password</label><Link href="/forgot-password">Lupa password?</Link></div><div className="login-input-wrap"><LockKeyhole size={17} aria-hidden="true" /><input id="login-password" aria-describedby={capsLock ? "login-caps-warning" : undefined} onKeyDown={(event) => setCapsLock(event.getModifierState("CapsLock"))} onKeyUp={(event) => setCapsLock(event.getModifierState("CapsLock"))} onBlur={() => setCapsLock(false)} type={visible ? "text" : "password"} autoComplete="current-password" required maxLength={256} value={password} disabled={pending} onChange={(event) => setPassword(event.target.value)} className="ui-input login-field-input login-password-input" /><button type="button" onClick={() => setVisible(!visible)} title={visible ? "Sembunyikan password" : "Tampilkan password"} aria-label={visible ? "Sembunyikan password" : "Tampilkan password"} aria-pressed={visible} className="login-password-toggle text-zinc-400 hover:text-emerald-700">{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{capsLock && <p id="login-caps-warning" role="status" className="mt-2 text-xs text-amber-800">Caps Lock aktif. Periksa huruf besar pada password.</p>}</div>
          <button disabled={pending} className="ui-btn ui-btn-primary login-submit-button w-full py-3">{pending ? <Loader2 size={16} className="animate-spin" /> : null}{pending ? "Memverifikasi..." : "Lanjutkan"}{!pending && <ArrowRight size={15} className="ml-auto" />}</button>
        </form> : <form key="otp" onSubmit={submit} className="login-account-form animate-in fade-in slide-in-from-bottom-1 duration-200 ease-out motion-reduce:animate-none space-y-5">{enrollmentSecret && <div className="login-enrollment-card rounded-xl border border-emerald-200 bg-emerald-50 p-4"><h2 className="text-sm font-semibold text-emerald-950">Hubungkan aplikasi autentikator</h2><p className="mt-2 text-xs leading-6 text-emerald-900">Di Google Authenticator atau aplikasi sejenis, tambah akun dengan kunci penyiapan berikut. Pilih berbasis waktu, lalu masukkan kode 6 digit yang muncul.</p><code className="mt-3 block select-all break-all rounded-lg bg-white p-3 text-sm text-emerald-950">{enrollmentSecret}</code><p className="mt-2 text-xs leading-5 text-emerald-900">Simpan kunci ini secara pribadi. Kunci tidak ditampilkan lagi setelah penyiapan selesai.</p></div>}<div className="login-verified-email flex items-center gap-3 border-y border-zinc-100 py-4"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Check size={15} /></span><div className="min-w-0"><p className="text-[10px] text-zinc-400">Password terverifikasi</p><p className="mt-1 truncate text-xs font-medium text-zinc-700">{email}</p></div></div><div><label htmlFor="login-otp" className="ui-label">{recoveryMode?"Kode pemulihan":"Kode autentikator"}</label>{recoveryMode?<input id="login-otp" required autoComplete="off" maxLength={35} value={recoveryCode} disabled={pending||expired} onChange={e=>setRecoveryCode(e.target.value)} className="ui-input login-code-input font-mono" placeholder="xxxxxxxx-xxxxxxxx-xxxxxxxx-xxxxxxxx"/>:<><input ref={otpInput} id="login-otp" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" value={otp} disabled={pending || expired} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} className="ui-input login-code-input py-3 text-center font-mono text-2xl" /><div className="mt-3 flex items-center justify-between text-[10px] text-zinc-400"><span>Perkiraan pergantian kode</span><span className="tabular-nums">{seconds} detik</span></div><div className="mt-2 h-1 overflow-hidden rounded bg-zinc-100"><div className="h-full origin-left bg-emerald-500 transition-transform duration-1000 ease-linear" style={{ transform: `scaleX(${seconds / 30})` }} /></div></>}</div><button disabled={pending || (recoveryMode ? recoveryCode.length !== 35 : otp.length !== 6) || expired} className="ui-btn ui-btn-primary login-submit-button w-full py-3">{pending ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}{pending ? "Memverifikasi..." : recoveryMode?"Pulihkan autentikator":"Verifikasi & masuk"}</button>{!enrollmentSecret&&<button type="button" disabled={pending} onClick={()=>{setRecoveryMode(!recoveryMode);setOtp("");setRecoveryCode("");setError("");}} className="block text-xs text-emerald-700">{recoveryMode?"Gunakan kode autentikator":"Kehilangan autentikator? Gunakan recovery code"}</button>}<button type="button" disabled={pending} onClick={reset} className="mx-auto flex items-center gap-2 text-xs text-zinc-500 hover:text-emerald-700"><ArrowLeft size={14} />Kembali ke akun</button></form>}
        {!challenge && <div className="login-account-links"><p>Belum punya akun mahasiswa? <Link href="/register">Daftar di sini</Link></p><Link href="/register?mode=resend">Kirim ulang verifikasi email</Link></div>}
        <details className="login-context group mt-8 border-t border-zinc-200 pt-4"><summary className="login-context-summary flex cursor-pointer list-none items-center justify-between gap-3 text-[10px] text-zinc-500 [&::-webkit-details-marker]:hidden"><span className="flex items-center gap-2"><Monitor size={13} />{assessing ? "Memeriksa konteks peramban..." : context?.device ?? "Konteks peramban"}</span><ChevronDown size={13} className="shrink-0 transition-transform group-open:rotate-180" /></summary><div className="login-context-content mt-4 space-y-3 text-[10px]">{contextError && <p className="text-amber-700">Konteks jaringan belum dapat dibaca.</p>}{context && <><div className="login-context-score flex items-center justify-between"><span className="text-zinc-400">Penilaian konteks</span><span className={context.riskBand === "HIGH" ? "text-rose-600" : context.riskBand === "MEDIUM" ? "text-amber-600" : "text-emerald-700"}>{context.riskScore}/100</span></div>{context.checks.map((check) => <div key={check.id} className="login-context-check flex items-start justify-between gap-4"><span title={check.detail} className="text-zinc-500">{check.label}</span><span className={check.status === "PASS" ? "text-emerald-700" : check.status === "WARN" ? "text-amber-600" : "text-rose-600"}>{check.status === "PASS" ? "Sesuai" : check.status === "WARN" ? "Perhatian" : "Belum sesuai"}</span></div>)}</>}<button type="button" disabled={assessing} onClick={() => void assess()} className="login-context-refresh inline-flex items-center gap-1.5 text-emerald-700"><RefreshCw size={12} className={assessing ? "animate-spin" : ""} />Periksa ulang</button></div></details>
      </Reveal>
      <footer className="login-footer">TRIASE-Net <span aria-hidden="true" /> Privasi pelapor, prioritas bersama.</footer>
    </div>
  </main>;
}
