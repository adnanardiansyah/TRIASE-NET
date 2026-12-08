import { describe, expect, it } from "vitest";
import { prepareEvidence } from "./complaint-evidence";
import { MAX_EVIDENCE_BYTES, createComplaintSchema, type EvidenceInput } from "./complaint-payload";

const pdf: EvidenceInput = { name: "bukti.pdf", mimeType: "application/pdf", base64: Buffer.from("%PDF-1.7\nSynthetic test evidence").toString("base64") };
describe("evidence validation", () => {
  it("preserves file bytes, creates identifiers and sanitizes names", () => {
    const [file] = prepareEvidence([{ ...pdf, name: "../../unsafe\r\n\u202e.exe" }]);
    expect(file?.name).not.toMatch(/[\\/\r\n\u202e]/); expect(file?.name).toMatch(/\.pdf$/);
    expect(file?.base64).toBe(pdf.base64); expect(file?.size).toBe(Buffer.from(pdf.base64, "base64").length);
    expect(file?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(prepareEvidence([pdf])[0]?.id).not.toBe(file?.id);
  });
  it("rejects MIME spoofing, malformed encoding and unsupported types", () => {
    expect(() => prepareEvidence([{ ...pdf, mimeType: "image/png" }])).toThrow();
    expect(() => prepareEvidence([{ ...pdf, base64: pdf.base64 + "=" }])).toThrow();
    expect(() => prepareEvidence([{ ...pdf, base64: "AAAA" }])).toThrow();
    expect(createComplaintSchema.safeParse({ subject: "x", body: "x", category: "LAINNYA", attachments: [{ ...pdf, mimeType: "text/html" }] }).success).toBe(false);
  });
  it("enforces per-file, aggregate and file count limits", () => {
    expect(() => prepareEvidence(Array(4).fill(pdf))).toThrow();
    const big = Buffer.alloc(MAX_EVIDENCE_BYTES + 1); big.write("%PDF-");
    expect(() => prepareEvidence([{ ...pdf, base64: big.toString("base64") }])).toThrow();
    const medium = Buffer.alloc(Math.ceil((MAX_EVIDENCE_BYTES * 2) / 3) + 1024); medium.write("%PDF-");
    expect(() => prepareEvidence(Array(3).fill({ ...pdf, base64: medium.toString("base64") }))).toThrow();
  });

  it("accepts supported video signatures", () => {
    const mp4 = Buffer.alloc(32); mp4.write("ftyp", 4); mp4.write("isom", 8);
    const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00, 0x01, 0x02, 0x03]);
    expect(prepareEvidence([{ name: "rekaman.mp4", mimeType: "video/mp4", base64: mp4.toString("base64") }])[0]?.name).toMatch(/\.mp4$/);
    expect(prepareEvidence([{ name: "rekaman.webm", mimeType: "video/webm", base64: webm.toString("base64") }])[0]?.name).toMatch(/\.webm$/);
  });
});
