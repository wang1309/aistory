import ModuleToolsSection from "@/components/blocks/module-tools";
import PageBreadcrumb from "@/components/blocks/breadcrumb";
import { getToolsByModule } from "@/services/tools";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { buildLanguageAlternates } from "@/lib/seo";

export const revalidate = 60;
export const dynamic = "force-static";
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);

  // force-static 下 metadata pass 的无参调用回落 defaultLocale,须显式传 locale
  const t = await getTranslations({ locale });

  let canonicalUrl = `${process.env.NEXT_PUBLIC_WEB_URL}/ai-write-tool`;
  if (locale !== "en") {
    canonicalUrl = `${process.env.NEXT_PUBLIC_WEB_URL}/${locale}/ai-write-tool`;
  }

  return {
    title: `${t("ai_tools.section_title_hub")} - AI Write Tool`,
    description: t("ai_tools.section_description_hub"),
    alternates: {
      canonical: canonicalUrl,
      languages: buildLanguageAlternates("/ai-write-tool"),
    },
  };
}

export default async function AiWriteToolPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale });
  const tools = getToolsByModule("ai-write");
  const webUrl =
    process.env.NEXT_PUBLIC_WEB_URL || "https://storiesgenerator.org";
  const baseUrl = locale === "en" ? webUrl : `${webUrl}/${locale}`;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: t("common.home"),
        item: baseUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: t("ai_tools.write_tools_hub"),
        item: `${baseUrl}/ai-write-tool`,
      },
    ],
  };

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${t("ai_tools.section_title_hub")} - AI Write Tool`,
    description: t("ai_tools.section_description_hub"),
    itemListElement: tools.map((tool, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${baseUrl}${tool.href}`,
      name: t(tool.nameKey),
      description: t(tool.shortDescKey),
      additionalType: "https://schema.org/SoftwareApplication",
      applicationCategory: "CreativeWritingApplication",
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData),
        }}
      />
      <ModuleToolsSection
        module="ai-write"
        title="AI Write Tools"
        description={t("ai_tools.section_description_hub")}
        locale={locale}
        layout="grouped"
        variant="compact"
        breadcrumb={
          <PageBreadcrumb
            homeText={t("common.home")}
            currentText={t("ai_tools.write_tools_hub")}
          />
        }
      />
    </>
  );
}
