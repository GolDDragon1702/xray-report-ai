import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { SEVERITY_STYLES } from "@/lib/severity";
import type { EvaluationResult, GradCAMResult, XRayReport } from "@/types/xray";

/** Calls an edge function and surfaces the error message that the function wrote. */
async function invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error instanceof FunctionsHttpError) {
    const details = await error.context.json().catch(() => null);
    throw new Error(details?.error ?? error.message);
  }
  if (error) throw error;
  return data as T;
}

export async function analyzeXRay(imageBase64: string, patientId: string): Promise<XRayReport> {
  const report = await invoke<XRayReport>("analyze-xray", { imageBase64, patientId });
  // The site and the function deploy separately, so an older function may still answer.
  return {
    ...report,
    checklist: report.checklist ?? [],
    severity: report.severity in SEVERITY_STYLES ? report.severity : "unknown",
  };
}

export const requestGradCAM = (imageBase64: string) =>
  invoke<GradCAMResult>("gradcam-xray", { imageBase64 });

export const evaluateReport = (generatedReport: string, groundTruth: string) =>
  invoke<EvaluationResult>("radgraph-evaluate", { generatedReport, groundTruth });

export async function saveReport(report: XRayReport): Promise<void> {
  const { findings, conclusion, recommendation, severity } = report;
  const { error } = await supabase.from("xray_records").insert({
    patient_id: report.patientId,
    // The image itself is not stored. The column is required, so it stays empty.
    image_url: "",
    anatomical_region: report.anatomical_region,
    severity,
    analysis_result: { findings, conclusion, recommendation, severity },
    is_sample: false,
  });
  if (error) throw error;
}
