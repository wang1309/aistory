"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link } from "@/i18n/navigation";
import Icon from "@/components/icon";
import { cn } from "@/lib/utils";
import {
  AnimatedToolsGrid,
  type ToolCardData,
  type ToolCardVariant,
} from "./animated-tools-grid";
import type { AccentColor } from "@/components/sections/accent";
import type { HomeStoryTab, ToolGroup } from "@/services/tools";
import { useTranslations } from "next-intl";

interface ToolsExplorerProps {
  tools: ToolCardData[];
  accent?: AccentColor;
  /**
   * true 时筛选项切到粗粒度三大组(Writing/Social/Name),
   * false(默认)保持细分类目 chips。All Tools hub 用 true。
   */
  groupedChips?: boolean;
  /** 卡片变体,透传给 AnimatedToolsGrid。首页传 "compact" 走无图紧凑卡。 */
  variant?: ToolCardVariant;
  /** 是否渲染搜索框。默认 true,首页模块可传 false 隐藏。 */
  showSearch?: boolean;
  /**
   * 传入后忽略分类筛选逻辑,只按这些分组展示 Tab(无计数徽标),
   * 每个 Tab 的卡片按 slugs 顺序展示。首页“故事闭环”用。
   */
  curatedTabs?: HomeStoryTab[];
  /** 底部聚合页入口链接,默认 /ai-tools。 */
  hubHref?: string;
  /** 底部聚合页入口文案,默认 ai_tools.tools_hub_nav。 */
  hubLabel?: string;
}

const FILTER_CHIPS: { id: string; labelKey: string }[] = [
  { id: "all", labelKey: "ai_tools.filter_all" },
  { id: "story", labelKey: "ai_tools.filter_story" },
  { id: "title", labelKey: "ai_tools.filter_title" },
  { id: "poem", labelKey: "ai_tools.filter_poem" },
  { id: "social", labelKey: "ai_tools.filter_social" },
  { id: "name", labelKey: "ai_tools.filter_name_generator" },
  { id: "utility", labelKey: "ai_tools.filter_utility" },
  { id: "rewriting", labelKey: "ai_tools.category_rewriting" },
];

// All Tools hub 的粗粒度筛选:顺序即展示顺序
const GROUP_CHIPS: { id: ToolGroup | "all"; labelKey: string }[] = [
  { id: "all", labelKey: "ai_tools.filter_all" },
  { id: "social", labelKey: "ai_tools.group_social" },
  { id: "name", labelKey: "ai_tools.group_name" },
  { id: "writing", labelKey: "ai_tools.group_writing" },
];

export function ToolsExplorer({
  tools,
  accent = "orange",
  groupedChips = false,
  variant = "media",
  showSearch = true,
  curatedTabs,
  hubHref = "/ai-tools",
  hubLabel,
}: ToolsExplorerProps) {
  const t = useTranslations();
  // compact(首页)走 tab 分类模式:无 all,默认 story,徽标显示数量;
  // media(工具目录/hub)保持原 chips + all + 统计行。
  // curatedTabs 模式强制走 tab 模式,且不显示计数徽标。
  const isCurated = Boolean(curatedTabs?.length);
  const isTabMode = variant === "compact" || isCurated;
  const [query, setQuery] = useState("");
  const fallbackTabId = curatedTabs?.[0]?.id ?? (isTabMode ? "story" : "all");
  const [selectedId, setSelectedId] = useState<string>(() => fallbackTabId);

  const chips = groupedChips ? GROUP_CHIPS : FILTER_CHIPS;

  // 细分类目模式下只显示当前数据里存在的分类;大组模式下三组恒有值。
  // tab 模式去掉 all,只留数据里真实存在的细分类目。
  const availableChips = useMemo(() => {
    if (curatedTabs?.length) {
      return curatedTabs
        .filter((tab) => tools.some((tool) => tab.slugs.includes(tool.slug)))
        .map(({ id, labelKey }) => ({ id, labelKey }));
    }
    if (groupedChips) return chips;
    const categoriesInTools = new Set(tools.map((tool) => tool.category));
    return chips.filter((chip) =>
      isTabMode
        ? chip.id !== "all" && categoriesInTools.has(chip.id)
        : chip.id === "all" || categoriesInTools.has(chip.id)
    );
  }, [chips, curatedTabs, groupedChips, tools, isTabMode]);

  // 选中项不在可用列表时(tab 模式没有 all 兜底)回落到第一个可用分类
  const activeCategory = availableChips.some((chip) => chip.id === selectedId)
    ? selectedId
    : (availableChips[0]?.id ?? selectedId);

  // 各分类工具数,tab 徽标用(tab 模式下取代原统计行)
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set("all", tools.length);
    for (const tool of tools) {
      const key = groupedChips ? (tool.group ?? "") : tool.category;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [tools, groupedChips]);

  // curatedTabs 模式下每个 Tab 的面板都常驻渲染(非激活面板用 hidden 隐藏),
  // 确保所有工具链接都进入 SSR HTML,不依赖客户端点击 Tab 后才挂载。
  const curatedPanels = useMemo(() => {
    if (!curatedTabs?.length) return [];
    const bySlug = new Map(tools.map((tool) => [tool.slug, tool]));
    return curatedTabs
      .map((tab) => ({
        id: tab.id,
        tools: tab.slugs
          .map((slug) => bySlug.get(slug))
          .filter((tool): tool is ToolCardData => Boolean(tool)),
      }))
      .filter((panel) => panel.tools.length > 0);
  }, [curatedTabs, tools]);

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter((tool) => {
      if (
        activeCategory !== "all" &&
        (groupedChips ? tool.group : tool.category) !== activeCategory
      ) {
        return false;
      }
      if (q) {
        const haystack = `${tool.name} ${tool.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [tools, query, activeCategory, groupedChips]);

  return (
    <div className="mt-10">
      {showSearch && (
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder={t("ai_tools.search_placeholder")}
        />
      )}

      {isTabMode && availableChips.length > 1 && (
        <CategoryTabs
          tabs={availableChips}
          activeId={activeCategory}
          counts={categoryCounts}
          labelFor={(key) => t(key)}
          onSelect={setSelectedId}
          showCounts={!isCurated}
          idPrefix={isCurated ? "home-story" : undefined}
        />
      )}

      {!isTabMode && availableChips.length > 1 && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
          {availableChips.map((chip) => {
            const isActive = activeCategory === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setSelectedId(chip.id)}
                className={cn(
                  "inline-flex items-center rounded-[2px] border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-all duration-300",
                  isActive
                    ? "border-primary/40 bg-accent-sage text-primary"
                    : "border-border bg-card/60 text-muted-foreground hover:border-primary/30 hover:text-foreground"
                )}
              >
                {t(chip.labelKey)}
              </button>
            );
          })}
        </div>
      )}

      {!isTabMode && (
        <div className="mt-4 flex items-center justify-center">
          <span className="text-xs text-muted-foreground/60">
            {t("ai_tools.results_count", { count: filteredTools.length })}
          </span>
        </div>
      )}

      {isCurated ? (
        <div className="relative">
          {curatedPanels.map((panel) => (
            <div
              key={panel.id}
              id={`home-story-panel-${panel.id}`}
              role="tabpanel"
              aria-labelledby={`home-story-tab-${panel.id}`}
              hidden={panel.id !== activeCategory}
            >
              <AnimatedToolsGrid
                tools={panel.tools}
                accent={accent}
                variant={variant}
                animateIn={false}
              />
            </div>
          ))}
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeCategory}-${query.trim()}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
          >
            {filteredTools.length > 0 ? (
              <AnimatedToolsGrid tools={filteredTools} accent={accent} variant={variant} />
            ) : (
              <EmptyState
                message={t("ai_tools.no_results")}
                onReset={() => {
                  setQuery("");
                  setSelectedId(fallbackTabId);
                }}
                resetLabel={t("ai_tools.clear_filters")}
              />
            )}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Hub entry: standalone centered button below the grid */}
      <div className="mt-10 flex justify-center">
        <Link
          href={hubHref}
          className={cn(
            "group inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-card px-5 py-2 text-[13px] font-semibold text-foreground transition-colors",
            "hover:border-primary/40 hover:bg-accent-sage/50"
          )}
        >
          {hubLabel ?? t("ai_tools.tools_hub_nav")}
          <svg
            viewBox="0 0 16 16"
            className="size-3.5 text-muted-foreground/50 transition-colors duration-300 group-hover:text-foreground/70"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path strokeLinecap="round" d="M5 3l6 5-6 5" />
          </svg>
        </Link>
      </div>
    </div>
  );
}

function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="mx-auto max-w-md">
      <div className="group relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50 transition-colors group-focus-within:text-primary/70">
          <Icon name="RiSearchLine" className="size-4" />
        </span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn(
            "w-full rounded-[2px] border border-border bg-card py-3 pl-11 pr-10 text-[13px] text-foreground shadow-xs outline-hidden transition-colors duration-200",
            "placeholder:text-muted-foreground/60",
            "focus:border-primary/50 focus:outline-none",
            "dark:border-input dark:bg-input/30"
          )}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 flex size-6 items-center justify-center rounded-full text-muted-foreground/50 transition-colors hover:bg-foreground/[0.05] hover:text-foreground"
            aria-label="Clear search"
          >
            <Icon name="RiCloseLine" className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function EmptyState({
  message,
  onReset,
  resetLabel,
}: {
  message: string;
  onReset: () => void;
  resetLabel: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted/40 text-muted-foreground/50">
        <Icon name="RiSearchEyeLine" className="size-5" />
      </span>
      <p className="text-sm text-muted-foreground/70">{message}</p>
      <button
        type="button"
        onClick={onReset}
        className="mt-2 inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-card px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-foreground transition-colors hover:border-primary/40 hover:bg-accent-sage/50"
      >
        <Icon name="RiRefreshLine" className="size-3.5" />
        {resetLabel}
      </button>
    </div>
  );
}

/**
 * 首页(compact)的分类 tab:胶囊分段器 + 滑动 pill + 数量徽标。
 * 视觉范式与 module-tools-tabs 保持一致;layoutId 独立命名空间,避免跨实例冲突。
 */
function CategoryTabs({
  tabs,
  activeId,
  counts,
  labelFor,
  onSelect,
  showCounts = true,
  idPrefix,
}: {
  tabs: { id: string; labelKey: string }[];
  activeId: string;
  counts: Map<string, number>;
  labelFor: (labelKey: string) => string;
  onSelect: (id: string) => void;
  showCounts?: boolean;
  /** 传入后为 tab 与对应 panel 生成关联 id(aria-controls / aria-labelledby)。 */
  idPrefix?: string;
}) {
  return (
    <div className="mt-5 flex justify-center">
      <div className="max-w-full overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <div
          role="tablist"
          aria-label="Tool categories"
          className="mx-auto flex w-fit items-center gap-1 rounded-[2px] border border-border bg-card p-1 shadow-xs dark:border-input"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeId;
            const count = counts.get(tab.id) ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={idPrefix ? `${idPrefix}-tab-${tab.id}` : undefined}
                aria-selected={isActive}
                aria-controls={idPrefix ? `${idPrefix}-panel-${tab.id}` : undefined}
                onClick={() => onSelect(tab.id)}
                className={cn(
                  "group relative inline-flex shrink-0 items-center gap-1.5 rounded-[2px] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors duration-300 sm:px-4 sm:text-[12px]",
                  isActive
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{labelFor(tab.labelKey)}</span>
                {showCounts && (
                  <span
                    className={cn(
                      "inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition-colors duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
                      isActive
                        ? "bg-background/20 text-background"
                        : "bg-foreground/[0.04] text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
