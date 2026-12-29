import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";

interface Series {
  name: string;
  values: number[];
}

/** A vertical marker showing the distance between two series at one x. The label sits above it. */
interface Gap {
  x: number;
  from: string;
  to: string;
  label: string;
}

/** A short text placed next to a point, right-aligned to it. */
interface Note {
  x: number;
  y: number;
  text: string;
}

interface LineChartProps {
  title: string;
  subtitle?: string;
  /** Name of the x axis, also the first column of the table view. */
  xLabel: string;
  /** Counter word put after an x value in the tooltip, e.g. "행" or "rows". */
  xUnit: string;
  /** Unit of every y value, e.g. "ms". */
  unit: string;
  x: number[];
  xTicks: number[];
  yTicks: number[];
  series: Series[];
  gaps?: Gap[];
  note?: Note;
  /** Language of the chart's own words and of its number format. Defaults to Korean. */
  lang?: Lang;
}

type Lang = "ko" | "en";

interface Wording {
  count: (value: number) => string;
  /** An x value with its counter word, e.g. "10만행" or "100K rows". */
  countWithUnit: (count: string, xUnit: string) => string;
  tooltipHeading: (xLabel: string, countWithUnit: string) => string;
  keyboardHint: string;
  showTable: string;
}

const WORDING: Record<Lang, Wording> = {
  ko: {
    count: (value) => {
      if (value >= 10000) return `${value / 10000}만`;
      if (value >= 1000) return `${value / 1000}천`;
      return String(value);
    },
    countWithUnit: (count, xUnit) => `${count}${xUnit}`,
    tooltipHeading: (xLabel, countWithUnit) => `${xLabel} ${countWithUnit}`,
    keyboardHint: "좌우 화살표 키로 값을 읽을 수 있습니다.",
    showTable: "표로 보기",
  },
  en: {
    count: (value) => (value >= 1000 ? `${value / 1000}K` : String(value)),
    countWithUnit: (count, xUnit) => `${count} ${xUnit}`,
    tooltipHeading: (_xLabel, countWithUnit) => countWithUnit,
    keyboardHint: "Use the left and right arrow keys to read values.",
    showTable: "Show as table",
  },
};

// Categorical colors in a fixed order. A series keeps its slot, so do not reorder.
const SERIES_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600"];
const INK = "#191919";
const INK_SECONDARY = "#666666";
const GRID = "#e7e7e7";
const AXIS = "#c2c2c2";
const SURFACE = "#ffffff";

const MARGIN = { top: 14, right: 18, bottom: 46, left: 58 };
const DEFAULT_WIDTH = 640;

const formatValue = (value: number): string => {
  if (value < 10) return value.toFixed(2);
  if (value < 100) return value.toFixed(1);
  return value.toFixed(0);
};

const LineChart = ({
  title,
  subtitle,
  xLabel,
  xUnit,
  unit,
  x,
  xTicks,
  yTicks,
  series,
  gaps = [],
  note,
  lang = "ko",
}: LineChartProps) => {
  const wording = WORDING[lang];
  const formatCount = wording.count;
  const withUnit = (value: number) => wording.countWithUnit(formatCount(value), xUnit);
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [active, setActive] = useState<number | null>(null);

  // Draw at the real pixel width once mounted, so text keeps its size on narrow screens.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(280, Math.round(entry.contentRect.width)));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const height = Math.min(360, Math.max(240, Math.round(width * 0.56)));
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = height - MARGIN.top - MARGIN.bottom;
  const xMax = Math.max(...xTicks);
  const yMax = Math.max(...yTicks);

  const px = (value: number) => MARGIN.left + (value / xMax) * plotWidth;
  const py = (value: number) => MARGIN.top + plotHeight - (value / yMax) * plotHeight;

  const valueAt = (name: string, at: number): number | null => {
    const index = x.indexOf(at);
    const found = series.find((s) => s.name === name);
    return index >= 0 && found ? found.values[index] : null;
  };

  const nearestIndex = (clientX: number): number => {
    const left = containerRef.current?.getBoundingClientRect().left ?? 0;
    const pointer = clientX - left;
    let best = 0;
    x.forEach((value, index) => {
      if (Math.abs(px(value) - pointer) < Math.abs(px(x[best]) - pointer)) best = index;
    });
    return best;
  };

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    setActive(nearestIndex(event.clientX));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowLeft" ? -1 : 1;
    const from = active ?? x.length - 1;
    setActive(Math.min(x.length - 1, Math.max(0, from + step)));
  };

  const last = x.length - 1;
  const tooltipOnLeft = active !== null && px(x[active]) > width / 2;

  return (
    <figure className="not-prose my-8 rounded-lg border border-black/10 bg-white p-4 sm:p-5">
      <figcaption className="mb-3">
        <p className="text-[15px] font-semibold text-[#191919]">{title}</p>
        {subtitle && <p className="mt-1 text-[13px] text-[#666666]">{subtitle}</p>}
      </figcaption>

      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
        {series.map((s, index) => (
          <li key={s.name} className="flex items-center gap-1.5 text-[13px] text-[#666666]">
            <svg width="16" height="8" aria-hidden="true">
              <line
                x1="1"
                y1="4"
                x2="15"
                y2="4"
                stroke={SERIES_COLORS[index]}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            {s.name}
          </li>
        ))}
      </ul>

      <div
        ref={containerRef}
        className="relative outline-none focus-visible:ring-2 focus-visible:ring-[#257de0]/40"
        tabIndex={0}
        role="group"
        aria-label={`${title}. ${wording.keyboardHint}`}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((current) => current ?? last)}
        onBlur={() => setActive(null)}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="img"
          aria-label={title}
          style={{ display: "block", fontFamily: "inherit" }}
        >
          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={py(tick)}
                y2={py(tick)}
                stroke={tick === 0 ? AXIS : GRID}
                strokeWidth="1"
              />
              <text
                x={MARGIN.left - 8}
                y={py(tick)}
                dy="0.32em"
                textAnchor="end"
                fontSize="12"
                fill={INK_SECONDARY}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {tick === yMax ? `${tick} ${unit}` : tick}
              </text>
            </g>
          ))}

          {xTicks.map((tick) => (
            <text
              key={tick}
              x={px(tick)}
              y={height - MARGIN.bottom + 18}
              textAnchor="middle"
              fontSize="12"
              fill={INK_SECONDARY}
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {formatCount(tick)}
            </text>
          ))}
          <text
            x={MARGIN.left + plotWidth / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize="12"
            fill={INK_SECONDARY}
          >
            {xLabel}
          </text>

          {series.map((s, index) => (
            <path
              key={s.name}
              d={s.values
                .map((value, i) => `${i === 0 ? "M" : "L"}${px(x[i]).toFixed(1)},${py(value).toFixed(1)}`)
                .join(" ")}
              fill="none"
              stroke={SERIES_COLORS[index]}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {gaps.map((gap) => {
            const a = valueAt(gap.from, gap.x);
            const b = valueAt(gap.to, gap.x);
            if (a === null || b === null) return null;
            const top = py(Math.max(a, b)) + 5;
            const bottom = py(Math.min(a, b)) - 5;
            return (
              <g key={`${gap.x}-${gap.label}`}>
                <line
                  x1={px(gap.x)}
                  x2={px(gap.x)}
                  y1={top}
                  y2={bottom}
                  stroke={INK_SECONDARY}
                  strokeWidth="1.5"
                />
                <line x1={px(gap.x) - 4} x2={px(gap.x) + 4} y1={top} y2={top} stroke={INK_SECONDARY} strokeWidth="1.5" />
                <line x1={px(gap.x) - 4} x2={px(gap.x) + 4} y1={bottom} y2={bottom} stroke={INK_SECONDARY} strokeWidth="1.5" />
                <text
                  x={px(gap.x) + 4}
                  y={top - 17}
                  dy="0.32em"
                  textAnchor="end"
                  fontSize="12"
                  fontWeight="600"
                  fill={INK}
                  stroke={SURFACE}
                  strokeWidth="4"
                  paintOrder="stroke"
                >
                  {gap.label}
                </text>
              </g>
            );
          })}

          {note && (
            <text
              x={px(note.x) - 10}
              y={py(note.y)}
              dy="0.32em"
              textAnchor="end"
              fontSize="12"
              fill={INK}
              stroke={SURFACE}
              strokeWidth="4"
              paintOrder="stroke"
            >
              {note.text}
            </text>
          )}

          {series.map((s, index) => (
            <circle
              key={s.name}
              cx={px(x[last])}
              cy={py(s.values[last])}
              r="4"
              fill={SERIES_COLORS[index]}
              stroke={SURFACE}
              strokeWidth="2"
            />
          ))}

          {active !== null && (
            <g pointerEvents="none">
              <line
                x1={px(x[active])}
                x2={px(x[active])}
                y1={MARGIN.top}
                y2={MARGIN.top + plotHeight}
                stroke={AXIS}
                strokeWidth="1"
              />
              {series.map((s, index) => (
                <circle
                  key={s.name}
                  cx={px(x[active])}
                  cy={py(s.values[active])}
                  r="4"
                  fill={SERIES_COLORS[index]}
                  stroke={SURFACE}
                  strokeWidth="2"
                />
              ))}
            </g>
          )}

          <rect
            x={MARGIN.left}
            y={MARGIN.top}
            width={plotWidth}
            height={plotHeight}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerDown={onPointerMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>

        {active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 rounded-md border border-black/10 bg-white px-3 py-2 text-[12px] shadow-sm"
            style={{
              left: px(x[active]),
              transform: tooltipOnLeft ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
            }}
          >
            <p className="mb-1 whitespace-nowrap font-semibold text-[#191919]">
              {wording.tooltipHeading(xLabel, withUnit(x[active]))}
            </p>
            {series.map((s, index) => (
              <p key={s.name} className="flex items-center gap-1.5 whitespace-nowrap text-[#666666]">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: SERIES_COLORS[index] }}
                />
                {s.name}
                <span className="ml-auto pl-3 font-semibold tabular-nums text-[#191919]">
                  {formatValue(s.values[active])} {unit}
                </span>
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="mt-2 text-[13px] text-[#666666]">
        <summary className="cursor-pointer select-none">{wording.showTable}</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-right tabular-nums">
            <thead>
              <tr className="border-b border-[#c2c2c2] text-[#191919]">
                <th className="py-1 pr-3 text-left font-semibold">{xLabel}</th>
                {series.map((s) => (
                  <th key={s.name} className="py-1 pl-3 font-semibold">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {x.map((value, i) => (
                <tr key={value} className="border-b border-[#e7e7e7]">
                  <td className="py-1 pr-3 text-left">{withUnit(value)}</td>
                  {series.map((s) => (
                    <td key={s.name} className="py-1 pl-3">
                      {formatValue(s.values[i])} {unit}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
};

export default LineChart;
