"use client";

import type { CreativePageKey } from "@/lib/creative-quota-core";
import {
  formatCreativeQuotaHint,
  isQuotaTier,
} from "@/lib/creative-quota-core";
import {
  getQuotaCreditCost,
  getQuotaLimit,
} from "@/lib/creative-quota-client";
import { NEW_USER_CREDITS } from "@/lib/credit-config";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { useAppContext } from "@/contexts/app";
import { ArrowRight } from "lucide-react";

export function CreativeQuotaHint({
  pageKey,
  selectedModel,
  used,
  limit,
  creditCost,
  className,
}: {
  pageKey: CreativePageKey;
  selectedModel: string | null | undefined;
  used: number;
  /** number = 已确认的真实 limit;null = 尚未加载,不渲染;undefined = 未接入,回退默认 */
  limit?: number | null;
  /** 当前档位额度用完后每次生成消耗的积分;未传时按档位回退默认值 */
  creditCost?: number | null;
  className?: string;
}) {
  const locale = useLocale();
  const { user, requireAuth } = useAppContext();
  const t = useTranslations("creative_quota");
  if (!isQuotaTier(selectedModel)) return null;
  if (limit === null) return null;

  const effectiveLimit = limit ?? getQuotaLimit(selectedModel);
  const exhausted = used >= effectiveLimit;
  const effectiveCost = creditCost ?? getQuotaCreditCost(selectedModel);

  if (exhausted && !user) {
    return (
      <div className={cn("text-center text-[10px]", className)}>
        <button
          type="button"
          onClick={() =>
            requireAuth({
              source: "ai_write",
              action: "unlock_quota",
              sourcePage: pageKey,
            })
          }
          className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 transition-colors hover:underline"
        >
          <span>{t("anonymous_exhausted_cta", { credits: NEW_USER_CREDITS })}</span>
          <ArrowRight className="size-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const text =
    exhausted && user
      ? t("credits_hint", { cost: effectiveCost })
      : formatCreativeQuotaHint({ locale, used, limit: effectiveLimit });

  return (
    <div className={cn("text-center text-[10px] text-muted-foreground", className)}>
      {text}
    </div>
  );
}
