"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Clock3, AlertTriangle } from "lucide-react";
import { PERSONAL_SAFETY_CATEGORIES } from "@/lib/domain/enums";
import {
  formatCompactDuration,
  type RiskResolutionStat,
  type SlaSummary,
} from "@/lib/dashboard-aggregates";
import type { TicketFilters } from "@/lib/dashboard-view";

export const RISK_COLOR = {
  HIGH: "#e11d48",
  MEDIUM: "#d97706",
  LOW: "#059669",
} as const;

export const STATUS_COLOR: Readonly<Record<string, string>> = {
  DITERIMA: "#4f46e5",
  DALAM_PENANGANAN: "#0284c7",
  MENUNGGU_TINDAK_LANJUT: "#d97706",
  SELESAI: "#059669",
  DITUTUP: "#64748b",
  DITOLAK: "#e11d48",
};

export const SENSITIVE_CATEGORIES = new Set<string>(PERSONAL_SAFETY_CATEGORIES);

export const PERIOD_OPTIONS = [
  { value: "", label: "Semua waktu" },
  { value: "7", label: "7 hari" },
  { value: "30", label: "30 hari" },
  { value: "90", label: "90 hari" },
] as const;

export function AnalyticsPanel({
  icon,
  title,
  subtitle,
  aside,
  children,
  id,
  className = "",
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  aside?: ReactNode;
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <section
      id={id}
      data-dashboard-card
      className={`dashboard-chart-panel analytics-card scroll-mt-24 ${className}`}
    >
      <div className="dashboard-panel-heading">
        <div className="panel-title-with-icon">
          <span className="panel-icon" aria-hidden="true">
            {icon}
          </span>
          <div className="min-w-0">
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

const SLA_RADIUS = 52;
const SLA_CIRCUMFERENCE = 2 * Math.PI * SLA_RADIUS;

export function SlaPerformanceCard({
  id,
  icon,
  title,
  subtitle,
  sla,
  averageMs,
  medianMs,
  fastestMs,
  slowestMs,
  byRisk,
  overdueHref,
}: {
  id?: string;
  icon: ReactNode;
  title: string;
  subtitle: string;
  sla: SlaSummary;
  averageMs: number | null;
  medianMs?: number | null;
  fastestMs?: number | null;
  slowestMs?: number | null;
  byRisk: RiskResolutionStat[];
  overdueHref: string;
}) {
  const slaRate = sla.resolved ? sla.rate : 0;
  const slaTone = !sla.resolved
    ? "#cbd5e1"
    : slaRate >= 80
      ? "#059669"
      : slaRate >= 50
        ? "#d97706"
        : "#e11d48";

  return (
    <AnalyticsPanel
      id={id}
      icon={icon}
      title={title}
      subtitle={subtitle}
      aside={
        <span className="ui-tag">
          {sla.resolved} selesai
        </span>
      }
    >
      <div className="analytics-sla-summary-grid">
        <div className="analytics-sla-stat-box is-primary">
          <span>Rata-rata penyelesaian</span>
          <strong>{formatCompactDuration(averageMs)}</strong>
          <small>
            {averageMs === null
              ? "Menunggu laporan selesai"
              : "Waktu pengajuan hingga selesai"}
          </small>
        </div>
        {medianMs !== undefined ? (
          <div className="analytics-sla-stat-box">
            <span>Median</span>
            <strong>{formatCompactDuration(medianMs)}</strong>
            <small>
              {fastestMs !== undefined && slowestMs !== undefined && fastestMs !== null && slowestMs !== null
                ? `Rentang ${formatCompactDuration(fastestMs)} – ${formatCompactDuration(slowestMs)}`
                : "Nilai tengah durasi"}
            </small>
          </div>
        ) : null}
      </div>

      <div className="sla-layout analytics-sla-layout">
        <svg
          className="sla-gauge"
          viewBox="0 0 132 132"
          role="img"
          aria-label={sla.resolved ? `${sla.rate}% selesai tepat waktu` : "Belum ada laporan selesai"}
        >
          <circle cx="66" cy="66" r={SLA_RADIUS} className="ring-track" />
          {sla.resolved > 0 ? (
            <circle
              cx="66"
              cy="66"
              r={SLA_RADIUS}
              className="ring-segment"
              stroke={slaTone}
              strokeDasharray={`${(slaRate / 100) * SLA_CIRCUMFERENCE} ${SLA_CIRCUMFERENCE}`}
            />
          ) : null}
          <text x="66" y="62" className="ring-value">
            {sla.resolved ? `${sla.rate}%` : "—"}
          </text>
          <text x="66" y="84" className="ring-caption">
            tepat waktu
          </text>
        </svg>

        <dl className="sla-facts">
          <div>
            <dt>Selesai sesuai target</dt>
            <dd className="text-emerald-700">{sla.withinTarget}</dd>
          </div>
          <div>
            <dt>Melewati target</dt>
            <dd className={sla.breached > 0 ? "text-rose-600" : undefined}>{sla.breached}</dd>
          </div>
          <div>
            <dt>Aktif lewat target</dt>
            <dd className={sla.overdueOpen > 0 ? "text-amber-700" : undefined}>{sla.overdueOpen}</dd>
          </div>
        </dl>
      </div>

      <div className="analytics-sla-risk-breakdown">
        <div className="analytics-subhead">
          <span>Kecepatan rata-rata vs target SLA</span>
          <span>Target: 3h / 7h / 14h</span>
        </div>
        <div className="analytics-sla-risk-rows">
          {byRisk.map((row) => {
            const targetMs = row.targetDays * 86_400_000;
            const ratio = row.averageMs !== null ? Math.min(100, Math.round((row.averageMs / targetMs) * 100)) : 0;
            const over = row.averageMs !== null && row.averageMs > targetMs;
            return (
              <div key={row.band} className="analytics-sla-risk-row">
                <div className="analytics-sla-risk-top">
                  <span className="analytics-sla-risk-name">
                    <i style={{ background: RISK_COLOR[row.band] }} aria-hidden="true" />
                    Risiko {row.label}
                    <small>(target ≤ {row.targetDays} hari)</small>
                  </span>
                  <span className="analytics-sla-risk-val">
                    <strong>{formatCompactDuration(row.averageMs)}</strong>
                    {row.resolvedCount > 0 ? (
                      <span className={over ? "is-over" : "is-ok"}>
                        {row.withinTargetRate}% tepat
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="analytics-sla-risk-track" aria-hidden="true">
                  <div
                    className={`analytics-sla-risk-fill${over ? " is-over" : ""}`}
                    style={{ width: `${row.averageMs !== null ? Math.max(8, ratio) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Link
        href={overdueHref}
        className="dashboard-overdue-link"
        data-clear={sla.overdueOpen === 0 || undefined}
      >
        {sla.overdueOpen > 0 ? (
          <AlertTriangle size={16} aria-hidden="true" />
        ) : (
          <CheckCircle2 size={16} aria-hidden="true" />
        )}
        <span>
          {sla.overdueOpen > 0
            ? `${sla.overdueOpen} aduan aktif sudah melewati target penanganan`
            : "Seluruh aduan aktif masih berada dalam batas waktu SLA"}
        </span>
        <ArrowUpRight size={14} className="ml-auto shrink-0" aria-hidden="true" />
      </Link>
    </AnalyticsPanel>
  );
}

export function ticketStageIndex(status: string): { step: number; label: string; tone: "active" | "waiting" | "done" | "rejected" } {
  switch (status) {
    case "DITERIMA":
      return { step: 1, label: "Tahap 1 dari 3 · Diterima sistem", tone: "active" };
    case "DALAM_PENANGANAN":
      return { step: 2, label: "Tahap 2 dari 3 · Sedang diproses", tone: "active" };
    case "MENUNGGU_TINDAK_LANJUT":
      return { step: 2, label: "Tahap 2 dari 3 · Menunggu tindak lanjut", tone: "waiting" };
    case "SELESAI":
    case "DITUTUP":
      return { step: 3, label: "Tahap 3 dari 3 · Penanganan selesai", tone: "done" };
    case "DITOLAK":
      return { step: 3, label: "Laporan ditutup (Ditolak)", tone: "rejected" };
    default:
      return { step: 1, label: status, tone: "active" };
  }
}

export type DrillFn = (extra: Partial<TicketFilters>) => string;
export { Clock3 };
