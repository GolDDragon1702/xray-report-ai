import type { Severity } from "@/types/xray";

interface SeverityStyle {
  label: string;
  badgeClass: string;
  color: string;
  overlayColor: string;
}

export const SEVERITY_STYLES: Record<Severity, SeverityStyle> = {
  severe: {
    label: "Nghiêm trọng",
    badgeClass: "bg-destructive/10 text-destructive border-destructive/20",
    color: "#ef4444",
    overlayColor: "rgba(239, 68, 68, 0.3)",
  },
  moderate: {
    label: "Trung bình",
    badgeClass: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    color: "#f97316",
    overlayColor: "rgba(249, 115, 22, 0.25)",
  },
  mild: {
    label: "Nhẹ",
    badgeClass: "bg-warning/10 text-warning border-warning/20",
    color: "#eab308",
    overlayColor: "rgba(234, 179, 8, 0.2)",
  },
  normal: {
    label: "Bình thường",
    badgeClass: "bg-success/10 text-success border-success/20",
    color: "#22c55e",
    overlayColor: "rgba(34, 197, 94, 0.15)",
  },
  unknown: {
    label: "Cần đánh giá",
    badgeClass: "bg-muted text-muted-foreground border-muted",
    color: "#6366f1",
    overlayColor: "rgba(99, 102, 241, 0.2)",
  },
};
