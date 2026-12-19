"use client";

import { useTranslations } from "next-intl";
import PageBreadcrumb from "@/components/blocks/breadcrumb";

interface AiWriteBreadcrumbProps {
  homeText: string;
  currentText: string;
  className?: string;
}

export default function AiWriteBreadcrumb({
  homeText,
  currentText,
  className,
}: AiWriteBreadcrumbProps) {
  const t = useTranslations("ai_tools");
  return (
    <PageBreadcrumb
      homeText={homeText}
      hubText={t("write_tools_hub")}
      hubHref="/ai-write-tool"
      currentText={currentText}
      className={className}
    />
  );
}
