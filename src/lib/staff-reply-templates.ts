export interface ReplyTemplate {
  id: string;
  label: string;
  body: string;
}

export const STAFF_REPLY_TEMPLATES: readonly ReplyTemplate[] = [
  {
    id: "acknowledge",
    label: "Konfirmasi penerimaan",
    body: "Terima kasih telah menyampaikan aduan ini. Laporan Anda sudah kami terima dan sedang kami tinjau sesuai prosedur penanganan kampus. Kami akan mengabarkan perkembangan selanjutnya melalui tiket ini.",
  },
  {
    id: "request-info",
    label: "Minta informasi tambahan",
    body: "Untuk membantu proses tindak lanjut, mohon kesediaannya melengkapi informasi tambahan terkait kronologi atau bukti pendukung yang masih Anda miliki. Anda dapat membalas langsung melalui percakapan tiket ini.",
  },
  {
    id: "schedule-meeting",
    label: "Jadwal klarifikasi / konseling",
    body: "Kami ingin menawarkan sesi klarifikasi atau pendampingan secara aman dan tertutup bersama petugas berwenang. Mohon sampaikan ketersediaan waktu Anda (hari dan jam) serta preferensi pertemuan (daring atau luring).",
  },
  {
    id: "escalate-unit",
    label: "Koordinasi unit terkait",
    body: "Aduan Anda sedang kami koordinasikan dengan unit kerja kampus terkait untuk penanganan lebih lanjut. Identitas akun Anda tetap terlindungi selama proses koordinasi berlangsung.",
  },
  {
    id: "resolution",
    label: "Konfirmasi penyelesaian",
    body: "Tindak lanjut atas aduan ini telah kami selesaikan. Mohon kabari kami melalui tiket ini apabila masih ada hal yang belum sesuai atau membutuhkan perhatian tambahan sebelum tiket ditutup.",
  },
] as const;

export function applyReplyTemplate(currentBody: string, templateBody: string): string {
  const trimmed = currentBody.trim();
  if (!trimmed) return templateBody;
  return `${currentBody.trimEnd()}\n\n${templateBody}`.slice(0, 4000);
}
