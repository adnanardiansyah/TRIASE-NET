import { describe, expect, it } from "vitest";
import { hasDraftContent, parseComplaintDraft, serializeComplaintDraft } from "./complaint-draft";

describe("complaint draft helpers", () => {
  it("serializes and parses a valid non-empty draft", () => {
    const raw = serializeComplaintDraft({
      category: "PERUNDUNGAN",
      subject: "Laporan perundungan di kelas",
      body: "Kronologi singkat kejadian.",
      details: { timePrecision: "UNKNOWN", location: "Gedung B" },
      localTime: "",
      updatedAt: "2026-12-20T02:00:00.000Z",
    });

    const parsed = parseComplaintDraft(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.category).toBe("PERUNDUNGAN");
    expect(parsed?.subject).toBe("Laporan perundungan di kelas");
    expect(parsed?.details.location).toBe("Gedung B");
  });

  it("returns null for empty, malformed, or unknown category drafts", () => {
    expect(parseComplaintDraft(null)).toBeNull();
    expect(parseComplaintDraft("{not-json")).toBeNull();
    expect(parseComplaintDraft(JSON.stringify({ category: "INVALID", subject: "x", body: "y", details: {}, localTime: "", updatedAt: "2026-12-20T00:00:00Z" }))).toBeNull();
    expect(hasDraftContent({ subject: "  ", body: "", details: { timePrecision: "UNKNOWN" }, localTime: "" })).toBe(false);
  });
});
