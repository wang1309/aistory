/**
 * Maps changelog entry text to an in-site link.
 *
 * Kept as a plain module (no "use client") so it can be unit tested
 * against the real changelog locale files.
 */
export function getChangelogChangeLink(text: string): string | null {
  const lower = text.toLowerCase();

  // 故事广场 / Story Square -> 社区故事广场
  if (text.includes("故事广场") || lower.includes("story square")) {
    return "/community";
  }

  // 我的故事 / My Stories -> 用户中心我的故事
  if (
    text.includes("我的故事") ||
    lower.includes("my stories") ||
    lower.includes("my-stories") ||
    lower.includes("meine geschichten") ||
    lower.includes("мои истории")
  ) {
    return "/my-stories";
  }

  // 创作概览 / Creation Overview -> 创作者工作台
  if (
    text.includes("创作概览") ||
    text.includes("创作总览") ||
    lower.includes("creation overview") ||
    text.includes("創作サマリー") ||
    text.includes("창작 현황") ||
    lower.includes("schreibübersicht") ||
    lower.includes("обзор творчества")
  ) {
    return "/creator-dashboard";
  }

  // Backstory Generator
  if (
    lower.includes("dnd backstory generator") ||
    lower.includes("d&d backstory generator") ||
    text.includes("dnd背景故事生成器")
  ) {
    return "/dnd-backstory-generator";
  }

  if (lower.includes("backstory generator") || text.includes("背景故事生成器")) {
    return "/backstory-generator";
  }

  // Story Prompt Generator
  if (
    lower.includes("story prompt generator") ||
    text.includes("故事灵感生成器")
  ) {
    return "/story-prompt-generator";
  }

  // 诗歌标题生成器 / Poem Title Generator
  if (text.includes("诗歌标题生成器") || lower.includes("poem title generator")) {
    return "/poem-title-generator";
  }

  // 故事续写器 / Story Continuer -> /story-continuer
  // 六种语言的条目都含 "/story-continuer" 路径，zh/ko 不含 "continuer" 字样，故并列匹配
  if (
    text.includes("故事续写器") ||
    lower.includes("story continuer") ||
    lower.includes("/story-continuer")
  ) {
    return "/story-continuer";
  }

  return null;
}
