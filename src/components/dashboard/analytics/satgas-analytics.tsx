"use client";

import Link from "next/link";
import { Activity, ArrowUpRight, BarChart3, CheckCircle2, Clock3, Gauge, Layers3, ListChecks, ShieldAlert, ShieldCheck } from "lucide-react";
import type { TicketMetadata } from "@/lib/ticket-types";
import type { TicketFilters } from "@/lib/dashboard-view";
import { ticketActivitySeries } from "@/lib/dashboard-view";
import {
  buildCategoryDistribution,
  buildDurationStats,
  buildResolutionByRisk,
  buildRiskDistribution,
  buildSlaSummary,
  buildStatusDistribution,
  findOldestOpenTicket,
  formatCompactDuration,
  formatRelativeTime,
  formatRiskBand,
  formatTicketCategory,
  formatTicketStatus,
} from "@/lib/dashboard-aggregates";
import { ADUAN_STATUS } from "@/lib/domain/enums";
import { useSessionProfile } from "@/components/workspace-shell";
import { TicketDeadline } from "@/components/ticket-deadline";
import { ActivityChart } from "../activity-chart";
import { RiskPill, StatusPill } from "../pill";
import { AnalyticsDonutChart } from "../charts/analytics-donut-chart";
import { HorizontalBarChart, VerticalComparisonBarChart } from "../charts/analytics-bar-chart";
import { AnalyticsPanel, RISK_COLOR, SENSITIVE_CATEGORIES, SlaPerformanceCard, STATUS_COLOR, type DrillFn } from "./shared";

export function SatgasAnalytics({
  rows,
  seriesRows,
  now,
  filters,
  drill,
  loading,
}: {
  rows: TicketMetadata[];
  seriesRows: TicketMetadata[];
  now: number;
  filters: TicketFilters;
  drill: DrillFn;
  loading: boolean;
}) {
  const sessionProfile = useSessionProfile();
  const mandate = sessionProfile?.profile ?? null;

  const resolvedSeriesRows = seriesRows
    .filter((ticket) => ticket.status === "SELESAI" || ticket.status === "DITUTUP")
    .map((ticket) => ({ ...ticket, createdAt: ticket.closedAt ?? ticket.updatedAt }));

  const categories = buildCategoryDistribution(rows);
  const risks = buildRiskDistribution(rows);
  const statuses = buildStatusDistribution(rows);
  const sla = buildSlaSummary(rows, new Date(now));
  const durationStats = buildDurationStats(rows);
  const byRiskResolution = buildResolutionByRisk(rows);
  const oldestOpen = findOldestOpenTicket(rows);
  const oldestOpenAgeMs = oldestOpen ? Math.max(0, now - Date.parse(oldestOpen.createdAt)) : null;

  const byStatus = new Map(statuses.map((item) => [item.key, item]));
  const statusShortLabel: Record<string, string> = {
    DITERIMA: "Belum ditangani",
    DALAM_PENANGANAN: "Diproses",
    MENUNGGU_TINDAK_LANJUT: "Tindak lanjut",
    SELESAI: "Selesai",
    DITUTUP: "Ditutup",
    DITOLAK: "Ditolak",
  };
  const workloadGroups = ADUAN_STATUS.map((key) => {
    const found = byStatus.get(key);
    return {
      key,
      label: key === "DITERIMA" ? "Belum ditangani" : formatTicketStatus(key),
      shortLabel: statusShortLabel[key] ?? key,
      primary: found?.count ?? 0,
      primaryColor: STATUS_COLOR[key] ?? "#059669",
    };
  });

  const riskSlices = (["HIGH", "MEDIUM", "LOW"] as const).map((band) => {
    const openInBand = rows.filter((ticket) => ticket.riskBand === band && !["SELESAI", "DITUTUP", "DITOLAK"].includes(ticket.status)).length;
    return {
      key: band,
      label: `Risiko ${formatRiskBand(band)}`,
      count: risks.find((item) => item.key === band)?.count ?? 0,
      color: RISK_COLOR[band],
      href: drill({ risk: band }),
      hint: `${openInBand} aduan masih aktif pada tingkat risiko ini`,
    };
  });

  const categoryBars = categories.map((item) => ({
    key: item.key,
    label: item.label,
    count: item.count,
    percent: item.percent,
    color: SENSITIVE_CATEGORIES.has(item.key) ? "#0f766e" : "#059669",
    badge: SENSITIVE_CATEGORIES.has(item.key) ? "Sensitif" : undefined,
    href: drill({ category: item.key }),
    hint: "Klik untuk melihat antrean tugas kategori ini",
  }));

  const recentActivity = [...rows]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 5);

  return (
    <>
      {mandate ? (
        <div className="analytics-mandate-banner" role="note">
          <span className="analytics-mandate-icon" aria-hidden="true">
            <ShieldCheck size={16} />
          </span>
          <div className="analytics-mandate-copy">
            <strong>Cakupan mandat aktif Anda</strong>
            <span>
              Hanya menampilkan laporan yang ditugaskan dalam kewenangan Anda ({mandate.categories.length} kategori · batas skor risiko {mandate.maxRisk}).
            </span>
          </div>
          {mandate.expiresAt ? (
            <span className="ui-tag ml-auto">
              Berlaku s.d. {new Date(mandate.expiresAt).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="analytics-lead-grid is-satgas">
        <ActivityChart
          series={ticketActivitySeries(resolvedSeriesRows, new Date(now), filters.period)}
          title="Tren penyelesaian laporan"
          unitLabel="selesai"
          primaryStatLabel="Laporan selesai ditangani"
          seriesLabel="Laporan yang diselesaikan per periode"
        />

        <AnalyticsPanel
          icon={<ListChecks size={18} />}
          title="Distribusi beban status"
          subtitle="Perbandingan laporan belum ditangani, diproses, dan selesai"
          aside={
            <span className="ui-tag">
              {oldestOpenAgeMs !== null ? `Tertua: ${formatCompactDuration(oldestOpenAgeMs)}` : "Antrean bersih"}
            </span>
          }
        >
          <VerticalComparisonBarChart
            groups={workloadGroups}
            primaryLabel="Jumlah laporan"
            unitLabel="laporan"
            emptyLabel="Belum ada laporan dalam mandat Anda."
          />
          <div className="analytics-satgas-queue-strip">
            <Link href={drill({ status: "DITERIMA", tab: "all" })}>
              <span>Belum ditangani</span>
              <strong>{byStatus.get("DITERIMA")?.count ?? 0}</strong>
            </Link>
            <Link href={drill({ tab: "active" })}>
              <span>Sedang diproses</span>
              <strong>{(byStatus.get("DALAM_PENANGANAN")?.count ?? 0) + (byStatus.get("MENUNGGU_TINDAK_LANJUT")?.count ?? 0)}</strong>
            </Link>
            <Link href={drill({ tab: "closed" })}>
              <span>Selesai ditangani</span>
              <strong>{(byStatus.get("SELESAI")?.count ?? 0) + (byStatus.get("DITUTUP")?.count ?? 0)}</strong>
            </Link>
          </div>
        </AnalyticsPanel>
      </div>

      <div className="dashboard-analysis-grid role-analysis-grid is-satgas">
        <AnalyticsPanel
          icon={<ShieldAlert size={18} />}
          title="Distribusi risiko ditugaskan"
          subtitle="Tingkat risiko laporan dalam kewenangan penugasan Anda"
          aside={<span className="ui-tag">{rows.length} laporan</span>}
        >
          <AnalyticsDonutChart
            slices={riskSlices}
            total={rows.length}
            centerCaption="ditugaskan"
            unitLabel="laporan"
            emptyLabel="Belum ada laporan yang ditugaskan dalam filter ini."
          />
        </AnalyticsPanel>

        <SlaPerformanceCard
          id="target-penanganan"
          icon={<Gauge size={18} />}
          title="Statistik waktu penanganan"
          subtitle="Durasi penyelesaian aktual dan kepatuhan SLA penugasan"
          sla={sla}
          averageMs={durationStats.averageMs}
          medianMs={durationStats.medianMs}
          fastestMs={durationStats.fastestMs}
          slowestMs={durationStats.slowestMs}
          byRisk={byRiskResolution}
          overdueHref={drill({ tab: "overdue", sort: "deadline" })}
        />

        <AnalyticsPanel
          icon={<Activity size={18} />}
          title="Aktivitas penanganan laporan"
          subtitle="Pembaruan dan antrean penanganan terbaru dalam mandat Anda"
          aside={<span className="ui-tag">{recentActivity.length} terbaru</span>}
          className="analytics-progress-panel"
        >
          {loading ? (
            <p role="status" className="dashboard-analysis-note">Memuat aktivitas penanganan…</p>
          ) : recentActivity.length > 0 ? (
            <ol className="analytics-progress-list">
              {recentActivity.map((ticket) => {
                const isDone = ticket.status === "SELESAI" || ticket.status === "DITUTUP";
                return (
                  <li key={ticket.ticketId}>
                    <Link href={`/aduan/${encodeURIComponent(ticket.ticketId)}`}>
                      <span className={`analytics-progress-marker ${isDone ? "is-done" : "is-active"}`} aria-hidden="true">
                        {isDone ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}
                      </span>
                      <span className="analytics-progress-body">
                        <span className="analytics-progress-top">
                          <span className="analytics-ticket-code">{ticket.ticketId}</span>
                          <time dateTime={ticket.updatedAt}>Diperbarui {formatRelativeTime(ticket.updatedAt)}</time>
                        </span>
                        <strong className="analytics-progress-subject">
                          {ticket.subject || `Aduan ${formatTicketCategory(ticket.category)}`}
                        </strong>
                        <span className="analytics-progress-meta">
                          <span>{formatTicketCategory(ticket.category)}</span>
                          <span>·</span>
                          <span>{ticket.pseudonym}</span>
                        </span>
                        <span className="analytics-progress-status-row">
                          <StatusPill status={ticket.status} label={formatTicketStatus(ticket.status)} />
                          <RiskPill riskBand={ticket.riskBand} label={formatRiskBand(ticket.riskBand)} />
                        </span>
                        <span className="analytics-progress-deadline">
                          <TicketDeadline ticket={ticket} />
                        </span>
                      </span>
                      <ArrowUpRight size={15} className="analytics-progress-arrow" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="dashboard-empty">
              <BarChart3 size={24} />
              <h3>Belum ada aktivitas penanganan</h3>
              <p>Aktivitas penanganan laporan dalam mandat Anda akan tampil di sini.</p>
            </div>
          )}
        </AnalyticsPanel>

        <AnalyticsPanel
          icon={<Layers3 size={18} />}
          title="Kategori dalam penugasan"
          subtitle="Sebaran topik laporan pada kategori yang diotorisasi"
          aside={<span className="ui-tag">{categories.length} kategori</span>}
        >
          <HorizontalBarChart
            items={categoryBars}
            unitLabel="laporan"
            showRank
            emptyLabel="Belum ada kategori dalam penugasan Anda."
          />
        </AnalyticsPanel>
      </div>
    </>
  );
}
