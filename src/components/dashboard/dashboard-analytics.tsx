"use client";

import Link from "next/link";
import { ArrowUpRight, BarChart3, Download, Printer, X } from "lucide-react";
import type { SessionRole } from "@/lib/auth/jwt";
import type { TicketMetadata } from "@/lib/ticket-types";
import type { TicketFilters } from "@/lib/dashboard-view";
import { formatRiskBand, formatTicketCategory } from "@/lib/dashboard-aggregates";
import { analyticsExportFilename, buildAnalyticsSummaryCsv } from "@/lib/analytics-export";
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

  const canExport = role === "SATGAS" || role === "ADMIN";
  function exportCsv() {
    const csv = buildAnalyticsSummaryCsv(rows, filters, role, now);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = analyticsExportFilename(role, now);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={`dashboard-analytics-page role-analytics-${role.toLowerCase()}`} aria-busy={loading}>
      {canExport && (
        <div className="hidden border-b border-zinc-200 pb-4 mb-5 print:block">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">TRIASE-Net · Laporan Analitik Agregat (Tanpa PII)</p>
          <p className="mt-1 text-sm text-zinc-600">
            Cakupan: {scope} · Total {rows.length.toLocaleString("id-ID")} aduan · Dicetak {new Date(now).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" })} WIB
          </p>
        </div>
      )}
      <div className="dashboard-analysis-controls analytics-controls print:hidden">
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
          {canExport && (
            <>
              <button
                type="button"
                onClick={exportCsv}
                disabled={loading || rows.length === 0}
                title="Unduh rekap statistik agregat dalam format CSV tanpa data pribadi pelapor"
                className="ui-btn"
              >
                <Download size={14} aria-hidden="true" />
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={loading || rows.length === 0}
                title="Cetak atau simpan laporan analitik sebagai PDF"
                className="ui-btn"
              >
                <Printer size={14} aria-hidden="true" />
                Cetak
              </button>
            </>
          )}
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
