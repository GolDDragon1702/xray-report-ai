import { handleJson, jsonResponse, type RouteHandler } from "./http.js";
import { analyzeXray } from "./routes/analyze-xray.js";
import { chatAnalysis } from "./routes/chat-analysis.js";
import { gradcamXray } from "./routes/gradcam-xray.js";
import { radgraphEvaluate } from "./routes/radgraph-evaluate.js";

const ROUTES = new Map<string, RouteHandler>([
  ["/api/analyze-xray", analyzeXray],
  ["/api/chat-analysis", chatAnalysis],
  ["/api/gradcam-xray", gradcamXray],
  ["/api/radgraph-evaluate", radgraphEvaluate],
]);

/** The whole backend as one web-standard handler, so it does not depend on a host. */
export default {
  async fetch(request: Request): Promise<Response> {
    const handler = ROUTES.get(new URL(request.url).pathname);
    return handler ? handleJson(request, handler) : jsonResponse({ error: "Không tìm thấy" }, 404);
  },
};
