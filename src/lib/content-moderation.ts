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
