import { Suspense } from "react";
import nextDynamic from "next/dynamic";
import { getLandingPage } from "@/services/page";
import { HOME_STORY_TABS, getToolsBySlugs } from "@/services/tools";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buildLanguageAlternates } from "@/lib/seo";
// Shared section components (same as comic-generator page)
import FeatureIntro from "@/components/sections/feature-intro";
import Benefits from "@/components/sections/benefits";
import UseCases from "@/components/sections/use-cases";
import HowToUse from "@/components/sections/how-to-use";
import SectionFAQ from "@/components/sections/faq";
import SectionCTA from "@/components/sections/cta";
import Hero from "@/components/blocks/hero";

export const revalidate = 3600; // 1 hour
export const dynamic = "force-static";

const SCHEMA_LOCALE_MAP: Record<string, string> = {
  en: "en-US",
  zh: "zh-CN",
  de: "de-DE",
  ko: "ko-KR",
  ja: "ja-JP",
  ru: "ru-RU",
};

// Dynamic imports for non-critical components
const StoryGenerate = nextDynamic(() => import("@/components/blocks/story-generate"), {
  loading: () => <StoryGenerateSkeleton />,
});
const ModuleToolsSection = nextDynamic(() => import("@/components/blocks/module-tools"));
const Branding = nextDynamic(() => import("@/components/blocks/branding"));
const Showcase = nextDynamic(() => import("@/components/blocks/showcase"));
const Stats = nextDynamic(() => import("@/components/blocks/stats"));
const Pricing = nextDynamic(() => import("@/components/blocks/pricing"));

// Loading placeholder components
function SectionSkeleton() {
  return <div className="w-full h-96 bg-muted/5 animate-pulse" />;
}

function CardGridSkeleton({ cols = 3 }: { cols?: number }) {
  return (
    <div className="w-full py-20 sm:py-24">
      <div className="mx-auto max-w-screen-xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center space-y-4 mb-14">
          <div className="h-5 w-24 rounded-full bg-muted/10 animate-pulse mx-auto" />
          <div className="h-8 w-64 rounded-lg bg-muted/10 animate-pulse mx-auto" />
          <div className="h-5 w-80 rounded-lg bg-muted/10 animate-pulse mx-auto" />
        </div>
        <div className={`grid gap-6 sm:grid-cols-2 lg:grid-cols-${cols}`}>
          {Array.from({ length: cols * 2 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border/30 bg-card p-6 space-y-4 animate-pulse">
              <div className="h-10 w-10 rounded-xl bg-muted/10" />
              <div className="h-5 w-2/3 rounded bg-muted/10" />
              <div className="h-4 w-full rounded bg-muted/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StoryGenerateSkeleton() {
  return <SectionSkeleton />;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // force-static 下 metadata pass 的无参调用回落 defaultLocale,须显式传 locale
  const t = await getTranslations({ locale });

  const webUrl = process.env.NEXT_PUBLIC_WEB_URL || "https://storiesgenerator.org";
  const canonicalUrl = locale === "en" ? webUrl : `${webUrl}/${locale}`;

  return {
    title: t("metadata.title"),
    description: t("metadata.description"),
    keywords: t("metadata.keywords"),
    alternates: {
      canonical: canonicalUrl,
      languages: buildLanguageAlternates("/"),
    },
    openGraph: {
      title: t("metadata.title"),
      description: t("metadata.description"),
      url: canonicalUrl,
      siteName: t("metadata.siteName"),
      type: "website",
      images: [
        {
          url: `${webUrl}/share.png`,
          width: 1200,
          height: 630,
          alt: t("metadata.title"),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: t("metadata.title"),
      description: t("metadata.description"),
    },
  };
}

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const page = await getLandingPage(locale);
  const t = await getTranslations({ locale });

  const webUrl = (process.env.NEXT_PUBLIC_WEB_URL || "https://storiesgenerator.org").replace(/\/$/, "");
  const localePrefix = locale === "en" ? "" : `/${locale}`;
  const currentUrl = `${webUrl}${localePrefix}`;
  const toAbsoluteUrl = (path: string) =>
    `${webUrl}${localePrefix}${path === "/" ? "" : path}`;
  const schemaLocale = SCHEMA_LOCALE_MAP[locale] ?? "en-US";

  const siteName = t("metadata.siteName");
  const organizationId = `${webUrl}/#organization`;
  const websiteId = `${webUrl}/#website`;

  const sameAs = (page.footer?.social?.items ?? [])
    .map((item) => item.url)
    .filter((url): url is string => Boolean(url && /^https?:\/\//.test(url)));

  const featureList = HOME_STORY_TABS.map((tab) => {
    const names = getToolsBySlugs(tab.slugs).map((tool) => t(tool.nameKey));
    return `${t(tab.labelKey)}: ${names.join(", ")}`;
  });

  const coreStoryTools = getToolsBySlugs(
    HOME_STORY_TABS.flatMap((tab) => tab.slugs)
  );
  const storyToolsTitle = t("ai_tools.section_title_home").replace(/\*\*/g, "");
  const itemListElement = coreStoryTools.map((tool, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: t(tool.nameKey),
    url: toAbsoluteUrl(tool.href),
  }));

  const faqEntities = (page.faq?.items ?? []).flatMap((item) =>
    item.title && item.description
      ? [
          {
            "@type": "Question",
            name: item.title,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.description,
            },
          },
        ]
      : []
  );

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: siteName,
        url: webUrl,
        logo: `${webUrl}/logo.avif`,
        sameAs,
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: webUrl,
        name: siteName,
        inLanguage: schemaLocale,
        publisher: { "@id": organizationId },
      },
      {
        "@type": "WebApplication",
        "@id": `${currentUrl}#webapplication`,
        name: siteName,
        description: t("metadata.description"),
        url: currentUrl,
        applicationCategory: "CreativeWritingApplication",
        operatingSystem: "Any",
        inLanguage: schemaLocale,
        isPartOf: { "@id": websiteId },
        publisher: { "@id": organizationId },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList,
      },
      ...(page.faq && !page.faq.disabled && faqEntities.length > 0
        ? [
            {
              "@type": "FAQPage",
              "@id": `${currentUrl}#faq`,
              inLanguage: schemaLocale,
              mainEntity: faqEntities,
            },
          ]
        : []),
      {
        "@type": "ItemList",
        "@id": `${currentUrl}#story-tools`,
        name: storyToolsTitle,
        description: t("ai_tools.section_description_home"),
        numberOfItems: itemListElement.length,
        itemListOrder: "https://schema.org/ItemListOrderAscending",
        itemListElement,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      {/* New visitor guide is intentionally disabled until it is enabled again. */}
      {page.hero && <Hero hero={page.hero} />}
      {page.story_generate && (
        <Suspense fallback={<SectionSkeleton />}>
          <StoryGenerate section={page.story_generate} />
        </Suspense>
      )}

      <Suspense fallback={<SectionSkeleton />}>
        <ModuleToolsSection
          module="ai-write"
          title={t("ai_tools.section_title_home")}
          description={t("ai_tools.section_description_home")}
          accent="orange"
          locale={locale}
          variant="compact"
          showSearch={false}
          curatedTabs={HOME_STORY_TABS}
          hubHref="/ai-write-tool"
          hubLabel={t("ai_tools.tools_hub_nav_write")}
        />
      </Suspense>

      <Suspense fallback={<SectionSkeleton />}>
        {page.branding && <Branding section={page.branding} />}
        {page.introduce && <FeatureIntro section={page.introduce} accent="orange" />}
        {page.benefit && <Benefits section={page.benefit} accent="orange" />}
        {page.usage && <HowToUse section={page.usage} accent="orange" />}
      </Suspense>

      <Suspense fallback={<SectionSkeleton />}>
        {page.feature && <UseCases section={page.feature} accent="orange" />}
        {page.story_showcase && <Showcase section={page.story_showcase} />}
        {page.showcase && <Showcase section={page.showcase} />}
        {page.stats && <Stats section={page.stats} />}
      </Suspense>

      <Suspense fallback={<SectionSkeleton />}>
        {page.pricing && <Pricing pricing={page.pricing} />}
        {page.faq && <SectionFAQ section={page.faq} accent="orange" />}
        {page.cta && <SectionCTA section={page.cta} accent="orange" />}
      </Suspense>
    </>
  );
}
