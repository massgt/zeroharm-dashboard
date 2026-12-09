import { LoaderCircle } from "lucide-react";

type DataLoadingProps = {
  variant?: "table" | "cards" | "form" | "panel" | "center";
  title?: string;
  description?: string;
  rows?: number;
};

const shimmer = "animate-pulse rounded-lg bg-gradient-to-r from-muted via-muted/60 to-muted";

export function DataLoading({
  variant = "table",
  title = "Memuat data",
  description = "Sedang mengambil data terbaru. Mohon tunggu sebentar.",
  rows = 5,
}: DataLoadingProps) {
  if (variant === "center") {
    return (
      <div role="status" aria-live="polite" className="flex min-h-48 flex-col items-center justify-center gap-4 rounded-xl border bg-card/70 p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <LoaderCircle className="h-8 w-8 animate-spin" />
        </div>
        <div className="space-y-1">
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
    );
  }

  if (variant === "cards") {
    return (
      <div role="status" aria-label={title} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: Math.min(rows, 6) }, (_, index) => (
            <div key={index} className="rounded-xl border bg-card p-4">
              <div className={`${shimmer} mb-4 h-4 w-1/3`} />
              <div className={`${shimmer} mb-2 h-7 w-2/3`} />
              <div className={`${shimmer} h-3 w-1/2`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "form") {
    return (
      <div role="status" aria-label={title} className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <div className={`${shimmer} h-5 w-40`} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={`${shimmer} h-10 w-full`} />
          <div className={`${shimmer} h-10 w-full`} />
        </div>
        <div className={`${shimmer} h-24 w-full`} />
        <div className={`${shimmer} h-10 w-full`} />
      </div>
    );
  }

  if (variant === "panel") {
    return (
      <div role="status" aria-label={title} className="space-y-4">
        <div className="rounded-xl border bg-card p-4 sm:p-5">
          <div className={`${shimmer} mb-3 h-4 w-36`} />
          <div className={`${shimmer} h-8 w-2/3`} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className={`${shimmer} h-24 w-full`} />
          <div className={`${shimmer} h-24 w-full`} />
        </div>
        <div className={`${shimmer} h-40 w-full rounded-xl`} />
      </div>
    );
  }

  return (
    <div role="status" aria-label={title} className="overflow-hidden rounded-xl border bg-card">
      <div className="flex gap-4 border-b bg-muted/30 p-3">
        {[0, 1, 2, 3].map((item) => <div key={item} className={`${shimmer} h-4 flex-1`} />)}
      </div>
      <div className="space-y-0 divide-y">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-4 p-4">
            <div className={`${shimmer} h-4 w-12 shrink-0`} />
            <div className={`${shimmer} h-4 flex-1`} />
            <div className={`${shimmer} h-4 w-24`} />
            <div className={`${shimmer} h-4 w-20`} />
          </div>
        ))}
      </div>
    </div>
  );
}
