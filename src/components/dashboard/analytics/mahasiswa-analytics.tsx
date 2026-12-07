"use client";

import Link from "next/link";
import { Activity, ArrowUpRight, BarChart3, CheckCircle2, Clock3, FileText, Layers3, ListChecks } from "lucide-react";
import type { TicketMetadata } from "@/lib/ticket-types";
import type { TicketFilters } from "@/lib/dashboard-view";
import { ticketActivitySeries } from "@/lib/dashboard-view";
import {
  buildCategoryDistribution,
  buildStatusDistribution,
  formatRelativeTime,
  formatRiskBand,
  formatTicketCategory,
  formatTicketStatus,
} from "@/lib/dashboard-aggregates";
import { ADUAN_STATUS } from "@/lib/domain/enums";
import { ActivityChart } from "../activity-chart";
import { StatusPill } from "../pill";
import { AnalyticsDonutChart } from "../charts/analytics-donut-chart";
import { HorizontalBarChart } from "../charts/analytics-bar-chart";
import { AnalyticsPanel, SENSITIVE_CATEGORIES, STATUS_COLOR, ticketStageIndex, type DrillFn } from "./shared";

export function MahasiswaAnalytics({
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
  const categories = buildCategoryDistribution(rows);
  const statuses = buildStatusDistribution(rows);
  const byStatus = new Map(statuses.map((item) => [item.key, item]));

  const statusSlices = ADUAN_STATUS.map((key) => {
    const found = byStatus.get(key);
    return {
      key,
      label: formatTicketStatus(key),
      count: found?.count ?? 0,
      color: STATUS_COLOR[key] ?? "#64748b",
      href: drill({ status: key, tab: "all" }),
      hint: "Klik untuk membuka daftar laporan berstatus ini",
    };
  });

  const categoryBars = categories.map((item) => ({
    key: item.key,
    label: item.label,
    count: item.count,
    percent: item.percent,
    color: SENSITIVE_CATEGORIES.has(item.key) ? "#0f766e" : "#059669",
    badge: SENSITIVE_CATEGORIES.has(item.key) ? "Prioritas aman" : undefined,
    href: drill({ category: item.key }),
    hint: "Klik untuk melihat laporan pribadi pada kategori ini",
  }));

  const recentProgress = [...rows]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, 5);

  const openCount = rows.filter((ticket) => !["SELESAI", "DITUTUP", "DITOLAK"].includes(ticket.status)).length;
  const completedCount = rows.filter((ticket) => ticket.status === "SELESAI" || ticket.status === "DITUTUP").length;

  return (
    <>
      <div className="analytics-lead-grid is-student">
        <ActivityChart
          series={ticketActivitySeries(seriesRows, new Date(now), filters.period)}
          title="Tren aktivitas pelaporan pribadi"
          unitLabel="laporan"
          primaryStatLabel="Total laporan saya"
          seriesLabel="Laporan yang Anda buat"
        />

        <AnalyticsPanel
          icon={<ListChecks size={18} />}
          title="Status laporan saya"
          subtitle="Proporsi kondisi seluruh laporan pribadi Anda"
          aside={<span className="ui-tag">{rows.length} laporan</span>}
        >
          <AnalyticsDonutChart
            slices={statusSlices}
            total={rows.length}
            centerCaption="laporan"
            unitLabel="laporan"
            emptyLabel="Belum ada laporan pribadi yang dibuat."
          />
          <div className="analytics-student-summary-strip">
            <div>
              <span>Masih berjalan</span>
              <strong>{openCount}</strong>
            </div>
            <div>
              <span>Telah selesai</span>
              <strong>{completedCount}</strong>
            </div>
          </div>
        </AnalyticsPanel>
      </div>

      <div className="dashboard-analysis-grid role-analysis-grid is-mahasiswa">
        <AnalyticsPanel
          icon={<Layers3 size={18} />}
          title="Statistik kategori laporan pribadi"
          subtitle="Perbandingan topik laporan yang pernah Anda ajukan"
          aside={<span className="ui-tag">{categories.length} kategori</span>}
        >
          <HorizontalBarChart
            items={categoryBars}
            unitLabel="laporan"
            showRank
            emptyLabel="Kategori akan tampil setelah Anda mengirimkan laporan."
          />
        </AnalyticsPanel>

        <AnalyticsPanel
          icon={<Activity size={18} />}
          title="Riwayat & perkembangan laporan"
          subtitle="Status terkini dan progres tahapan penanganan laporan Anda"
          aside={<span className="ui-tag">{recentProgress.length} terbaru</span>}
          className="analytics-progress-panel"
        >
          {loading ? (
            <p role="status" className="dashboard-analysis-note">Memuat perkembangan laporan…</p>
          ) : recentProgress.length > 0 ? (
            <ol className="analytics-progress-list">
              {recentProgress.map((ticket) => {
                const stage = ticketStageIndex(ticket.status);
                return (
                  <li key={ticket.ticketId}>
                    <Link href={`/aduan/${encodeURIComponent(ticket.ticketId)}`}>
                      <span className={`analytics-progress-marker is-${stage.tone}`} aria-hidden="true">
                        {stage.tone === "done" ? <CheckCircle2 size={15} /> : stage.tone === "waiting" ? <Clock3 size={15} /> : <FileText size={15} />}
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
                          <span>Risiko {formatRiskBand(ticket.riskBand)}</span>
                        </span>
                        <span className="analytics-progress-status-row">
                          <StatusPill status={ticket.status} label={formatTicketStatus(ticket.status)} />
                          <span className="analytics-stage-caption">{stage.label}</span>
                        </span>
                        <span className={`analytics-stage-bar is-${stage.tone}`} aria-hidden="true">
                          <span data-filled={stage.step >= 1} />
                          <span data-filled={stage.step >= 2} />
                          <span data-filled={stage.step >= 3} />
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
              <h3>Belum ada riwayat laporan</h3>
              <p>Perkembangan status laporan pribadi Anda akan tampil di sini setelah laporan dikirim.</p>
            </div>
          )}
          <p className="analytics-progress-footnote">
            Klik laporan untuk membaca kronologi status lengkap, percakapan terenkripsi, dan tindak lanjut dari Satgas.
          </p>
        </AnalyticsPanel>
      </div>
    </>
  );
}
