export type Severity = "normal" | "mild" | "moderate" | "severe" | "unknown";

export type ChecklistStatus = "present" | "absent" | "uncertain" | "not_assessable";

export interface ChecklistItem {
  key: string;
  label: string;
  status: ChecklistStatus;
  evidence: string;
}

export interface XRayReport {
  patientId: string;
  date: string;
  findings: string[];
  conclusion: string;
  recommendation: string;
  severity: Severity;
  anatomical_region?: string;
  technical_quality?: string;
  checklist: ChecklistItem[];
  /** The model that wrote the report. */
  model: string;
}

export type HeatmapType = "heartLungs" | "pneumonia" | "pneumothorax";

export interface GradCAMResult {
  /** Scores of the dedicated classifiers, from 0 to 1. */
  scores: { opacity: number | null; pneumothorax: number | null };
  heatmaps: Record<HeatmapType, string | null>;
}

export interface EvaluationMetrics {
  true_positives: number;
  false_positives: number;
  false_negatives: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface EvaluationResult {
  translated_generated: string;
  translated_ground_truth: string;
  generated_entities: { text: string; type: string }[];
  ground_truth_entities: { text: string; type: string }[];
  entity_metrics: EvaluationMetrics;
  relation_metrics: EvaluationMetrics;
  overall_radgraph_f1: number;
}
