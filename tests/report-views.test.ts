import { describe, expect, it } from "vitest";
import { extractHighlightRegions } from "@/lib/highlight-regions";
import { extractRadGraph } from "@/lib/radgraph";

const severities = (findings: string[], severity: "moderate" | "normal" = "moderate") =>
  Object.fromEntries(
    extractHighlightRegions({ findings, conclusion: "", severity }).map((r) => [r.description, r.severity]),
  );

describe("extractHighlightRegions", () => {
  it("keeps an abnormality next to a negated finding", () => {
    expect(severities(["Đông đặc thùy dưới.", "Không tràn dịch màng phổi."])).toEqual({
      "Thùy dưới": "moderate",
      "Màng phổi": "normal",
    });
  });

  it("keeps the most serious statement about a region", () => {
    expect(severities(["Bóng tim bình thường.", "Bóng tim to nhẹ."])).toEqual({ "Bóng tim": "mild" });
  });

  it("does not call a present finding normal because the report says normal", () => {
    expect(severities(["Nốt ở đỉnh phổi."], "normal")).toEqual({ "Đỉnh phổi": "moderate" });
  });

  it("does not read a diagnosis as a region", () => {
    expect(severities(["Nghi ngờ viêm phổi thùy dưới."])).toEqual({ "Thùy dưới": "unknown" });
  });

  it("uses the longest region name and whole words", () => {
    expect(severities(["Góc sườn hoành phải tù.", "Dài 3 centimet."])).toEqual({ "Góc sườn hoành phải": "unknown" });
  });
});

describe("extractRadGraph", () => {
  const graphOf = (text: string) => {
    const { entities, relations } = extractRadGraph(text);
    const name = (id: string) => entities.find((e) => e.id === id)?.text;
    return {
      entities: entities.map((e) => `${e.text}|${e.type}`),
      relations: relations.map((r) => `${name(r.source)} ${r.type} ${name(r.target)}`),
    };
  };

  it("links an observation to its anatomy and modifier", () => {
    expect(graphOf("Tràn dịch nhẹ màng phổi")).toEqual({
      entities: ["Tràn dịch|OBS-DP", "nhẹ|OBS-DP", "màng phổi|ANAT-DP"],
      relations: ["Tràn dịch located_at màng phổi", "nhẹ modify Tràn dịch"],
    });
  });

  it("links a finding to the diagnosis it suggests", () => {
    expect(graphOf("Đám mờ gợi ý viêm phổi").relations).toEqual(["Đám mờ suggestive_of viêm phổi"]);
  });

  it("does not link across sentences, and offsets point into the text", () => {
    const text = "Tim bình thường.\nCó đông đặc.";
    const { entities, relations } = extractRadGraph(text);
    expect(relations).toHaveLength(1);
    for (const e of entities) expect(text.slice(e.start, e.end)).toBe(e.text);
  });
});
