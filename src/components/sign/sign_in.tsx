"use client";

import { Button } from "@/components/ui/button";
import { useAppContext } from "@/contexts/app";
import { NEW_USER_CREDITS } from "@/lib/credit-config";
import { useTranslations } from "next-intl";

export default function SignIn() {
  const t = useTranslations();
  const { requireAuth } = useAppContext();

  return (
    <Button
      variant="default"
      onClick={() =>
        requireAuth({
          source: "header",
          action: "sign_in",
        })
      }
      className="cursor-pointer gap-1.5"
    >
      <span>{t("user.sign_in")}</span>
      <span className="hidden rounded-full bg-primary-foreground/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none lg:inline-flex">
        {t("sign_modal.topbar_badge", { credits: NEW_USER_CREDITS })}
      </span>
      <span className="inline-flex rounded-full bg-primary-foreground/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none lg:hidden">
        +{NEW_USER_CREDITS}
      </span>
    </Button>
  );
}
