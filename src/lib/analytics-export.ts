import type { SessionRole } from "@/lib/auth/jwt";
import type { TicketMetadata } from "@/lib/ticket-types";
import type { TicketFilters } from "@/lib/dashboard-view";
import {
  buildCategoryDistribution,
  buildRiskDistribution,
  buildSlaSummary,
  buildStatusDistribution,
  formatRiskBand,
  formatTicketCategory,
} from "@/lib/dashboard-aggregates";

/**
 * Escapes a single CSV cell and guards against spreadsheet formula injection.
 */
export function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function row(...cells: Array<string | number>): string {
  return cells.map(escapeCsvCell).join(",");
}

function periodLabel(period: TicketFilters["period"]): string {
  switch (period) {
    case "7":
    case "7d":
      return "7 hari terakhir";
    case "30":
    case "30d":
      return "30 hari terakhir";
    case "90":
    case "90d":
      return "90 hari terakhir";
    default:
      return period ? `${period} hari terakhir` : "Semua periode";
  }
}

export function analyticsExportFilename(role: SessionRole, now: number): string {
  const date = new Date(now).toISOString().slice(0, 10);
  return `laporan-analitik-triase-${role.toLowerCase()}-${date}.csv`;
}

/**
 * Builds a PII-free aggregate CSV report for campus leadership reporting.
 * Never includes ticket IDs, pseudonyms, subjects, descriptions, or personal identifiers.
 */
export function buildAnalyticsSummaryCsv(
  rows: TicketMetadata[],
  filters: TicketFilters,
  role: SessionRole,
  now: number,
): string {
  const total = rows.length;
  const sla = buildSlaSummary(rows, new Date(now));
  const statuses = buildStatusDistribution(rows);
  const categories = buildCategoryDistribution(rows);
  const risks = buildRiskDistribution(rows);

  const lines: string[] = [
    row("Laporan Analitik Layanan Aduan TRIASE-Net (Rekap Agregat Tanpa PII)"),
    row("Peran pengekspor", role),
    row("Periode", periodLabel(filters.period)),
    row("Filter kategori", filters.category ? formatTicketCategory(filters.category) : "Semua kategori"),
    row("Filter risiko", filters.risk ? formatRiskBand(filters.risk) : "Semua risiko"),
    row("Waktu ekspor (ISO)", new Date(now).toISOString()),
    row("Total aduan dalam cakupan", total),
    "",
    row("RINGKASAN KEPATUHAN SLA"),
    row("Metrik", "Nilai"),
    row("Target SLA (hari)", sla.targetDays),
    row("Tiket selesai / ditutup", sla.resolved),
    row("Selesai dalam target SLA", sla.withinTarget),
    row("Selesai melewati target SLA", sla.breached),
    row("Tiket aktif melewati batas SLA (overdue)", sla.overdueOpen),
    row("Tingkat kepatuhan SLA (%)", sla.rate),
    "",
    row("DISTRIBUSI STATUS ADUAN"),
    row("Status", "Jumlah", "Persentase (%)"),
    ...statuses.map((item) => row(item.label, item.count, item.percent)),
    "",
    row("DISTRIBUSI KATEGORI ADUAN"),
    row("Kategori", "Jumlah", "Persentase (%)"),
    ...categories.map((item) => row(item.label, item.count, item.percent)),
    "",
    row("DISTRIBUSI TINGKAT RISIKO"),
    row("Tingkat Risiko", "Jumlah", "Persentase (%)"),
    ...risks.map((item) => row(item.label, item.count, item.percent)),
  ];

  // UTF-8 BOM so Excel opens Indonesian characters cleanly.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
