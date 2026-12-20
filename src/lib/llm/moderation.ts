import {
  CONTENT_MODERATION_ERROR_CODE,
  extractModerationCategories,
  isModerationHitTrackingEnabled,
} from "@/lib/content-moderation";
import { logger } from "@/lib/logger";
import type { ChatMessage, ChatProviderConfig } from "./types";

export const MODERATION_ERROR_CODE = CONTENT_MODERATION_ERROR_CODE;

const DEFAULT_MODERATION_MODEL = "omni-moderation-latest";
const DEFAULT_MODERATION_TIMEOUT_MS = 10_000;
const DEFAULT_MODERATION_MAX_CHARS = 20_000;

const SUPPORTED_MODERATION_LOCALES = ["en", "zh", "de", "ko", "ja", "ru"];

const MODERATION_BLOCKED_MESSAGES: Record<string, string> = {
  en: "This content does not comply with our safety guidelines. Please revise it and try again.",
  zh: "内容不符合安全规范，请修改后重试。",
  de: "Dieser Inhalt entspricht nicht unseren Sicherheitsrichtlinien. Bitte ändern Sie ihn und versuchen Sie es erneut.",
  ko: "이 콘텐츠는 안전 기준에 부합하지 않습니다. 내용을 수정한 후 다시 시도해 주세요.",
  ja: "このコンテンツは安全基準に準拠していません。内容を修正してから再度お試しください。",
  ru: "Этот контент не соответствует правилам безопасности. Измените его и попробуйте снова.",
};

export class ModerationBlockedError extends Error {
  categories: string[];

  constructor(categories: string[] = []) {
    super(MODERATION_ERROR_CODE);
    this.name = "ModerationBlockedError";
    this.categories = categories;
  }
}

export function isModerationBlockedError(
  error: unknown
): error is ModerationBlockedError {
  return error instanceof ModerationBlockedError;
}

export function isModerationBlockedText(text: string): boolean {
  return text.includes(MODERATION_ERROR_CODE);
}

function normalizeModerationLocale(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_MODERATION_LOCALES.includes(base) ? base : null;
}

/**
 * Resolve the UI locale for a moderation rejection from an explicit value,
 * the same-origin referer path, the next-intl cookie, or Accept-Language.
 */
export function resolveModerationLocale(
  req?: Request,
  explicit?: unknown
): string {
  const fromExplicit = normalizeModerationLocale(explicit);
  if (fromExplicit) {
    return fromExplicit;
  }

  if (req) {
    const referer = req.headers.get("referer");
    if (referer) {
      try {
        const segment = new URL(referer).pathname
          .split("/")
          .filter(Boolean)[0];
        const fromReferer = normalizeModerationLocale(segment);
        // The default locale (en) has no URL prefix.
        return fromReferer || "en";
      } catch {
        // ignore malformed referer
      }
    }

    const cookie = req.headers.get("cookie") || "";
    const match = cookie.match(/(?:^|;\s*)NEXT_LOCALE=([^;]+)/i);
    const fromCookie = normalizeModerationLocale(match?.[1]);
    if (fromCookie) {
      return fromCookie;
    }

    const acceptLanguage = req.headers.get("accept-language") || "";
    for (const part of acceptLanguage.split(",")) {
      const fromAccept = normalizeModerationLocale(part.split(";")[0]);
      if (fromAccept) {
        return fromAccept;
      }
    }
  }

  return "en";
}

export function getModerationBlockedMessage(locale?: string | null): string {
  const normalized = normalizeModerationLocale(locale) || "en";
  return (
    MODERATION_BLOCKED_MESSAGES[normalized] ||
    MODERATION_BLOCKED_MESSAGES.en
  );
}

export type ModerationBlockedOptions = {
  locale?: string;
  categories?: string[];
  errorText?: string;
  userUuid?: string;
  visitorId?: string;
};

export async function moderationBlockedResponse(
  req?: Request,
  options: ModerationBlockedOptions = {}
): Promise<Response> {
  const locale = resolveModerationLocale(req, options.locale);
  const categories =
    options.categories ?? extractModerationCategories(options.errorText ?? "");
  const response = Response.json(
    {
      code: MODERATION_ERROR_CODE,
      message: getModerationBlockedMessage(locale),
    },
    { status: 400 }
  );

  if (isModerationHitTrackingEnabled()) {
    try {
      const { recordModerationHit } = await import("@/lib/moderation-hit");
      const { setCookie } = await recordModerationHit({
        req,
        categories,
        locale,
        userUuid: options.userUuid,
        visitorId: options.visitorId,
      });
      if (setCookie) {
        response.headers.append("Set-Cookie", setCookie);
      }
    } catch (error) {
      logger.error("[llm] failed to record moderation hit", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return response;
}

export async function getModerationBlockedResponse(
  response: Response,
  req?: Request,
  options: {
    locale?: string;
    userUuid?: string;
    visitorId?: string;
  } = {}
): Promise<Response | null> {
  if (response.ok) {
    return null;
  }

  let text = "";
  try {
    text = await response.clone().text();
  } catch {
    return null;
  }

  if (!isModerationBlockedText(text)) {
    return null;
  }

  return moderationBlockedResponse(req, {
    locale: options.locale,
    categories: extractModerationCategories(text),
    userUuid: options.userUuid,
    visitorId: options.visitorId,
  });
}

export type ModerationConfig = {
  enabled: boolean;
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxChars: number;
  blockedCategories: string[] | null;
};

export type ModerationContentBlock =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ModerationRequestPayload = {
  model: string;
  input: string | ModerationContentBlock[];
  stream: false;
};

export type ModerationVerdict = {
  flagged: boolean;
  categories: string[];
};

export type ModerationDecision = {
  blocked: boolean;
  categories: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPositiveInt(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function stripTrailingSlash(url: string) {
  return url.replace(/\/+$/, "");
}

/**
 * Parse `APIMART_MODERATION_BLOCKED_CATEGORIES`.
 *
 * Supported `omni-moderation-latest` categories:
 * harassment, harassment/threatening, hate, hate/threatening, illicit,
 * illicit/violent, self-harm, self-harm/intent, self-harm/instructions,
 * sexual, sexual/minors, violence, violence/graphic.
 *
 * Empty / "all" / "*" returns null, which blocks every flagged category.
 */
function readCategoryList(value: string | undefined): string[] | null {
  const raw = (value || "").trim().toLowerCase();
  if (!raw || raw === "all" || raw === "*") {
    return null;
  }

  const categories = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return categories.length > 0 ? categories : null;
}

function extractImageUrl(block: Record<string, unknown>): string | null {
  const value = block.image_url;
  if (typeof value === "string" && value.trim()) {
    return value;
  }
  if (isRecord(value) && typeof value.url === "string" && value.url.trim()) {
    return value.url;
  }
  return null;
}

/**
 * Moderation is opt-out for APIMart: enabled by default when the active
 * provider is APIMart and an API key is configured. Set
 * `APIMART_MODERATION_ENABLED=false` to disable.
 */
export function isModerationEnabled(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  const raw = (env.APIMART_MODERATION_ENABLED || "").trim().toLowerCase();
  if (!raw) {
    return true;
  }
  return !["false", "0", "off", "no"].includes(raw);
}

export function getModerationConfig(
  providerConfig: Pick<ChatProviderConfig, "provider" | "apiKey" | "baseUrl">
): ModerationConfig {
  const baseUrl = stripTrailingSlash(
    (
      process.env.APIMART_MODERATION_BASE_URL ||
      providerConfig.baseUrl ||
      ""
    ).trim()
  );

  return {
    enabled:
      providerConfig.provider === "apimart" &&
      Boolean(providerConfig.apiKey) &&
      Boolean(baseUrl) &&
      isModerationEnabled(),
    apiKey: providerConfig.apiKey,
    baseUrl,
    model:
      (process.env.APIMART_MODERATION_MODEL || "").trim() ||
      DEFAULT_MODERATION_MODEL,
    timeoutMs: readPositiveInt(
      process.env.APIMART_MODERATION_TIMEOUT_MS,
      DEFAULT_MODERATION_TIMEOUT_MS
    ),
    maxChars: readPositiveInt(
      process.env.APIMART_MODERATION_MAX_CHARS,
      DEFAULT_MODERATION_MAX_CHARS
    ),
    blockedCategories: readCategoryList(
      process.env.APIMART_MODERATION_BLOCKED_CATEGORIES
    ),
  };
}

export function truncateModerationText(text: string, maxChars: number): string {
  if (maxChars <= 0 || text.length <= maxChars) {
    return text;
  }

  const marker = "\n...\n";
  if (maxChars <= marker.length + 2) {
    return text.slice(0, maxChars);
  }

  const remaining = maxChars - marker.length;
  const head = Math.ceil(remaining / 2);
  const tail = remaining - head;
  return `${text.slice(0, head)}${marker}${text.slice(-tail)}`;
}

/**
 * Build the `/v1/moderations` request from chat messages. All roles are
 * included so client-supplied system/assistant history cannot bypass the
 * check; image blocks are forwarded as `image_url` content blocks.
 */
export function buildModerationPayload(
  messages: ChatMessage[],
  options: { model?: string; maxChars?: number } = {}
): ModerationRequestPayload | null {
  if (!Array.isArray(messages) || messages.length === 0) {
    return null;
  }

  const texts: string[] = [];
  const images: string[] = [];

  for (const message of messages) {
    if (!message || typeof message !== "object") {
      continue;
    }

    const content = message.content;
    if (typeof content === "string") {
      if (content.trim()) {
        texts.push(content);
      }
      continue;
    }

    if (!Array.isArray(content)) {
      continue;
    }

    const parts: string[] = [];
    for (const block of content) {
      if (!isRecord(block)) {
        continue;
      }

      const type = block.type;
      if (
        (type === "text" || type === "input_text") &&
        typeof block.text === "string" &&
        block.text.trim()
      ) {
        parts.push(block.text);
      } else if (type === "image_url" || type === "input_image") {
        const url = extractImageUrl(block);
        if (url) {
          images.push(url);
        }
      }
    }

    if (parts.length > 0) {
      texts.push(parts.join("\n"));
    }
  }

  const combined = texts.join("\n\n").trim();
  if (!combined && images.length === 0) {
    return null;
  }

  const maxChars = options.maxChars ?? DEFAULT_MODERATION_MAX_CHARS;
  const text = combined ? truncateModerationText(combined, maxChars) : "";
  const model = options.model || DEFAULT_MODERATION_MODEL;

  if (images.length === 0) {
    return { model, input: text, stream: false };
  }

  const blocks: ModerationContentBlock[] = [];
  if (text) {
    blocks.push({ type: "text", text });
  }
  for (const url of images) {
    blocks.push({ type: "image_url", image_url: { url } });
  }

  return { model, input: blocks, stream: false };
}

function extractModerationResults(payload: unknown): unknown[] | null {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (!isRecord(payload)) {
    return null;
  }

  if (Array.isArray(payload.results)) {
    return payload.results;
  }

  if (Array.isArray(payload.data)) {
    return payload.data;
  }

  if (isRecord(payload.data)) {
    if (Array.isArray(payload.data.results)) {
      return payload.data.results;
    }
    if (
      typeof payload.data.flagged === "boolean" ||
      isRecord(payload.data.categories)
    ) {
      return [payload.data];
    }
  }

  if (typeof payload.flagged === "boolean" || isRecord(payload.categories)) {
    return [payload];
  }

  return null;
}

/**
 * Parse both the raw OpenAI moderation shape and APIMart's `{ code, data }`
 * envelope. Returns `null` for invalid payloads so callers can fail open.
 */
export function parseModerationResponse(
  payload: unknown
): ModerationVerdict | null {
  const results = extractModerationResults(payload);
  if (!results || results.length === 0) {
    return null;
  }

  const categories = new Set<string>();
  let flagged = false;
  let sawFlagged = false;
  let sawResult = false;

  for (const item of results) {
    if (!isRecord(item)) {
      continue;
    }
    sawResult = true;

    if (typeof item.flagged === "boolean") {
      sawFlagged = true;
      if (item.flagged) {
        flagged = true;
      }
    }

    if (isRecord(item.categories)) {
      for (const [name, value] of Object.entries(item.categories)) {
        if (value === true) {
          categories.add(name);
        }
      }
    } else if (Array.isArray(item.categories)) {
      for (const name of item.categories) {
        if (typeof name === "string") {
          categories.add(name);
        }
      }
    }
  }

  if (!sawResult) {
    return null;
  }

  if (!sawFlagged && categories.size > 0) {
    flagged = true;
  }

  return { flagged, categories: Array.from(categories) };
}

export function buildModerationBlockedResponse(categories: string[]): Response {
  const suffix = categories.length
    ? ` Flagged categories: ${categories.join(", ")}.`
    : "";

  return Response.json(
    {
      error: {
        code: MODERATION_ERROR_CODE,
        type: MODERATION_ERROR_CODE,
        message: `Your request was rejected by content moderation.${suffix}`,
        categories,
      },
    },
    { status: 400 }
  );
}

export async function moderateChatMessages(
  messages: ChatMessage[],
  providerConfig: Pick<ChatProviderConfig, "provider" | "apiKey" | "baseUrl">,
  options: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {}
): Promise<ModerationDecision> {
  const allowed: ModerationDecision = { blocked: false, categories: [] };
  const config = getModerationConfig(providerConfig);

  if (!config.enabled) {
    return allowed;
  }

  const payload = buildModerationPayload(messages, {
    model: config.model,
    maxChars: config.maxChars,
  });
  if (!payload) {
    return allowed;
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  const onAbort = () => controller.abort();

  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener("abort", onAbort, { once: true });
    }
  }

  try {
    const response = await fetchImpl(`${config.baseUrl}/v1/moderations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.error("[llm] moderation request failed; failing open", {
        provider: providerConfig.provider,
        status: response.status,
        detail: detail.slice(0, 300),
      });
      return allowed;
    }

    const json = await response.json().catch(() => null);
    const verdict = parseModerationResponse(json);
    if (!verdict) {
      logger.error("[llm] moderation returned an invalid payload; failing open", {
        provider: providerConfig.provider,
      });
      return allowed;
    }

    const blockedCategories =
      config.blockedCategories === null
        ? verdict.categories
        : verdict.categories.filter((category) =>
            config.blockedCategories!.includes(category.toLowerCase())
          );

    const shouldBlock =
      config.blockedCategories === null
        ? verdict.flagged || verdict.categories.length > 0
        : blockedCategories.length > 0;

    if (shouldBlock) {
      logger.info("[llm] moderation blocked input", {
        provider: providerConfig.provider,
        categories: blockedCategories,
      });
      return { blocked: true, categories: blockedCategories };
    }

    if (verdict.flagged) {
      logger.info("[llm] moderation flagged input outside blocked categories", {
        provider: providerConfig.provider,
        categories: verdict.categories,
      });
    }

    return allowed;
  } catch (error) {
    logger.error("[llm] moderation request failed; failing open", {
      provider: providerConfig.provider,
      error: error instanceof Error ? error.message : String(error),
    });
    return allowed;
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener("abort", onAbort);
    }
  }
}
