import { LoaderCircle } from "lucide-react";

type DataLoadingProps = {
  variant?: "table" | "cards" | "form" | "panel" | "center";
  title?: string;
  description?: string;
  rows?: number;
};

/**
 * Shared application loading state.
 * Keep the props backwards-compatible while using one consistent visual
 * treatment across every screen that loads data.
 */
export function DataLoading({
  title = "Memuat data",
  description = "Mohon tunggu sebentar.",
}: DataLoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={title}
      className="flex min-h-48 w-full flex-col items-center justify-center gap-4 rounded-xl p-8 text-center"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <LoaderCircle className="h-9 w-9 animate-spin" />
      </div>
      <div className="space-y-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
