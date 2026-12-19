export type AuthSource =
  | "header"
  | "story_save"
  | "story_export"
  | "story_like"
  | "story_comment"
  | "ai_write"
  | "paywall"
  | "pricing";

export type AuthAction =
  | "sign_in"
  | "save_story"
  | "export_file"
  | "like_story"
  | "comment_story"
  | "continue_writing"
  | "checkout"
  | "unlock_quota";

export type AuthProvider = "google" | "github" | "google-one-tap";

export type AuthSourcePage =
  | "ai-write"
  | "story-generator"
  | "backstory-generator"
  | "band-name-generator"
  | "fanfic-generator"
  | "dialogue-generator"
  | "dnd-backstory-generator"
  | "plot-generator"
  | "poem-generator"
  | "fantasy-generator"
  | "bedtime-story-generator"
  | "comic-generator"
  | "romance-story-generator"
  | "literature-review-generator"
  | "middle-name-generator"
  | "incorrect-quote-generator"
  | "tiktok-comment-generator"
  | "elf-name-generator"
  | "pen-name-generator"
  | "gang-name-generator"
  | "oc-generator"
  | "story-summarizer"
  | "story-continuer"
  | "story-prompt-generator"
  | "essay-extender"
  | "paragraph-rewriter"
  | "ai-humanizer"
  | "rap-lyric-generator"
  | "horror-story-generator"
  | "mystery-story-generator"
  | "sci-fi-story-generator"
  | "adventure-story-generator";

export const AUTH_ATTEMPT_STORAGE_KEY = "auth-funnel:pending-attempt";

export type PendingAuthAttempt = {
  source: AuthSource;
  action: AuthAction;
  provider: AuthProvider;
  sourcePage?: AuthSourcePage;
  variant?: string;
  startedAt: number;
};

export type AuthIntent = {
  source: AuthSource;
  action: AuthAction;
  sourcePage?: AuthSourcePage;
  redirectTo?: string;
  context?: string;
  metadata?: Record<string, unknown>;
};

export type AuthIntentInput = Partial<Pick<AuthIntent, "action">> &
  Pick<AuthIntent, "source"> &
  Omit<AuthIntent, "source" | "action">;

export function normalizeAuthIntent(input: AuthIntentInput): AuthIntent {
  return {
    source: input.source,
    action: input.action || "sign_in",
    ...(input.sourcePage ? { sourcePage: input.sourcePage } : {}),
    ...(input.redirectTo ? { redirectTo: input.redirectTo } : {}),
    ...(input.context ? { context: input.context } : {}),
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };
}

export function buildAuthTrackingPayload(
  intent: Pick<AuthIntent, "source" | "action" | "context"> & {
    sourcePage?: AuthSourcePage;
    provider?: AuthProvider;
    locale?: string;
    reason?: string;
    modalVariant?: string;
    metadata?: Record<string, unknown>;
  }
) {
  const metadataContext = intent.metadata?.context;
  const context =
    intent.context ||
    (typeof metadataContext === "string" ? metadataContext : undefined);

  return {
    source: intent.source,
    action: intent.action,
    ...(intent.sourcePage ? { source_page: intent.sourcePage } : {}),
    ...(intent.provider ? { provider: intent.provider } : {}),
    ...(context ? { context } : {}),
    ...(intent.locale ? { locale: intent.locale } : {}),
    ...(intent.reason ? { reason: intent.reason } : {}),
    ...(intent.modalVariant ? { modal_variant: intent.modalVariant } : {}),
  };
}

export function writePendingAuthAttempt(attempt: PendingAuthAttempt) {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(
      AUTH_ATTEMPT_STORAGE_KEY,
      JSON.stringify(attempt)
    );
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }
}

export function readPendingAuthAttempt(): PendingAuthAttempt | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(AUTH_ATTEMPT_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<PendingAuthAttempt>;
    if (
      !parsed.source ||
      !parsed.action ||
      !parsed.provider ||
      typeof parsed.startedAt !== "number" ||
      Date.now() - parsed.startedAt > 15 * 60 * 1000
    ) {
      return null;
    }

    return {
      source: parsed.source,
      action: parsed.action,
      provider: parsed.provider,
      ...(parsed.sourcePage ? { sourcePage: parsed.sourcePage } : {}),
      ...(typeof parsed.variant === "string" && parsed.variant
        ? { variant: parsed.variant }
        : {}),
      startedAt: parsed.startedAt,
    } as PendingAuthAttempt;
  } catch {
    return null;
  }
}

export function clearPendingAuthAttempt() {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(AUTH_ATTEMPT_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup failures.
  }
}
