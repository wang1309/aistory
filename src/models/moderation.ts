import { db } from "@/db";
import { sg_moderation_hits, users } from "@/db/schema";
import { desc, eq, gte, sql } from "drizzle-orm";

export interface ModerationHitInput {
  user_uuid?: string | null;
  visitor_id?: string | null;
  route: string;
  categories: string[];
  locale?: string | null;
}

export interface ModerationStats {
  hits: number;
  users: number;
  visitors: number;
  people: number;
}

export interface ModerationDailyStat {
  date: string;
  hits: number;
  people: number;
}

export interface ModerationRouteStat {
  route: string;
  hits: number;
  users: number;
  visitors: number;
}

export interface ModerationCategoryStat {
  category: string;
  hits: number;
}

export interface ModerationHitRow {
  id: number;
  created_at: Date | null;
  user_uuid: string | null;
  visitor_id: string | null;
  route: string;
  categories: string[] | null;
  locale: string | null;
  user_email: string | null;
  user_nickname: string | null;
}

const USERS_EXPR = sql<number>`cast(count(distinct ${sg_moderation_hits.user_uuid}) filter (where ${sg_moderation_hits.user_uuid} is not null and ${sg_moderation_hits.user_uuid} <> '') as int)`;
const VISITORS_EXPR = sql<number>`cast(count(distinct ${sg_moderation_hits.visitor_id}) filter (where (${sg_moderation_hits.user_uuid} is null or ${sg_moderation_hits.user_uuid} = '') and ${sg_moderation_hits.visitor_id} is not null and ${sg_moderation_hits.visitor_id} <> '') as int)`;
const PEOPLE_EXPR = sql<number>`cast(count(distinct case
  when ${sg_moderation_hits.user_uuid} is not null and ${sg_moderation_hits.user_uuid} <> '' then 'user:' || ${sg_moderation_hits.user_uuid}
  when ${sg_moderation_hits.visitor_id} is not null and ${sg_moderation_hits.visitor_id} <> '' then 'visitor:' || ${sg_moderation_hits.visitor_id}
end) as int)`;

export async function insertModerationHit(
  data: ModerationHitInput
): Promise<void> {
  await db()
    .insert(sg_moderation_hits)
    .values({
      user_uuid: data.user_uuid || null,
      visitor_id: data.visitor_id || null,
      route: data.route,
      categories: data.categories,
      locale: data.locale || null,
      created_at: new Date(),
    });
}

export async function getModerationStats(
  since?: Date
): Promise<ModerationStats> {
  const [row] = await db()
    .select({
      hits: sql<number>`cast(count(*) as int)`,
      users: USERS_EXPR,
      visitors: VISITORS_EXPR,
    })
    .from(sg_moderation_hits)
    .where(since ? gte(sg_moderation_hits.created_at, since) : undefined);

  const users = row?.users ?? 0;
  const visitors = row?.visitors ?? 0;

  return {
    hits: row?.hits ?? 0,
    users,
    visitors,
    people: users + visitors,
  };
}

export async function getModerationDailyStats(
  days: number = 90
): Promise<ModerationDailyStat[]> {
  const from = new Date();
  from.setDate(from.getDate() - days);

  const rows = await db()
    .select({
      date: sql<string>`to_char(date_trunc('day', ${sg_moderation_hits.created_at}), 'YYYY-MM-DD')`,
      hits: sql<number>`cast(count(*) as int)`,
      people: PEOPLE_EXPR,
    })
    .from(sg_moderation_hits)
    .where(gte(sg_moderation_hits.created_at, from))
    .groupBy(sql`date_trunc('day', ${sg_moderation_hits.created_at})`)
    .orderBy(sql`date_trunc('day', ${sg_moderation_hits.created_at})`);

  return rows.map((row) => ({
    date: row.date,
    hits: row.hits ?? 0,
    people: row.people ?? 0,
  }));
}

export async function getModerationRouteStats(
  since?: Date,
  limit: number = 20
): Promise<ModerationRouteStat[]> {
  const rows = await db()
    .select({
      route: sg_moderation_hits.route,
      hits: sql<number>`cast(count(*) as int)`,
      users: USERS_EXPR,
      visitors: VISITORS_EXPR,
    })
    .from(sg_moderation_hits)
    .where(since ? gte(sg_moderation_hits.created_at, since) : undefined)
    .groupBy(sg_moderation_hits.route)
    .orderBy(desc(sql`count(*)`))
    .limit(limit);

  return rows.map((row) => ({
    route: row.route,
    hits: row.hits ?? 0,
    users: row.users ?? 0,
    visitors: row.visitors ?? 0,
  }));
}

export async function getModerationCategoryStats(
  since?: Date,
  limit: number = 20
): Promise<ModerationCategoryStat[]> {
  const rows = await db().execute(sql`
    select cat.category as category, cast(count(*) as int) as hits
    from ${sg_moderation_hits}
    cross join lateral jsonb_array_elements_text(${sg_moderation_hits.categories}) as cat(category)
    ${since ? sql`where ${sg_moderation_hits.created_at} >= ${since.toISOString()}::timestamptz` : sql``}
    group by cat.category
    order by hits desc
    limit ${limit}
  `);

  return (rows as unknown as Array<{ category: string; hits: number }>).map(
    (row) => ({
      category: row.category,
      hits: Number(row.hits) || 0,
    })
  );
}

export async function getRecentModerationHits(options: {
  page?: number;
  limit?: number;
}): Promise<{ items: ModerationHitRow[]; total: number }> {
  const page = options.page && options.page > 0 ? options.page : 1;
  const limit = options.limit && options.limit > 0 ? options.limit : 50;
  const offset = (page - 1) * limit;

  const items = await db()
    .select({
      id: sg_moderation_hits.id,
      created_at: sg_moderation_hits.created_at,
      user_uuid: sg_moderation_hits.user_uuid,
      visitor_id: sg_moderation_hits.visitor_id,
      route: sg_moderation_hits.route,
      categories: sg_moderation_hits.categories,
      locale: sg_moderation_hits.locale,
      user_email: users.email,
      user_nickname: users.nickname,
    })
    .from(sg_moderation_hits)
    .leftJoin(users, eq(users.uuid, sg_moderation_hits.user_uuid))
    .orderBy(desc(sg_moderation_hits.created_at))
    .limit(limit)
    .offset(offset);

  const [countRow] = await db()
    .select({ value: sql<number>`cast(count(*) as int)` })
    .from(sg_moderation_hits);

  return {
    items: items as ModerationHitRow[],
    total: countRow?.value ?? 0,
  };
}
