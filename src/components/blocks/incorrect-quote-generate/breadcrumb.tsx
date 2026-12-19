"use client";

import AiWriteBreadcrumb from "@/components/blocks/breadcrumb/ai-write-breadcrumb";

interface WrapperProps {
  homeText: string;
  currentText: string;
}

export default function IncorrectQuoteBreadcrumb({ homeText, currentText }: WrapperProps) {
  return <AiWriteBreadcrumb homeText={homeText} currentText={currentText} />;
}
