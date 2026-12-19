import { describe, expect, it } from "vitest";
import { analyticsExportFilename, buildAnalyticsSummaryCsv, escapeCsvCell } from "./analytics-export";
import type { TicketMetadata } from "@/lib/ticket-types";
import type { TicketFilters } from "@/lib/dashboard-view";

const sampleTickets: TicketMetadata[] = [
  {
    ticketId: "TR-SECRET-001",
    pseudonym: "pseudo-999",
    subject: "Rahasia pelapor 1",
    category: "PERUNDUNGAN",
    status: "DITERIMA",
    riskBand: "HIGH",
    createdAt: "2026-12-19T00:00:00.000Z",
    updatedAt: "2026-12-19T00:00:00.000Z",
    closedAt: null,
  },
  {
    ticketId: "TR-SECRET-002",
    pseudonym: "pseudo-888",
    subject: "Rahasia pelapor 2",
    category: "FASILITAS",
    status: "SELESAI",
    riskBand: "LOW",
    createdAt: "2026-12-15T00:00:00.000Z",
    updatedAt: "2026-12-16T00:00:00.000Z",
    closedAt: "2026-12-16T00:00:00.000Z",
  },
];

const defaultFilters: TicketFilters = {
  tab: "all",
  query: "",
  category: "",
  risk: "",
  status: "",
  period: "30",
  sort: "newest",
};

describe("analytics CSV export", () => {
  it("neutralizes spreadsheet formula prefixes and quotes special characters", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+cmd")).toBe("'+cmd");
    expect(escapeCsvCell('halo, "dunia"')).toBe('"halo, ""dunia"""');
  });

  it("generates PII-free aggregate CSV with UTF-8 BOM and excludes ticket IDs and pseudonyms", () => {
    const now = Date.parse("2026-12-20T02:00:00.000Z");
    const csv = buildAnalyticsSummaryCsv(sampleTickets, defaultFilters, "ADMIN", now);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Total aduan dalam cakupan,2");
    expect(csv).toContain("RINGKASAN KEPATUHAN SLA");
    expect(csv).not.toContain("TR-SECRET-001");
    expect(csv).not.toContain("pseudo-999");
    expect(analyticsExportFilename("SATGAS", now)).toBe("laporan-analitik-triase-satgas-2026-12-20.csv");
  });
});
