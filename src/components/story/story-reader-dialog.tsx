"use client";

import { PenLine, X } from "lucide-react";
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
}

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
            <div className="whitespace-pre-wrap font-serif text-[18px] leading-[1.95] tracking-normal text-foreground selection:bg-primary/15 sm:text-[20px] sm:leading-[2]">
              {content}
            </div>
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
