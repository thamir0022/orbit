import {
  AnalyticsDownIcon,
  AnalyticsUpIcon,
  Building02Icon,
  MinusSignIcon,
  UserGroupIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@orbit/ui/components/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@orbit/ui/components/chart";
import type { Bucket, DashboardMetrics, Metric, Period } from "./api/types";

const numbers = new Intl.NumberFormat("en-IN");
const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const dates = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const months = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const sum = (buckets: Bucket[]) =>
  buckets.reduce((total, bucket) => total + bucket.count, 0);
const growth = (metric: Metric) => sum(metric.current) - sum(metric.previous);

// Fixed monthly revenue sample until billing reporting is connected.
const sampleRevenue: Bucket[] = [
  { date: "2026-06-01", count: 8000 },
  { date: "2026-07-01", count: 9000 },
  { date: "2026-08-01", count: 8500 },
  { date: "2026-09-01", count: 10000 },
  { date: "2026-10-01", count: 9500 },
  { date: "2026-11-01", count: 11000 },
];

function TrendChart({
  series,
  label,
  change,
  monthly,
  compact = false,
}: {
  series: Bucket[];
  label: string;
  change: number;
  monthly: boolean;
  compact?: boolean;
}) {
  const color =
    change > 0
      ? "var(--color-emerald-700)"
      : change < 0
        ? "var(--color-red-700)"
        : "var(--muted-foreground)";
  const formatDate = (value: string) =>
    (monthly ? months : dates).format(new Date(value));
  return (
    <ChartContainer
      config={{ count: { label, color } }}
      className={
        compact
          ? "pointer-events-none h-16 min-w-0 max-w-36 flex-1 aspect-auto"
          : "h-52 w-full aspect-auto sm:h-64"
      }
    >
      <AreaChart
        accessibilityLayer={!compact}
        title={label}
        data={series}
        margin={{ top: 6, right: 6, bottom: 4, left: 6 }}
      >
        {!compact && <CartesianGrid vertical={false} />}
        <XAxis
          dataKey="date"
          hide={compact}
          tickFormatter={formatDate}
          axisLine={false}
          tickLine={false}
          minTickGap={32}
          tickMargin={8}
        />
        <YAxis
          hide={compact}
          allowDecimals={false}
          width="auto"
          axisLine={false}
          tickLine={false}
          domain={[0, (max: number) => Math.max(1, max)]}
        />
        {!compact && (
          <ChartTooltip
            isAnimationActive={false}
            cursor={{
              stroke: "var(--muted-foreground)",
              strokeDasharray: "3 3",
            }}
            content={
              <ChartTooltipContent
                labelFormatter={(date) => formatDate(String(date))}
              />
            }
          />
        )}
        <Area
          type="linear"
          dataKey="count"
          stroke="var(--color-count)"
          fill="var(--color-count)"
          fillOpacity={0.16}
          strokeWidth={2}
          dot={series.length === 1}
          activeDot={
            !compact && {
              r: 4,
              fill: "var(--color-count)",
              stroke: "var(--background)",
              strokeWidth: 2,
            }
          }
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}

/** Shows real signup and workspace activity alongside an explicitly labeled revenue sample. */
export function DashboardCharts({
  metrics,
  period,
}: {
  metrics: DashboardMetrics;
  period: Period;
}) {
  const monthly =
    period !== "this-month" && period !== "last-month" && period !== "3-months";
  const cadence = monthly
    ? "Monthly"
    : period === "3-months"
      ? "Weekly"
      : "Daily";
  const userChange = growth(metrics.users);
  const cards = [
    {
      title: "Total users",
      label: "Users",
      unit: "users",
      icon: UserGroupIcon,
      total: metrics.users.total,
      change: userChange,
      series: metrics.users.current,
      currency: false,
    },
    {
      title: "Total workspaces",
      label: "Workspaces",
      unit: "workspaces",
      icon: Building02Icon,
      total: metrics.workspaces.total,
      change: growth(metrics.workspaces),
      series: metrics.workspaces.current,
      currency: false,
    },
    {
      title: "Revenue",
      label: "Sample revenue",
      unit: "",
      icon: Wallet01Icon,
      total: sum(sampleRevenue),
      change: sampleRevenue[5].count - sampleRevenue[4].count,
      series: sampleRevenue,
      currency: true,
    },
  ];
  const { start, end } = metrics.current;
  return (
    <>
      <section
        aria-label="Platform totals"
        className="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))]"
      >
        {cards.map(
          ({ title, label, unit, icon, total, change, series, currency }) => {
            const format = currency ? rupees : numbers;
            const sign = change > 0 ? "+" : change < 0 ? "−" : "";
            return (
              <Card key={title} className="min-w-0">
                <CardHeader>
                  <CardTitle>
                    <h2>
                      {title}
                      {currency && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          Sample
                        </span>
                      )}
                    </h2>
                  </CardTitle>
                  <CardAction>
                    <HugeiconsIcon
                      icon={icon}
                      size={18}
                      aria-hidden="true"
                      className="text-muted-foreground"
                    />
                  </CardAction>
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-3">
                  <div className="space-y-3">
                    <p className="text-3xl font-semibold tracking-tight tabular-nums">
                      {format.format(total)}
                    </p>
                    <p
                      className={
                        "flex items-center gap-1.5 text-sm tabular-nums " +
                        (change > 0
                          ? "text-emerald-700 dark:text-emerald-400"
                          : change < 0
                            ? "text-red-700 dark:text-red-400"
                            : "text-muted-foreground")
                      }
                    >
                      <HugeiconsIcon
                        icon={
                          change > 0
                            ? AnalyticsUpIcon
                            : change < 0
                              ? AnalyticsDownIcon
                              : MinusSignIcon
                        }
                        size={16}
                        aria-hidden="true"
                      />
                      <span className="sr-only">
                        {currency
                          ? "Change in the last sample month: "
                          : period === "all-time"
                            ? "Added all time: "
                            : "Change compared with the preceding period: "}
                      </span>
                      {sign}
                      {format.format(Math.abs(change))} {unit}
                    </p>
                  </div>
                  <TrendChart
                    compact
                    monthly={currency || monthly}
                    series={series}
                    label={label}
                    change={change}
                  />
                </CardContent>
              </Card>
            );
          },
        )}
      </section>
      <section aria-labelledby="signups-title">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>
              <h2 id="signups-title">User sign-ups</h2>
            </CardTitle>
            <CardDescription>
              {cadence} registrations ·{" "}
              {dates.formatRange(
                new Date(start),
                new Date(Math.max(Date.parse(start), Date.parse(end) - 1)),
              )}{" "}
              UTC
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart
              series={metrics.users.current}
              label="Sign-ups"
              change={userChange}
              monthly={monthly}
            />
          </CardContent>
        </Card>
      </section>
    </>
  );
}
