import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../server/app";
import { extractJson, generateStructured } from "../server/llm";
import { bytesToBase64, dataUrlToBlob, parseGradioEvents, parsePrediction } from "../server/gradio";
import { handleJson, HttpError, jsonResponse } from "../server/http";
import { compareKeys, parseReportGraph, type ReportGraph, scoreGraphs } from "../server/radgraph";
import { CHECKLIST_LABELS, parseXRayAnalysis, REPORT_SCHEMA } from "../server/xray-report";

const modelOutput = (statuses: Record<string, string> = {}, overrides = {}) => ({
  image_type: "chest_xray",
  technical_quality: "Đạt",
  anatomical_region: "Ngực",
  checklist: Object.fromEntries(
    Object.keys(CHECKLIST_LABELS).map((key) => [key, { status: statuses[key] ?? "absent", evidence: "" }]),
  ),
  findings: ["Hai phổi sáng."],
  conclusion: "Không thấy bất thường.",
  recommendation: "Theo dõi.",
  severity: "normal",
  ...overrides,
});

describe("parseXRayAnalysis", () => {
  it("accepts a consistent normal report", () => {
    expect(parseXRayAnalysis(modelOutput())?.severity).toBe("normal");
  });

  it.each(["present", "uncertain"])("does not keep 'normal' when a finding is %s", (status) => {
    expect(parseXRayAnalysis(modelOutput({ pneumothorax: status }))?.severity).toBe("unknown");
  });

  it("does not treat a support device as an abnormality", () => {
    expect(parseXRayAnalysis(modelOutput({ support_devices: "present" }))?.severity).toBe("normal");
  });

  it("never reads a missing answer as normal or absent", () => {
    const report = parseXRayAnalysis(modelOutput({}, { checklist: undefined }));
    expect(report?.severity).toBe("unknown");
    expect(report?.checklist.every((item) => item.status === "not_assessable")).toBe(true);
    expect(parseXRayAnalysis(modelOutput({}, { severity: "fine" }))?.severity).toBe("unknown");
  });

  it("rejects output that is not a report", () => {
    for (const raw of [null, "normal", {}, modelOutput({}, { findings: [] }), modelOutput({}, { conclusion: "" })]) {
      expect(parseXRayAnalysis(raw)).toBeNull();
    }
  });
});

describe("generateStructured", () => {
  const reply = (args: string) =>
    new Response(JSON.stringify({ choices: [{ message: { content: args } }] }));

  beforeEach(() => {
    vi.stubEnv("AI_API_KEY", "test");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("retries once, then returns the valid answer", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(reply("{broken"))
      .mockResolvedValueOnce(reply(JSON.stringify(modelOutput())));
    vi.stubGlobal("fetch", fetchMock);
    expect((await generateStructured([], REPORT_SCHEMA, parseXRayAnalysis)).value.severity).toBe("normal");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails instead of inventing a report", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply("{broken")));
    await expect(generateStructured([], REPORT_SCHEMA, parseXRayAnalysis)).rejects.toMatchObject({ status: 502 });
  });

  it("moves to the next model when one is overloaded", async () => {
    vi.stubEnv("AI_MODEL", "busy, free");
    const fetchMock = vi.fn(async (_url: string, init: { body: string }) =>
      JSON.parse(init.body).model === "busy"
        ? new Response("", { status: 503 })
        : reply(JSON.stringify(modelOutput())));
    vi.stubGlobal("fetch", fetchMock);
    expect((await generateStructured([], REPORT_SCHEMA, parseXRayAnalysis)).model).toBe("free");
  });

  it("does not try other models when the key is rejected", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(generateStructured([], REPORT_SCHEMA, parseXRayAnalysis)).rejects.toMatchObject({ status: 502 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("passes the rate limit on", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 429 })));
    await expect(generateStructured([], REPORT_SCHEMA, parseXRayAnalysis)).rejects.toMatchObject({ status: 429 });
  });

  it("reads JSON from plain text inside a Markdown fence", () => {
    expect(extractJson({ choices: [{ message: { content: '```json\n{"a":1}\n```' } }] })).toEqual({ a: 1 });
  });
});

describe("RadGraph score", () => {
  const graph = (entities: [string, string][], relations: [number, number][] = []): ReportGraph =>
    parseReportGraph({
      translation: "",
      entities: entities.map(([text, type]) => ({ text, type })),
      relations: relations.map(([source, target]) => ({ source, target, type: "located_at" })),
    })!;

  it("scores entities and relations with a micro-average", () => {
    const truth = graph([["effusion", "OBS-DP"], ["pleural", "ANAT-DP"], ["pneumothorax", "OBS-DA"]], [[0, 1]]);
    const generated = graph([["Effusion", "OBS-DP"], ["pleural", "ANAT-DP"], ["pneumothorax", "OBS-DP"]], [[0, 1]]);
    const score = scoreGraphs(generated, truth);
    expect(score.entity_metrics).toMatchObject({ true_positives: 2, false_positives: 1, false_negatives: 1 });
    expect(score.relation_metrics.f1).toBe(1);
    expect(score.overall_radgraph_f1).toBeCloseTo(0.75);
  });

  it("matches a repeated entity only as often as it occurs", () => {
    expect(compareKeys(["a", "a"], ["a"])).toMatchObject({ precision: 0.5, recall: 1 });
    expect(compareKeys([], ["a"])).toMatchObject({ precision: 0, recall: 0, f1: 0 });
    expect(compareKeys([], []).f1).toBe(1);
  });

  it("rejects a relation to a missing entity", () => {
    expect(graph([["effusion", "OBS-DP"]], [[0, 4]])).toBeNull();
  });
});

describe("gradio", () => {
  it("reads the final event", () => {
    expect(parseGradioEvents('event: heartbeat\ndata: null\n\nevent: complete\ndata: ["ok", null]\n\n'))
      .toEqual({ type: "complete", data: ["ok", null] });
    expect(parseGradioEvents("event: error\ndata: null\n\n")).toEqual({ type: "error" });
    expect(parseGradioEvents("event: heartbeat\ndata: null\n\n")).toEqual({ type: "pending" });
  });

  it("reads overlays by caption and scores by name", () => {
    const image = { path: "/tmp/a.webp" };
    const { overlays, scores } = parsePrediction([
      "<div></div>",
      [{ image, caption: "Lung opacity" }],
      { basic: { view: "PA" }, opacity: { "Lung opacity": 0.8 }, pneumothorax: { Pneumothorax: 0.1 } },
    ]);
    expect(overlays.get("Lung opacity")).toEqual(image);
    expect(scores).toEqual({ "Lung opacity": 0.8, Pneumothorax: 0.1 });
    expect(() => parsePrediction(["text", image])).toThrow(HttpError);
  });

  it("round-trips image bytes", async () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
    const blob = dataUrlToBlob(`data:image/jpeg;base64,${bytesToBase64(bytes)}`);
    expect(blob.type).toBe("image/jpeg");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
  });
});

describe("handleJson", () => {
  const post = (body: string) => new Request("http://localhost", { method: "POST", body });

  it("shows HttpError messages and hides the others", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failWith = (error: Error) => handleJson(post("{}"), async () => { throw error; });
    const known = await failWith(new HttpError(422, "Ảnh sai"));
    expect([known.status, await known.json()]).toEqual([422, { error: "Ảnh sai" }]);
    const unknown = await failWith(new Error("secret detail"));
    expect(unknown.status).toBe(500);
    expect(await unknown.text()).not.toContain("secret");
    expect((await handleJson(post("nope"), async () => jsonResponse({}))).status).toBe(400);
  });
});

it("routes by path and only accepts POST", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await app.fetch(new Request("http://localhost/api/nope", { method: "POST" }))).status).toBe(404);
  expect((await app.fetch(new Request("http://localhost/api/analyze-xray"))).status).toBe(405);
});
