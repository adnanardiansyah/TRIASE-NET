import { describe, expect, it } from "vitest";
import { STAFF_REPLY_TEMPLATES, applyReplyTemplate } from "./staff-reply-templates";

describe("staff reply templates", () => {
  it("provides non-empty unique templates within reply limit", () => {
    const ids = new Set(STAFF_REPLY_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(STAFF_REPLY_TEMPLATES.length);
    expect(STAFF_REPLY_TEMPLATES.length).toBeGreaterThanOrEqual(4);
    for (const template of STAFF_REPLY_TEMPLATES) {
      expect(template.body.length).toBeGreaterThan(20);
      expect(template.body.length).toBeLessThanOrEqual(4000);
    }
  });

  it("inserts directly when empty and appends with blank line when non-empty", () => {
    expect(applyReplyTemplate("", "Halo pelapor")).toBe("Halo pelapor");
    expect(applyReplyTemplate("  ", "Halo pelapor")).toBe("Halo pelapor");
    expect(applyReplyTemplate("Catatan awal.", "Halo pelapor")).toBe("Catatan awal.\n\nHalo pelapor");
  });
});
