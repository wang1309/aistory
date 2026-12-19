"use client";

import { useState } from "react";
import { SiGithub, SiGoogle } from "react-icons/si";
import { ArrowRight, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useOpenPanel } from "@openpanel/nextjs";
import { buildContinueTrackingPayload } from "@/components/ai-write/workbench/continue-intent";
import {
  buildAuthTrackingPayload,
  writePendingAuthAttempt,
  type AuthAction,
  type AuthProvider,
  type AuthSource,
  type AuthSourcePage,
} from "@/lib/auth-funnel";
import {
  buildSignModalCopy,
  resolveSignModalVariant,
  type SignModalVariant,
} from "@/lib/sign-modal-copy";
import SignBenefits from "@/components/sign/sign-benefits";

type SignFormContextMode = "default" | "continue-ai-write";

const providerRowClassName =
  "group relative flex h-14 w-full cursor-pointer items-center gap-3.5 border-b border-border px-3 text-left transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-60 disabled:saturate-50";

export default function SignForm({
  redirectTo,
  contextMode = "default",
  source,
  authSource,
  authAction,
  authSourcePage,
  variant,
  showHeader = true,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  redirectTo?: string;
  contextMode?: SignFormContextMode;
  source?: string;
  authSource?: AuthSource;
  authAction?: AuthAction;
  authSourcePage?: AuthSourcePage;
  variant?: SignModalVariant;
  showHeader?: boolean;
}) {
  const t = useTranslations();
  const { track } = useOpenPanel();
  const [pendingProvider, setPendingProvider] = useState<AuthProvider | null>(
    null
  );

  const isContinueContext = contextMode === "continue-ai-write";
  const resolvedVariant =
    variant ??
    resolveSignModalVariant({
      action: authAction,
      source: authSource,
      contextMode,
    });
  const copy = buildSignModalCopy(t, resolvedVariant);
  const title = copy.title;
  const description = copy.description;

  const googleLabel = t("sign_modal.google_sign_in");
  const githubLabel = t("sign_modal.github_sign_in");

  const googleRowClassName = cn(
    providerRowClassName,
    "bg-gradient-to-r from-accent-sage/55 via-accent-sage/20 to-transparent before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-accent-copper hover:from-accent-sage/75"
  );
  const githubRowClassName = cn(providerRowClassName, "hover:bg-accent-sage/30");

  const beginProviderSignIn = (provider: AuthProvider) => {
    if (pendingProvider) return false;
    setPendingProvider(provider);
    return true;
  };

  const resetPendingProvider = () => {
    setPendingProvider(null);
  };

  const trackSignInStart = (provider: AuthProvider) => {
    const resolvedSource =
      authSource || (isContinueContext ? "ai_write" : "header");
    const resolvedAction =
      authAction || (isContinueContext ? "continue_writing" : "sign_in");
    const resolvedSourcePage = authSourcePage;

    writePendingAuthAttempt({
      source: resolvedSource,
      action: resolvedAction,
      provider,
      ...(resolvedSourcePage ? { sourcePage: resolvedSourcePage } : {}),
      variant: resolvedVariant,
      startedAt: Date.now(),
    });

    track(
      "auth_provider_click",
      buildAuthTrackingPayload({
        source: resolvedSource,
        action: resolvedAction,
        sourcePage: resolvedSourcePage,
        provider,
        context: isContinueContext ? "continue-ai-write" : "default",
        modalVariant: resolvedVariant,
      })
    );

    if (!isContinueContext) return;
    track(
      "sign_in_start_for_continue",
      buildContinueTrackingPayload({
        source_page: source,
        provider,
      })
    );
  };

  const body = (
    <>
      <SignBenefits bullets={copy.bullets} className="mt-5" />

      <div className="mt-1.5">
        {process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === "true" && (
          <button
            type="button"
            className={googleRowClassName}
            disabled={pendingProvider !== null}
            aria-busy={pendingProvider === "google"}
            onClick={() => {
              if (!beginProviderSignIn("google")) return;
              trackSignInStart("google");
              void signIn("google", { redirectTo }).catch(resetPendingProvider);
            }}
          >
            <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <SiGoogle className="size-3.5" />
            </span>
            <span className="flex-1 text-sm font-semibold text-foreground">
              {googleLabel}
            </span>
            {pendingProvider === "google" ? (
              <Loader2
                className="size-4 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            ) : (
              <ArrowRight
                className="size-4 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            )}
          </button>
        )}
        {process.env.NEXT_PUBLIC_AUTH_GITHUB_ENABLED === "true" && (
          <button
            type="button"
            className={githubRowClassName}
            disabled={pendingProvider !== null}
            aria-busy={pendingProvider === "github"}
            onClick={() => {
              if (!beginProviderSignIn("github")) return;
              trackSignInStart("github");
              void signIn("github", { redirectTo }).catch(resetPendingProvider);
            }}
          >
            <span className="flex size-[26px] shrink-0 items-center justify-center text-foreground">
              <SiGithub className="size-[18px]" />
            </span>
            <span className="flex-1 text-sm font-semibold text-foreground">
              {githubLabel}
            </span>
            {pendingProvider === "github" ? (
              <Loader2
                className="size-4 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            ) : (
              <ArrowRight
                className="size-4 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            )}
          </button>
        )}
      </div>

      {isContinueContext && (
        <p className="mt-3 text-center text-xs text-muted-foreground">
          {t("sign_modal.continue_ai_write_safe_hint")}
        </p>
      )}

      {false && (
        <>
          <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
            <span className="relative z-10 bg-background px-2 text-muted-foreground">
              Or continue with
            </span>
          </div>
          <div className="grid gap-6">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                required
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center">
                <Label htmlFor="password">Password</Label>
                <a
                  href="#"
                  className="ml-auto text-sm underline-offset-4 hover:underline"
                >
                  Forgot your password?
                </a>
              </div>
              <Input id="password" type="password" required />
            </div>
            <Button type="submit" className="w-full">
              Login
            </Button>
          </div>
          <div className="text-center text-sm">
            Don&apos;t have an account?{" "}
            <a href="#" className="underline underline-offset-4">
              Sign up
            </a>
          </div>
        </>
      )}

      <p className="mt-4 text-[10.5px] leading-relaxed text-muted-foreground">
        {copy.finePrint}
      </p>
      <p className="mt-2.5 text-left text-[10.5px] leading-[1.65] text-muted-foreground [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-foreground">
        {t.rich("sign_modal.terms", {
          terms: (chunks) => (
            <a href="/terms-of-service" target="_blank" rel="noreferrer">
              {chunks}
            </a>
          ),
          privacy: (chunks) => (
            <a href="/privacy-policy" target="_blank" rel="noreferrer">
              {chunks}
            </a>
          ),
        })}
      </p>
    </>
  );

  if (showHeader) {
    return (
      <div
        className={cn(
          "rounded-[2px] border border-border bg-card p-6 shadow-[0_34px_80px_-34px_rgba(29,40,34,0.28)] sm:p-9 dark:shadow-[0_34px_80px_-34px_rgba(0,0,0,0.7)]",
          className
        )}
        {...props}
      >
        <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-accent-copper">
          {t("sign_modal.sign_in_title")}
        </div>
        <h1 className="mt-2.5 font-display text-[26px] font-medium leading-[1.17] tracking-[-0.015em] text-foreground sm:text-[30px]">
          {title}
        </h1>
        <p className="mt-2.5 text-[13px] leading-[1.65] text-muted-foreground">
          {description}
        </p>
        {body}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col", className)} {...props}>
      {body}
    </div>
  );
}
