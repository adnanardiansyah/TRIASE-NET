"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export interface DonutSlice {
  key: string;
  label: string;
  count: number;
  color: string;
  href?: string;
  hint?: string;
}

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function AnalyticsDonutChart({
  slices,
  total,
  centerCaption = "laporan",
  unitLabel = "laporan",
  emptyLabel = "Belum ada data untuk ditampilkan.",
}: {
  slices: DonutSlice[];
  total: number;
  centerCaption?: string;
  unitLabel?: string;
  emptyLabel?: string;
}) {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const safeTotal = Math.max(0, total);
  const nonZero = slices.filter((slice) => slice.count > 0);
  const gap = nonZero.length > 1 ? 3.5 : 0;

  let runningOffset = 0;
  const segments = nonZero.map((slice) => {
    const ratio = safeTotal > 0 ? slice.count / safeTotal : 0;
    const length = ratio * CIRCUMFERENCE;
    const segment = {
      ...slice,
      percent: safeTotal > 0 ? Math.round(ratio * 100) : 0,
      dash: `${Math.max(1.5, length - gap)} ${CIRCUMFERENCE}`,
      offset: -runningOffset,
    };
    runningOffset += length;
    return segment;
  });

  const activeSlice = activeKey ? slices.find((slice) => slice.key === activeKey) ?? null : null;
  const activePercent = activeSlice && safeTotal > 0 ? Math.round((activeSlice.count / safeTotal) * 100) : 0;

  if (slices.length === 0) {
    return <p className="analytics-empty-inline">{emptyLabel}</p>;
  }

  return (
    <div className="analytics-donut-wrap">
      <div
        className="analytics-donut-stage"
        onMouseLeave={() => setActiveKey(null)}
      >
        <svg
          className="analytics-donut-svg"
          viewBox="0 0 148 148"
          role="img"
          aria-label={slices.map((item) => `${item.label}: ${item.count} ${unitLabel}`).join(", ")}
        >
          <circle cx="74" cy="74" r={RADIUS} className="analytics-donut-track" />
          {segments.map((segment) => {
            const isActive = activeKey === segment.key;
            const isDimmed = activeKey !== null && !isActive;
            return (
              <circle
                key={segment.key}
                cx="74"
                cy="74"
                r={RADIUS}
                className={`analytics-donut-segment${isActive ? " is-active" : ""}${isDimmed ? " is-dimmed" : ""}`}
                stroke={segment.color}
                strokeDasharray={segment.dash}
                strokeDashoffset={segment.offset}
                tabIndex={0}
                role="graphics-symbol"
                aria-label={`${segment.label}: ${segment.count} ${unitLabel} (${segment.percent}%)`}
                onMouseEnter={() => setActiveKey(segment.key)}
                onFocus={() => setActiveKey(segment.key)}
                onBlur={() => setActiveKey((current) => (current === segment.key ? null : current))}
              />
            );
          })}
          <text x="74" y="69" className="analytics-donut-value">
            {activeSlice ? activeSlice.count.toLocaleString("id-ID") : safeTotal.toLocaleString("id-ID")}
          </text>
          <text x="74" y="88" className="analytics-donut-caption">
            {activeSlice ? `${activePercent}%` : centerCaption}
          </text>
        </svg>

        {activeSlice ? (
          <div className="analytics-chart-tooltip is-donut" role="status" aria-live="polite">
            <div className="analytics-tooltip-head">
              <span className="analytics-tooltip-dot" style={{ background: activeSlice.color }} />
              <strong>{activeSlice.label}</strong>
            </div>
            <div className="analytics-tooltip-body">
              <span>{activeSlice.count.toLocaleString("id-ID")} {unitLabel}</span>
              <span className="analytics-tooltip-pct">{activePercent}%</span>
            </div>
            {activeSlice.hint ? <p className="analytics-tooltip-hint">{activeSlice.hint}</p> : null}
          </div>
        ) : null}
      </div>

      <ul className="analytics-donut-legend" onMouseLeave={() => setActiveKey(null)}>
        {slices.map((slice) => {
          const slicePercent = safeTotal > 0 ? Math.round((slice.count / safeTotal) * 100) : 0;
          const isActive = activeKey === slice.key;
          const content = (
            <>
              <span className="analytics-legend-label">
                <span className="analytics-legend-dot" style={{ background: slice.color }} />
                <span className="analytics-legend-text">{slice.label}</span>
              </span>
              <span className="analytics-legend-values">
                <span className="analytics-legend-pct">{slicePercent}%</span>
                <strong>{slice.count.toLocaleString("id-ID")}</strong>
                {slice.href ? <ArrowUpRight size={14} aria-hidden="true" className="analytics-legend-arrow" /> : null}
              </span>
            </>
          );

          return (
            <li
              key={slice.key}
              className={isActive ? "is-active" : undefined}
              onMouseEnter={() => setActiveKey(slice.key)}
            >
              {slice.href ? (
                <Link
                  href={slice.href}
                  onFocus={() => setActiveKey(slice.key)}
                  onBlur={() => setActiveKey((current) => (current === slice.key ? null : current))}
                >
                  {content}
                </Link>
              ) : (
                <div className="analytics-legend-static">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
