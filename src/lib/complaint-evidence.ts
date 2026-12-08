import "server-only";
import { randomUUID } from "node:crypto";
import { ApiError } from "./api/errors";
import { MAX_EVIDENCE_BYTES, MAX_EVIDENCE_FILES, MAX_TOTAL_EVIDENCE_BYTES, type EvidenceInput, type StoredComplaint } from "./complaint-payload";

const mb = (bytes: number) => Math.round(bytes / (1024 * 1024));

function isMp4(bytes: Buffer) {
  if (bytes.length < 12 || bytes.subarray(4, 8).toString() !== "ftyp") return false;
  const brand = bytes.subarray(8, 12).toString();
  return ["isom", "iso2", "iso5", "iso6", "avc1", "mp41", "mp42", "M4V ", "M4VP", "qt  "].includes(brand);
}

function isWebm(bytes: Buffer) {
  return bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
}

export function prepareEvidence(files: EvidenceInput[] = []): NonNullable<StoredComplaint["attachments"]> {
  if (files.length > MAX_EVIDENCE_FILES) throw new ApiError(400, `Lampiran maksimal ${MAX_EVIDENCE_FILES} file.`, "INVALID_EVIDENCE");
  let total = 0;
  return files.map((file) => {
    const bytes = Buffer.from(file.base64, "base64");
    if (!bytes.length || bytes.length > MAX_EVIDENCE_BYTES || bytes.toString("base64") !== file.base64) {
      throw new ApiError(400, `Lampiran tidak valid atau melebihi ${mb(MAX_EVIDENCE_BYTES)} MB per file.`, "INVALID_EVIDENCE");
    }
    total += bytes.length;
    if (total > MAX_TOTAL_EVIDENCE_BYTES) throw new ApiError(400, `Total lampiran maksimal ${mb(MAX_TOTAL_EVIDENCE_BYTES)} MB.`, "INVALID_EVIDENCE");
    const valid = file.mimeType === "image/png" ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : file.mimeType === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : file.mimeType === "image/webp" ? bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP"
      : file.mimeType === "application/pdf" ? bytes.subarray(0, 5).toString() === "%PDF-"
      : file.mimeType === "video/webm" ? isWebm(bytes)
      : isMp4(bytes);
    if (!valid) throw new ApiError(400, "Isi lampiran tidak sesuai jenis gambar, video, atau PDF.", "INVALID_EVIDENCE");
    const extension = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" }[file.mimeType];
    const safe = file.name.replace(/[\\/\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, "_").replace(/\.[^.]*$/, "").slice(0, 150).trim() || "bukti";
    return { ...file, id: randomUUID(), name: `${safe}.${extension}`, size: bytes.length };
  });
}
