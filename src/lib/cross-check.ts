import type { GradCAMResult, XRayReport } from "@/types/xray";

/** The usual cut-off of a binary classifier. It has not been calibrated on this app's films. */
const SCORE_THRESHOLD = 0.5;

/** Checklist items that would each explain a high classifier score. */
const EXPLAINED_BY = {
  opacity: ["lung_opacity", "lung_lesion", "consolidation", "pneumonia", "edema", "atelectasis"],
  pneumothorax: ["pneumothorax"],
};

const LABELS = { opacity: "đám mờ phổi", pneumothorax: "tràn khí màng phổi" };

/** Findings that the dedicated classifiers flag but the report rules out. */
export function findMissedFindings(report: XRayReport, scores: GradCAMResult["scores"]): string[] {
  return (["opacity", "pneumothorax"] as const).flatMap((finding) => {
    const score = scores?.[finding] ?? 0;
    const items = report.checklist.filter((item) => EXPLAINED_BY[finding].includes(item.key));
    const ruledOut = items.length > 0 && items.every((item) => item.status === "absent");
    return score >= SCORE_THRESHOLD && ruledOut ? [`${LABELS[finding]} (điểm ${score.toFixed(2)})`] : [];
  });
}
