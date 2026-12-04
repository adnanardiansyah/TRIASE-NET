import type { ActivitySeries } from "@/lib/dashboard-view";
import { TrendingUp } from "lucide-react";

const UNIT = { day: "hari", week: "minggu", month: "bulan" } as const;
const RANGE_OPTIONS = [
  { value: "7", short: "7 hari", label: "7 hari terakhir" },
  { value: "30", short: "30 hari", label: "30 hari terakhir" },
  { value: "90", short: "90 hari", label: "90 hari terakhir" },
  { value: "", short: "Semua", label: "Semua waktu" },
] as const;

/** Batas atas sumbu yang bulat agar garis bantu mudah dibaca. */
function axis(max: number) {
  const step = Math.max(1, Math.ceil(max / 4));
  const top = Math.max(step, Math.ceil(max / step) * step);
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, index) => top - index * step) };
}

export function ActivityChart({
  series,
  title = "Aktivitas pengajuan",
  compact = false,
  period,
  onPeriodChange,
}: {
  series: ActivitySeries;
  title?: string;
  compact?: boolean;
  period?: string;
  onPeriodChange?: (period: string) => void;
}) {
  const { buckets, total, peak, average, granularity } = series;
  const { top, ticks } = axis(Math.max(0, ...buckets.map((bucket) => bucket.count)));
  const chartWidth = Math.max(720, buckets.length * 14);
  const wide = buckets.length > 60;
  const every = Math.max(1, Math.ceil(buckets.length / (compact ? 8 : 12)));
  const left = 42;
  const right = chartWidth - 14;
  const plotTop = 22;
  const plotBottom = 238;
  const plotHeight = plotBottom - plotTop;
  const points = buckets.map((bucket, index) => ({
    bucket,
    x: buckets.length < 2 ? (left + right) / 2 : left + index * (right - left) / (buckets.length - 1),
    y: plotBottom - (bucket.count / top) * plotHeight,
  }));
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
  const area = points.length ? `${line} L${right},${plotBottom} L${left},${plotBottom} Z` : "";

  return <section className={`dashboard-chart-panel activity-panel${compact ? " is-compact" : ""}`} aria-labelledby="activity-heading">
    <div className="dashboard-panel-heading">
      <div className="panel-title-with-icon"><span className="panel-icon" aria-hidden="true"><TrendingUp size={17} /></span><div><h2 id="activity-heading">{title}</h2><p>{series.rangeLabel}</p></div></div>
      {compact ? <div className="activity-range-wrap">
        {period !== undefined && onPeriodChange && <div className="segmented activity-range" role="group" aria-label="Rentang grafik aktivitas">
          {RANGE_OPTIONS.map((option) => <button key={option.value} type="button" aria-label={option.label} aria-pressed={period === option.value} onClick={() => onPeriodChange(option.value)}>{option.short}</button>)}
        </div>}
        <span className="ui-tag">{total} aduan</span>
      </div> : null}
    </div>
    {!compact && <dl className="activity-stats">
      <div><dt>Total</dt><dd>{total}<span> aduan</span></dd></div>
      <div><dt>Puncak</dt><dd>{peak ? peak.count : 0}<span>{peak ? ` · ${peak.title}` : " · belum ada"}</span></dd></div>
      <div><dt>Rata-rata</dt><dd>{average.toLocaleString("id-ID", { maximumFractionDigits: 1 })}<span> / {UNIT[granularity]}</span></dd></div>
    </dl>}
    <div className="activity-scroll">
      <svg className="activity-svg" viewBox={`0 0 ${chartWidth} 286`} preserveAspectRatio="none" role="group" aria-label={`${title}, ${series.rangeLabel}`} style={{ width: wide ? `${chartWidth}px` : "100%" }}>
        <defs>
          <linearGradient id="activity-area-gradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2c9b70" stopOpacity=".24" />
            <stop offset="100%" stopColor="#2c9b70" stopOpacity=".015" />
          </linearGradient>
          <linearGradient id="activity-line-gradient" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#1b7653" />
            <stop offset="100%" stopColor="#48ae7e" />
          </linearGradient>
        </defs>
        {ticks.map((tick, index) => {
          const y = plotTop + index * plotHeight / Math.max(1, ticks.length - 1);
          return <g key={tick} className={`activity-y-tick${index === ticks.length - 1 ? " is-baseline" : ""}`}>
            <line x1={left} x2={right} y1={y} y2={y} />
            <text x={left - 10} y={y + 4} textAnchor="end">{tick}</text>
          </g>;
        })}
        {area && <path className="activity-area" d={area} fill="url(#activity-area-gradient)" />}
        {line && <path className="activity-line" d={line} fill="none" stroke="url(#activity-line-gradient)" />}
        {points.map(({ bucket, x, y }, index) => {
          const tooltipX = Math.min(chartWidth - 184, Math.max(6, x - 87));
          const tooltipY = Math.max(8, y - 52);
          const showLabel = index % every === 0 || index === buckets.length - 1;
          return <g key={bucket.key} className={`activity-point-group${peak?.key === bucket.key && bucket.count > 0 ? " is-peak" : ""}`}>
            <circle className="activity-hit-area" cx={x} cy={y} r="11" />
            <circle className="activity-point" cx={x} cy={y} r={peak?.key === bucket.key && bucket.count > 0 ? 5 : 3.5} tabIndex={0} role="img" aria-label={`${bucket.title}: ${bucket.count} aduan`}>
              <title>{`${bucket.title}: ${bucket.count} aduan`}</title>
            </circle>
            <g className="activity-tooltip" transform={`translate(${tooltipX} ${tooltipY})`} aria-hidden="true">
              <rect width="178" height="42" rx="10" />
              <text className="activity-tooltip-count" x="12" y="17">{bucket.count} aduan</text>
              <text className="activity-tooltip-date" x="12" y="32">{bucket.title}</text>
            </g>
            {showLabel && <text className="activity-x-label" x={x} y="270" textAnchor="middle">{bucket.label}</text>}
          </g>;
        })}
      </svg>
    </div>
    <details className="activity-data">
      <summary>Lihat data grafik dalam tabel</summary>
      <div className="activity-data-scroll"><table><thead><tr><th>Waktu</th><th>Jumlah aduan</th></tr></thead><tbody>{buckets.map((bucket) => <tr key={bucket.key}><th scope="row">{bucket.title}</th><td>{bucket.count}</td></tr>)}</tbody></table></div>
    </details>
  </section>;
}
