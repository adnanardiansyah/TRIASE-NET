"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ActivitySeries } from "@/lib/dashboard-view";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";

const UNIT = { day: "hari", week: "minggu", month: "bulan" } as const;
const RANGE_OPTIONS = [
  { value: "7", short: "7 hari", label: "7 hari terakhir" },
  { value: "30", short: "30 hari", label: "30 hari terakhir" },
  { value: "90", short: "90 hari", label: "90 hari terakhir" },
  { value: "", short: "Semua", label: "Semua waktu" },
] as const;

/** Batas atas sumbu yang bulat agar garis bantu mudah dibaca. */
function axis(max: number) {
  const safeMax = Math.max(1, max);
  const step = Math.max(1, Math.ceil(safeMax / 4));
  const top = Math.max(step, Math.ceil(safeMax / step) * step);
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, index) => top - index * step) };
}

function smoothPath(points: { x: number; y: number }[]) {
  if (points.length < 3) {
    return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
  }
  return points.reduce((path, point, index) => {
    if (index === 0) return `M${point.x},${point.y}`;
    const previous = points[index - 1]!;
    const before = points[index - 2] ?? previous;
    const next = points[index + 1] ?? point;
    const controlOne = { x: previous.x + (point.x - before.x) / 6, y: previous.y + (point.y - before.y) / 6 };
    const controlTwo = { x: point.x - (next.x - previous.x) / 6, y: point.y - (next.y - previous.y) / 6 };
    return `${path} C${controlOne.x},${controlOne.y} ${controlTwo.x},${controlTwo.y} ${point.x},${point.y}`;
  }, "");
}

export function ActivityChart({
  series,
  title = "Aktivitas pengajuan",
  compact = false,
  period,
  onPeriodChange,
  unitLabel = "laporan",
  primaryStatLabel = "Total laporan",
  seriesLabel,
}: {
  series: ActivitySeries;
  title?: string;
  compact?: boolean;
  period?: string;
  onPeriodChange?: (period: string) => void;
  unitLabel?: string;
  primaryStatLabel?: string;
  seriesLabel?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const stageRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(680);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setContainerWidth(el.clientWidth);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { buckets, total, average, granularity } = series;
  const weeklyBuckets = granularity === "day" && buckets.length > 45
    ? Array.from({ length: Math.ceil(buckets.length / 7) }, (_, index) => {
      const group = buckets.slice(index * 7, index * 7 + 7);
      const first = group[0]!;
      const last = group.at(-1)!;
      return { key: first.key, label: first.label, title: `${first.label} – ${last.label}`, count: group.reduce((sum, bucket) => sum + bucket.count, 0) };
    })
    : null;
  const quarterBuckets = granularity === "month" && buckets.length > 36
    ? [...buckets.reduce((groups, bucket) => {
      const [year = "", month = "1"] = bucket.key.split("-");
      const quarter = Math.floor((Number(month) - 1) / 3) + 1;
      const key = `${year}-Q${quarter}`;
      const existing = groups.get(key);
      if (existing) existing.count += bucket.count;
      else groups.set(key, { key, label: `Q${quarter} '${year.slice(-2)}`, title: `Kuartal ${quarter} ${year}`, count: bucket.count });
      return groups;
    }, new Map<string, { key: string; label: string; title: string; count: number }>()).values()]
    : null;

  const chartBuckets = weeklyBuckets ?? quarterBuckets ?? buckets;
  const chartGranularity = weeklyBuckets ? "minggu" : quarterBuckets ? "kuartal" : UNIT[granularity];
  const chartRangeLabel = weeklyBuckets
    ? series.rangeLabel.replace("per hari", "per minggu")
    : quarterBuckets
      ? series.rangeLabel.replace("per bulan", "per kuartal")
      : series.rangeLabel;
  const chartTotal = chartBuckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const chartAverage = chartBuckets.length ? chartTotal / chartBuckets.length : average;
  const chartPeak = chartBuckets.reduce<(typeof chartBuckets)[number] | null>(
    (best, bucket) => (bucket.count > (best?.count ?? 0) ? bucket : best),
    null,
  );
  const { top, ticks } = axis(Math.max(0, ...chartBuckets.map((bucket) => bucket.count)));

  const minNeededWidth = chartBuckets.length > 32 ? chartBuckets.length * 24 : 0;
  const chartWidth = Math.max(300, containerWidth, minNeededWidth);
  const isScrollable = chartWidth > containerWidth + 4;
  const chartHeight = compact ? 256 : 282;
  const maxLabels = Math.max(4, Math.floor(chartWidth / 76));
  const every = Math.max(1, Math.ceil(chartBuckets.length / maxLabels));
  const left = 40;
  const right = chartWidth - 16;
  const plotTop = 20;
  const plotBottom = chartHeight - 40;
  const plotHeight = plotBottom - plotTop;
  const plotWidth = Math.max(1, right - left);
  const stepX = chartBuckets.length > 1 ? plotWidth / (chartBuckets.length - 1) : 0;

  const points = chartBuckets.map((bucket, index) => ({
    bucket,
    x: chartBuckets.length < 2 ? (left + right) / 2 : left + index * stepX,
    y: plotBottom - (bucket.count / top) * plotHeight,
  }));
  const line = smoothPath(points);
  const firstPoint = points[0];
  const lastPoint = points.at(-1);
  const area = points.length && firstPoint && lastPoint
    ? `${line} L${lastPoint.x},${plotBottom} L${firstPoint.x},${plotBottom} Z`
    : "";

  const change = series.previousTotal === null ? null : total - series.previousTotal;
  const percentChange = series.previousTotal ? Math.round((change! / series.previousTotal) * 100) : null;
  const changeTone = change === null || change === 0 ? "steady" : change > 0 ? "up" : "down";
  const changeLabel = change === null
    ? ""
    : change === 0
      ? "Sama dari periode sebelumnya"
      : series.previousTotal === 0
        ? `${change > 0 ? "+" : ""}${change} ${unitLabel}; sebelumnya belum ada`
        : `${change > 0 ? "+" : ""}${change} vs ${series.previousTotal} sebelumnya (${percentChange! > 0 ? "+" : ""}${percentChange}%)`;

  const activePoint = activeIndex !== null ? points[activeIndex] ?? null : null;
  const activeLeftPct = activePoint && chartWidth > 0
    ? Math.min(84, Math.max(16, (activePoint.x / chartWidth) * 100))
    : 50;
  const activeTopPct = activePoint && chartHeight > 0
    ? Math.max(8, ((activePoint.y - 12) / chartHeight) * 100)
    : 20;

  return (
    <section data-dashboard-card className={`dashboard-chart-panel analytics-card activity-panel${compact ? " is-compact" : ""}`} aria-labelledby={`activity-heading-${uid}`}>
      <div className="dashboard-panel-heading">
        <div className="panel-title-with-icon">
          <span className="panel-icon" aria-hidden="true"><TrendingUp size={18} /></span>
          <div>
            <h2 id={`activity-heading-${uid}`}>{title}</h2>
            <p>{chartRangeLabel}</p>
          </div>
        </div>
        {compact ? (
          <div className="activity-range-wrap">
            {period !== undefined && onPeriodChange ? (
              <div className="segmented activity-range" role="group" aria-label="Rentang grafik aktivitas">
                {RANGE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.label}
                    aria-pressed={period === option.value}
                    onClick={() => onPeriodChange(option.value)}
                  >
                    {option.short}
                  </button>
                ))}
              </div>
            ) : null}
            <span className="activity-total-chip">
              <strong>{total.toLocaleString("id-ID")}</strong>
              <span>{unitLabel}</span>
            </span>
          </div>
        ) : null}
      </div>

      {!compact ? (
        <dl className="activity-stats">
          <div className="activity-stat-primary">
            <dt>{primaryStatLabel}</dt>
            <dd>{total.toLocaleString("id-ID")}<span> pada periode ini</span></dd>
            {change !== null ? (
              <p className={`activity-change is-${changeTone}`}>
                <span aria-hidden="true">
                  {changeTone === "up" ? <TrendingUp size={14} /> : changeTone === "down" ? <TrendingDown size={14} /> : <Minus size={14} />}
                </span>
                {changeLabel}
              </p>
            ) : null}
          </div>
          <div>
            <dt>Periode tersibuk</dt>
            <dd>{chartPeak ? chartPeak.count.toLocaleString("id-ID") : 0}<span>{chartPeak ? ` · ${chartPeak.title}` : " · belum ada"}</span></dd>
          </div>
          <div>
            <dt>Rata-rata</dt>
            <dd>{chartAverage.toLocaleString("id-ID", { maximumFractionDigits: 1 })}<span> / {chartGranularity}</span></dd>
          </div>
        </dl>
      ) : null}

      {compact && series.previousTotal !== null ? (
        <p className={`activity-compact-change is-${changeTone}`} aria-label={changeLabel}>
          {changeTone === "up" ? <TrendingUp size={13} aria-hidden="true" /> : changeTone === "down" ? <TrendingDown size={13} aria-hidden="true" /> : <Minus size={13} aria-hidden="true" />}
          {changeLabel}
        </p>
      ) : null}

      {!compact ? (
        <div className="activity-chart-meta">
          <span><i aria-hidden="true" />{seriesLabel ?? `Jumlah ${unitLabel} per ${chartGranularity}`}</span>
          <span>Arahkan kursor atau fokus titik untuk detail</span>
        </div>
      ) : null}

      <div ref={stageRef} className={`activity-scroll${isScrollable ? " is-scrollable" : ""}`} onMouseLeave={() => setActiveIndex(null)}>
        <div className="activity-canvas" style={{ width: isScrollable ? `${chartWidth}px` : "100%" }}>
          <svg
            className="activity-svg"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            width={chartWidth}
            height={chartHeight}
            role="group"
            aria-label={`${title}, ${chartRangeLabel}`}
          >
            <defs>
              <linearGradient id={`activity-area-${uid}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity=".22" />
                <stop offset="100%" stopColor="#10b981" stopOpacity=".01" />
              </linearGradient>
              <linearGradient id={`activity-line-${uid}`} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="#047857" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
              <clipPath id={`activity-clip-${uid}`}>
                <rect x={left - 2} y={plotTop - 4} width={plotWidth + 4} height={plotHeight + 8} rx="2" />
              </clipPath>
            </defs>

            {ticks.map((tick, index) => {
              const y = plotTop + (index * plotHeight) / Math.max(1, ticks.length - 1);
              return (
                <g key={`${tick}-${index}`} className={`activity-y-tick${index === ticks.length - 1 ? " is-baseline" : ""}`}>
                  <line x1={left} x2={right} y1={y} y2={y} />
                  <text x={left - 10} y={y + 4} textAnchor="end">{tick}</text>
                </g>
              );
            })}

            <g clipPath={`url(#activity-clip-${uid})`}>
              {area ? <path className="activity-area" d={area} fill={`url(#activity-area-${uid})`} /> : null}
              {line ? <path className="activity-line" d={line} fill="none" stroke={`url(#activity-line-${uid})`} /> : null}
            </g>

            {chartTotal === 0 ? (
              <text className="activity-empty-label" x={(left + right) / 2} y={plotTop + plotHeight / 2} textAnchor="middle">
                Belum ada {unitLabel} pada rentang ini
              </text>
            ) : null}

            {points.map(({ bucket, x, y }, index) => {
              const isPeak = chartPeak?.key === bucket.key && bucket.count > 0;
              const isActive = activeIndex === index;
              const showLabel = index % every === 0 || index === chartBuckets.length - 1;
              const halfSpan = chartBuckets.length > 1 ? stepX / 2 : plotWidth / 2;
              const colLeft = Math.max(left - 6, x - halfSpan);
              const colRight = Math.min(right + 6, x + halfSpan);

              return (
                <g key={bucket.key} className={`activity-point-group${isPeak ? " is-peak" : ""}${isActive ? " is-active" : ""}`}>
                  <rect
                    x={colLeft}
                    y={plotTop}
                    width={Math.max(12, colRight - colLeft)}
                    height={plotHeight + 6}
                    fill="transparent"
                    className="activity-hit-column"
                    onMouseEnter={() => setActiveIndex(index)}
                  />
                  <line className="activity-point-guide" x1={x} x2={x} y1={plotTop} y2={plotBottom} />
                  {isActive ? <circle className="activity-point-halo" cx={x} cy={y} r="9" /> : null}
                  <circle
                    className="activity-point"
                    cx={x}
                    cy={y}
                    r={isActive ? 5.5 : isPeak ? 4.5 : 3.5}
                    tabIndex={0}
                    role="img"
                    aria-label={`${bucket.title}: ${bucket.count} ${unitLabel}`}
                    onFocus={() => setActiveIndex(index)}
                    onBlur={() => setActiveIndex((current) => (current === index ? null : current))}
                    onMouseEnter={() => setActiveIndex(index)}
                  />
                  {showLabel ? (
                    <text className="activity-x-label" x={x} y={plotBottom + 24} textAnchor="middle">
                      {bucket.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>

          {activePoint ? (
            <div
              className="analytics-chart-tooltip is-line"
              style={{ left: `${activeLeftPct}%`, top: `${activeTopPct}%` }}
              role="status"
              aria-live="polite"
            >
              <div className="analytics-tooltip-head">
                <span className="analytics-tooltip-dot" style={{ background: "#10b981" }} />
                <strong>{activePoint.bucket.title}</strong>
              </div>
              <div className="analytics-tooltip-body">
                <span>{activePoint.bucket.count.toLocaleString("id-ID")} {unitLabel}</span>
                {chartTotal > 0 ? (
                  <span className="analytics-tooltip-pct">{Math.round((activePoint.bucket.count / chartTotal) * 100)}%</span>
                ) : null}
              </div>
              {chartTotal > 0 ? (
                <p className="analytics-tooltip-hint">
                  {chartPeak?.key === activePoint.bucket.key && activePoint.bucket.count > 0
                    ? "Puncak periode terpilih"
                    : activePoint.bucket.count >= chartAverage
                      ? `Di atas rata-rata (${chartAverage.toLocaleString("id-ID", { maximumFractionDigits: 1 })})`
                      : `Rata-rata ${chartAverage.toLocaleString("id-ID", { maximumFractionDigits: 1 })} / ${chartGranularity}`}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <details className="activity-data">
        <summary>Lihat data grafik dalam tabel</summary>
        <div className="activity-data-scroll">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Jumlah ({unitLabel})</th>
              </tr>
            </thead>
            <tbody>
              {chartBuckets.map((bucket) => (
                <tr key={bucket.key}>
                  <th scope="row">{bucket.title}</th>
                  <td>{bucket.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
