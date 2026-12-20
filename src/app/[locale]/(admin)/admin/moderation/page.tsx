import Link from "next/link";
import moment from "moment";
import DataCards from "@/components/blocks/data-cards";
import DataCharts, { type ChartDataItem } from "@/components/blocks/data-charts";
import { DataCard } from "@/types/blocks/base";
import {
  getModerationCategoryStats,
  getModerationDailyStats,
  getModerationRouteStats,
  getModerationStats,
  getRecentModerationHits,
} from "@/models/moderation";

const PAGE_SIZE = 50;

function daysAgo(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function buildDailyChart(
  daily: Array<{ date: string; hits: number; people: number }>
): ChartDataItem[] {
  const byDate = new Map(daily.map((item) => [item.date, item]));
  const data: ChartDataItem[] = [];

  for (let i = 89; i >= 0; i--) {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - i);
    const key = date.toISOString().slice(0, 10);
    const item = byDate.get(key);
    data.push({
      date: key,
      hits: item?.hits ?? 0,
      people: item?.people ?? 0,
    });
  }

  return data;
}

export default async function AdminModerationPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await searchParams;
  const page = sp.page ? Math.max(1, parseInt(sp.page, 10) || 1) : 1;
  const since30d = daysAgo(30);

  const [total, last30d, today, daily, routeStats, categoryStats, recent] =
    await Promise.all([
      getModerationStats(),
      getModerationStats(since30d),
      getModerationStats(startOfToday()),
      getModerationDailyStats(90),
      getModerationRouteStats(since30d, 20),
      getModerationCategoryStats(since30d, 20),
      getRecentModerationHits({ page, limit: PAGE_SIZE }),
    ]);

  const chartData = buildDailyChart(daily);
  const totalPages = Math.max(1, Math.ceil(recent.total / PAGE_SIZE));

  const dataCards: DataCard[] = [
    {
      title: "Total Hits",
      label: "",
      value: total.hits.toString(),
      description: `All-time blocked requests · ${last30d.hits} in last 30 days`,
    },
    {
      title: "Signed-in Users",
      label: "",
      value: total.users.toString(),
      description: `Unique logged-in users · ${last30d.users} in last 30 days`,
    },
    {
      title: "Anonymous Visitors",
      label: "",
      value: total.visitors.toString(),
      description: `Unique anonymous visitors · ${last30d.visitors} in last 30 days`,
    },
    {
      title: "Today",
      label: "",
      value: today.hits.toString(),
      description: `${today.people} unique people blocked today`,
    },
  ];

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <div className="flex items-center justify-between gap-4 px-4 lg:px-6">
            <div>
              <h1 className="text-2xl font-medium">NSFW Moderation</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Blocked generation requests and affected people. Metadata only;
                prompt content is not stored.
              </p>
            </div>
            <Link
              href="/admin"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              ← Dashboard
            </Link>
          </div>

          <DataCards dataCards={dataCards} />

          <div className="px-4 lg:px-6">
            <DataCharts
              data={chartData}
              fields={[
                { key: "hits", label: "Hits", color: "var(--primary)" },
                {
                  key: "people",
                  label: "Unique people",
                  color: "var(--secondary)",
                },
              ]}
              title="Daily Moderation Hits"
              description="Blocked requests and unique people over the last 90 days"
              defaultTimeRange="90d"
            />
          </div>

          <div className="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
            <div className="rounded-lg border overflow-hidden">
              <div className="border-b px-4 py-3">
                <h2 className="font-medium">Top Routes (30d)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Route</th>
                      <th className="px-3 py-2 font-medium">Hits</th>
                      <th className="px-3 py-2 font-medium">Users</th>
                      <th className="px-3 py-2 font-medium">Visitors</th>
                    </tr>
                  </thead>
                  <tbody>
                    {routeStats.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 py-8 text-center text-muted-foreground"
                        >
                          No moderation hits in the last 30 days
                        </td>
                      </tr>
                    )}
                    {routeStats.map((row) => (
                      <tr key={row.route} className="border-t">
                        <td className="px-3 py-2 font-mono text-xs">
                          {row.route}
                        </td>
                        <td className="px-3 py-2">{row.hits}</td>
                        <td className="px-3 py-2">{row.users}</td>
                        <td className="px-3 py-2">{row.visitors}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-lg border overflow-hidden">
              <div className="border-b px-4 py-3">
                <h2 className="font-medium">Categories (30d)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Category</th>
                      <th className="px-3 py-2 font-medium">Hits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categoryStats.length === 0 && (
                      <tr>
                        <td
                          colSpan={2}
                          className="px-3 py-8 text-center text-muted-foreground"
                        >
                          No category data yet
                        </td>
                      </tr>
                    )}
                    {categoryStats.map((row) => (
                      <tr key={row.category} className="border-t">
                        <td className="px-3 py-2">
                          <span className="rounded bg-muted px-2 py-0.5 text-xs">
                            {row.category}
                          </span>
                        </td>
                        <td className="px-3 py-2">{row.hits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="px-4 lg:px-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-medium">Recent Hits</h2>
              <span className="text-sm text-muted-foreground">
                {recent.total} total · page {page}/{totalPages}
              </span>
            </div>
            <div className="rounded-lg border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Time</th>
                    <th className="px-3 py-2 font-medium">User</th>
                    <th className="px-3 py-2 font-medium">Visitor</th>
                    <th className="px-3 py-2 font-medium">Route</th>
                    <th className="px-3 py-2 font-medium">Categories</th>
                    <th className="px-3 py-2 font-medium">Locale</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.items.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-3 py-10 text-center text-muted-foreground"
                      >
                        No moderation hits yet
                      </td>
                    </tr>
                  )}
                  {recent.items.map((row) => (
                    <tr key={row.id} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                        {row.created_at
                          ? moment(row.created_at).format("YYYY-MM-DD HH:mm:ss")
                          : "-"}
                      </td>
                      <td className="px-3 py-2">
                        {row.user_email || row.user_nickname || row.user_uuid || "Anonymous"}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {row.visitor_id
                          ? `${row.visitor_id.slice(0, 8)}…`
                          : "-"}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {row.route}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-1">
                          {(row.categories ?? []).map((category) => (
                            <span
                              key={category}
                              className="rounded bg-muted px-1.5 py-0.5 text-xs"
                            >
                              {category}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {row.locale || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2 text-sm">
              {page > 1 && (
                <Link
                  className="rounded border px-3 py-1 hover:bg-muted"
                  href={`/admin/moderation?page=${page - 1}`}
                >
                  Prev
                </Link>
              )}
              {page < totalPages && (
                <Link
                  className="rounded border px-3 py-1 hover:bg-muted"
                  href={`/admin/moderation?page=${page + 1}`}
                >
                  Next
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
