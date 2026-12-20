"use client";

import AiWriteBreadcrumb from "@/components/blocks/breadcrumb/ai-write-breadcrumb";
import GeneratorNavTabs from "@/components/generator-nav-tabs";

import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { getContentModerationMessage, isContentModerationPayload } from "@/lib/content-moderation";
import { ArrowRight, Check, Copy, CornerDownRight, FileText, RefreshCw, Sparkles, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import TurnstileInvisible, {
  TurnstileInvisibleHandle,
} from "@/components/TurnstileInvisible";
import {
  STORY_CONTINUER_DIRECTIONS,
  STORY_CONTINUER_GUIDANCE_LIMIT,
  STORY_CONTINUER_LENGTHS,
  STORY_CONTINUER_TEXT_LIMIT,
  type StoryContinuerDirection,
  type StoryContinuerLength,
  type StoryContinuerResult,
} from "@/app/api/story-continuer/_lib";
import { countEssayWords } from "@/app/api/essay-extender/_lib";
import {
  buildContinueIntentPayload,
  CONTINUE_INTENT_KEY,
  GENERATOR_PREFILL_KEY,
  plainTextToEditorHtml,
} from "@/components/ai-write/workbench/continue-intent";
import { shouldGateAnonymousContinue } from "@/components/ai-write/workbench/_lib";
import type { StoryContinuerPage } from "@/types/blocks/story-continuer";
import { useRouter } from "@/i18n/navigation";
import { useAppContext } from "@/contexts/app";
import { useOpenPanel } from "@openpanel/nextjs";
import { useCreativeQuotaPage } from "@/hooks/useCreativeQuotaPage";
import { CreativeQuotaHint } from "@/components/blocks/creative-quota-hint";
import { CreativeQuotaPaywall } from "@/components/blocks/creative-quota-paywall";
import {
  buildActivationTrackingPayload,
  getWordCountBucket,
} from "@/lib/activation-funnel";
import { notifyValueMoment } from "@/lib/value-moment";

interface StoryContinuerProps {
  section: StoryContinuerPage;
}

const PAGE_KEY = "story-continuer";
const STORY_TAIL_PREVIEW = 280;

const LOADING_GLYPHS = ["✎", "…", "❝", "❞", "§", "¶", "—", "✦"];

export default function StoryContinuer({ section }: StoryContinuerProps) {
  const router = useRouter();
  const { user, requireAuth, setSignModalContext } = useAppContext();
  const { track } = useOpenPanel();
  const creativeQuota = useCreativeQuotaPage(PAGE_KEY);

  const [storyText, setStoryText] = useState("");
  const [direction, setDirection] = useState<StoryContinuerDirection>("natural");
  const [length, setLength] = useState<StoryContinuerLength>("medium");
  const [nextBeat, setNextBeat] = useState("");
  const [keepConsistent, setKeepConsistent] = useState("");
  const [selectedModel, setSelectedModel] = useState<"fast" | "creative">("fast");
  const [result, setResult] = useState<StoryContinuerResult | null>(null);
  const [submittedStoryText, setSubmittedStoryText] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const turnstileRef = useRef<TurnstileInvisibleHandle>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const t = useCallback(
    (path: string) => {
      const keys = path.split(".");
      let value = section as unknown as Record<string, unknown>;
      for (const key of keys) {
        value = value?.[key] as Record<string, unknown>;
      }
      return (value as unknown as string) || path;
    },
    [section]
  );

  const titleParts = useMemo(() => {
    const fullTitle = t("ui.title");
    const highlight = t("ui.title_highlight");
    if (highlight && highlight !== "ui.title_highlight" && fullTitle.includes(highlight)) {
      const idx = fullTitle.indexOf(highlight);
      return {
        before: fullTitle.slice(0, idx),
        after: fullTitle.slice(idx + highlight.length),
        highlight,
      };
    }
    return { before: fullTitle, after: "", highlight: "" };
  }, [t]);

  const trimmedLength = storyText.trim().length;
  const isOverLimit = trimmedLength > STORY_CONTINUER_TEXT_LIMIT;
  const isGuidanceOverLimit =
    nextBeat.trim().length > STORY_CONTINUER_GUIDANCE_LIMIT ||
    keepConsistent.trim().length > STORY_CONTINUER_GUIDANCE_LIMIT;
  const canGenerate = trimmedLength > 0 && !isOverLimit && !isGuidanceOverLimit && !isGenerating;

  const storyTail = useMemo(() => {
    if (submittedStoryText.length <= STORY_TAIL_PREVIEW) return submittedStoryText;
    return `…${submittedStoryText.slice(-STORY_TAIL_PREVIEW).trimStart()}`;
  }, [submittedStoryText]);

  const trackingPayload = useCallback(
    (action: string) => ({
      ...buildActivationTrackingPayload({
        sourcePage: PAGE_KEY,
        loggedIn: Boolean(user),
        action,
        model: selectedModel,
        contentType: "story",
      }),
      direction,
      length,
      has_next_beat: Boolean(nextBeat.trim()),
      has_keep_consistent: Boolean(keepConsistent.trim()),
      source_word_count_bucket: getWordCountBucket(countEssayWords(storyText)),
    }),
    [user, selectedModel, direction, length, nextBeat, keepConsistent, storyText]
  );

  const validateBeforeSubmit = useCallback(() => {
    const trimmed = storyText.trim();
    if (!trimmed) {
      toast.error(t("validation.enter_story_text"));
      return false;
    }
    if (trimmed.length > STORY_CONTINUER_TEXT_LIMIT) {
      toast.error(t("validation.story_text_too_long"));
      return false;
    }
    if (
      nextBeat.trim().length > STORY_CONTINUER_GUIDANCE_LIMIT ||
      keepConsistent.trim().length > STORY_CONTINUER_GUIDANCE_LIMIT
    ) {
      toast.error(t("validation.guidance_too_long"));
      return false;
    }
    return true;
  }, [storyText, nextBeat, keepConsistent, t]);

  const handleTurnstileSuccess = useCallback(
    async (turnstileToken: string) => {
      try {
        const submittedStory = storyText.trim();
        setSubmittedStoryText(submittedStory);
        const response = await fetch("/api/story-continuer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storyText: submittedStory,
            direction,
            length,
            nextBeat: nextBeat.trim(),
            keepConsistent: keepConsistent.trim(),
            model: selectedModel,
            turnstileToken,
          }),
        });

        const body = (await response.json()) as {
          code?: number;
          message?: string;
          data?: StoryContinuerResult;
        };

        if (!response.ok) {
          if (creativeQuota.handleQuotaError(response.status, body)) return;
          if (isContentModerationPayload(body)) {
            toast.error(getContentModerationMessage(body, t("errors.generation_failed")));
            return;
          }
          throw new Error(body.message || `HTTP ${response.status}`);
        }
        if (body.code !== 0 || !body.data?.continuation) {
          throw new Error(body.message || "Generation failed");
        }

        setResult(body.data);
        if (selectedModel === "creative") creativeQuota.increment();
        else notifyValueMoment({ sourcePage: "story-continuer", model: selectedModel });
        track("story_continuer_generation_succeeded", trackingPayload("generation_succeeded"));
        setTimeout(() => {
          resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 250);
      } catch {
        toast.error(t("errors.generation_failed"));
        track("story_continuer_generation_failed", trackingPayload("generation_failed"));
      } finally {
        setIsGenerating(false);
      }
    },
    [storyText, direction, length, nextBeat, keepConsistent, selectedModel, creativeQuota, t, track, trackingPayload]
  );

  const handleGenerate = useCallback(() => {
    if (!validateBeforeSubmit()) return;
    if (
      creativeQuota.guardAnonymousCreativeQuota({
        selectedModel,
        message: t("errors.generation_failed"),
      }) ||
      creativeQuota.guardCreativeCreditQuota({ selectedModel })
    ) {
      return;
    }
    setResult(null);
    setCopied(false);
    setIsGenerating(true);
    track("story_continuer_generation_started", trackingPayload("generation_started"));
    if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
      void handleTurnstileSuccess("");
      return;
    }
    turnstileRef.current?.execute();
  }, [validateBeforeSubmit, selectedModel, creativeQuota, t, track, trackingPayload, handleTurnstileSuccess]);

  const handleTurnstileError = useCallback(() => {
    setIsGenerating(false);
    toast.error(t("errors.generation_failed"));
    track("story_continuer_generation_failed", trackingPayload("generation_failed"));
  }, [t, track, trackingPayload]);

  const handleCopyResult = useCallback(async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.continuation);
    } catch {
      toast.error(t("errors.copy_failed"));
      return;
    }
    setCopied(true);
    toast.success(t("success.result_copied"));
    track("story_continuer_result_copied", trackingPayload("result_copied"));
  }, [result, t, track, trackingPayload]);

  const handleAppend = useCallback(() => {
    if (!result) return;
    setStoryText(`${storyText.trim()}\n\n${result.continuation}`);
    setResult(null);
    setCopied(false);
    toast.success(t("success.appended"));
    track("story_continuer_result_appended", trackingPayload("result_appended"));
  }, [result, storyText, t, track, trackingPayload]);

  // The draft is what the writer sees in the textarea, plus any continuation
  // not yet appended. The handoff stays available even when the combined draft
  // exceeds the input limit, so long stories can always leave for AI Write.
  const handoffPlainText = useMemo(() => {
    const draft = storyText.trim();
    if (!draft) return "";
    return result ? `${draft}\n\n${result.continuation}` : draft;
  }, [storyText, result]);

  const handleContinueToAiWrite = useCallback(() => {
    if (!handoffPlainText) return;
    const firstLine = storyText.split("\n").find((line) => line.trim()) ?? "";
    const payload = buildContinueIntentPayload({
      source: PAGE_KEY,
      entryMode: user ? "direct" : "post_auth",
      title: firstLine,
      content: plainTextToEditorHtml(handoffPlainText),
      plainText: handoffPlainText,
    });

    try {
      window.localStorage.setItem(CONTINUE_INTENT_KEY, JSON.stringify(payload));
      window.localStorage.setItem(GENERATOR_PREFILL_KEY, JSON.stringify(payload.prefill));
    } catch {
      // Navigation must still work if storage is unavailable.
    }

    track("continue_ai_write_cta_click", {
      source_page: PAGE_KEY,
      logged_in: Boolean(user),
      cta_variant: "prefill_story_and_continuation",
    });

    if (shouldGateAnonymousContinue({ hasUser: Boolean(user), hasGeneratedContent: Boolean(handoffPlainText) })) {
      setSignModalContext({
        mode: "continue-ai-write",
        source: payload.source,
        redirectTo: payload.redirectTo,
      });
      requireAuth({
        source: "ai_write",
        action: "continue_writing",
        sourcePage: PAGE_KEY,
      });
      return;
    }

    router.push(payload.redirectTo as never);
  }, [handoffPlainText, storyText, user, track, setSignModalContext, requireAuth, router]);

  const selectClassName = "h-11 w-full rounded-lg border-border/50 bg-background sm:pointer-fine:h-9";
  const guidanceClassName =
    "min-h-[72px] resize-y rounded-xl border-border/50 bg-background p-3 text-base leading-relaxed focus-visible:border-primary/50 focus-visible:ring-primary/20";

  return (
    <div id="story_continuer" className="relative bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-0 inset-x-0 h-[500px] bg-gradient-to-b from-primary/[0.04] via-primary/[0.02] to-transparent" />
        <div className="absolute inset-0 opacity-[0.04] dark:opacity-[0.05]" style={{ backgroundImage: "var(--bg-grid)", backgroundSize: "40px 40px" }} />
      </div>
      <TurnstileInvisible
        ref={turnstileRef}
        onSuccess={handleTurnstileSuccess}
        onError={handleTurnstileError}
      />

      <main className="relative container max-w-6xl mx-auto px-4 py-12 sm:py-16 lg:py-20">
        <div className="mb-10">
          <AiWriteBreadcrumb
            homeText={t("ui.breadcrumb_home")}
            currentText={t("ui.breadcrumb_current")}
          />
        </div>

        <div className="relative mx-auto max-w-2xl text-center">
          <span className="relative z-10 inline-flex items-center gap-2 rounded-full border border-border/25 bg-background/80 px-4 py-1.5 text-[10px] uppercase tracking-[0.2em] font-semibold text-muted-foreground mb-5">
            <span className="inline-block size-1.5 rounded-full bg-primary/50 opacity-60" />
            {t("ui.eyebrow")}
          </span>
          <h1 className="relative z-10 mt-4 font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem] lg:leading-[1.15]">
            {titleParts.before}
            {titleParts.highlight && (
              <span className="text-gradient-ember italic">{titleParts.highlight}</span>
            )}
            {titleParts.after}
          </h1>
          <p className="relative z-10 mx-auto mt-4 max-w-xl text-base font-light leading-relaxed text-muted-foreground/80 sm:text-lg">
            {t("ui.subtitle")}
          </p>
        </div>

        <div className="my-8 h-px bg-gradient-to-r from-transparent via-border to-transparent" />

        <GeneratorNavTabs />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
          <div className="space-y-4 rounded-3xl border border-border/50 bg-card p-6 shadow-sm lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto custom-scrollbar">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="story-continuer-text" className="text-sm font-semibold text-foreground">
                  {t("ui.story_text_label")} <span className="text-primary">*</span>
                </Label>
                <span
                  className={`text-[11px] tabular-nums ${isOverLimit ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {trimmedLength.toLocaleString()} / {STORY_CONTINUER_TEXT_LIMIT.toLocaleString()}
                </span>
              </div>
              <Textarea
                id="story-continuer-text"
                value={storyText}
                onChange={(event) => setStoryText(event.target.value)}
                placeholder={t("placeholders.story_text")}
                aria-describedby="story-continuer-text-hint story-continuer-counter"
                aria-invalid={isOverLimit}
                disabled={isGenerating}
                className="min-h-[220px] resize-y rounded-xl border-border/50 bg-background p-4 text-base leading-relaxed focus-visible:border-primary/50 focus-visible:ring-primary/20"
              />
              <div className="space-y-1">
                <p id="story-continuer-text-hint" className="text-xs text-muted-foreground">
                  {t("ui.story_text_hint")}
                </p>
                <p id="story-continuer-counter" className="text-xs text-muted-foreground">
                  {t("ui.character_limit_hint")}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label className="text-xs font-medium tracking-wide text-muted-foreground">
                  {t("ui.direction_label")}
                </Label>
                <Select
                  value={direction}
                  onValueChange={(value) => setDirection(value as StoryContinuerDirection)}
                  disabled={isGenerating}
                >
                  <SelectTrigger aria-label={t("ui.direction_label")} className={selectClassName}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STORY_CONTINUER_DIRECTIONS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`directions.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-medium tracking-wide text-muted-foreground">
                  {t("ui.length_label")}
                </Label>
                <Select
                  value={length}
                  onValueChange={(value) => setLength(value as StoryContinuerLength)}
                  disabled={isGenerating}
                >
                  <SelectTrigger aria-label={t("ui.length_label")} className={selectClassName}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STORY_CONTINUER_LENGTHS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`lengths.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="story-continuer-next-beat" className="text-xs font-medium tracking-wide text-muted-foreground">
                {t("ui.next_beat_label")}
              </Label>
              <Textarea
                id="story-continuer-next-beat"
                value={nextBeat}
                onChange={(event) => setNextBeat(event.target.value)}
                placeholder={t("placeholders.next_beat")}
                aria-invalid={nextBeat.trim().length > STORY_CONTINUER_GUIDANCE_LIMIT}
                disabled={isGenerating}
                className={guidanceClassName}
              />
              <p className="text-xs text-muted-foreground">{t("ui.next_beat_hint")}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="story-continuer-keep" className="text-xs font-medium tracking-wide text-muted-foreground">
                {t("ui.keep_consistent_label")}
              </Label>
              <Textarea
                id="story-continuer-keep"
                value={keepConsistent}
                onChange={(event) => setKeepConsistent(event.target.value)}
                placeholder={t("placeholders.keep_consistent")}
                aria-invalid={keepConsistent.trim().length > STORY_CONTINUER_GUIDANCE_LIMIT}
                disabled={isGenerating}
                className={guidanceClassName}
              />
              <p className="text-xs text-muted-foreground">{t("ui.keep_consistent_hint")}</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-medium tracking-wide text-muted-foreground">
                {t("ui.ai_model_label")}
              </Label>
              <Select
                value={selectedModel}
                onValueChange={(value) => setSelectedModel(value as "fast" | "creative")}
                disabled={isGenerating}
              >
                <SelectTrigger aria-label={t("ui.ai_model_label")} className={selectClassName}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fast">
                    <span className="flex items-center gap-1.5">
                      <Zap className="size-3.5" aria-hidden="true" />
                      {t("ai_models.fast")}
                    </span>
                  </SelectItem>
                  <SelectItem value="creative">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      {t("ai_models.creative")}
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {selectedModel === "creative"
                  ? t("ai_models.creative_description")
                  : t("ai_models.fast_description")}
              </p>
            </div>

            <Button
              type="button"
              onClick={handleGenerate}
              disabled={!canGenerate}
              className="w-full min-h-12 bg-primary text-base font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:bg-primary/90 disabled:opacity-60"
            >
              <Sparkles
                className={`mr-2 size-5 shrink-0 ${isGenerating ? "animate-pulse" : ""}`}
                aria-hidden="true"
              />
              {isGenerating
                ? t("ui.generating")
                : selectedModel === "creative" && creativeQuota.anonymousCreativeExhausted
                  ? t("ui.sign_in_to_continue")
                  : t("ui.generate")}
            </Button>
            <CreativeQuotaHint
              pageKey={PAGE_KEY}
              selectedModel={selectedModel}
              used={creativeQuota.used}
              limit={creativeQuota.limit}
              creditCost={creativeQuota.creditCost}
              className="mt-3"
            />
          </div>

          <div className="relative">
            <div
              ref={resultRef}
              aria-live="polite"
              className="flex flex-col overflow-hidden rounded-3xl border border-border/50 bg-card shadow-sm lg:absolute lg:inset-0"
            >
              <div className="flex items-center gap-3 border-b border-border/40 px-6 py-4 sm:px-8">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <FileText className="size-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">{t("ui.result_title")}</h2>
                {result && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleCopyResult}
                    aria-label={t("ui.copy_result")}
                    className="ml-auto size-11 shrink-0"
                  >
                    {copied ? (
                      <Check className="size-4 text-primary" aria-hidden="true" />
                    ) : (
                      <Copy className="size-4" aria-hidden="true" />
                    )}
                  </Button>
                )}
              </div>

              <div className="custom-scrollbar max-h-[70dvh] min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8 lg:max-h-none">
                {isGenerating ? (
                  <div className="flex min-h-[240px] flex-col items-center justify-center gap-5 text-center opacity-70">
                    <div aria-hidden="true" className="relative flex h-16 w-16 items-center justify-center">
                      {LOADING_GLYPHS.map((glyph, i) => (
                        <span
                          key={glyph}
                          className="rewrite-loading-glyph absolute font-display text-4xl text-primary"
                          style={{ "--glyph-index": i } as CSSProperties}
                        >
                          {glyph}
                        </span>
                      ))}
                    </div>
                    <p className="text-sm font-medium">{t("ui.generating")}</p>
                  </div>
                ) : result ? (
                  <div className="space-y-5">
                    <div className="rounded-xl border border-dashed border-border/50 bg-background/60 p-4">
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t("ui.story_so_far")}
                      </h3>
                      <p dir="auto" className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                        {storyTail}
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <CornerDownRight className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <p dir="auto" className="whitespace-pre-wrap break-words font-serif text-base leading-8 text-foreground/90">
                        {result.continuation}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-[240px] flex-col items-center justify-center gap-4 text-center opacity-60">
                    <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/5">
                      <FileText className="size-7 text-primary/50" aria-hidden="true" />
                    </div>
                    <p className="mx-auto max-w-xs text-sm text-muted-foreground">{t("ui.output_empty")}</p>
                    <p className="mx-auto max-w-xs text-xs text-muted-foreground/70">{t("ui.output_empty_hint")}</p>
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-border/40 px-6 py-4 sm:px-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleGenerate}
                    disabled={!result || !canGenerate}
                    className="min-h-11 w-full sm:w-auto"
                  >
                    <RefreshCw className="mr-2 size-4" aria-hidden="true" />
                    {t("ui.regenerate")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAppend}
                    disabled={!result || isGenerating}
                    className="min-h-11 w-full sm:w-auto"
                  >
                    <CornerDownRight className="mr-2 size-4" aria-hidden="true" />
                    {t("ui.append_and_continue")}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleContinueToAiWrite}
                    disabled={!handoffPlainText || isGenerating}
                    className="min-h-11 w-full sm:ml-auto sm:w-auto"
                  >
                    {t("ui.continue_ai_write")}
                    <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                  </Button>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{t("ui.continue_hint")}</p>
              </div>
            </div>
          </div>
        </div>
      </main>
      <CreativeQuotaPaywall
        open={creativeQuota.paywallOpen}
        onClose={() => creativeQuota.setPaywallOpen(false)}
        sourcePage={PAGE_KEY}
      />
    </div>
  );
}
