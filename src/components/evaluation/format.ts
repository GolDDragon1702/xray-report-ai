export const formatPercent = (ratio: number): string => `${(ratio * 100).toFixed(1)}%`;

export function f1TextClass(f1: number): string {
  if (f1 >= 0.7) return "text-emerald-600";
  if (f1 >= 0.4) return "text-amber-600";
  return "text-red-600";
}

export function f1BadgeClass(f1: number): string {
  if (f1 >= 0.7) return "bg-emerald-500/10 text-emerald-700 border-emerald-500/30";
  if (f1 >= 0.4) return "bg-amber-500/10 text-amber-700 border-amber-500/30";
  return "bg-red-500/10 text-red-700 border-red-500/30";
}
