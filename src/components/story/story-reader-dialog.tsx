"use client";

import { PenLine, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface StoryReaderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  title: string;
  meta: string;
  content: string;
  closeLabel: string;
  continueLabel: string;
  onContinue: () => void;
  markdown?: boolean;
}

const markdownComponents = {
  h1: ({ children }: { children?: React.ReactNode }) => (
    <h2 className="mb-5 mt-10 font-display text-[30px] font-normal leading-tight tracking-[-0.03em] text-foreground first:mt-0 sm:text-[34px]">
      {children}
    </h2>
  ),
  h2: ({ children }: { children?: React.ReactNode }) => (
    <h3 className="mb-4 mt-9 font-display text-[25px] font-normal leading-tight tracking-[-0.025em] text-foreground sm:text-[28px]">
      {children}
    </h3>
  ),
  h3: ({ children }: { children?: React.ReactNode }) => (
    <h4 className="mb-3 mt-7 font-display text-[21px] font-normal leading-snug tracking-[-0.02em] text-foreground sm:text-[23px]">
      {children}
    </h4>
  ),
  h4: ({ children }: { children?: React.ReactNode }) => (
    <h5 className="mb-2 mt-6 text-[18px] font-semibold leading-snug text-foreground sm:text-[20px]">
      {children}
    </h5>
  ),
  p: ({ children }: { children?: React.ReactNode }) => (
    <p className="my-4 leading-[1.95]">{children}</p>
  ),
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="my-4 list-disc space-y-1.5 pl-6 marker:text-accent-copper">
      {children}
    </ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }) => (
    <ol className="my-4 list-decimal space-y-1.5 pl-6 marker:text-accent-copper">
      {children}
    </ol>
  ),
  li: ({ children }: { children?: React.ReactNode }) => (
    <li className="pl-1 [&>p]:my-0">{children}</li>
  ),
  strong: ({ children }: { children?: React.ReactNode }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }: { children?: React.ReactNode }) => (
    <em className="italic">{children}</em>
  ),
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <blockquote className="my-6 rounded-r-[2px] border-l-2 border-accent-copper/60 bg-accent-sage/25 py-3 pl-5 pr-4 italic text-muted-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-8 border-border" />,
  a: ({ children, href }: { children?: React.ReactNode; href?: string }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
    >
      {children}
    </a>
  ),
  pre: ({ children }: { children?: React.ReactNode }) => (
    <pre className="my-5 overflow-x-auto rounded-[2px] border border-border bg-muted/70 p-4 font-mono text-[14px] leading-relaxed [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  code: ({ children }: { children?: React.ReactNode }) => (
    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">
      {children}
    </code>
  ),
  table: ({ children }: { children?: React.ReactNode }) => (
    <div className="my-6 overflow-x-auto">
      <table className="w-full border-collapse text-[15px] leading-relaxed">
        {children}
      </table>
    </div>
  ),
  th: ({ children }: { children?: React.ReactNode }) => (
    <th className="border border-border bg-muted/60 px-3 py-2 text-left font-semibold">
      {children}
    </th>
  ),
  td: ({ children }: { children?: React.ReactNode }) => (
    <td className="border border-border px-3 py-2 align-top">{children}</td>
  ),
};

export default function StoryReaderDialog({
  open,
  onOpenChange,
  label,
  title,
  meta,
  content,
  closeLabel,
  continueLabel,
  onContinue,
  markdown = false,
}: StoryReaderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] w-[95vw] max-w-5xl flex-col gap-0 overflow-hidden rounded-[2px] border-border bg-card p-0 sm:rounded-[2px]">
        <DialogHeader className="shrink-0 border-b border-border/70 px-6 py-5 pr-12 text-left sm:pl-8 sm:pr-12">
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-accent-copper">
            {label}
          </p>
          <DialogTitle className="font-display text-[22px] font-normal leading-tight tracking-[-0.02em] text-foreground">
            {title}
          </DialogTitle>
          <DialogDescription className="sr-only">{meta}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8 sm:px-12 sm:py-10">
          <div className="mx-auto max-w-3xl">
            {markdown ? (
              <div className="font-serif text-[18px] leading-[1.95] tracking-normal text-foreground selection:bg-primary/15 sm:text-[20px] sm:leading-[2]">
                <ReactMarkdown components={markdownComponents}>
                  {content}
                </ReactMarkdown>
              </div>
            ) : (
              <div className="whitespace-pre-wrap font-serif text-[18px] leading-[1.95] tracking-normal text-foreground selection:bg-primary/15 sm:text-[20px] sm:leading-[2]">
                {content}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-border/70 px-6 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="text-[11px] text-muted-foreground">{meta}</span>
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              onClick={onContinue}
              disabled={!content.trim()}
              className="gap-1.5 text-[11px]"
            >
              <PenLine className="size-3.5" />
              {continueLabel}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="gap-1.5 text-[11px]"
            >
              <X className="size-3.5" />
              {closeLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
