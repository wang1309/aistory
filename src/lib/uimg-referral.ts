export type UimgVisualKind = "story" | "comic";

const UIMG_HOME_URL = "https://uimg.app/";
const MAX_IDEA_CHARS = 520;

function normalizeIdea(idea: string): string {
  const normalized = idea.replace(/\s+/g, " ").trim();
  return Array.from(normalized).slice(0, MAX_IDEA_CHARS).join("");
}

export function buildUimgVisualPrompt({
  idea,
  kind,
}: {
  idea: string;
  kind: UimgVisualKind;
}): string {
  const normalizedIdea = normalizeIdea(idea);
  if (!normalizedIdea) return "";

  if (kind === "comic") {
    return `Transform the reference image into a comic panel or storyboard frame inspired by this scene: "${normalizedIdea}". Use expressive characters, clear action, strong panel composition, and visual storytelling while preserving the reference image's main subject.`;
  }

  return `Transform the reference image into a cinematic story cover or scene illustration inspired by this idea: "${normalizedIdea}". Emphasize mood, setting, character emotion, and visual symbolism while preserving the reference image's main subject.`;
}

export function buildUimgReferralUrl({
  idea,
  kind,
  sourcePage,
  locale,
}: {
  idea: string;
  kind: UimgVisualKind;
  sourcePage: string;
  locale?: string;
}): string {
  const prompt = buildUimgVisualPrompt({ idea, kind });
  const url = new URL(UIMG_HOME_URL);

  if (locale?.toLowerCase().startsWith("zh")) {
    url.pathname = "/zh";
  }
  if (prompt) {
    url.searchParams.set("prompt", prompt);
  }
  url.searchParams.set("utm_source", "aistory");
  url.searchParams.set("utm_medium", "cross_site");
  url.searchParams.set("utm_campaign", "story_visuals");
  url.searchParams.set("utm_content", sourcePage);
  url.searchParams.set("utm_term", kind);
  url.hash = "generator";

  return url.toString();
}
