"use client";

import Link from "next/link";
import { ArrowUpRight, BarChart3, X } from "lucide-react";
import type { SessionRole } from "@/lib/auth/jwt";
import type { TicketMetadata } from "@/lib/ticket-types";
import type { TicketFilters } from "@/lib/dashboard-view";
import { formatRiskBand, formatTicketCategory } from "@/lib/dashboard-aggregates";
import { dashboardTicketLink } from "@/lib/dashboard-routes";
import { ADUAN_CATEGORY } from "@/lib/domain/enums";
import { PERIOD_OPTIONS } from "./analytics/shared";
import { MahasiswaAnalytics } from "./analytics/mahasiswa-analytics";
import { AdminAnalytics } from "./analytics/admin-analytics";
import { SatgasAnalytics } from "./analytics/satgas-analytics";

export function DashboardAnalytics({
  role,
  rows,
  seriesRows,
  now,
  filters,
  onFilter,
  onReset,
  loading,
}: {
  role: SessionRole;
  rows: TicketMetadata[];
  seriesRows: TicketMetadata[];
  now: number;
  filters: TicketFilters;
  onFilter: (key: keyof TicketFilters, value: string) => void;
  onReset: () => void;
  loading: boolean;
}) {
  if (loading && !rows.length) {
    return (
      <section data-dashboard-card className="dashboard-chart-panel dashboard-analytics-page" aria-busy="true">
        <p role="status" className="dashboard-analysis-note">Memuat analitik aduan…</p>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-56 animate-pulse rounded-2xl bg-emerald-50/70 motion-reduce:animate-none" />
          <div className="h-56 animate-pulse rounded-2xl bg-emerald-50/70 motion-reduce:animate-none" />
        </div>
      </section>
    );
  }

  const drill = (extra: Partial<TicketFilters>) => dashboardTicketLink(role, { ...filters, ...extra });
  const periodLabel = role === "SATGAS" ? "Periode penyelesaian & pengajuan" : "Periode laporan";
  const scope =
    role === "MAHASISWA"
      ? "laporan pribadi"
      : role === "SATGAS"
        ? "laporan dalam mandat tugas Anda"
        : "laporan layanan sistem";

  return (
    <div className={`dashboard-analytics-page role-analytics-${role.toLowerCase()}`} aria-busy={loading}>
      <div className="dashboard-analysis-controls analytics-controls">
        <div className="analysis-period">
          <span className="ui-label" id="analysis-period-label">{periodLabel}</span>
          <div className="segmented" role="group" aria-labelledby="analysis-period-label">
            {PERIOD_OPTIONS.map((period) => (
              <button
                key={period.value}
                type="button"
                aria-pressed={filters.period === period.value}
                onClick={() => onFilter("period", period.value)}
              >
                {period.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="ui-label" htmlFor="analysis-category">Kategori</label>
          <select
            id="analysis-category"
            className="ui-input"
            value={filters.category}
            onChange={(event) => onFilter("category", event.target.value)}
          >
            <option value="">Semua kategori</option>
            {ADUAN_CATEGORY.map((key) => (
              <option key={key} value={key}>{formatTicketCategory(key)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="ui-label" htmlFor="analysis-risk">Tingkat risiko</label>
          <select
            id="analysis-risk"
            className="ui-input"
            value={filters.risk}
            onChange={(event) => onFilter("risk", event.target.value)}
          >
            <option value="">Semua risiko</option>
            {(["HIGH", "MEDIUM", "LOW"] as const).map((key) => (
              <option key={key} value={key}>{formatRiskBand(key)}</option>
            ))}
          </select>
        </div>

        <div className="analysis-actions">
          <button type="button" onClick={onReset} className="ui-btn">Reset</button>
          <Link className="ui-btn ui-btn-primary" href={drill({})}>
            Lihat daftar
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>

      {filters.tab !== "all" || filters.status ? (
        <div className="dashboard-active-filters">
          {filters.tab !== "all" ? (
            <button type="button" onClick={() => onFilter("tab", "all")}>
              Kelompok status terfilter
              <X size={12} />
            </button>
          ) : null}
          {filters.status ? (
            <button type="button" onClick={() => onFilter("status", "")}>
              Hapus filter status
              <X size={12} />
            </button>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <p role="status" className="dashboard-analysis-note">Memperbarui data analitik…</p>
      ) : (
        <p className="dashboard-analysis-note">
          Menampilkan <strong>{rows.length.toLocaleString("id-ID")}</strong> {scope} sesuai filter.{" "}
          {role === "SATGAS"
            ? "Grafik tren penyelesaian mengikuti tanggal selesai; ringkasan risiko dan status mengikuti laporan yang diajukan pada periode terpilih."
            : role === "ADMIN"
              ? "Seluruh statistik bersifat pemantauan baca-saja tanpa mengubah data operasional."
              : "Klik kategori atau status pada grafik untuk langsung meninjau laporan terkait."}
        </p>
      )}

      {!loading && !rows.length ? (
        <div className="dashboard-empty analytics-empty">
          <BarChart3 size={28} />
          <h2>Belum ada data sesuai filter</h2>
          <p>Ubah pilihan periode, kategori, atau tingkat risiko untuk melihat {scope} lainnya.</p>
        </div>
      ) : null}

      {role === "MAHASISWA" ? (
        <MahasiswaAnalytics
          rows={rows}
          seriesRows={seriesRows}
          now={now}
          filters={filters}
          drill={drill}
          loading={loading}
        />
      ) : role === "ADMIN" ? (
        <AdminAnalytics
          rows={rows}
          seriesRows={seriesRows}
          now={now}
          filters={filters}
          drill={drill}
        />
      ) : (
        <SatgasAnalytics
          rows={rows}
          seriesRows={seriesRows}
          now={now}
          filters={filters}
          drill={drill}
          loading={loading}
        />
      )}
    </div>
  );
}
