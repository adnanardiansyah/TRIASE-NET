import { ADUAN_CATEGORY, type AduanCategory } from "@/lib/domain/enums";
import type { ComplaintDetails } from "@/lib/complaint-payload";

export const COMPLAINT_DRAFT_KEY = "triase:complaint-draft:v1";
export const QUICK_EXIT_URL = "https://www.google.com";

export interface ComplaintDraft {
  category: AduanCategory;
  subject: string;
  body: string;
  details: ComplaintDetails;
  localTime: string;
  updatedAt: string;
}

export function hasDraftContent(draft: Pick<ComplaintDraft, "subject" | "body" | "details" | "localTime">): boolean {
  if (draft.subject.trim().length > 0 || draft.body.trim().length > 0 || draft.localTime.trim().length > 0) {
    return true;
  }
  const d = draft.details;
  return Boolean(
    d.location?.trim() ||
    d.facilityCondition?.trim() ||
    d.systemName?.trim() ||
    d.errorMessage?.trim() ||
    d.affectedPerson?.trim() ||
    d.relationship?.trim() ||
    d.reportedParty?.trim() ||
    d.witnesses?.trim() ||
    d.expectedOutcome?.trim() ||
    (d.timePrecision && d.timePrecision !== "UNKNOWN") ||
    (d.involvement && d.involvement !== "UNSPECIFIED"),
  );
}

export function serializeComplaintDraft(draft: ComplaintDraft): string {
  return JSON.stringify(draft);
}

export function parseComplaintDraft(raw: string | null): ComplaintDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ComplaintDraft>;
    if (!parsed || typeof parsed !== "object") return null;
    if (!ADUAN_CATEGORY.includes(parsed.category as AduanCategory)) return null;
    if (typeof parsed.subject !== "string" || typeof parsed.body !== "string") return null;
    if (typeof parsed.localTime !== "string" || typeof parsed.updatedAt !== "string") return null;
    const details = parsed.details && typeof parsed.details === "object"
      ? (parsed.details as ComplaintDetails)
      : { timePrecision: "UNKNOWN" as const };
    const draft: ComplaintDraft = {
      category: parsed.category as AduanCategory,
      subject: parsed.subject.slice(0, 200),
      body: parsed.body.slice(0, 8000),
      details,
      localTime: parsed.localTime.slice(0, 32),
      updatedAt: parsed.updatedAt,
    };
    return hasDraftContent(draft) ? draft : null;
  } catch {
    return null;
  }
}
