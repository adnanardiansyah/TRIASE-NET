"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, ArrowUpRight, Gauge, Layers3, ListChecks, ShieldAlert, TrendingDown, TrendingUp, Users, Minus } from "lucide-react";
import type { TicketMetadata } from "@/lib/ticket-types";
import type { TicketFilters } from "@/lib/dashboard-view";
import { ticketActivitySeries } from "@/lib/dashboard-view";
import {
  buildCategoryDistribution,
  buildDurationStats,
  buildPeriodComparison,
  buildResolutionByRisk,
  buildRiskDistribution,
  buildSlaSummary,
  buildStatusDistribution,
  formatRiskBand,
  formatTicketStatus,
} from "@/lib/dashboard-aggregates";
import { ADUAN_STATUS } from "@/lib/domain/enums";
import { ActivityChart } from "../activity-chart";
import { AnalyticsDonutChart } from "../charts/analytics-donut-chart";
import { HorizontalBarChart, VerticalComparisonBarChart } from "../charts/analytics-bar-chart";
import { AnalyticsPanel, RISK_COLOR, SENSITIVE_CATEGORIES, SlaPerformanceCard, STATUS_COLOR, type DrillFn } from "./shared";

const ACCOUNT_ROLES = ["MAHASISWA", "SATGAS", "ADMIN"] as const;
type AccountRole = (typeof ACCOUNT_ROLES)[number];
type AccountCounts = Record<AccountRole, number>;

const ACCOUNT_ROLE_META: Record<AccountRole, { label: string; color: string; description: string }> = {
  MAHASISWA: { label: "Mahasiswa", color: "#059669", description: "Akun pelapor mahasiswa" },
  SATGAS: { label: "Satgas", color: "#0284c7", description: "Petugas penanganan aduan" },
  ADMIN: { label: "Admin", color: "#1e293b", description: "Pengelola operasional & akun" },
};

function AccountRolePanel({
  counts,
  loading,
  error,
}: {
  counts: AccountCounts | null;
  loading: boolean;
  error: boolean;
}) {
  const total = counts ? ACCOUNT_ROLES.reduce((sum, role) => sum + counts[role], 0) : null;

  return (
    <AnalyticsPanel
      icon={<Users size={18} />}
      title="Statistik pengguna sistem"
      subtitle="Rekap seluruh akun terdaftar berdasarkan peran operasional"
      aside={
        <Link href="/admin/pengguna" className="analytics-panel-link">
          Kelola pengguna
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      }
      className="analytics-account-panel"
    >
      <div className="analytics-account-layout">
        <div className="analytics-account-total-card">
          <span>Total pengguna terdaftar</span>
          <strong>{loading ? "…" : total !== null ? total.toLocaleString("id-ID") : "—"}</strong>
          <p role={error ? "status" : undefined}>
            {error
              ? "Ringkasan akun belum tersedia untuk sesi ini."
              : "Mencakup akun aktif, menunggu verifikasi, dan ditangguhkan."}
          </p>
        </div>

        <div className="analytics-account-roles-grid">
          {ACCOUNT_ROLES.map((accountRole) => {
            const count = counts?.[accountRole] ?? null;
            const share = total && count !== null ? Math.round((count / total) * 100) : 0;
            const meta = ACCOUNT_ROLE_META[accountRole];
            return (
              <div key={accountRole} className={`analytics-account-role is-${accountRole.toLowerCase()}`}>
                <div className="analytics-account-role-top">
                  <span className="analytics-account-role-name">
                    <i style={{ background: meta.color }} aria-hidden="true" />
                    {meta.label}
                  </span>
                  <span className="analytics-account-role-pct">{loading || count === null ? "—" : `${share}%`}</span>
                </div>
                <strong>{loading ? "…" : count !== null ? count.toLocaleString("id-ID") : "—"}</strong>
                <div className="analytics-account-role-bar" aria-hidden="true">
                  <span style={{ width: `${loading || count === null ? 0 : Math.max(count > 0 ? 6 : 0, share)}%`, background: meta.color }} />
                </div>
                <small>{meta.description}</small>
              </div>
            );
          })}
        </div>
      </div>
    </AnalyticsPanel>
  );
}

export function AdminAnalytics({
  rows,
  seriesRows,
  now,
  filters,
  drill,
}: {
  rows: TicketMetadata[];
  seriesRows: TicketMetadata[];
  now: number;
  filters: TicketFilters;
  drill: DrillFn;
}) {
  const [accountCounts, setAccountCounts] = useState<AccountCounts | null>(null);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setAccountsLoading(true);
    setAccountsError(false);

    void Promise.all(
      ACCOUNT_ROLES.map(async (accountRole) => {
        const params = new URLSearchParams({ role: accountRole, page: "1" });
        const response = await fetch(`/api/admin/accounts?${params}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const result = (await response.json()) as { data?: { total?: unknown } };
        if (
          !response.ok ||
          typeof result.data?.total !== "number" ||
          !Number.isSafeInteger(result.data.total) ||
          result.data.total < 0
        ) {
          throw new Error("Account summary unavailable");
        }
        return [accountRole, result.data.total] as const;
      }),
    )
      .then((entries) => {
        if (!controller.signal.aborted) {
          setAccountCounts(Object.fromEntries(entries) as AccountCounts);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setAccountsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setAccountsLoading(false);
      });

    return () => controller.abort();
  }, []);

  const categories = buildCategoryDistribution(rows);
  const risks = buildRiskDistribution(rows);
  const statuses = buildStatusDistribution(rows);
  const sla = buildSlaSummary(rows, new Date(now));
  const durationStats = buildDurationStats(rows);
  const byRiskResolution = buildResolutionByRisk(rows);

  const comparisonDays = filters.period ? Number(filters.period) : 30;
  const comparison = buildPeriodComparison(seriesRows, new Date(now), comparisonDays);

  const riskSlices = (["HIGH", "MEDIUM", "LOW"] as const).map((band) => ({
    key: band,
    label: `Risiko ${formatRiskBand(band)}`,
    count: risks.find((item) => item.key === band)?.count ?? 0,
    color: RISK_COLOR[band],
    href: drill({ risk: band }),
    hint: band === "HIGH" ? "Target penyelesaian maksimal 3 hari" : band === "MEDIUM" ? "Target penyelesaian maksimal 7 hari" : "Target penyelesaian maksimal 14 hari",
  }));

  const byStatus = new Map(statuses.map((item) => [item.key, item]));
  const statusBars = ADUAN_STATUS.map((key) => {
    const found = byStatus.get(key);
    return {
      key,
      label: formatTicketStatus(key),
      count: found?.count ?? 0,
      percent: found?.percent ?? 0,
      color: STATUS_COLOR[key] ?? "#64748b",
      href: drill({ status: key, tab: "all" }),
      hint: "Klik untuk meninjau daftar laporan berstatus ini",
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
    hint: "Klik untuk menyaring daftar aduan pada kategori ini",
  }));

  const comparisonGroups = comparison.metrics.map((item) => ({
    key: item.key,
    label: item.label,
    shortLabel:
      item.key === "incoming"
        ? "Masuk"
        : item.key === "resolved"
          ? "Selesai"
          : item.key === "highRisk"
            ? "Risiko tinggi"
            : "Tepat SLA",
    primary: item.current,
    secondary: item.previous,
    deltaPercent: item.deltaPercent,
  }));

  return (
    <>
      <AccountRolePanel counts={accountCounts} loading={accountsLoading} error={accountsError} />

      <div className="analytics-lead-grid is-admin">
        <ActivityChart
          series={ticketActivitySeries(seriesRows, new Date(now), filters.period)}
          title="Tren laporan masuk per periode"
          unitLabel="laporan"
          primaryStatLabel="Laporan masuk"
          seriesLabel="Volume pengajuan laporan"
        />

        <AnalyticsPanel
          icon={<ArrowRightLeft size={18} />}
          title="Perbandingan antar periode"
          subtitle={`${comparison.currentLabel} vs ${comparison.previousLabel}`}
          aside={<span className="ui-tag">{comparison.periodDays} hari</span>}
        >
          <VerticalComparisonBarChart
            groups={comparisonGroups}
            primaryLabel={comparison.currentLabel}
            secondaryLabel={comparison.previousLabel}
            unitLabel="laporan"
          />
          <div className="analytics-comparison-deltas">
            {comparison.metrics.map((metric) => {
              const tone = metric.delta === 0 ? "steady" : metric.delta > 0 ? "up" : "down";
              return (
                <div key={metric.key} className="analytics-delta-pill">
                  <span>{metric.label}</span>
                  <strong className={`is-${tone}`}>
                    {tone === "up" ? (
                      <TrendingUp size={13} aria-hidden="true" />
                    ) : tone === "down" ? (
                      <TrendingDown size={13} aria-hidden="true" />
                    ) : (
                      <Minus size={13} aria-hidden="true" />
                    )}
                    {metric.delta > 0 ? `+${metric.delta}` : metric.delta}
                    {metric.deltaPercent !== null ? ` (${metric.deltaPercent > 0 ? "+" : ""}${metric.deltaPercent}%)` : ""}
                  </strong>
                </div>
              );
            })}
          </div>
          {!comparison.hasPreviousData ? (
            <p className="analytics-comparison-note">
              Belum ada catatan pada {comparison.previousLabel}; perbandingan otomatis terisi saat riwayat periode sebelumnya tersedia.
            </p>
          ) : null}
        </AnalyticsPanel>
      </div>

      <div className="dashboard-analysis-grid role-analysis-grid is-admin">
        <AnalyticsPanel
          icon={<ShieldAlert size={18} />}
          title="Distribusi tingkat risiko"
          subtitle="Proporsi klasifikasi risiko laporan seluruh sistem"
          aside={<span className="ui-tag">{rows.length} laporan</span>}
        >
          <AnalyticsDonutChart
            slices={riskSlices}
            total={rows.length}
            centerCaption="laporan"
            unitLabel="laporan"
            emptyLabel="Belum ada laporan untuk dianalisis risikonya."
          />
        </AnalyticsPanel>

        <AnalyticsPanel
          icon={<ListChecks size={18} />}
          title="Status penanganan laporan"
          subtitle="Sebaran laporan baru, sedang diproses, selesai, dan status lainnya"
          aside={<span className="ui-tag">6 status</span>}
        >
          <HorizontalBarChart
            items={statusBars}
            unitLabel="laporan"
            emptyLabel="Belum ada laporan pada status mana pun."
          />
        </AnalyticsPanel>

        <AnalyticsPanel
          icon={<Layers3 size={18} />}
          title="Distribusi kategori laporan"
          subtitle="Perbandingan volume aduan berdasarkan jenis kategori"
          aside={<span className="ui-tag">{categories.length} kategori</span>}
        >
          <HorizontalBarChart
            items={categoryBars}
            unitLabel="laporan"
            showRank
            emptyLabel="Belum ada kategori laporan untuk ditampilkan."
          />
        </AnalyticsPanel>

        <SlaPerformanceCard
          id="target-penanganan"
          icon={<Gauge size={18} />}
          title="Performa penanganan sistem"
          subtitle="Kepatuhan target SLA dan kecepatan penyelesaian seluruh layanan"
          sla={sla}
          averageMs={durationStats.averageMs}
          medianMs={durationStats.medianMs}
          fastestMs={durationStats.fastestMs}
          slowestMs={durationStats.slowestMs}
          byRisk={byRiskResolution}
          overdueHref={drill({ tab: "overdue", sort: "deadline" })}
        />
      </div>
    </>
  );
}
