import { MetadataRoute } from 'next'
import { locales } from '@/i18n/locale'
import { getAllPosts, PostStatus } from '@/models/post'

type RouteTier = 'home' | 'tool' | 'legal' | 'meta'

const ROUTE_TIERS: Record<string, RouteTier> = {
  '': 'home',
  '/privacy-policy': 'legal',
  '/terms-of-service': 'legal',
  '/changelog': 'meta',
  '/posts': 'meta',
  '/ai-write': 'tool',
  '/ai-write/editor': 'tool',
  '/ai-write-tool': 'tool',
  '/ai-tools': 'tool',
}

const TOOL_ROUTES = new Set([
  '/story-generate',
  '/book-title-generator',
  '/dialogue-generator',
  '/incorrect-quote-generator',
  '/tiktok-comment-generator',
  '/youtube-name-generator',
  '/youtube-title-generator',
  '/fanfic-generator',
  '/plot-generator',
  '/story-outline-generator',
  '/poem-generator',
  '/story-prompt-generator',
  '/poem-title-generator',
  '/backstory-generator',
  '/dnd-backstory-generator',
  '/comic-generator',
  '/bedtime-story-generator',
  '/fantasy-generator',
  '/horror-story-generator',
  '/mystery-story-generator',
  '/sci-fi-story-generator',
  '/adventure-story-generator',
  '/romance-story-generator',
  '/city-nickname-generator',
  '/literature-review-generator',
  '/ai-tools/emoji-translator',
  '/ai-tools/elf-name-generator',
  '/ai-tools/pen-name-generator',
  '/ai-tools/gang-name-generator',
  '/ai-tools/band-name-generator',
  '/ai-tools/random-nfl-team-generator',
  '/ai-tools/middle-name-generator',
  '/ai-tools/pictionary-word-generator',
  '/ai-tools/npc-generator',
  '/ai-tools/rap-lyric-generator',
  '/story-summarizer',
  '/story-continuer',
  '/essay-extender',
  '/paragraph-rewriter',
  '/ai-tools/ai-humanizer',
])

function getRouteTier(route: string): RouteTier {
  return ROUTE_TIERS[route] ?? (TOOL_ROUTES.has(route) ? 'tool' : 'meta')
}

function lastModForTier(tier: RouteTier): Date {
  switch (tier) {
    // home: 首页改版时手动刷新（最近一次：2026-09-23 工具导航接入 ai-humanizer）
    case 'home':
      return new Date('2026-09-23')
    // tool: 上新/改版工具页时手动刷新（最近一次：2026-10-28 四个题材故事生成器上线）
    case 'tool':
      return new Date('2026-12-11')
    case 'legal':
      return new Date('2026-05-01')
    default:
      return new Date('2026-06-13')
  }
}

function changeFreqForTier(tier: RouteTier): 'daily' | 'weekly' | 'monthly' {
  switch (tier) {
    case 'home':
    case 'tool':
      return 'daily'
    case 'meta':
      return 'weekly'
    case 'legal':
      return 'monthly'
  }
}

function priorityForTier(tier: RouteTier): number {
  switch (tier) {
    case 'home':
      return 1.0
    case 'tool':
      return 0.9
    case 'meta':
      return 0.8
    case 'legal':
      return 0.5
  }
}

function toDate(v: unknown): Date | null {
  if (!v) return null
  const d = new Date(v as string)
  return isNaN(d.getTime()) ? null : d
}

function localizedUrl(webUrl: string, locale: string, route: string): string {
  return locale === 'en' ? `${webUrl}${route}` : `${webUrl}/${locale}${route}`
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const webUrl = process.env.NEXT_PUBLIC_WEB_URL || "https://storiesgenerator.org"

  const routes = [
    '',
    '/privacy-policy',
    '/terms-of-service',
    '/ai-write',
    '/ai-write/editor',
    '/ai-write-tool',
    '/ai-tools',
    '/story-generate',
    '/book-title-generator',
    '/dialogue-generator',
    '/incorrect-quote-generator',
    '/tiktok-comment-generator',
    '/youtube-name-generator',
    '/youtube-title-generator',
    '/fanfic-generator',
    '/plot-generator',
    '/story-outline-generator',
    '/poem-generator',
    '/story-prompt-generator',
    '/poem-title-generator',
    '/backstory-generator',
    '/dnd-backstory-generator',
    '/comic-generator',
    '/bedtime-story-generator',
    '/fantasy-generator',
    '/horror-story-generator',
    '/mystery-story-generator',
    '/sci-fi-story-generator',
    '/adventure-story-generator',
    '/romance-story-generator',
    '/city-nickname-generator',
    '/literature-review-generator',
    '/ai-tools/emoji-translator',
    '/ai-tools/elf-name-generator',
    '/ai-tools/pen-name-generator',
    '/ai-tools/gang-name-generator',
    '/ai-tools/band-name-generator',
  '/ai-tools/random-nfl-team-generator',
  '/ai-tools/middle-name-generator',
  '/ai-tools/pictionary-word-generator',
  '/ai-tools/npc-generator',
  '/ai-tools/rap-lyric-generator',
  '/story-summarizer',
  '/story-continuer',
  '/essay-extender',
  '/paragraph-rewriter',
  '/ai-tools/ai-humanizer',
    '/posts',
    '/changelog'
  ]

  const staticEntries: MetadataRoute.Sitemap = locales.flatMap(locale =>
    routes.map(route => {
      const tier = getRouteTier(route)
      return {
        url: localizedUrl(webUrl, locale, route),
        lastModified: lastModForTier(tier),
        changeFrequency: changeFreqForTier(tier),
        priority: priorityForTier(tier),
        alternates: {
          languages: locales.reduce((acc, lang) => {
            acc[lang] = localizedUrl(webUrl, lang, route)
            return acc
          }, { "x-default": `${webUrl}${route}` } as Record<string, string>)
        }
      }
    })
  )

  let postEntries: MetadataRoute.Sitemap = []
  try {
    const all = await getAllPosts(1, 1000)
    postEntries = (all ?? [])
      .filter(
        (p) => p.status === PostStatus.Online && !!p.slug && !!p.locale
      )
      .map((p) => ({
        url: localizedUrl(webUrl, p.locale!, `/posts/${p.slug}`),
        lastModified:
          toDate(p.updated_at) || toDate(p.created_at) || new Date('2026-06-13'),
        changeFrequency: 'weekly' as const,
        priority: 0.6,
      }))
  } catch {
    // db unavailable during build — skip dynamic post entries
  }

  return [...staticEntries, ...postEntries]
}
