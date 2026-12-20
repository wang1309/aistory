import {
  getModerationHitRoute,
  isModerationHitTrackingEnabled,
} from "@/lib/content-moderation";
import { getCreativeVisitorContext } from "@/lib/free-quota";
import { logger } from "@/lib/logger";
import {
  insertModerationHit,
  type ModerationHitInput,
} from "@/models/moderation";

export type ModerationHitDeps = {
  insert?: (data: ModerationHitInput) => Promise<void>;
  resolveUserUuid?: () => Promise<string>;
};

export async function recordModerationHit(
  input: {
    req?: Request;
    categories: string[];
    locale: string;
    userUuid?: string;
    visitorId?: string;
  },
  deps: ModerationHitDeps = {}
): Promise<{ setCookie?: string }> {
  if (!isModerationHitTrackingEnabled()) {
    return {};
  }

  let visitorId = input.visitorId;
  let setCookie: string | undefined;

  if (!visitorId) {
    const visitor = getCreativeVisitorContext(
      input.req?.headers.get("cookie") ?? null
    );
    visitorId = visitor.visitorId;
    setCookie = visitor.setCookie;
  }

  let userUuid = input.userUuid;
  if (userUuid === undefined) {
    try {
      const resolveUser =
        deps.resolveUserUuid ??
        (async () => {
          const { getUserUuid } = await import("@/services/user");
          return getUserUuid();
        });
      userUuid = await resolveUser();
    } catch {
      userUuid = "";
    }
  }

  const insert = deps.insert ?? insertModerationHit;
  try {
    await insert({
      user_uuid: userUuid || null,
      visitor_id: visitorId || null,
      route: getModerationHitRoute(input.req),
      categories: input.categories,
      locale: input.locale,
    });
  } catch (error) {
    logger.error("[llm] failed to record moderation hit", {
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return { setCookie };
}
