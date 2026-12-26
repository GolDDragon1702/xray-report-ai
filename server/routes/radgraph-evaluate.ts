import { generateStructured } from "../llm.js";
import { HttpError, jsonResponse, type RouteHandler } from "../http.js";
import { EXTRACTION_PROMPT, EXTRACTION_SCHEMA, parseReportGraph, scoreGraphs } from "../radgraph.js";

async function extractGraph(report: string) {
  const { value } = await generateStructured(
    [
      { role: "system", content: EXTRACTION_PROMPT },
      { role: "user", content: `REPORT:\n${report}` },
    ],
    EXTRACTION_SCHEMA,
    parseReportGraph,
    { reasoning_effort: "low" },
  );
  return value;
}

export const radgraphEvaluate: RouteHandler = async ({ generatedReport, groundTruth }) => {
  if (typeof generatedReport !== "string" || typeof groundTruth !== "string" || !generatedReport || !groundTruth) {
    throw new HttpError(400, "Cần cung cấp báo cáo sinh ra và ground truth");
  }

  // Each report is annotated on its own, so the model cannot make the two agree.
  const [generated, reference] = await Promise.all([
    extractGraph(generatedReport),
    extractGraph(groundTruth),
  ]);

  return jsonResponse({
    success: true,
    translated_generated: generated.translation,
    translated_ground_truth: reference.translation,
    generated_entities: generated.entities,
    ground_truth_entities: reference.entities,
    ...scoreGraphs(generated, reference),
  });
};
