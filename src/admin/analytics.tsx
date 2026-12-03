"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { cn } from "@/lib/cn";
import { errorMessage, supabase } from "./supabase";
import { Card, ErrorNote, LoadingBlock, PageHeader, Spinner } from "./ui";

// ── Data ───────────────────────────────────────────────────────────────────

export type Totals = {
  views: number;
  visitors: number;
  whatsapp: number;
  call: number;
  airbnb: number;
  email: number;
  directions: number;
  instagram: number;
  enquiries: number;
};
type DayRow = { day: string; views: number; visitors: number; taps: number };
type NameCount = { name: string; visitors: number };
export type Summary = {
  current: Totals;
  previous: Totals;
  daily: DayRow[];
  pages: Array<{ path: string; views: number; visitors: number }>;
  stays: Array<{ slug: string; views: number; visitors: number; taps: number; airbnb: number }>;
  referrers: NameCount[];
  campaigns: Array<{ source: string; campaign: string; visitors: number }>;
  devices: NameCount[];
  browsers: NameCount[];
  countries: NameCount[];
};
type StayLite = { id: string; slug: string; name: string; old_slugs: string[]; published: boolean };

/** Today's date in India, as 2026-12-03. */
function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** The numbers for the last `days` days, today included. Read straight from Supabase. */
export async function fetchSummary(days: number): Promise<Summary> {
  const to = todayInIndia();
  const { data, error } = await supabase().rpc("nn_analytics_summary", { p_from: addDays(to, -(days - 1)), p_to: to });
  if (error) throw error;
  return data as Summary;
}

const counts = new Intl.NumberFormat("en-IN");
export const formatCount = (value: number) => counts.format(value);
const compactCounts = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

const shortDay = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

// ── Figures ────────────────────────────────────────────────────────────────

/** How a number changed against the period before, with an arrow so colour isn't the only signal. */
export function Delta({ current, previous, period }: { current: number; previous: number; period: string }) {
  let tone: "up" | "down" | "same" = "same";
  let text = `Same as ${period}`;
  if (previous === 0 && current > 0) {
    tone = "up";
    text = `Up from none ${period}`;
  } else if (previous > 0) {
    const change = Math.round(((current - previous) / previous) * 100);
    if (change > 0) {
      tone = "up";
      text = `${change}% more than ${period}`;
    } else if (change < 0) {
      tone = "down";
      text = `${Math.abs(change)}% fewer than ${period}`;
    } else if (current !== previous) {
      text = `About the same as ${period}`;
    }
  }
  const Icon = tone === "up" ? ArrowUp : tone === "down" ? ArrowDown : Minus;
  return (
    <p
      className={cn(
        "mt-2 flex items-start gap-1 text-[0.8125rem] leading-snug",
        tone === "up" ? "text-[#006c10]" : tone === "down" ? "text-[#a0281b]" : "text-muted",
      )}
    >
      <Icon className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      {text}
    </p>
  );
}

export function StatTile({
  label,
  value,
  hint,
  delta,
  href,
}: {
  label: string;
  value: number;
  hint?: string;
  delta?: React.ReactNode;
  href?: string;
}) {
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-[1.875rem] font-semibold leading-tight tracking-tight">{formatCount(value)}</p>
      {hint ? <p className="mt-0.5 text-[0.8125rem] text-muted">{hint}</p> : null}
      {delta}
    </>
  );
  const box = "block rounded-2xl border border-ink/[0.08] bg-white p-5";
  return href ? (
    <Link href={href} className={cn(box, "transition-colors hover:border-ink/20")}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

// ── The visitors chart ─────────────────────────────────────────────────────

/** One hue for every mark on this page. Checked: inside the lightness band, enough chroma, 3:1 on white. */
const SERIES = "#6a4ce2";
const GRID = "#ecebef";
const PLOT_HEIGHT = 220;
const MARGIN = { top: 12, right: 44, bottom: 30, left: 40 };

type Point = { key: string; label: string; long: string; visitors: number; views: number; taps: number };

function toPoints(daily: DayRow[], weekly: boolean): Point[] {
  if (!weekly) {
    return daily.map((row) => ({
      key: row.day,
      label: shortDay.format(asDate(row.day)),
      long: longDay.format(asDate(row.day)),
      visitors: row.visitors,
      views: row.views,
      taps: row.taps,
    }));
  }
  // Long ranges are summed by week (Monday to Sunday) so the line isn't a blur of 365 points.
  const first = daily[0]?.day ?? "";
  const weeks = new Map<string, Point>();
  for (const row of daily) {
    const monday = addDays(row.day, -((asDate(row.day).getUTCDay() + 6) % 7));
    const start = monday < first ? first : monday;
    const week = weeks.get(monday) ?? {
      key: monday,
      label: shortDay.format(asDate(start)),
      long: `Week from ${longDay.format(asDate(start))}`,
      visitors: 0,
      views: 0,
      taps: 0,
    };
    week.visitors += row.visitors;
    week.views += row.views;
    week.taps += row.taps;
    weeks.set(monday, week);
  }
  return [...weeks.values()];
}

/** Round, whole-number steps for the value axis, like 0 / 5 / 10 / 15. */
function valueTicks(max: number) {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const step = Math.max(1, (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power);
  const ticks: number[] = [];
  for (let tick = 0; tick < max + step; tick += step) ticks.push(tick);
  return ticks;
}

/** Evenly spread positions for the date labels. */
function dateTicks(count: number, room: number) {
  if (count <= room) return Array.from({ length: count }, (_, index) => index);
  return Array.from({ length: room }, (_, index) => Math.round((index * (count - 1)) / (room - 1)));
}

function TrendChart({ points, unit }: { points: Point[]; unit: "day" | "week" }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const node = wrapper.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const height = MARGIN.top + PLOT_HEIGHT + MARGIN.bottom;
  const max = Math.max(0, ...points.map((point) => point.visitors));
  const ticks = valueTicks(max);
  const top = ticks[ticks.length - 1];
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const baseline = MARGIN.top + PLOT_HEIGHT;
  const x = (index: number) =>
    MARGIN.left + (points.length <= 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
  const y = (value: number) => baseline - (value / top) * PLOT_HEIGHT;
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(point.visitors).toFixed(1)}`).join("");
  const area = points.length > 1 ? `${line}L${x(points.length - 1).toFixed(1)},${baseline}L${x(0).toFixed(1)},${baseline}Z` : "";
  const last = points.length - 1;
  const shown = active !== null ? points[active] : null;
  const tickFormat = (value: number) => (top >= 10_000 ? compactCounts.format(value) : formatCount(value));

  function indexAt(clientX: number) {
    const rect = wrapper.current?.getBoundingClientRect();
    if (!rect || points.length <= 1) return 0;
    const step = plotWidth / (points.length - 1);
    return Math.min(last, Math.max(0, Math.round((clientX - rect.left - MARGIN.left) / step)));
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(event.key in moves)) return;
    event.preventDefault();
    setActive((current) => Math.min(last, Math.max(0, (current ?? last) + moves[event.key])));
  }

  const describe = (point: Point) =>
    `${point.long}: ${formatCount(point.visitors)} visitors, ${formatCount(point.views)} page views, ${formatCount(point.taps)} booking taps`;

  return (
    <div
      ref={wrapper}
      className="relative rounded-lg outline-offset-4"
      style={{ height }}
      tabIndex={0}
      role="group"
      aria-roledescription="chart"
      aria-label={`Visitors per ${unit}. Use the left and right arrow keys to read each ${unit}.`}
      onKeyDown={onKeyDown}
      onFocus={() => setActive((current) => current ?? last)}
      onBlur={() => setActive(null)}
    >
      {width > 0 ? (
        <svg width={width} height={height} className="block overflow-visible" aria-hidden="true">
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={GRID}
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text x={MARGIN.left - 10} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">
                {tickFormat(tick)}
              </text>
            </g>
          ))}
          {dateTicks(points.length, width < 560 ? 3 : 6).map((index) => (
            <text
              key={points[index].key}
              x={x(index)}
              y={baseline + 20}
              textAnchor={points.length > 1 && index === 0 ? "start" : points.length > 1 && index === last ? "end" : "middle"}
              className="fill-muted text-[11px] tabular-nums"
            >
              {points[index].label}
            </text>
          ))}
          {area ? <path d={area} fill={SERIES} fillOpacity={0.1} /> : null}
          <path d={line} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {last >= 0 ? (
            <>
              <circle cx={x(last)} cy={y(points[last].visitors)} r={4} fill={SERIES} stroke="#fff" strokeWidth={2} />
              <text x={x(last) + 10} y={y(points[last].visitors)} dy="0.32em" className="fill-ink text-[12px] font-medium tabular-nums">
                {formatCount(points[last].visitors)}
              </text>
            </>
          ) : null}
          {active !== null && shown ? (
            <>
              <line
                x1={x(active)}
                x2={x(active)}
                y1={MARGIN.top}
                y2={baseline}
                stroke="#242529"
                strokeOpacity={0.25}
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <circle cx={x(active)} cy={y(shown.visitors)} r={4.5} fill={SERIES} stroke="#fff" strokeWidth={2} />
            </>
          ) : null}
          {max === 0 ? (
            <text x={MARGIN.left + plotWidth / 2} y={MARGIN.top + PLOT_HEIGHT / 2} textAnchor="middle" className="fill-muted text-[13px]">
              No visits in these days yet
            </text>
          ) : null}
          <rect
            x={MARGIN.left - 8}
            y={0}
            width={plotWidth + 16}
            height={baseline}
            fill="transparent"
            style={{ touchAction: "pan-y" }}
            onPointerMove={(event) => setActive(indexAt(event.clientX))}
            onPointerDown={(event) => setActive(indexAt(event.clientX))}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      ) : null}

      {active !== null && shown ? (
        <div
          className="pointer-events-none absolute top-1 z-10 w-max rounded-lg border border-ink/10 bg-white px-3 py-2 shadow-[0_6px_20px_rgba(36,37,41,0.08)]"
          style={x(active) > width / 2 ? { right: width - x(active) + 14 } : { left: x(active) + 14 }}
        >
          <p className="text-xs text-muted">{shown.long}</p>
          <p className="mt-1 flex items-center gap-2">
            <span className="h-0.5 w-3 rounded-full" style={{ background: SERIES }} aria-hidden="true" />
            <span className="font-semibold">{formatCount(shown.visitors)}</span>
            <span className="text-sm text-muted">visitors</span>
          </p>
          <p className="pl-5 text-sm">
            <span className="font-medium">{formatCount(shown.views)}</span> <span className="text-muted">page views</span>
          </p>
          <p className="pl-5 text-sm">
            <span className="font-medium">{formatCount(shown.taps)}</span> <span className="text-muted">booking taps</span>
          </p>
        </div>
      ) : null}
      <p className="sr-only" aria-live="polite">
        {shown ? describe(shown) : ""}
      </p>
    </div>
  );
}

// ── Lists ──────────────────────────────────────────────────────────────────

type ListRow = { key: string; label: React.ReactNode; value: number };

/** A name, a bar and a number on each row, largest first. Bars are measured against the top row. */
function MeterList({ rows, total, empty }: { rows: ListRow[]; total?: number; empty: React.ReactNode }) {
  if (rows.length === 0 || rows.every((row) => row.value === 0)) {
    return <p className="text-sm text-muted">{empty}</p>;
  }
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="space-y-3.5">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-4 text-[0.9375rem]">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="shrink-0 tabular-nums">
              {formatCount(row.value)}
              {total ? <span className="ml-2 text-sm text-muted">{Math.round((row.value / total) * 100)}%</span> : null}
            </span>
          </div>
          <div className="mt-1.5 h-1.5" aria-hidden="true">
            {row.value > 0 ? (
              <div className="h-full rounded-r-[3px]" style={{ width: `max(${(row.value / max) * 100}%, 3px)`, background: SERIES }} />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

const sources: Array<[RegExp, string]> = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)yahoo\./, "Yahoo"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)facebook\.com$|^fb\.me$/, "Facebook"],
  [/(^|\.)whatsapp\.com$|^wa\.me$/, "WhatsApp"],
  [/^t\.co$|(^|\.)twitter\.com$|(^|\.)x\.com$/, "X"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/(^|\.)youtube\.com$/, "YouTube"],
  [/(^|\.)airbnb\./, "Airbnb"],
];

function sourceName(host: string) {
  if (!host) return "Typed in, or the app didn't say";
  return sources.find(([pattern]) => pattern.test(host))?.[1] ?? host.replace(/^(www|m|l|lm)\./, "");
}

/** Adds up rows that end up with the same name, like google.com and google.co.in. */
function merge(rows: Array<{ label: string; value: number }>): ListRow[] {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.label, (totals.get(row.label) ?? 0) + row.value);
  return [...totals]
    .map(([label, value]) => ({ key: label, label, value }))
    .sort((a, b) => b.value - a.value || String(a.label).localeCompare(String(b.label)));
}

const regionNames = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
function countryName(code: string) {
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

const deviceNames: Record<string, string> = { mobile: "Phone", desktop: "Computer", tablet: "Tablet" };

// ── The page ───────────────────────────────────────────────────────────────

const ranges = [
  { days: 7, label: "7 days", before: "the 7 days before" },
  { days: 30, label: "30 days", before: "the 30 days before" },
  { days: 90, label: "90 days", before: "the 90 days before" },
  { days: 365, label: "12 months", before: "the 12 months before" },
];

export function Analytics() {
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [stays, setStays] = useState<StayLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchSummary(days).then(
      (data) => {
        if (cancelled) return;
        setSummary(data);
        setError("");
        setLoading(false);
      },
      (loadError) => {
        if (cancelled) return;
        setError(errorMessage(loadError));
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [days]);

  useEffect(() => {
    supabase()
      .from("nn_stays")
      .select("id, slug, name, old_slugs, published")
      .then(({ data }) => setStays((data as StayLite[]) ?? []));
  }, []);

  const range = ranges.find((item) => item.days === days) ?? ranges[1];
  const weekly = days > 90;
  const points = useMemo(() => (summary ? toPoints(summary.daily, weekly) : []), [summary, weekly]);

  const stayRows = useMemo(() => {
    if (!summary) return [];
    const bySlug = new Map<string, StayLite>();
    for (const stay of stays) {
      bySlug.set(stay.slug, stay);
      for (const old of stay.old_slugs ?? []) bySlug.set(old, stay);
    }
    const rows = new Map<string, { name: string; views: number; visitors: number; taps: number; airbnb: number }>();
    for (const row of summary.stays) {
      const stay = bySlug.get(row.slug);
      const key = stay?.id ?? `gone:${row.slug}`;
      const current = rows.get(key) ?? { name: stay?.name ?? `${row.slug} (deleted)`, views: 0, visitors: 0, taps: 0, airbnb: 0 };
      current.views += row.views;
      current.visitors += row.visitors;
      current.taps += row.taps;
      current.airbnb += row.airbnb;
      rows.set(key, current);
    }
    // Stays nobody looked at are worth seeing too.
    for (const stay of stays) {
      if (stay.published && !rows.has(stay.id)) rows.set(stay.id, { name: stay.name, views: 0, visitors: 0, taps: 0, airbnb: 0 });
    }
    return [...rows.entries()]
      .map(([key, row]) => ({ key, ...row }))
      .sort((a, b) => b.views - a.views || b.taps - a.taps || a.name.localeCompare(b.name));
  }, [summary, stays]);

  const pageName = (path: string) => {
    if (path === "/") return "Home";
    if (path === "/stays") return "All stays";
    if (path === "/about") return "About";
    if (path === "/terms") return "Terms";
    const slug = path.match(/^\/stays\/([a-z0-9-]+)$/)?.[1];
    const stay = slug ? stays.find((item) => item.slug === slug || item.old_slugs?.includes(slug)) : undefined;
    return stay ? stay.name : path;
  };

  if (error && !summary) return <ErrorNote>{error}</ErrorNote>;
  if (!summary) return <LoadingBlock />;

  const { current, previous } = summary;
  const bookingTaps = current.whatsapp + current.call;

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Counted without cookies or tracking codes. A visitor counts once a day. Days are in Indian time."
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Show the last" className="flex gap-1 rounded-xl bg-ink/[0.04] p-1">
          {ranges.map((item) => (
            <button
              key={item.days}
              type="button"
              aria-pressed={days === item.days}
              onClick={() => {
                if (days === item.days) return;
                setLoading(true);
                setDays(item.days);
              }}
              className={cn(
                "h-8 rounded-lg px-3 text-[0.9375rem] transition-colors",
                days === item.days ? "bg-white font-medium text-ink shadow-[0_1px_2px_rgba(36,37,41,0.08)]" : "text-ink/70 hover:text-ink",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        {loading ? <Spinner className="text-muted" /> : null}
        {error ? <span className="text-sm text-[#a0281b]">{error}</span> : null}
      </div>

      <div className={cn("space-y-6 transition-opacity", loading && "opacity-50")}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatTile
            label="Visitors"
            value={current.visitors}
            delta={<Delta current={current.visitors} previous={previous.visitors} period={range.before} />}
          />
          <StatTile
            label="Page views"
            value={current.views}
            delta={<Delta current={current.views} previous={previous.views} period={range.before} />}
          />
          <StatTile
            label="Booking taps"
            value={bookingTaps}
            hint="WhatsApp and call buttons"
            delta={<Delta current={bookingTaps} previous={previous.whatsapp + previous.call} period={range.before} />}
          />
          <StatTile
            label="Enquiries"
            value={current.enquiries}
            hint="Forms sent from the site"
            href="/admin/enquiries"
            delta={<Delta current={current.enquiries} previous={previous.enquiries} period={range.before} />}
          />
        </div>

        <Card
          title={weekly ? "Visitors per week" : "Visitors per day"}
          description="Point at the chart, or select it and use the arrow keys, to read each day's numbers."
        >
          <TrendChart points={points} unit={weekly ? "week" : "day"} />
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">Show the numbers as a table</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[26rem] text-left">
                <thead className="text-muted">
                  <tr>
                    <th className="py-2 pr-4 font-normal">{weekly ? "Week from" : "Day"}</th>
                    <th className="py-2 pr-4 text-right font-normal">Visitors</th>
                    <th className="py-2 pr-4 text-right font-normal">Page views</th>
                    <th className="py-2 text-right font-normal">Booking taps</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/[0.06] tabular-nums">
                  {[...points].reverse().map((point) => (
                    <tr key={point.key}>
                      <td className="py-1.5 pr-4">{weekly ? point.label : point.long}</td>
                      <td className="py-1.5 pr-4 text-right">{formatCount(point.visitors)}</td>
                      <td className="py-1.5 pr-4 text-right">{formatCount(point.views)}</td>
                      <td className="py-1.5 text-right">{formatCount(point.taps)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Card>

        <Card title="Stays" description="Booking taps are WhatsApp and call taps made on the stay's own page.">
          <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
            <table className="w-full min-w-[34rem] text-left text-[0.9375rem]">
              <thead className="text-sm text-muted">
                <tr>
                  <th className="pb-2 pr-4 font-normal">Stay</th>
                  <th className="pb-2 pr-4 text-right font-normal">Visitors</th>
                  <th className="pb-2 pr-4 text-right font-normal">Page views</th>
                  <th className="pb-2 pr-4 text-right font-normal">Booking taps</th>
                  <th className="pb-2 text-right font-normal">Airbnb taps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/[0.06] tabular-nums">
                {stayRows.map((row) => (
                  <tr key={row.key}>
                    <td className="py-2 pr-4">{row.name}</td>
                    <td className="py-2 pr-4 text-right">{formatCount(row.visitors)}</td>
                    <td className="py-2 pr-4 text-right">{formatCount(row.views)}</td>
                    <td className="py-2 pr-4 text-right">{formatCount(row.taps)}</td>
                    <td className="py-2 text-right">{formatCount(row.airbnb)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {stayRows.length === 0 ? <p className="text-sm text-muted">No stays yet.</p> : null}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="What people tapped" description="Every tap, from any page">
            <MeterList
              total={current.whatsapp + current.call + current.airbnb + current.directions + current.email + current.instagram}
              empty="No taps in these days yet."
              rows={(
                [
                  ["whatsapp", "WhatsApp"],
                  ["call", "Call"],
                  ["airbnb", "Airbnb"],
                  ["directions", "Directions"],
                  ["email", "Email"],
                  ["instagram", "Instagram"],
                ] as const
              )
                .map(([key, label]) => ({ key, label, value: current[key] }))
                .sort((a, b) => b.value - a.value)}
            />
          </Card>
          <Card title="Pages" description="Page views">
            <MeterList
              total={current.views}
              empty="No page views in these days yet."
              rows={merge(summary.pages.map((row) => ({ label: pageName(row.path), value: row.views })))}
            />
          </Card>
          <Card title="Where visitors came from" description="The site or app a visitor arrived from, once a day">
            <MeterList
              total={current.visitors}
              empty="No visitors in these days yet."
              rows={merge(summary.referrers.map((row) => ({ label: sourceName(row.name), value: row.visitors })))}
            />
          </Card>
          <Card title="Campaigns" description="Links you shared with a utm_source tag">
            <MeterList
              total={current.visitors}
              empty={
                <>
                  None yet. Add <code className="rounded bg-ink/[0.06] px-1">?utm_source=instagram</code> to a link you post,
                  and visits from it show up here.
                </>
              }
              rows={merge(
                summary.campaigns.map((row) => ({
                  label: row.campaign ? `${row.source} · ${row.campaign}` : row.source,
                  value: row.visitors,
                })),
              )}
            />
          </Card>
          <Card title="Devices">
            <MeterList
              total={current.visitors}
              empty="No visitors in these days yet."
              rows={merge(summary.devices.map((row) => ({ label: deviceNames[row.name] ?? row.name, value: row.visitors })))}
            />
          </Card>
          <Card title="Countries">
            <MeterList
              total={current.visitors}
              empty="No visitors in these days yet."
              rows={merge(summary.countries.map((row) => ({ label: countryName(row.name), value: row.visitors })))}
            />
          </Card>
          <Card title="Browsers">
            <MeterList
              total={current.visitors}
              empty="No visitors in these days yet."
              rows={merge(summary.browsers.map((row) => ({ label: row.name || "Other", value: row.visitors })))}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
