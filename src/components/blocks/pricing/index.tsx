"use client";

import { Check, Loader, ArrowRight, ChevronDown } from "lucide-react";
import { PricingItem, Pricing as PricingType } from "@/types/blocks/pricing";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Icon from "@/components/icon";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAppContext } from "@/contexts/app";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";
import { useOpenPanel } from "@openpanel/nextjs";
import { DEFAULT_QUOTA_CREDIT_COSTS } from "@/lib/creative-quota-client";
import {
  formatCreditPrice,
  getCreditPrice,
  getMonthlyCreditEquivalent,
  getPricingCreditUsageCounts,
} from "@/lib/pricing-credit-usage";

export default function Pricing({
  pricing,
  breadcrumb,
}: {
  pricing: PricingType;
  breadcrumb?: ReactNode;
}) {
  const locale = useLocale();
  const { user, requireAuth } = useAppContext();
  const { track } = useOpenPanel();

  const [group, setGroup] = useState(() => {
    return pricing.groups?.[1]?.name;
  });
  const [isLoading, setIsLoading] = useState(false);
  const [productId, setProductId] = useState<string | null>(null);

  const handleCheckout = async (item: PricingItem, cn_pay: boolean = false) => {
    const checkoutCurrency = cn_pay ? "cny" : item.currency ?? "unknown";
    const trackingProperties = {
      source_page: "pricing",
      product_id: item.product_id,
      product_name: item.product_name || item.title || item.product_id,
      pricing_group: item.group || null,
      interval: item.interval,
      currency: checkoutCurrency,
      payment_method: cn_pay ? "cnpay" : "default",
      logged_in: !!user,
    };

    track("pricing_checkout_click", trackingProperties);

    try {
      if (!user) {
        track("pricing_auth_required", {
          ...trackingProperties,
          reason: "not_authenticated",
        });
        requireAuth({ source: "pricing", action: "checkout" });
        return;
      }

      const params = {
        product_id: item.product_id,
        currency: checkoutCurrency,
        locale: locale || "en",
        resume_path: `${window.location.pathname}${window.location.search}${window.location.hash}`,
      };

      setIsLoading(true);
      setProductId(item.product_id);

      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      if (response.status === 401) {
        setIsLoading(false);
        setProductId(null);
        track("pricing_auth_required", {
          ...trackingProperties,
          reason: "session_expired",
          http_status: 401,
        });
        requireAuth({ source: "pricing", action: "checkout" });
        return;
      }

      let responseData;
      try {
        responseData = await response.json();
      } catch {
        track("pricing_checkout_failed", {
          ...trackingProperties,
          failure_reason: "response_error",
          http_status: response.status,
        });
        toast.error("checkout failed");
        return;
      }

      if (responseData === null || typeof responseData !== "object") {
        track("pricing_checkout_failed", {
          ...trackingProperties,
          failure_reason: "response_error",
          http_status: response.status,
        });
        toast.error("checkout failed");
        return;
      }

      const { code, message, data } = responseData;
      if (!response.ok || code !== 0) {
        track("pricing_checkout_failed", {
          ...trackingProperties,
          failure_reason: "response_error",
          http_status: response.status,
        });
        toast.error(message || "checkout failed");
        return;
      }

      const checkout_url = data?.checkout_url;
      if (!checkout_url) {
        track("pricing_checkout_failed", {
          ...trackingProperties,
          failure_reason: "missing_checkout_url",
        });
        toast.error("checkout failed");
        return;
      }

      track("pricing_checkout_created", trackingProperties);
      window.location.href = checkout_url;
    } catch {
      track("pricing_checkout_failed", {
        ...trackingProperties,
        failure_reason: "network_error",
      });
      toast.error("checkout failed");
    } finally {
      setIsLoading(false);
      setProductId(null);
    }
  };

  useEffect(() => {
    if (pricing.items) {
      const featuredItem = pricing.items.find((i) => i.is_featured);
      setProductId(featuredItem?.product_id || pricing.items[0]?.product_id);
      setIsLoading(false);
    }
  }, [pricing.items]);

  if (pricing.disabled) {
    return null;
  }

  const visibleItems =
    pricing.items?.filter((item) => !item.group || item.group === group) || [];

  return (
    <section id={pricing.name} className="relative py-[68px] sm:py-[100px]">
      <div className="container max-w-6xl">
        {breadcrumb ? <div className="mb-10">{breadcrumb}</div> : null}

        {/* Header */}
        <div className="mx-auto mb-14 max-w-2xl text-center md:mb-16">
          <div className="mb-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.19em] text-accent-copper">
            <span className="inline-block size-1.5 rounded-full bg-accent-copper" />
            {pricing.label}
          </div>
          <h2 className="mb-4 font-display text-[clamp(2.35rem,5vw,3.75rem)] font-normal leading-[0.98] tracking-[-0.06em]">
            {pricing.title}
          </h2>
          <p className="font-serif text-[17px] leading-relaxed text-muted-foreground md:text-[18px]">
            {pricing.description}
          </p>
        </div>

        {/* Group Toggle */}
        {pricing.groups && pricing.groups.length > 0 && (
          <div className="mb-14 flex justify-center md:mb-16">
            <div className="inline-flex items-center rounded-2xl border border-border/50 bg-muted/60 p-1.5">
              <RadioGroup
                value={group}
                className="flex h-11 gap-1"
                onValueChange={(value) => setGroup(value)}
              >
                {pricing.groups.map((item, i) => (
                  <div
                    key={i}
                    className="relative h-full rounded-xl transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] has-[button[data-state='checked']]:bg-background has-[button[data-state='checked']]:shadow-sm"
                  >
                    <RadioGroupItem
                      value={item.name || ""}
                      id={item.name}
                      className="peer sr-only"
                    />
                    <Label
                      htmlFor={item.name}
                      className="flex h-full cursor-pointer items-center gap-2 px-5 text-sm font-semibold text-muted-foreground transition-colors duration-500 peer-data-[state=checked]:text-foreground"
                    >
                      {item.title}
                      {item.label && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                          {item.label}
                        </span>
                      )}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
          </div>
        )}

        {/* Cards Grid */}
        <div
          className={cn(
            "grid gap-5 md:gap-6",
            visibleItems.length === 1 && "md:grid-cols-1 md:max-w-md md:mx-auto",
            visibleItems.length === 2 && "md:grid-cols-2",
            visibleItems.length >= 3 && "md:grid-cols-3"
          )}
        >
          {pricing.items?.map((item, index) => {
            if (item.group && item.group !== group) return null;

            const isFeatured = item.is_featured;
            const creditUsageCounts = getPricingCreditUsageCounts(
              getMonthlyCreditEquivalent(item.credits, item.valid_months),
              DEFAULT_QUOTA_CREDIT_COSTS
            );
            const creditPrice = getCreditPrice(item.amount, item.credits);
            const creditPriceNote =
              creditPrice !== null && pricing.credit_price
                ? pricing.credit_price.replace(
                    "{price}",
                    formatCreditPrice(creditPrice)
                  )
                : null;

            return (
              <div
                key={index}
                className={cn(
                  "group/card relative rounded-[2px] p-2 transition-all duration-300",
                  isFeatured
                    ? "md:-mt-4 md:mb-4"
                    : "hover:-translate-y-1"
                )}
              >
                {/* Feature backdrop */}
                {isFeatured && (
                  <div className="absolute -inset-px rounded-[2px] bg-accent-sage" />
                )}

                {/* Card body */}
                <div
                  className={cn(
                    "relative h-full rounded-[2px] p-6 md:p-8",
                    isFeatured
                      ? "border border-primary/30 bg-card shadow-[8px_9px_0_rgba(36,77,61,0.10)]"
                      : "border border-border bg-card shadow-[5px_6px_0_rgba(36,77,61,0.06)]"
                  )}
                >
                  <div className="flex h-full flex-col justify-between gap-8">
                    {/* Top section */}
                    <div>
                      {/* Title row */}
                      <div className="mb-6 flex items-center gap-3">
                        <h3 className="font-display text-[22px] font-normal tracking-[-0.02em]">
                          {item.title}
                        </h3>
                        {item.label && (
                          <span className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
                            {item.label}
                          </span>
                        )}
                      </div>

                      {/* Price */}
                      <div className="mb-2 flex items-end gap-2">
                        {item.original_price && (
                          <span className="mb-1 text-lg font-medium text-muted-foreground/50 line-through decoration-1">
                            {item.original_price}
                          </span>
                        )}
                        {item.price && (
                          <span className="font-display text-5xl font-normal tracking-[-0.04em] md:text-[3.5rem]">
                            {item.price}
                          </span>
                        )}
                        {item.unit && (
                          <span className="mb-1.5 text-sm font-medium text-muted-foreground">
                            {item.unit}
                          </span>
                        )}
                      </div>

                      {creditPriceNote && (
                        <p className="text-xs font-medium text-muted-foreground">
                          {creditPriceNote}
                        </p>
                      )}

                      {/* Description */}
                      {item.description && (
                        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                      )}

                      {/* Features */}
                      {item.features && item.features.length > 0 && (
                        <div className="mt-8">
                          {item.features_title && (
                            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                              {item.features_title}
                            </p>
                          )}
                          <ul className="flex flex-col gap-3">
                            {item.features.map((feature, fi) => (
                              <li
                                key={`feature-${fi}`}
                                className="flex items-start gap-3 text-sm"
                              >
                                <span
                                  className={cn(
                                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
                                    isFeatured
                                      ? "bg-primary/15 text-primary"
                                      : "bg-muted text-muted-foreground"
                                  )}
                                >
                                  <Check className="size-3" strokeWidth={2.5} />
                                </span>
                                <span className={fi === 1 && feature.toLowerCase().includes("x more") || feature.includes("倍") ? "font-semibold text-foreground" : "text-muted-foreground"}>
                                  {feature}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Credit usage estimate */}
                      {creditUsageCounts && pricing.credit_usage && (
                        <div className="mt-5 rounded-[2px] border border-border/70 bg-muted/40 px-4 py-3">
                          {pricing.credit_usage.title && (
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/70">
                              {pricing.credit_usage.title}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                            {pricing.credit_usage.standard && (
                              <CreditUsageEstimate
                                template={pricing.credit_usage.standard}
                                count={formatUsageCount(
                                  creditUsageCounts.standard,
                                  locale
                                )}
                                dotClassName="bg-primary/70"
                              />
                            )}
                            {pricing.credit_usage.creative && (
                              <CreditUsageEstimate
                                template={pricing.credit_usage.creative}
                                count={formatUsageCount(
                                  creditUsageCounts.creative,
                                  locale
                                )}
                                dotClassName="bg-accent-copper/70"
                              />
                            )}
                          </div>
                          {pricing.credit_usage.ai_writing && (
                            <p className="mt-2.5 border-t border-border/60 pt-2.5 text-[11px] leading-relaxed text-muted-foreground/80">
                              <AiWritingUsageNote
                                template={pricing.credit_usage.ai_writing}
                                linkLabel={pricing.credit_usage.ai_writing_link}
                              />
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bottom section */}
                    <div className="flex flex-col gap-3">
                      {/* CN Pay */}
                      {item.cn_amount && item.cn_amount > 0 && (
                        <div className="flex items-center gap-x-2">
                          <span className="text-xs text-muted-foreground">
                            人民币支付
                          </span>
                          <ArrowRight className="h-3 w-3 text-muted-foreground" />
                          <div
                            className="inline-block cursor-pointer rounded-lg p-1.5 transition-colors duration-300 hover:bg-muted"
                            onClick={() => {
                              if (isLoading) return;
                              handleCheckout(item, true);
                            }}
                          >
                            <img
                              src="/imgs/cnpay.png"
                              alt="cnpay"
                              className="h-8 w-16 rounded-md"
                            />
                          </div>
                        </div>
                      )}

                      {/* CTA Button */}
                      {item.button && (
                        <Button
                          className={cn(
                            "group relative h-12 w-full overflow-hidden rounded-[2px] text-sm font-semibold transition-all duration-300",
                            isFeatured
                              ? "bg-primary text-primary-foreground shadow-[4px_4px_0_rgba(36,77,61,0.14)] hover:-translate-y-px hover:shadow-[6px_6px_0_rgba(36,77,61,0.14)]"
                              : "border border-border bg-transparent text-foreground hover:border-primary/40 hover:bg-accent-sage/50"
                          )}
                          disabled={isLoading}
                          onClick={() => {
                            if (isLoading) return;
                            handleCheckout(item);
                          }}
                        >
                          {isLoading && productId === item.product_id && (
                            <Loader className="mr-2 h-4 w-4 animate-spin" />
                          )}
                          <span>{item.button.title}</span>
                          {item.button.icon && (
                            <Icon
                              name={item.button.icon}
                              className="ml-1.5 inline-flex size-4 items-center justify-center rounded-full bg-background/20 p-0.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-px"
                            />
                          )}
                        </Button>
                      )}

                      {item.tip && (
                        <p className="text-center text-xs text-muted-foreground/70">
                          {item.tip}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* FAQ Section */}
        {pricing.faq && pricing.faq.length > 0 && (
          <div className="mx-auto mt-20 max-w-3xl md:mt-24">
            <h3 className="mb-8 text-center font-display text-[clamp(1.75rem,3vw,2.25rem)] font-normal tracking-[-0.03em]">
              Frequently Asked Questions
            </h3>
            <div className="border-t border-border">
              {pricing.faq.map((item, i) => (
                <FAQItem
                  key={i}
                  id={item.id}
                  question={item.question}
                  answer={item.answer}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function formatUsageCount(count: number, locale: string) {
  try {
    return new Intl.NumberFormat(locale).format(count);
  } catch {
    return count.toLocaleString();
  }
}

function CreditUsageEstimate({
  template,
  count,
  dotClassName,
}: {
  template: string;
  count: string;
  dotClassName: string;
}) {
  const [before, after = ""] = template.split("{count}");

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-1.5 shrink-0 rounded-full", dotClassName)} />
      <span>
        {before}
        <span className="font-semibold text-foreground">{count}</span>
        {after}
      </span>
    </span>
  );
}

function AiWritingUsageNote({
  template,
  linkLabel,
}: {
  template: string;
  linkLabel?: string;
}) {
  const [before, after = ""] = template.split("{link}");

  return (
    <>
      {before}
      {linkLabel && (
        <a
          href="#ai-writing-billing"
          className="font-medium text-foreground underline decoration-border underline-offset-2 transition-colors hover:text-primary"
        >
          {linkLabel}
        </a>
      )}
      {after}
    </>
  );
}

function FAQItem({
  id,
  question,
  answer,
}: {
  id?: string;
  question: string;
  answer: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    const syncFromHash = () => {
      if (window.location.hash === `#${id}`) {
        setOpen(true);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, [id]);

  return (
    <div id={id} className="scroll-mt-24 border-b border-border">
      <button
        className="flex w-full items-center justify-between gap-4 py-5 text-left"
        onClick={() => setOpen(!open)}
      >
        <span className="flex-1 font-display text-[16px] font-normal tracking-[-0.01em] md:text-[18px]">
          {question}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-300",
            open && "rotate-180 text-accent-copper"
          )}
        />
      </button>
      <div
        className={cn(
          "grid transition-all duration-300",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <p className="pb-5 pr-8 text-[13.5px] leading-relaxed text-muted-foreground">
            {answer}
          </p>
        </div>
      </div>
    </div>
  );
}
