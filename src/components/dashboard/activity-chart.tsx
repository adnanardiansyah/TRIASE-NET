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
  const step = Math.max(1, Math.ceil(max / 4));
  const top = Math.max(step, Math.ceil(max / step) * step);
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, index) => top - index * step) };
}

function smoothPath(points: { x: number; y: number }[]) {
  if (points.length < 3) return points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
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
}: {
  series: ActivitySeries;
  title?: string;
  compact?: boolean;
  period?: string;
  onPeriodChange?: (period: string) => void;
}) {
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
  const chartRangeLabel = weeklyBuckets ? series.rangeLabel.replace("per hari", "per minggu") : quarterBuckets ? series.rangeLabel.replace("per bulan", "per kuartal") : series.rangeLabel;
  const chartTotal = chartBuckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const chartAverage = chartBuckets.length ? chartTotal / chartBuckets.length : average;
  const chartPeak = chartBuckets.reduce<(typeof chartBuckets)[number] | null>((best, bucket) => bucket.count > (best?.count ?? 0) ? bucket : best, null);
  const { top, ticks } = axis(Math.max(0, ...chartBuckets.map((bucket) => bucket.count)));
  const chartWidth = Math.max(720, Math.min(1120, chartBuckets.length * 28));
  const wide = chartBuckets.length > 40;
  const every = Math.max(1, Math.ceil(chartBuckets.length / (compact ? 8 : 12)));
  const left = 42;
  const right = chartWidth - 14;
  const plotTop = 22;
  const plotBottom = 238;
  const plotHeight = plotBottom - plotTop;
  const points = chartBuckets.map((bucket, index) => ({
    bucket,
    x: chartBuckets.length < 2 ? (left + right) / 2 : left + index * (right - left) / (chartBuckets.length - 1),
    y: plotBottom - (bucket.count / top) * plotHeight,
  }));
  const line = smoothPath(points);
  const area = points.length ? `${line} L${right},${plotBottom} L${left},${plotBottom} Z` : "";
  const change = series.previousTotal === null ? null : total - series.previousTotal;
  const percentChange = series.previousTotal ? Math.round((change! / series.previousTotal) * 100) : null;
  const changeTone = change === null || change === 0 ? "steady" : change > 0 ? "up" : "down";
  const changeLabel = change === null ? "" : change === 0 ? "Sama dari periode sebelumnya" : series.previousTotal === 0 ? `${change > 0 ? "+" : ""}${change} aduan; sebelumnya belum ada` : `${change > 0 ? "+" : ""}${change} vs ${series.previousTotal} sebelumnya (${percentChange! > 0 ? "+" : ""}${percentChange}%)`;

  return <section data-dashboard-card className={`dashboard-chart-panel activity-panel${compact ? " is-compact" : ""}`} aria-labelledby="activity-heading">
    <div className="dashboard-panel-heading">
      <div className="panel-title-with-icon"><span className="panel-icon" aria-hidden="true"><TrendingUp size={17} /></span><div><h2 id="activity-heading">{title}</h2><p>{chartRangeLabel}</p></div></div>
      {compact ? <div className="activity-range-wrap">
        {period !== undefined && onPeriodChange && <div className="segmented activity-range" role="group" aria-label="Rentang grafik aktivitas">
          {RANGE_OPTIONS.map((option) => <button key={option.value} type="button" aria-label={option.label} aria-pressed={period === option.value} onClick={() => onPeriodChange(option.value)}>{option.short}</button>)}
        </div>}
        <span className="activity-total-chip"><strong>{total}</strong><span>aduan</span></span>
      </div> : null}
    </div>
    {!compact && <dl className="activity-stats">
      <div className="activity-stat-primary"><dt>Total aduan</dt><dd>{total}<span> pada periode ini</span></dd>{change !== null && <p className={`activity-change is-${changeTone}`}><span aria-hidden="true">{changeTone === "up" ? <TrendingUp size={14} /> : changeTone === "down" ? <TrendingDown size={14} /> : <Minus size={14} />}</span>{changeLabel}</p>}</div>
      <div><dt>Periode tersibuk</dt><dd>{chartPeak ? chartPeak.count : 0}<span>{chartPeak ? ` · ${chartPeak.title}` : " · belum ada"}</span></dd></div>
      <div><dt>Rata-rata</dt><dd>{chartAverage.toLocaleString("id-ID", { maximumFractionDigits: 1 })}<span> / {chartGranularity}</span></dd></div>
    </dl>}
    {compact && series.previousTotal !== null && <p className={`activity-compact-change is-${changeTone}`} aria-label={changeLabel}>{changeTone === "up" ? <TrendingUp size={13} aria-hidden="true" /> : changeTone === "down" ? <TrendingDown size={13} aria-hidden="true" /> : <Minus size={13} aria-hidden="true" />}{changeLabel}</p>}
    {!compact && <div className="activity-chart-meta"><span><i aria-hidden="true" />Jumlah aduan per {chartGranularity}</span></div>}
    <div className="activity-scroll">
      <svg className="activity-svg" viewBox={`0 0 ${chartWidth} 286`} preserveAspectRatio="none" role="group" aria-label={`${title}, ${chartRangeLabel}`} style={{ width: wide ? `${Math.max(1120, chartBuckets.length * 24)}px` : "100%" }}>
        <defs>
          <linearGradient id="activity-area-gradient" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2c9b70" stopOpacity=".24" />
            <stop offset="100%" stopColor="#2c9b70" stopOpacity=".015" />
          </linearGradient>
          <linearGradient id="activity-line-gradient" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#1b7653" />
            <stop offset="100%" stopColor="#48ae7e" />
          </linearGradient>
          <clipPath id="activity-plot-clip"><rect x={left} y={plotTop} width={right - left} height={plotHeight} rx="2" /></clipPath>
        </defs>
        {ticks.map((tick, index) => {
          const y = plotTop + index * plotHeight / Math.max(1, ticks.length - 1);
          return <g key={tick} className={`activity-y-tick${index === ticks.length - 1 ? " is-baseline" : ""}`}>
            <line x1={left} x2={right} y1={y} y2={y} />
            <text x={left - 10} y={y + 4} textAnchor="end">{tick}</text>
          </g>;
        })}
        <g clipPath="url(#activity-plot-clip)">
          {area && <path className="activity-area" d={area} fill="url(#activity-area-gradient)" />}
          {line && <path className="activity-line" d={line} fill="none" stroke="url(#activity-line-gradient)" />}
        </g>
        {chartTotal === 0 && <text className="activity-empty-label" x={(left + right) / 2} y={plotTop + plotHeight / 2} textAnchor="middle">Belum ada aduan pada rentang ini</text>}
        {points.map(({ bucket, x, y }, index) => {
          const tooltipX = Math.min(chartWidth - 184, Math.max(6, x - 87));
          const tooltipY = Math.max(8, y - 52);
          const showLabel = index % every === 0 || index === chartBuckets.length - 1;
          return <g key={bucket.key} className={`activity-point-group${chartPeak?.key === bucket.key && bucket.count > 0 ? " is-peak" : ""}`}>
            <line className="activity-point-guide" x1={x} x2={x} y1={y} y2={plotBottom} />
            <circle className="activity-hit-area" cx={x} cy={y} r="11" />
            <circle className="activity-point" cx={x} cy={y} r={chartPeak?.key === bucket.key && bucket.count > 0 ? 5 : 3.5} tabIndex={0} role="img" aria-label={`${bucket.title}: ${bucket.count} aduan`}>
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
      <div className="activity-data-scroll"><table><thead><tr><th>Waktu</th><th>Aduan per {chartGranularity}</th></tr></thead><tbody>{chartBuckets.map((bucket) => <tr key={bucket.key}><th scope="row">{bucket.title}</th><td>{bucket.count}</td></tr>)}</tbody></table></div>
    </details>
  </section>;
}
