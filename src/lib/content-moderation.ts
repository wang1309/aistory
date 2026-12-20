export const CONTENT_MODERATION_ERROR_CODE = "nsfw_content_detected";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isContentModerationPayload(payload: unknown): boolean {
  if (!isRecord(payload)) {
    return false;
  }

  if (payload.code === CONTENT_MODERATION_ERROR_CODE) {
    return true;
  }

  if (isRecord(payload.error) && payload.error.code === CONTENT_MODERATION_ERROR_CODE) {
    return true;
  }

  return (
    typeof payload.message === "string" &&
    payload.message.includes(CONTENT_MODERATION_ERROR_CODE)
  );
}

function parseCategoriesFromMessage(message: string): string[] {
  const match = message.match(/Flagged categories:\s*([^.\n]+)/i);
  if (!match) {
    return [];
  }

  return match[1]
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function extractModerationCategories(text: string): string[] {
  if (!text) {
    return [];
  }

  try {
    const parsed = JSON.parse(text);
    if (isRecord(parsed)) {
      if (Array.isArray(parsed.categories)) {
        return parsed.categories.filter(
          (item): item is string => typeof item === "string"
        );
      }

      if (isRecord(parsed.error)) {
        if (Array.isArray(parsed.error.categories)) {
          return parsed.error.categories.filter(
            (item): item is string => typeof item === "string"
          );
        }
        if (typeof parsed.error.message === "string") {
          return parseCategoriesFromMessage(parsed.error.message);
        }
      }

      if (typeof parsed.message === "string") {
        return parseCategoriesFromMessage(parsed.message);
      }
    }
  } catch {
    // fall through to message parsing
  }

  return parseCategoriesFromMessage(text);
}

export function getModerationHitRoute(req?: Request): string {
  if (!req) {
    return "unknown";
  }

  try {
    return new URL(req.url).pathname || "unknown";
  } catch {
    return "unknown";
  }
}

export function isModerationHitTrackingEnabled(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  const raw = (env.MODERATION_HIT_TRACKING_ENABLED || "").trim().toLowerCase();
  return !["false", "0", "off", "no"].includes(raw);
}

export function getContentModerationMessage(
  payload: unknown,
  fallback: string
): string {
  if (!isContentModerationPayload(payload)) {
    return fallback;
  }

  if (
    isRecord(payload) &&
    typeof payload.message === "string" &&
    payload.message.trim() &&
    !payload.message.includes(CONTENT_MODERATION_ERROR_CODE)
  ) {
    return payload.message;
  }

  if (
    isRecord(payload) &&
    isRecord(payload.error) &&
    typeof payload.error.message === "string" &&
    payload.error.message.trim() &&
    !payload.error.message.includes(CONTENT_MODERATION_ERROR_CODE)
  ) {
    return payload.error.message;
  }

  return fallback;
}
