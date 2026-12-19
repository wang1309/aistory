import type { AuthAction, AuthSource } from "@/lib/auth-funnel";
import { NEW_USER_CREDITS } from "@/lib/credit-config";

export type SignModalVariant =
  | "quota_exhausted"
  | "save_story"
  | "export_file"
  | "continue_writing"
  | "engagement"
  | "checkout"
  | "default";

export type SignModalCopy = {
  title: string;
  description: string;
  badge: string;
  bullets: string[];
  finePrint: string;
};

export type SignModalTranslate = (
  key: string,
  values?: Record<string, string | number>
) => string;

const VARIANT_COPY_KEYS: Record<
  SignModalVariant,
  { title: string; description: string }
> = {
  quota_exhausted: {
    title: "sign_modal.variants.quota_exhausted.title",
    description: "sign_modal.variants.quota_exhausted.description",
  },
  save_story: {
    title: "sign_modal.variants.save_story.title",
    description: "sign_modal.variants.save_story.description",
  },
  export_file: {
    title: "sign_modal.variants.export_file.title",
    description: "sign_modal.variants.export_file.description",
  },
  continue_writing: {
    title: "sign_modal.continue_ai_write_title",
    description: "sign_modal.continue_ai_write_description",
  },
  engagement: {
    title: "sign_modal.variants.engagement.title",
    description: "sign_modal.variants.engagement.description",
  },
  checkout: {
    title: "sign_modal.variants.checkout.title",
    description: "sign_modal.variants.checkout.description",
  },
  default: {
    title: "sign_modal.variants.default.title",
    description: "sign_modal.variants.default.description",
  },
};

function resolveActionFromSource(source?: AuthSource | null): AuthAction | undefined {
  switch (source) {
    case "story_save":
      return "save_story";
    case "story_export":
      return "export_file";
    case "story_like":
      return "like_story";
    case "story_comment":
      return "comment_story";
    case "paywall":
    case "pricing":
      return "checkout";
    default:
      return undefined;
  }
}

export function resolveSignModalVariant({
  action,
  source,
  contextMode,
}: {
  action?: AuthAction | null;
  source?: AuthSource | null;
  contextMode?: "default" | "continue-ai-write" | null;
}): SignModalVariant {
  if (contextMode === "continue-ai-write") return "continue_writing";

  const resolvedAction = action ?? resolveActionFromSource(source);
  switch (resolvedAction) {
    case "unlock_quota":
      return "quota_exhausted";
    case "save_story":
      return "save_story";
    case "export_file":
      return "export_file";
    case "continue_writing":
      return "continue_writing";
    case "like_story":
    case "comment_story":
      return "engagement";
    case "checkout":
      return "checkout";
    default:
      return "default";
  }
}

export function buildSignModalCopy(
  t: SignModalTranslate,
  variant: SignModalVariant,
  credits: number = NEW_USER_CREDITS
): SignModalCopy {
  const keys = VARIANT_COPY_KEYS[variant];
  const values = { credits };

  return {
    title: t(keys.title, values),
    description: t(keys.description, values),
    badge: t("sign_modal.credits_badge", values),
    bullets: [
      t(`sign_modal.variants.${variant}.bullet1`, values),
      t(`sign_modal.variants.${variant}.bullet2`, values),
      t(`sign_modal.variants.${variant}.bullet3`, values),
    ],
    finePrint: t("sign_modal.credits_fine_print", values),
  };
}
