import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

const DEFAULT_LINK_CLASS =
  "font-medium text-primary underline decoration-primary/30 underline-offset-[3px] transition-colors hover:text-accent-copper hover:decoration-accent-copper/50";

interface RichTextProps {
  text: string;
  linkClassName?: string;
}

/**
 * 轻量富文本:仅解析 [锚文本](/站内路径) 形式的内链,
 * 用于给首页营销文案织入上下文内链,避免引入完整 Markdown 解析器。
 */
export default function RichText({ text, linkClassName }: RichTextProps) {
  const pattern = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const [full, label, href] = match;
    const index = match.index;
    if (index > lastIndex) {
      nodes.push(text.slice(lastIndex, index));
    }
    nodes.push(
      <Link
        key={`${index}-${href}`}
        href={href}
        className={linkClassName ?? DEFAULT_LINK_CLASS}
      >
        {label}
      </Link>
    );
    lastIndex = index + full.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <>{nodes}</>;
}
