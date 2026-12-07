"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export interface HorizontalBarItem {
  key: string;
  label: string;
  count: number;
  percent: number;
  color: string;
  badge?: string;
  href?: string;
  hint?: string;
}

export function HorizontalBarChart({
  items,
  unitLabel = "laporan",
  emptyLabel = "Belum ada data untuk ditampilkan.",
  showRank = false,
  maxItems,
}: {
  items: HorizontalBarItem[];
  unitLabel?: string;
  emptyLabel?: string;
  showRank?: boolean;
  maxItems?: number;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const visible = maxItems ? items.slice(0, maxItems) : items;
  const maxCount = Math.max(1, ...visible.map((item) => item.count));

  if (visible.length === 0) {
    return <p className="analytics-empty-inline">{emptyLabel}</p>;
  }

  return (
    <div className="analytics-hbar-list-wrap" onMouseLeave={() => setHoveredKey(null)}>
      <div className="analytics-hbar-gridlines" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <ol className="analytics-hbar-list">
        {visible.map((item, index) => {
          const isHovered = hoveredKey === item.key;
          const widthPct = item.count > 0 ? Math.max(4, Math.round((item.count / maxCount) * 100)) : 0;
          const inner = (
            <>
              <div className="analytics-hbar-row-top">
                <span className="analytics-hbar-label-group">
                  {showRank ? <span className="analytics-hbar-rank">{String(index + 1).padStart(2, "0")}</span> : null}
                  <span className="analytics-hbar-label">{item.label}</span>
                  {item.badge ? <span className="analytics-hbar-badge">{item.badge}</span> : null}
                </span>
                <span className="analytics-hbar-metric">
                  <strong>{item.count.toLocaleString("id-ID")}</strong>
                  <span> · {Math.round(item.percent)}%</span>
                  {item.href ? <ArrowUpRight size={13} aria-hidden="true" className="analytics-hbar-arrow" /> : null}
                </span>
              </div>
              <div className="analytics-hbar-track" role="img" aria-label={`${item.label}: ${item.count} ${unitLabel} (${Math.round(item.percent)}%)`}>
                <div
                  className="analytics-hbar-fill"
                  style={{
                    width: `${widthPct}%`,
                    background: `linear-gradient(90deg, color-mix(in srgb, ${item.color} 78%, #ffffff), ${item.color})`,
                  }}
                />
              </div>
              {isHovered ? (
                <div className="analytics-chart-tooltip is-hbar" role="status" aria-live="polite">
                  <div className="analytics-tooltip-head">
                    <span className="analytics-tooltip-dot" style={{ background: item.color }} />
                    <strong>{item.label}</strong>
                  </div>
                  <div className="analytics-tooltip-body">
                    <span>{item.count.toLocaleString("id-ID")} {unitLabel}</span>
                    <span className="analytics-tooltip-pct">{Math.round(item.percent)}%</span>
                  </div>
                  {item.hint ? <p className="analytics-tooltip-hint">{item.hint}</p> : null}
                </div>
              ) : null}
            </>
          );

          return (
            <li
              key={item.key}
              className={`analytics-hbar-item${isHovered ? " is-active" : ""}`}
              onMouseEnter={() => setHoveredKey(item.key)}
            >
              {item.href ? (
                <Link
                  href={item.href}
                  onFocus={() => setHoveredKey(item.key)}
                  onBlur={() => setHoveredKey((current) => (current === item.key ? null : current))}
                >
                  {inner}
                </Link>
              ) : (
                <div
                  tabIndex={0}
                  onFocus={() => setHoveredKey(item.key)}
                  onBlur={() => setHoveredKey((current) => (current === item.key ? null : current))}
                >
                  {inner}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export interface VerticalBarGroup {
  key: string;
  label: string;
  shortLabel?: string;
  primary: number;
  secondary?: number;
  primaryColor?: string;
  secondaryColor?: string;
  deltaPercent?: number | null;
  href?: string;
}

function niceAxis(maxValue: number) {
  const safeMax = Math.max(1, maxValue);
  const rawStep = safeMax / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const residual = rawStep / magnitude;
  const step = (residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 5 ? 5 : 10) * magnitude;
  const top = Math.max(step * 4, Math.ceil(safeMax / step) * step);
  const ticks = Array.from({ length: 5 }, (_, index) => Math.round(top - index * (top / 4)));
  return { top, ticks };
}

export function VerticalComparisonBarChart({
  groups,
  primaryLabel,
  secondaryLabel,
  unitLabel = "laporan",
  emptyLabel = "Belum ada data perbandingan.",
}: {
  groups: VerticalBarGroup[];
  primaryLabel: string;
  secondaryLabel?: string;
  unitLabel?: string;
  emptyLabel?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(520);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setMeasuredWidth(el.clientWidth);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (groups.length === 0) {
    return <p className="analytics-empty-inline">{emptyLabel}</p>;
  }

  const hasSecondary = Boolean(secondaryLabel) && groups.some((group) => group.secondary !== undefined);
  const maxVal = Math.max(1, ...groups.flatMap((group) => [group.primary, group.secondary ?? 0]));
  const { top, ticks } = niceAxis(maxVal);

  const svgWidth = Math.max(300, measuredWidth);
  const svgHeight = 248;
  const left = 38;
  const right = svgWidth - 14;
  const plotTop = 18;
  const plotBottom = 204;
  const plotHeight = plotBottom - plotTop;
  const plotWidth = right - left;
  const slotWidth = plotWidth / groups.length;
  const singleBarWidth = Math.min(34, Math.max(16, slotWidth * (hasSecondary ? 0.28 : 0.44)));
  const pairGap = hasSecondary ? Math.max(4, Math.min(8, slotWidth * 0.08)) : 0;

  const activeGroup = activeIndex !== null ? groups[activeIndex] ?? null : null;
  const activeCenterX = activeIndex !== null ? left + (activeIndex + 0.5) * slotWidth : 0;
  const activeLeftPct = svgWidth > 0 ? Math.min(82, Math.max(18, (activeCenterX / svgWidth) * 100)) : 50;

  return (
    <div className="analytics-vbar-root">
      <div className="analytics-vbar-legend">
        <span>
          <i style={{ background: "#059669" }} aria-hidden="true" />
          {primaryLabel}
        </span>
        {hasSecondary && secondaryLabel ? (
          <span>
            <i style={{ background: "#b7ccc0" }} aria-hidden="true" />
            {secondaryLabel}
          </span>
        ) : null}
      </div>

      <div
        ref={containerRef}
        className="analytics-vbar-stage"
        onMouseLeave={() => setActiveIndex(null)}
      >
        <svg
          className="analytics-vbar-svg"
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          width={svgWidth}
          height={svgHeight}
          role="group"
          aria-label={`Grafik batang ${primaryLabel}${secondaryLabel ? ` dan ${secondaryLabel}` : ""}`}
        >
          <defs>
            <linearGradient id={`vbar-primary-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            <linearGradient id={`vbar-secondary-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#cde0d5" />
              <stop offset="100%" stopColor="#aec7b9" />
            </linearGradient>
          </defs>

          {ticks.map((tick, index) => {
            const y = plotTop + (index * plotHeight) / Math.max(1, ticks.length - 1);
            return (
              <g key={`${tick}-${index}`} className={`analytics-chart-tick${index === ticks.length - 1 ? " is-baseline" : ""}`}>
                <line x1={left} x2={right} y1={y} y2={y} />
                <text x={left - 8} y={y + 4} textAnchor="end">
                  {tick}
                </text>
              </g>
            );
          })}

          {groups.map((group, index) => {
            const centerX = left + (index + 0.5) * slotWidth;
            const primaryHeight = Math.max(group.primary > 0 ? 4 : 0, (group.primary / top) * plotHeight);
            const primaryY = plotBottom - primaryHeight;
            const primaryX = hasSecondary ? centerX - singleBarWidth - pairGap / 2 : centerX - singleBarWidth / 2;
            const secondaryVal = group.secondary ?? 0;
            const secondaryHeight = Math.max(secondaryVal > 0 ? 4 : 0, (secondaryVal / top) * plotHeight);
            const secondaryY = plotBottom - secondaryHeight;
            const secondaryX = centerX + pairGap / 2;
            const isActive = activeIndex === index;
            const labelText = svgWidth < 460 && group.shortLabel ? group.shortLabel : group.label;

            return (
              <g
                key={group.key}
                className={`analytics-vbar-group${isActive ? " is-active" : ""}`}
                tabIndex={0}
                role="graphics-symbol"
                aria-label={`${group.label}: ${primaryLabel} ${group.primary}${hasSecondary ? `, ${secondaryLabel} ${secondaryVal}` : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                onBlur={() => setActiveIndex((current) => (current === index ? null : current))}
              >
                <rect
                  x={left + index * slotWidth}
                  y={plotTop}
                  width={slotWidth}
                  height={plotHeight}
                  fill={isActive ? "rgba(16, 185, 129, 0.06)" : "transparent"}
                  rx="8"
                />
                {hasSecondary ? (
                  <rect
                    x={secondaryX}
                    y={secondaryY}
                    width={singleBarWidth}
                    height={secondaryHeight}
                    rx="5"
                    fill={group.secondaryColor ?? `url(#vbar-secondary-${uid})`}
                    opacity={activeIndex !== null && !isActive ? 0.55 : 1}
                  />
                ) : null}
                <rect
                  x={primaryX}
                  y={primaryY}
                  width={singleBarWidth}
                  height={primaryHeight}
                  rx="5"
                  fill={group.primaryColor ?? `url(#vbar-primary-${uid})`}
                  opacity={activeIndex !== null && !isActive ? 0.55 : 1}
                />
                <text x={centerX} y={plotBottom + 22} textAnchor="middle" className="analytics-chart-x-label">
                  {labelText}
                </text>
              </g>
            );
          })}
        </svg>

        {activeGroup ? (
          <div
            className="analytics-chart-tooltip is-floating"
            style={{ left: `${activeLeftPct}%` }}
            role="status"
            aria-live="polite"
          >
            <div className="analytics-tooltip-head">
              <strong>{activeGroup.label}</strong>
            </div>
            <div className="analytics-tooltip-rows">
              <div>
                <span>
                  <i style={{ background: activeGroup.primaryColor ?? "#059669" }} />
                  {primaryLabel}
                </span>
                <strong>{activeGroup.primary.toLocaleString("id-ID")} {unitLabel}</strong>
              </div>
              {hasSecondary && secondaryLabel ? (
                <div>
                  <span>
                    <i style={{ background: activeGroup.secondaryColor ?? "#aec7b9" }} />
                    {secondaryLabel}
                  </span>
                  <strong>{(activeGroup.secondary ?? 0).toLocaleString("id-ID")} {unitLabel}</strong>
                </div>
              ) : null}
            </div>
            {activeGroup.deltaPercent !== undefined && activeGroup.deltaPercent !== null ? (
              <p className="analytics-tooltip-hint">
                Perubahan: {activeGroup.deltaPercent > 0 ? `+${activeGroup.deltaPercent}%` : `${activeGroup.deltaPercent}%`}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
