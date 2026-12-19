import { getTranslations } from 'next-intl/server'
import { getLandingPage } from '@/services/page'

interface StructuredDataProps {
  locale: string
  type: 'WebApplication' | 'FAQPage'
}

export default async function StructuredData({ locale, type }: StructuredDataProps) {
  const t = await getTranslations({ locale })
  const webUrl = process.env.NEXT_PUBLIC_WEB_URL || "https://storiesgenerator.org"
  const canonicalUrl = `${webUrl}${locale === "en" ? "" : `/${locale}`}`

  const baseStructuredData = {
    "@context": "https://schema.org",
    "@type": type,
    url: canonicalUrl,
    inLanguage: locale,
  }

  let structuredData = {}

  if (type === 'WebApplication') {
    structuredData = {
      ...baseStructuredData,
      "@type": "WebApplication",
      name: t("metadata.siteName"),
      description: t("metadata.description"),
      url: canonicalUrl,
      applicationCategory: "CreativeWritingApplication",
      operatingSystem: "Any",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock"
      },
      creator: {
        "@type": "Organization",
        name: t("metadata.siteName"),
        url: webUrl
      }
    }
  } else if (type === 'FAQPage') {
    const page = await getLandingPage(locale)
    const faqs = (page.faq?.items ?? []).flatMap((item) =>
      item.title && item.description
        ? [
            {
              "@type": "Question",
              name: item.title,
              acceptedAnswer: {
                "@type": "Answer",
                text: item.description
              }
            }
          ]
        : []
    )

    structuredData = {
      ...baseStructuredData,
      "@type": "FAQPage",
      mainEntity: faqs
    }
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData, null, 2)
      }}
    />
  )
}