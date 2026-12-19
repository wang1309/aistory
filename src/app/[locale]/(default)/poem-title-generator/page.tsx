import HeroPoemTitle from "@/components/blocks/hero-poem-title";
import FeatureIntro from "@/components/sections/feature-intro";
import Benefits from "@/components/sections/benefits";
import UseCases from "@/components/sections/use-cases";
import FAQ from "@/components/sections/faq";
import CTA from "@/components/sections/cta";
import RelatedTools from "@/components/blocks/related-tools";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { buildLanguageAlternates } from "@/lib/seo";

export const revalidate = 60;
export const dynamic = "force-static";
export const dynamicParams = true;

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;

    // Load translations from JSON file
    const messages = await import(`@/i18n/pages/poem-title-generate/${locale}.json`);
    const section = messages.default.hero_poem_title;

    let canonicalUrl = `${process.env.NEXT_PUBLIC_WEB_URL}/poem-title-generator`;
    if (locale !== "en") {
        canonicalUrl = `${process.env.NEXT_PUBLIC_WEB_URL}/${locale}/poem-title-generator`;
    }

    return {
        title: section.header.meta_title,
        description: section.header.meta_description,
        alternates: {
            canonical: canonicalUrl,
            languages: buildLanguageAlternates("/poem-title-generator"),
        },
    };
}

export default async function PoemTitleGeneratorPage({
    params,
}: {
    params: Promise<{ locale: string }>;
}) {
    const { locale } = await params;
    setRequestLocale(locale);

    // Load translations for the poem title page
    const messages = await import(`@/i18n/pages/poem-title-generate/${locale}.json`);
    const t = await getTranslations({ locale });
    const section = messages.default.hero_poem_title;
    const featureIntro = messages.default.feature_intro;
    const featureBenefits = messages.default.feature_benefits;
    const featureUsecases = messages.default.feature_usecases;
    const faq = messages.default.faq;
    const cta = messages.default.cta;

    // Build URLs for breadcrumb structured data
    const homeUrl = process.env.NEXT_PUBLIC_WEB_URL || "";
    const currentUrl = `${homeUrl}${locale === "en" ? "" : `/${locale}`}/poem-title-generator`;

    // Breadcrumb JSON-LD structured data for SEO
    const breadcrumbSchema = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": 1,
                "name": section.breadcrumb.home,
                "item": `${homeUrl}${locale === "en" ? "" : `/${locale}`}`
            },
            {
              "@type": "ListItem",
              "position": 2,
              "name": t("ai_tools.write_tools_hub"),
              "item": `${homeUrl}${locale === "en" ? "" : `/${locale}`}/ai-write-tool`,
            },
            {
                "@type": "ListItem",
                "position": 3,
                "name": section.breadcrumb.current,
                "item": currentUrl
            }
        ]
    };

    return (
        <>
            {/* JSON-LD Structured Data for SEO */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
            />
            <HeroPoemTitle section={section} />
            <FeatureIntro section={featureIntro} accent="orange" />
            <Benefits section={featureBenefits} accent="orange" />
            <UseCases section={featureUsecases} accent="orange" />
            <FAQ section={faq} accent="orange" />
            <RelatedTools
              currentSlug="poem-title-generator"
              relatedSlugs={["rap-lyric-generator"]}
              limit={6}
              title={t("ai_tools.related_title")}
              description={t("ai_tools.section_description_hub")}
              moreHref="/ai-write-tool"
              moreLabel={t("ai_tools.related_more_label")}
              accent="orange"
            />
            <CTA section={cta} accent="orange" />
        </>
    );
}
