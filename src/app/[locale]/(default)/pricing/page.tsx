import type { Metadata } from "next";
import Pricing from "@/components/blocks/pricing";
import { buildLanguageAlternates } from "@/lib/seo";
import { getPricingPage } from "@/services/page";
import { setRequestLocale } from "next-intl/server";

const OG_LOCALE_MAP: Record<string, string> = {
  en: "en_US",
  zh: "zh_CN",
  de: "de_DE",
  ja: "ja_JP",
  ko: "ko_KR",
  ru: "ru_RU",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);

  const page = await getPricingPage(locale);
  const metadata = page.pricing?.metadata;
  const webUrl = (
    process.env.NEXT_PUBLIC_WEB_URL || "https://storiesgenerator.org"
  ).replace(/\/$/, "");

  const canonicalUrl =
    locale === "en" ? `${webUrl}/pricing` : `${webUrl}/${locale}/pricing`;
  const ogImage = `${webUrl}/share.png`;
  const title = metadata?.title || page.pricing?.title || "Pricing";
  const description =
    metadata?.description || page.pricing?.description || "";

  return {
    title,
    description,
    keywords: metadata?.keywords,
    alternates: {
      canonical: canonicalUrl,
      languages: buildLanguageAlternates("/pricing"),
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "AI Story",
      locale: OG_LOCALE_MAP[locale] ?? "en_US",
      type: "website",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const page = await getPricingPage(locale);

  return <>{page.pricing && <Pricing pricing={page.pricing} />}</>;
}
