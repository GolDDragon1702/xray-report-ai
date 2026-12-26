import { expect, it } from "vitest";
import { findMissedFindings } from "@/lib/cross-check";
import type { ChecklistStatus, XRayReport } from "@/types/xray";

const reportWith = (statuses: Record<string, ChecklistStatus>) =>
  ({
    checklist: Object.entries(statuses).map(([key, status]) => ({ key, status, label: key, evidence: "" })),
  }) as XRayReport;

it("flags a high score only when the report rules the finding out", () => {
  const scores = { opacity: 0.9, pneumothorax: 0.9 };
  expect(findMissedFindings(reportWith({ lung_opacity: "absent", pneumothorax: "absent" }), scores)).toHaveLength(2);
  expect(findMissedFindings(reportWith({ lung_opacity: "absent", pneumonia: "uncertain" }), scores)).toEqual([]);
  expect(findMissedFindings(reportWith({ pneumothorax: "absent" }), { opacity: null, pneumothorax: 0.2 })).toEqual([]);
  expect(findMissedFindings(reportWith({}), scores)).toEqual([]);
  expect(findMissedFindings(reportWith({ pneumothorax: "absent" }), undefined)).toEqual([]);
});
