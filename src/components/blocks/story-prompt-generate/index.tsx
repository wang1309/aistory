"use client";

import GeneratorNavTabs from "@/components/generator-nav-tabs";
import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "sonner";
import { getContentModerationMessage, isContentModerationPayload } from "@/lib/content-moderation";
import { useLocale } from "next-intl";
import confetti from "canvas-confetti";
import { cn } from "@/lib/utils";
import { 
  ChevronDown, 
  Settings2, 
  Sparkles, 
  Palette,
  Copy, 
  RefreshCw, 
  Lightbulb,
  Wand2,
  ArrowRight,
  Check,
  Zap
} from "lucide-react";
import TurnstileInvisible, { TurnstileInvisibleHandle } from "@/components/TurnstileInvisible";
import { GeneratorShortcutHints } from "@/components/generator-shortcut-hints";
import { useCreativeQuotaPage } from "@/hooks/useCreativeQuotaPage";
import { CreativeQuotaHint } from "@/components/blocks/creative-quota-hint";
import { CreativeQuotaPaywall } from "@/components/blocks/creative-quota-paywall";
import { getCreativeQuotaLimitReachedMessage } from "@/lib/creative-quota-core";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import type { StoryPromptGenerate as StoryPromptGenerateType } from "@/types/blocks/story-prompt-generate";
import { LANGUAGE_OPTIONS } from "@/lib/language-options";
import Link from "next/link";
import StoryPromptBreadcrumb from "./breadcrumb";

interface StoryPromptGenerateProps {
  section?: StoryPromptGenerateType;
}

type PromptItem = {
  title?: string;
  prompt?: string;
  hook?: string;
  [key: string]: any;
};

type PromptDisplay = {
  title?: string;
  prompt: string;
  hook?: string;
};

// Genre options with icons
const GENRE_OPTIONS = [
  { id: "fantasy" },
  { id: "scifi" },
  { id: "romance" },
  { id: "thriller" },
  { id: "mystery" },
  { id: "horror" },
  { id: "adventure" },
  { id: "historical" },
  { id: "urban" },
  { id: "comedy" },
  { id: "drama" },
  { id: "xianxia" },
];

// Length options
const LENGTH_OPTIONS = ["short", "medium", "long"] as const;

// Tone options
const TONE_OPTIONS = [
  { id: "light" },
  { id: "healing" },
  { id: "dark" },
  { id: "passionate" },
  { id: "realistic" },
  { id: "suspenseful" },
  { id: "romantic" },
  { id: "epic" },
];

// Worldview options
const WORLDVIEW_OPTIONS = [
  "realistic",
  "near_future",
  "high_fantasy",
  "cultivation",
  "cyberpunk",
  "post_apocalyptic",
  "steampunk",
  "mythology",
];

// Conflict options
const CONFLICT_OPTIONS = [
  "person_vs_person",
  "person_vs_society",
  "person_vs_nature",
  "person_vs_self",
  "person_vs_fate",
  "multi_conflict",
];

// Audience options
const AUDIENCE_OPTIONS = [
  "children",
  "teen",
  "young_adult",
  "adult",
  "mature",
  "all_ages",
];

export default function StoryPromptGenerate({ section }: StoryPromptGenerateProps) {
  const locale = useLocale();
  const reduceMotion = useReducedMotion();

  // Helper function to get nested translations
  const t = (path: string) => {
    const keys = path.split(".");
    let value = section as any;
    for (const key of keys) {
      value = value?.[key];
    }
    return value || path;
  };

  const fullTitle = section?.header?.title ?? "";
  const titleHighlight = section?.header?.title_highlight ?? "";
  const titleParts = useMemo(() => {
    if (titleHighlight && fullTitle.includes(titleHighlight)) {
      const idx = fullTitle.indexOf(titleHighlight);
      return {
        before: fullTitle.slice(0, idx),
        highlight: titleHighlight,
        after: fullTitle.slice(idx + titleHighlight.length),
      };
    }
    return { before: fullTitle, highlight: "", after: "" };
  }, [fullTitle, titleHighlight]);

  // State
  const [selectedGenres, setSelectedGenres] = useState<string[]>(["fantasy"]);
  const [selectedLength, setSelectedLength] = useState<string>("medium");
  const [selectedTone, setSelectedTone] = useState<string>("light");
  const [selectedLanguage, setSelectedLanguage] = useState(locale);
  const [selectedModel, setSelectedModel] = useState<string>("standard");

  const creativeQuota = useCreativeQuotaPage("story-prompt-generator");
  const activeQuota = creativeQuota.forModel(selectedModel);
  
  // Advanced options
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [worldview, setWorldview] = useState<string>("");
  const [protagonist, setProtagonist] = useState("");
  const [goal, setGoal] = useState("");
  const [conflict, setConflict] = useState<string>("");
  const [constraints, setConstraints] = useState("");
  const [audience, setAudience] = useState<string>("");

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedContent, setGeneratedContent] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [promptList, setPromptList] = useState<PromptItem[]>([]);

  const turnstileRef = useRef<TurnstileInvisibleHandle>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const outputScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!generatedContent || !isGenerating) return;
    const container = outputScrollRef.current;
    if (!container) return;

    container.scrollTop = container.scrollHeight;
  }, [generatedContent, isGenerating]);

  useEffect(() => {
    if (!generatedContent) return;
    if (typeof window === "undefined") return;
    if (window.innerWidth >= 1024) return;
    if (!resultRef.current) return;

    resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [generatedContent]);

  // Toggle genre selection
  const toggleGenre = useCallback((genreId: string) => {
    setSelectedGenres(prev => {
      if (prev.includes(genreId)) {
        // Don't allow deselecting if it's the last one
        if (prev.length === 1) return prev;
        return prev.filter(g => g !== genreId);
      }
      // Max 3 genres
      if (prev.length >= 3) {
        return [...prev.slice(1), genreId];
      }
      return [...prev, genreId];
    });
  }, []);

  // Handle generate click
  const handleGenerateClick = useCallback(() => {
    if (selectedGenres.length === 0) {
      toast.error(t("toasts.no_genre"));
      return;
    }

    if (
      creativeQuota.guardAnonymousCreativeQuota({
        selectedModel,
        message: getCreativeQuotaLimitReachedMessage(locale),
      }) ||
      creativeQuota.guardCreativeCreditQuota({ selectedModel })
    ) {
      return;
    }

    setIsGenerating(true);
    turnstileRef.current?.execute();
  }, [selectedGenres, section, creativeQuota, selectedModel, locale]);

  // Handle verification success
  const handleVerificationSuccess = useCallback(async (turnstileToken: string) => {
    const tryParsePromptArray = (raw: string): PromptItem[] => {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      // 抽取首尾中括号之间的 JSON 片段，容错模型额外输出
      const jsonMatch = trimmed.match(/\[[\s\S]*\]/);
      const jsonText = jsonMatch ? jsonMatch[0] : trimmed;
      try {
        const parsed = JSON.parse(jsonText);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    setIsGenerating(true);
    setGeneratedContent("");
    setPromptList([]);

    try {
      const requestBody = {
        genres: selectedGenres,
        length: selectedLength,
        tone: selectedTone,
        locale: selectedLanguage,
        model: selectedModel,
        worldview: worldview || undefined,
        protagonist: protagonist || undefined,
        goal: goal || undefined,
        conflict: conflict || undefined,
        constraints: constraints || undefined,
        audience: audience || undefined,
        count: 5,
        turnstileToken,
      };

      const response = await fetch("/api/story-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        if (creativeQuota.handleQuotaError(response.status, errorData)) return;
        if (isContentModerationPayload(errorData)) {
          toast.error(getContentModerationMessage(errorData, t("toasts.generation_failed")));
          return;
        }
        throw new Error(errorData?.message || `HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let accumulatedContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.trim().startsWith('0:"')) {
            try {
              const content = line
                .slice(3, -1)
                .replace(/\\n/g, "\n")
                .replace(/\\"/g, '"')
                .replace(/\\\\/g, "\\");

              accumulatedContent += content;
              setGeneratedContent(accumulatedContent);
            } catch (e) {
              console.error("Parse error:", e);
            }
          }
        }
      }

      if (accumulatedContent.trim()) {
        // Try parsing JSON array result（容错提取）
        const parsedList = tryParsePromptArray(accumulatedContent);
        setPromptList(parsedList);

        confetti({
          particleCount: 60,
          spread: 50,
          origin: { y: 0.6 },
          colors: ["#ea580c", "#f97316", "#fb923c"],
        });
        toast.success(t("toasts.prompt_generated"));
        creativeQuota.increment(selectedModel);
        
        // Scroll to results on mobile
        if (window.innerWidth < 1024 && resultRef.current) {
          setTimeout(() => {
            resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 300);
        }
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast.error(t("toasts.generation_failed"));
    } finally {
      setIsGenerating(false);
    }
  }, [selectedGenres, selectedLength, selectedTone, selectedLanguage, selectedModel, worldview, protagonist, goal, conflict, constraints, audience, creativeQuota]);

  const handleTurnstileSuccess = useCallback((token: string) => {
    handleVerificationSuccess(token);
  }, [handleVerificationSuccess]);

  const handleTurnstileError = useCallback(() => {
    setIsGenerating(false);
    toast.error(t("toasts.generation_failed"));
  }, [section]);

  // Copy single prompt
  const handleCopyPrompt = useCallback((text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    toast.success(t("toasts.copied"));
    setTimeout(() => setCopiedIndex(null), 2000);
  }, [section]);

  // Copy all content
  const handleCopyAll = useCallback(() => {
    const text =
      promptList.length > 0
        ? promptList
            .map((item) => item.prompt || item.title || "")
            .filter(Boolean)
            .join("\n\n")
        : generatedContent;
    navigator.clipboard.writeText(text);
    toast.success(t("toasts.copied"));
  }, [generatedContent, promptList]);

  // Clear results
  const handleClear = useCallback(() => {
    setGeneratedContent("");
    setPromptList([]);
  }, []);

  // Refresh (regenerate)
  const handleRefresh = useCallback(() => {
    handleGenerateClick();
  }, [handleGenerateClick]);

  const handleUsePromptClick = useCallback((promptText: string) => {
    if (!promptText.trim()) return;
    if (typeof window === "undefined") return;

    try {
      const payload = {
        prompt: promptText.trim(),
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem("story-generator:prefill-prompt", JSON.stringify(payload));
    } catch {
    }
  }, []);

  const promptItems: PromptDisplay[] = useMemo(() => {
    // 优先使用已解析好的 JSON 数组
    if (promptList.length > 0) {
      return promptList
        .map((item) => ({
          title: item.title,
          prompt: (item.prompt || "").trim(),
          hook: item.hook,
        }))
        .filter((p) => p.prompt);
    }

    // 没有结构化结果时，按段落拆分文本作为兜底
    if (!generatedContent.trim()) return [];

    return generatedContent
      .split(/\n{2,}/)
      .map((item) => item.trim())
      .filter(Boolean)
      .map((text) => ({ prompt: text }));
  }, [generatedContent, promptList]);

  return (
    <div id="story_prompt_generator" className="min-h-screen overflow-hidden bg-background text-foreground selection:bg-primary/20">
      {/* Subtle warm top glow + dot texture */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_900px_400px_at_50%_0%,oklch(0.97_0_0),transparent)] dark:bg-[radial-gradient(ellipse_900px_400px_at_50%_0%,oklch(0.17_0_0),transparent)]" />
        <div className="absolute top-0 inset-x-0 h-[500px] bg-gradient-to-b from-primary/[0.04] via-primary/[0.02] to-transparent" />
        <div className="absolute inset-0 opacity-[0.04] dark:opacity-[0.05]" style={{ backgroundImage: 'var(--bg-grid)', backgroundSize: '40px 40px' }} />
      </div>

      <TurnstileInvisible
        ref={turnstileRef}
        onSuccess={handleTurnstileSuccess}
        onError={handleTurnstileError}
      />

      <main className="container relative max-w-7xl mx-auto px-4 py-12 sm:py-16 lg:py-20">
        {/* Breadcrumb Navigation */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
          className="mb-8 flex justify-start"
        >
          <StoryPromptBreadcrumb
            homeText={t("ui.breadcrumb_home")}
            currentText={t("ui.breadcrumb_current")}
          />
        </motion.div>

        {/* Header */}
        <div className="relative text-center mb-14 sm:mb-18">
          {/* Ambient: idea bulb / filament forge motif */}
          <div className="pointer-events-none absolute inset-0 z-0 overflow-visible" aria-hidden>
            {/* Central incandescent bulb with filament + radial rays + halo rings (gentle glow pulse) */}
            {!reduceMotion && (
              <motion.svg
                className="absolute left-1/2 top-1/2 h-[480px] w-[480px] -translate-x-1/2 -translate-y-1/2 text-primary"
                viewBox="0 0 200 200"
                fill="none"
                aria-hidden
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: [0.65, 1, 0.65], scale: [0.98, 1, 0.98] }}
                transition={{ duration: 8, repeat: Infinity, ease: [0.32, 0.72, 0, 1] }}
              >
                {/* Halo rings */}
                <circle cx="100" cy="100" r="92" stroke="currentColor" strokeWidth="0.4" strokeDasharray="1 4" />
                <circle cx="100" cy="100" r="74" stroke="currentColor" strokeWidth="0.3" strokeDasharray="0.5 2.5" />
                <circle cx="100" cy="100" r="60" stroke="currentColor" strokeWidth="0.3" />

                {/* 11 radial light rays */}
                <g stroke="currentColor" strokeWidth="0.55" strokeLinecap="round" opacity="0.75">
                  <line x1="100" y1="14" x2="100" y2="30" />
                  <line x1="140" y1="24" x2="133" y2="38" />
                  <line x1="176" y1="60" x2="162" y2="67" />
                  <line x1="186" y1="100" x2="170" y2="100" />
                  <line x1="176" y1="140" x2="162" y2="133" />
                  <line x1="140" y1="176" x2="133" y2="162" />
                  <line x1="60" y1="176" x2="67" y2="162" />
                  <line x1="24" y1="140" x2="38" y2="133" />
                  <line x1="14" y1="100" x2="30" y2="100" />
                  <line x1="24" y1="60" x2="38" y2="67" />
                  <line x1="60" y1="24" x2="67" y2="38" />
                </g>

                {/* Bulb glass envelope */}
                <path
                  d="M 68 72 A 34 34 0 1 1 132 72 Q 134 86 130 96 L 70 96 Q 66 86 68 72 Z"
                  stroke="currentColor"
                  strokeWidth="0.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Base — screw threads */}
                <path
                  d="M 72 100 Q 72 98 74 98 L 126 98 Q 128 98 128 100 L 128 106 L 72 106 Z"
                  stroke="currentColor"
                  strokeWidth="0.5"
                  strokeLinejoin="round"
                />
                <line x1="74" y1="111" x2="126" y2="111" stroke="currentColor" strokeWidth="0.4" />
                <line x1="76" y1="116" x2="124" y2="116" stroke="currentColor" strokeWidth="0.4" />
                <path d="M 80 121 L 120 121 L 116 126 L 84 126 Z" stroke="currentColor" strokeWidth="0.5" strokeLinejoin="round" />
                <path d="M 86 129 L 114 129 L 110 133 L 90 133 Z" stroke="currentColor" strokeWidth="0.5" fill="currentColor" fillOpacity="0.25" strokeLinejoin="round" />

                {/* Filament — zigzag W shape */}
                <path
                  d="M 82 86 L 88 70 L 92 86 L 96 70 L 100 86 L 104 70 L 108 86 L 112 70 L 118 86"
                  stroke="currentColor"
                  strokeWidth="0.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <line x1="82" y1="86" x2="82" y2="96" stroke="currentColor" strokeWidth="0.55" />
                <line x1="118" y1="86" x2="118" y2="96" stroke="currentColor" strokeWidth="0.55" />

                {/* Central glow core */}
                <circle cx="100" cy="80" r="7" fill="currentColor" opacity="0.25" />
                <circle cx="100" cy="80" r="3.2" fill="currentColor" opacity="0.7" />
              </motion.svg>
            )}

            {/* Floating question mark glyph — left (prompts are questions) */}
            {!reduceMotion && (
              <motion.div
                className="pointer-events-none absolute z-[1] text-primary"
                style={{ left: "8%", top: "28%" }}
                initial={{ opacity: 0, y: 0, rotate: -6 }}
                animate={{ opacity: [0, 0.55, 0.55, 0], y: [0, -10, 0], rotate: [-6, -2, -6] }}
                transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
                aria-hidden="true"
              >
                <span className="block font-display text-4xl italic">?</span>
              </motion.div>
            )}

            {/* Floating 4-pointed spark SVG — right */}
            {!reduceMotion && (
              <motion.div
                className="pointer-events-none absolute z-[1] text-primary"
                style={{ right: "10%", top: "34%" }}
                initial={{ opacity: 0, y: 0, rotate: 0 }}
                animate={{ opacity: [0, 0.5, 0.5, 0], y: [0, 8, 0], rotate: [0, 12, 0] }}
                transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
                aria-hidden="true"
              >
                <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
                  <path d="M 16 2 L 18 14 L 30 16 L 18 18 L 16 30 L 14 18 L 2 16 L 14 14 Z" fill="currentColor" />
                </svg>
              </motion.div>
            )}

            {/* Floating question mark — right bottom */}
            {!reduceMotion && (
              <motion.div
                className="pointer-events-none absolute z-[1] text-primary"
                style={{ right: "20%", bottom: "18%" }}
                initial={{ opacity: 0, y: 0, rotate: 4 }}
                animate={{ opacity: [0, 0.45, 0.45, 0], y: [0, -7, 0], rotate: [4, 8, 4] }}
                transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
                aria-hidden="true"
              >
                <span className="block font-display text-3xl italic">?</span>
              </motion.div>
            )}

            {/* Floating spark — left bottom */}
            {!reduceMotion && (
              <motion.div
                className="pointer-events-none absolute z-[1] text-primary"
                style={{ left: "14%", bottom: "22%" }}
                initial={{ opacity: 0, y: 0, rotate: 0 }}
                animate={{ opacity: [0, 0.4, 0.4, 0], y: [0, 6, 0], rotate: [0, -10, 0] }}
                transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
                aria-hidden="true"
              >
                <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
                  <path d="M 16 2 L 18 14 L 30 16 L 18 18 L 16 30 L 14 18 L 2 16 L 14 14 Z" fill="currentColor" />
                </svg>
              </motion.div>
            )}

            {/* Warm dust motes */}
            {!reduceMotion &&
              [
                { left: "12%", top: "18%", size: 4, delay: 0, dur: 10, peak: 0.22 },
                { left: "84%", top: "22%", size: 5, delay: 1.4, dur: 12, peak: 0.2 },
                { left: "22%", top: "72%", size: 4, delay: 2.8, dur: 9, peak: 0.18 },
                { left: "78%", top: "68%", size: 5, delay: 1.8, dur: 11, peak: 0.2 },
                { left: "32%", top: "12%", size: 4, delay: 3.5, dur: 8, peak: 0.16 },
                { left: "68%", top: "82%", size: 5, delay: 4.2, dur: 13, peak: 0.2 },
                { left: "8%", top: "52%", size: 4, delay: 2.2, dur: 9, peak: 0.18 },
                { left: "90%", top: "48%", size: 5, delay: 5, dur: 11, peak: 0.2 },
              ].map((d, i) => (
                <motion.span
                  key={i}
                  className="absolute rounded-full bg-primary"
                  style={{ left: d.left, top: d.top, width: d.size, height: d.size }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, d.peak, d.peak * 0.5, 0] }}
                  transition={{ duration: d.dur, delay: d.delay, repeat: Infinity, ease: "easeInOut" }}
                />
              ))}

            {/* Editorial watermark: question + reference + floral spark (scattered glyphs) */}
            <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none" aria-hidden="true">
              <span className="absolute left-[6%] top-[20%] font-display italic font-bold text-2xl text-primary">?</span>
              <span className="absolute right-[7%] top-[14%] font-display italic font-bold text-xl text-primary">※</span>
              <span className="absolute left-[10%] bottom-[16%] font-display italic font-bold text-lg text-primary">✺</span>
              <span className="absolute right-[9%] bottom-[18%] font-display italic font-bold text-2xl text-primary">?</span>
              <span className="absolute left-[28%] top-[8%] font-display italic font-bold text-base text-primary">※</span>
              <span className="absolute right-[26%] bottom-[6%] font-display italic font-bold text-xl text-primary">✺</span>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
            className="relative z-10 space-y-0"
          >
            {/* Double-bezel icon container */}
            <div className="flex justify-center mb-6">
              <div className="rounded-2xl border border-border/15 bg-foreground/[0.012] p-1.5 dark:bg-white/[0.015]">
                <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
                  <Lightbulb className="size-6 text-primary" />
                </div>
              </div>
            </div>

            {/* Eyebrow badge */}
            <span className="inline-flex items-center gap-2 rounded-full border border-border/25 bg-background/80 px-4 py-1.5 text-[10px] uppercase tracking-[0.2em] font-semibold text-muted-foreground mb-5">
              <span className="inline-block size-1.5 rounded-full bg-primary/50 opacity-60" />
              AI Story Tool
            </span>

            <h1 className="group relative font-display text-4xl sm:text-5xl font-bold tracking-tight text-foreground leading-[1.08] mt-4">
              <span
                className="pointer-events-none absolute -top-6 left-[18%] hidden md:block font-display text-2xl italic text-primary/0 transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:text-primary/60 dark:group-hover:text-primary/60"
                aria-hidden
              >
                ?
              </span>
              {titleParts.before}
              {titleParts.highlight && (
                <span className="text-gradient-ember italic">
                  {titleParts.highlight}
                </span>
              )}
              {titleParts.after}
              <span
                className="pointer-events-none absolute -top-6 right-[18%] hidden md:block font-display text-2xl text-primary/0 transition-all duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:text-primary/60 dark:group-hover:text-primary/60"
                aria-hidden
              >
                ※
              </span>
            </h1>

            {/* Editorial decorative anchor: question + halftone + reference + halftone + spark */}
            <div className="mt-4 mb-5 flex items-center justify-center gap-3 text-primary">
              <span className="font-display text-lg italic">?</span>
              <span className="flex h-3 items-center gap-[2px]" aria-hidden>
                <span className="size-[3px] rounded-full bg-current opacity-90" />
                <span className="size-[3px] rounded-full bg-current opacity-70" />
                <span className="size-[3px] rounded-full bg-current opacity-50" />
                <span className="size-[3px] rounded-full bg-current opacity-30" />
              </span>
              <span className="text-base leading-none">※</span>
              <span className="flex h-3 items-center gap-[2px]" aria-hidden>
                <span className="size-[3px] rounded-full bg-current opacity-30" />
                <span className="size-[3px] rounded-full bg-current opacity-50" />
                <span className="size-[3px] rounded-full bg-current opacity-70" />
                <span className="size-[3px] rounded-full bg-current opacity-90" />
              </span>
              <svg className="h-3 w-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
                <path d="M 8 0 L 9 6 L 16 8 L 9 10 L 8 16 L 7 10 L 0 8 L 7 6 Z" />
              </svg>
            </div>

            <p className="text-base sm:text-lg text-muted-foreground/65 leading-relaxed font-light max-w-xl mx-auto">
              {t("header.subtitle")}
            </p>

            {/* Theme pills: prompt archetypes */}
            {section?.ui?.theme_pills?.length ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.3, ease: [0.32, 0.72, 0, 1] }}
                className="mt-6 flex flex-wrap items-center justify-center gap-1.5"
              >
                {section.ui.theme_pills.map((pill: string, i: number) => (
                  <span
                    key={`${pill}-${i}`}
                    className="rounded-full border border-primary/20 bg-primary/[0.04] px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-primary/70"
                  >
                    {pill}
                  </span>
                ))}
              </motion.div>
            ) : null}
          </motion.div>
        </div>

        <GeneratorNavTabs />

        <div className="space-y-10">
          {/* Generator Form */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="space-y-6 max-w-3xl mx-auto"
          >
            <div className="bg-card border border-border rounded-2xl p-5 md:p-6 shadow-sm">
              
              {/* Genre Selection */}
              <div className="space-y-4">
                <Label className="text-sm font-medium text-foreground flex items-center gap-2">
                  <span className="inline-flex h-6 px-2 items-center justify-center rounded-full bg-primary/5 text-[11px] font-medium text-primary dark:bg-primary/15 dark:text-primary/15 border border-primary/80 dark:border-primary/40 tracking-wide">
                    {t("ui.genre_label")}
                  </span>
                  <span className="text-xs text-muted-foreground font-normal ml-auto">
                    {selectedGenres.length}/3
                  </span>
                </Label>
                <div className="flex flex-wrap gap-2">
                  {GENRE_OPTIONS.map((genre) => (
                    <motion.button
                      key={genre.id}
                      onClick={() => toggleGenre(genre.id)}
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      transition={{ type: "spring", stiffness: 300, damping: 22, mass: 0.4 }}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs md:text-sm font-medium border transition-colors flex items-center",
                        selectedGenres.includes(genre.id)
                          ? "bg-gradient-to-r from-primary/10 to-slate-50 dark:from-slate-900 dark:to-slate-950 border-primary text-primary shadow-sm"
                          : "bg-transparent border-border/60 text-muted-foreground hover:border-primary/60 hover:text-foreground hover:bg-primary/40 dark:hover:bg-card/60"
                      )}
                    >
                      {t(`genres.${genre.id}`)}
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="h-px bg-border/50 my-6" />

              {/* Length & Tone */}
              <div className="space-y-5">
                {/* Length */}
                <div className="space-y-3">
                  <Label className="text-xs font-medium text-muted-foreground tracking-wide">
                    {t("ui.length_label")}
                  </Label>
                  <div className="flex bg-muted/40 p-1 rounded-xl border border-border/60">
                    {LENGTH_OPTIONS.map((len) => (
                      <motion.button
                        key={len}
                        onClick={() => setSelectedLength(len)}
                        whileTap={{ scale: 0.97 }}
                        transition={{ type: "spring", stiffness: 260, damping: 20, mass: 0.4 }}
                        className={cn(
                          "flex-1 py-2 text-xs font-medium rounded-lg transition-colors flex flex-col items-center gap-0.5",
                          selectedLength === len
                            ? "bg-background text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <span>{t(`lengths.${len}`)}</span>
                        <span className="text-[10px] opacity-60">{t(`lengths.${len}_desc`)}</span>
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Tone */}
                <div className="space-y-3">
                  <Label className="text-xs font-medium text-muted-foreground tracking-wide">
                    {t("ui.tone_label")}
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {TONE_OPTIONS.map((tone) => (
                      <motion.button
                        key={tone.id}
                        onClick={() => setSelectedTone(tone.id)}
                        whileHover={{ y: -0.5 }}
                        whileTap={{ scale: 0.97 }}
                        transition={{ type: "spring", stiffness: 260, damping: 20, mass: 0.4 }}
                        className={cn(
                          "px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                          selectedTone === tone.id
                            ? "bg-primary/10 border-primary/30 text-primary"
                            : "bg-transparent border-border/50 text-muted-foreground hover:border-primary/20 hover:text-foreground"
                        )}
                      >
                        {t(`tones.${tone.id}`)}
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Language & Model */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium text-muted-foreground tracking-wide">
                      {t("ui.language_label")}
                    </Label>
                    <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
                      <SelectTrigger className="h-9 bg-card/70 border-border/60 rounded-lg">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGE_OPTIONS.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            <span className="mr-2">{lang.flag}</span>
                            {lang.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium text-muted-foreground tracking-wide">
                      AI Model
                    </Label>
                    <Select value={selectedModel} onValueChange={setSelectedModel}>
                      <SelectTrigger className="h-9 bg-card/70 border-border/60 rounded-lg">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fast">
                          <span className="flex items-center gap-2">
                            <Zap className="w-3 h-3 text-primary/50" />
                            {t("ai_models.fast")}
                          </span>
                        </SelectItem>
                        <SelectItem value="standard">
                          <span className="flex items-center gap-2">
                            <Sparkles className="w-3 h-3 text-primary/50" />
                            {t("ai_models.standard")}
                          </span>
                        </SelectItem>
                        <SelectItem value="creative">
                          <span className="flex items-center gap-2">
                            <Palette className="w-3 h-3 text-primary/50" />
                            {t("ai_models.creative")}
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <CreativeQuotaHint
                  pageKey="story-prompt-generator"
                  selectedModel={selectedModel}
                  used={activeQuota?.used ?? 0}
                  limit={activeQuota?.limit ?? null}
                  creditCost={activeQuota?.creditCost ?? null}
                />

                {/* Advanced Options */}
                <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className="w-full flex justify-between items-center px-0 pt-1 h-auto hover:bg-transparent text-xs font-medium text-muted-foreground hover:text-primary dark:hover:text-primary transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <Settings2 className="w-3.5 h-3.5" />
                        {t("ui.advanced_options")}
                      </span>
                      <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", showAdvanced && "rotate-180")} />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-4 space-y-4 data-[state=open]:animate-slide-down data-[state=closed]:animate-slide-up overflow-hidden">
                    {/* Worldview */}
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">{t("ui.worldview_label")}</Label>
                      <Select value={worldview} onValueChange={setWorldview}>
                        <SelectTrigger className="h-8 text-xs bg-card/50 border-border/50">
                          <SelectValue placeholder={t("ui.genre_placeholder")} />
                        </SelectTrigger>
                        <SelectContent>
                          {WORLDVIEW_OPTIONS.map((w) => (
                            <SelectItem key={w} value={w} className="text-xs">
                              {t(`worldviews.${w}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Protagonist */}
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">{t("ui.protagonist_label")}</Label>
                      <Input
                        value={protagonist}
                        onChange={(e) => setProtagonist(e.target.value)}
                        placeholder={t("ui.protagonist_placeholder")}
                        className="h-8 text-xs bg-card/50 border-border/50"
                      />
                    </div>

                    {/* Goal */}
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">{t("ui.goal_label")}</Label>
                      <Input
                        value={goal}
                        onChange={(e) => setGoal(e.target.value)}
                        placeholder={t("ui.goal_placeholder")}
                        className="h-8 text-xs bg-card/50 border-border/50"
                      />
                    </div>

                    {/* Conflict */}
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">{t("ui.conflict_label")}</Label>
                      <Select value={conflict} onValueChange={setConflict}>
                        <SelectTrigger className="h-8 text-xs bg-card/50 border-border/50">
                          <SelectValue placeholder={t("ui.conflict_placeholder")} />
                        </SelectTrigger>
                        <SelectContent>
                          {CONFLICT_OPTIONS.map((c) => (
                            <SelectItem key={c} value={c} className="text-xs">
                              {t(`conflicts.${c}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Constraints */}
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">{t("ui.constraints_label")}</Label>
                      <Input
                        value={constraints}
                        onChange={(e) => setConstraints(e.target.value)}
                        placeholder={t("ui.constraints_placeholder")}
                        className="h-8 text-xs bg-card/50 border-border/50"
                      />
                    </div>

                    {/* Audience */}
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">{t("ui.audience_label")}</Label>
                      <Select value={audience} onValueChange={setAudience}>
                        <SelectTrigger className="h-8 text-xs bg-card/50 border-border/50">
                          <SelectValue placeholder={t("ui.audience_placeholder")} />
                        </SelectTrigger>
                        <SelectContent>
                          {AUDIENCE_OPTIONS.map((a) => (
                            <SelectItem key={a} value={a} className="text-xs">
                              {t(`audiences.${a}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </div>

              {/* Generate Button */}
              <div className="pt-4">
                <Button
                  onClick={handleGenerateClick}
                  disabled={isGenerating}
                  className="w-full h-11 text-sm bg-primary font-semibold text-white shadow-md shadow-primary/20 hover:bg-primary/90 active:scale-[0.97] disabled:opacity-60 dark:bg-primary/50 dark:shadow-primary/20 dark:hover:bg-primary/90 transition-all"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw className="w-5 h-5 mr-2 animate-spin" />
                      {t("ui.generating")}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5 mr-2 fill-white/20" />
                      {t("ui.generate_button")}
                    </>
                  )}
                </Button>
                <GeneratorShortcutHints />
              </div>
            </div>
          </motion.div>

          {/* Output List */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            ref={resultRef}
            className="relative"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-primary/5 rounded-[2rem] blur-2xl -z-10" />

            <div className={cn(
              "rounded-[2rem] border border-border/60 backdrop-blur-xl overflow-hidden transition-all duration-500",
              generatedContent
                ? "bg-card/80 shadow-2xl shadow-primary/10"
                : "bg-card/40 shadow-xl border-dashed"
            )}>
              {/* Toolbar */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 bg-card/20">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-semibold text-foreground">
                    {t("ui.output_title")}
                    {promptItems.length > 0 && <span className="ml-2 text-xs text-muted-foreground">({promptItems.length})</span>}
                  </span>
                </div>
                {generatedContent && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRefresh}
                      disabled={isGenerating}
                      className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                    >
                      <RefreshCw className={cn("w-3.5 h-3.5", isGenerating && "animate-spin")} />
                      {t("ui.refresh_button")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleCopyAll}
                      className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {t("ui.copy_button")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleClear}
                      className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                    >
                      {t("ui.clear_button")}
                    </Button>
                  </div>
                )}
              </div>

              {/* Content Area */}
              <div ref={outputScrollRef} className="p-6 sm:p-8 max-h-[720px] overflow-y-auto custom-scrollbar">
                <AnimatePresence mode="wait">
                  {promptItems.length > 0 ? (
                    <motion.div
                      key="list"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-4"
                    >
                      {promptItems.map((item, index) => (
                        <div
                          key={index}
                          className="card-hover-lift rounded-2xl border border-border/60 bg-card/70 p-5 shadow-sm hover:shadow-lg transition-shadow"
                        >
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="flex items-center gap-3">
                              <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-primary/10 text-sm font-semibold text-primary">
                                {index + 1}
                              </span>
                              <span className="text-sm font-semibold text-foreground">
                                {item.title || t("ui.output_title")}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant={copiedIndex === index ? "default" : "outline"}
                                size="sm"
                                onClick={() => handleCopyPrompt(item.prompt || "", index)}
                                className={cn(
                                  "h-8 text-xs gap-1.5",
                                  copiedIndex === index
                                    ? "bg-primary text-white"
                                    : "text-muted-foreground hover:text-foreground"
                                )}
                              >
                                <Copy className="w-3.5 h-3.5" />
                                {copiedIndex === index ? t("toasts.copied") : t("ui.copy_button")}
                              </Button>
                              <Button
                                size="sm"
                                className="h-8 text-xs gap-1.5 bg-primary hover:bg-primary/90 text-white"
                                asChild
                              >
                                <Link
                                  href="/"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleUsePromptClick(item.prompt || "");
                                    // Navigate after storing
                                    window.location.href = "/";
                                  }}
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                  {t("ui.use_prompt_button")}
                                </Link>
                              </Button>
                            </div>
                          </div>
                          <article className="prose prose-slate dark:prose-invert prose-sm sm:prose-base max-w-none leading-relaxed">
                            {item.prompt ? <ReactMarkdown>{item.prompt}</ReactMarkdown> : null}
                            {item.hook ? (
                              <p className="text-sm text-muted-foreground mt-3">
                                <strong className="text-foreground mr-1">Hook:</strong>
                                {item.hook}
                              </p>
                            ) : null}
                          </article>
                        </div>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="h-full flex flex-col items-center justify-center text-center py-20"
                    >
                      {isGenerating ? (
                        <div className="space-y-6">
                          <div className="relative mx-auto w-16 h-16">
                            <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
                            <div className="absolute inset-0 rounded-full border-4 border-t-primary animate-spin" />
                            <Sparkles className="absolute inset-0 m-auto w-6 h-6 text-primary/50 animate-pulse" />
                          </div>
                          <p className="text-sm font-medium text-muted-foreground animate-pulse">
                            {t("ui.generating")}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4 max-w-sm mx-auto opacity-60">
                          <div className="w-20 h-20 mx-auto bg-primary/5 rounded-3xl flex items-center justify-center rotate-3">
                            <Lightbulb className="w-10 h-10 text-primary/50" />
                          </div>
                          <p className="text-muted-foreground text-sm leading-relaxed">
                            {t("ui.output_empty")}
                          </p>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      <CreativeQuotaPaywall
        open={creativeQuota.paywallOpen}
        onClose={() => creativeQuota.setPaywallOpen(false)}
        sourcePage="story-prompt-generator"
      />
    </div>
  );
}
