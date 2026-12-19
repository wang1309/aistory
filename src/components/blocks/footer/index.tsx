import { Fragment } from "react";
import { Footer as FooterType } from "@/types/blocks/footer";
import Icon from "@/components/icon";
import { useTranslations } from "next-intl";
import { getToolsBySlugs, type Tool } from "@/services/tools";
import FooterColumn, {
  type FooterColumnLink,
} from "./footer-column";

// Footer 的 Story Generator 子分类只保留核心入口，避免全量工具链接稀释主页权重。
const STORY_GENERATOR_FOOTER_SLUGS = [
  "backstory-generator",
  "fanfic-generator",
  "romance-story-generator",
  "fantasy-generator",
  "dnd-backstory-generator",
  "plot-generator",
];

// New Tools 列暂时只展示 Story Continuer。
const NEW_TOOLS_FOOTER_SLUGS = ["story-continuer"];

export default function Footer({ footer }: { footer: FooterType }) {
  const t = useTranslations();
  const currentYear = new Date().getFullYear();
  const copyright = footer.copyright?.replace(
    /\{year\}/g,
    String(currentYear)
  );

  if (footer.disabled) {
    return null;
  }

  const storyTools = getToolsBySlugs(STORY_GENERATOR_FOOTER_SLUGS);
  const newTools = getToolsBySlugs(NEW_TOOLS_FOOTER_SLUGS);

  const navItems = footer.nav?.items ?? [];
  // Creative 列没有稳定 id,标题又是多语言的,靠它独有的 /ai-tools/ 子链接
  // 识别(locale 与列顺序无关);该列不再在 footer 展示。
  const creativeItem = navItems.find((nav) =>
    nav.children?.some(
      (c) =>
        c.url?.startsWith("/ai-tools/") || c.url === "/incorrect-quote-generator"
    )
  );

  const toColumnLinks = (tools: Tool[]): FooterColumnLink[] =>
    tools.map((tool) => ({
      title: t(tool.nameKey),
      url: tool.href as string,
    }));

  return (
    <section id={footer.name} className="border-t border-border/80 bg-footer">
      <div className="mx-auto max-w-7xl px-8 py-16">
        <footer>
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,20rem)_1fr]">
            {/* Brand column */}
            <div className="flex w-full max-w-96 shrink flex-col items-start gap-6">
              {footer.brand && (
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {footer.brand.logo && (
                      <img
                        src={footer.brand.logo.src}
                        alt={footer.brand.logo.alt || footer.brand.title}
                        className="h-9"
                        width={36}
                        height={36}
                        loading="lazy"
                      />
                    )}
                    {footer.brand.title && (
                      <p className="min-w-0 font-display text-[1.4rem] tracking-[-0.03em] text-foreground [overflow-wrap:anywhere]">
                        {footer.brand.title}
                      </p>
                    )}
                  </div>
                  {footer.brand.description && (
                    <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                      {footer.brand.description}
                    </p>
                  )}
                </div>
              )}
              {footer.social && (
                <ul className="flex items-center space-x-4 text-muted-foreground">
                  {footer.social.items?.map((item, i) => (
                    <li key={i} className="transition-colors hover:text-foreground">
                      <a
                        href={item.url || ""}
                        target={item.target}
                        aria-label={item.title || item.icon}
                        className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card transition-colors hover:border-accent-copper/60 hover:text-accent-copper"
                      >
                        {item.icon && (
                          <Icon name={item.icon} className="size-4" />
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Link columns: independent accordion cells in a responsive grid.
                AI Write/About/Friend stay flat, always-open columns. */}
            <div className="grid min-w-0 grid-cols-1 gap-y-4 sm:grid-cols-2 xl:max-w-4xl xl:grid-cols-4 xl:gap-x-8">
              {navItems.map((item, i) => {
                const navChildren = (item.children ?? []).map((iitem) => ({
                  title: iitem.title ?? "",
                  url: iitem.url,
                  target: iitem.target,
                }));

                // First nav column (AI Write) renders its story tools flat.
                if (i === 0) {
                  const storyItems: FooterColumnLink[] = [
                    ...toColumnLinks(storyTools),
                    { title: t("ai_tools.tools_hub_nav"), url: "/ai-tools" },
                  ];
                  return (
                    <Fragment key={`nav-${i}`}>
                      <FooterColumn
                        columnId={`nav-${i}`}
                        title={item.title ?? ""}
                        collapsible={false}
                        items={storyItems}
                      />
                      {newTools.length > 0 && (
                        <FooterColumn
                          columnId="new-tools"
                          title={t("footer.new_tools")}
                          collapsible={false}
                          items={toColumnLinks(newTools)}
                        />
                      )}
                    </Fragment>
                  );
                }

                // Creative is hidden from the footer.
                if (item === creativeItem) {
                  return null;
                }

                // About/Friend stay flat, always-open columns (collapsible
                // disabled for now).
                return (
                  <FooterColumn
                    key={`nav-${i}`}
                    columnId={`nav-${i}`}
                    title={item.title ?? ""}
                    collapsible={false}
                    items={navChildren}
                  />
                );
              })}
            </div>
          </div>

          {footer.friendshipLinks && footer.friendshipLinks.items && footer.friendshipLinks.items.length > 0 && (
            <div className="mt-14 flex flex-col items-center border-t border-border pt-10">
              {footer.friendshipLinks.title && (
                <h3 className="mb-6 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  {footer.friendshipLinks.title}
                </h3>
              )}
              {/* 文本外链常驻，保证第三方抓取可见 */}
              <div className="sr-only">
                {footer.friendshipLinks.items.map((link, i) => (
                  <a key={i} href={link.url} target={link.target || "_blank"} rel="noopener noreferrer">
                    {link.title || link.image?.alt || link.url}
                  </a>
                ))}
              </div>
              {/* 图片徽章仍使用 lazy，减少带宽 */}
              <div className="flex flex-wrap items-center justify-center gap-6 lg:gap-8">
                {footer.friendshipLinks.items.map((link, i) => (
                  <a
                    key={i}
                    href={link.url}
                    target={link.target || "_blank"}
                    rel="noopener noreferrer"
                    className="transition-opacity hover:opacity-80"
                    title={link.title}
                  >
                    <img
                      src={link.image.src}
                      alt={link.image.alt || link.title}
                      className="h-12 w-auto lg:h-14"
                      width={160}
                      height={64}
                      loading="lazy"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="mt-10 flex flex-col justify-between gap-4 border-t border-border pt-8 text-center text-[11px] uppercase tracking-[0.06em] text-muted-foreground lg:flex-row lg:items-center lg:text-left">
            {copyright && (
              <p>{copyright}</p>
            )}

            {footer.agreement && (
              <ul className="flex justify-center gap-5 lg:justify-start">
                {footer.agreement.items?.map((item, i) => (
                  <li key={i} className="transition-colors hover:text-foreground">
                    <a href={item.url || ""} target={item.target}>
                      {item.title}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </footer>
      </div>
    </section>
  );
}
