"use client";

import * as React from "react";
import { useEffect, useRef } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useAppContext } from "@/contexts/app";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useTranslations } from "next-intl";
import SignForm from "@/components/sign/form";
import { buildAuthTrackingPayload } from "@/lib/auth-funnel";
import {
  buildSignModalCopy,
  resolveSignModalVariant,
  type SignModalVariant,
} from "@/lib/sign-modal-copy";
import { useOpenPanel } from "@openpanel/nextjs";

const signModalOverlayClassName =
  "bg-[#1d2822]/[0.18] backdrop-blur-[2px] dark:bg-black/40";

export default function SignModal() {
  const t = useTranslations();
  const {
    showSignModal,
    setShowSignModal,
    signModalContext,
    authIntent,
    clearAuthIntent,
  } = useAppContext();
  const { track } = useOpenPanel();
  const wasOpen = useRef(false);

  const liveVariant = resolveSignModalVariant({
    action: authIntent?.action,
    source: authIntent?.source,
    contextMode: signModalContext.mode,
  });
  const variantRef = useRef<SignModalVariant>(liveVariant);
  if (showSignModal) {
    variantRef.current = liveVariant;
  }
  const variant = showSignModal ? liveVariant : variantRef.current;
  const copy = buildSignModalCopy(t, variant);

  useEffect(() => {
    if (showSignModal && !wasOpen.current) {
      track(
        "auth_modal_open",
        buildAuthTrackingPayload({
          source: authIntent?.source || "header",
          action: authIntent?.action || "sign_in",
          sourcePage: authIntent?.sourcePage,
          context: authIntent?.context,
          modalVariant: variantRef.current,
        })
      );
    }

    if (!showSignModal && wasOpen.current) {
      track(
        "auth_modal_close",
        buildAuthTrackingPayload({
          source: authIntent?.source || "header",
          action: authIntent?.action || "sign_in",
          sourcePage: authIntent?.sourcePage,
          context: authIntent?.context,
          reason: "dismissed",
          modalVariant: variantRef.current,
        })
      );
      clearAuthIntent();
    }

    wasOpen.current = showSignModal;
  }, [authIntent, clearAuthIntent, showSignModal, track]);

  const isDesktop = useMediaQuery("(min-width: 768px)");
  const isContinueContext = signModalContext.mode === "continue-ai-write";
  const continueRedirect =
    isContinueContext ? signModalContext.redirectTo : undefined;
  const continueSource = isContinueContext ? signModalContext.source : undefined;

  const brandBar = (
    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
      <span
        className="inline-block size-1.5 rotate-45 border border-accent-copper"
        aria-hidden="true"
      />
      <span>{t("metadata.siteName")}</span>
    </div>
  );

  const eyebrow = (
    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-accent-copper">
      {t("sign_modal.sign_in_title")}
    </div>
  );

  const focusDialogOnOpen = (event: Event) => {
    event.preventDefault();
    (event.currentTarget as HTMLElement | null)?.focus();
  };

  if (isDesktop) {
    return (
      <Dialog open={showSignModal} onOpenChange={setShowSignModal}>
        <DialogContent
          className="max-h-[90vh] gap-0 overflow-y-auto rounded-[2px] border border-border bg-card p-0 shadow-[0_34px_80px_-34px_rgba(29,40,34,0.3)] sm:max-w-[510px] sm:rounded-[2px] dark:shadow-[0_34px_80px_-34px_rgba(0,0,0,0.7)] [&>button]:right-6 [&>button]:top-6 [&>button]:text-muted-foreground [&>button:hover]:opacity-100 [&>button>svg]:size-[18px]"
          overlayClassName={signModalOverlayClassName}
          onOpenAutoFocus={focusDialogOnOpen}
        >
          <div className="px-6 pb-6 pt-6 sm:px-[38px] sm:pb-7 sm:pt-7">
            <div className="pr-8">{brandBar}</div>
            <div className="my-3.5 h-px bg-border" aria-hidden="true" />
            <DialogHeader className="space-y-0 text-left">
              {eyebrow}
              <DialogTitle className="mt-2.5 font-display text-[26px] font-medium leading-[1.17] tracking-[-0.015em] text-foreground sm:text-[30px]">
                {copy.title}
              </DialogTitle>
              <DialogDescription className="mt-2.5 text-[13px] leading-[1.65] text-muted-foreground">
                {copy.description}
              </DialogDescription>
            </DialogHeader>
            <SignForm
              redirectTo={continueRedirect}
              contextMode={signModalContext.mode}
              source={continueSource}
              authSource={authIntent?.source}
              authAction={authIntent?.action}
              authSourcePage={authIntent?.sourcePage}
              variant={variant}
              showHeader={false}
            />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={showSignModal} onOpenChange={setShowSignModal}>
      <DrawerContent
        className="max-h-[90vh] overflow-y-auto rounded-t-[6px] border-border bg-card shadow-[0_-18px_60px_-20px_rgba(29,40,34,0.25)] dark:shadow-[0_-18px_60px_-20px_rgba(0,0,0,0.7)]"
        overlayClassName={signModalOverlayClassName}
        onOpenAutoFocus={focusDialogOnOpen}
      >
        <DrawerHeader className="gap-0 px-6 pb-0 pt-6 text-left">
          {brandBar}
          <div className="my-3.5 h-px bg-border" aria-hidden="true" />
          {eyebrow}
          <DrawerTitle className="mt-2.5 font-display text-[24px] font-medium leading-[1.17] tracking-[-0.015em] text-foreground">
            {copy.title}
          </DrawerTitle>
          <DrawerDescription className="mt-2.5 text-[13px] leading-[1.65] text-muted-foreground">
            {copy.description}
          </DrawerDescription>
        </DrawerHeader>
        <SignForm
          redirectTo={continueRedirect}
          contextMode={signModalContext.mode}
          source={continueSource}
          authSource={authIntent?.source}
          authAction={authIntent?.action}
          authSourcePage={authIntent?.sourcePage}
          variant={variant}
          showHeader={false}
          className="px-6"
        />
        <DrawerFooter className="px-6 pb-6 pt-2">
          <DrawerClose asChild>
            <Button variant="ghost" className="text-muted-foreground">
              {t("sign_modal.cancel_title")}
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
