import { cn } from "@/lib/utils";

export default function SignBenefits({
  bullets,
  className,
}: {
  bullets: string[];
  className?: string;
}) {
  return (
    <div className={cn("mt-5", className)}>
      {bullets.map((bullet, index) => (
        <div
          key={bullet}
          className="grid grid-cols-[34px_1fr] items-baseline border-b border-border py-[11px] text-[12.5px] leading-[1.45]"
        >
          <span className="text-[10px] font-bold tracking-[0.1em] text-accent-copper tabular-nums">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="text-foreground/90">{bullet}</span>
        </div>
      ))}
    </div>
  );
}
