import type { Severity, XRayReport } from "@/types/xray";
import { isStatedNormal, OBSERVATION, observationsIn, splitSentences, wordPattern } from "@/lib/radiology-text";

interface RegionBox {
  /** Percentages of the image size. */
  x: number;
  y: number;
  width: number;
  height: number;
  description: string;
}

export interface HighlightRegion extends RegionBox {
  id: string;
  severity: Severity;
  finding: string;
}

/**
 * Typical positions on a standard frontal chest film. They are illustrative:
 * nothing here is measured on the actual image.
 */
const ANATOMICAL_REGIONS: Record<string, RegionBox> = {
  // Lungs
  'phổi phải': { x: 15, y: 25, width: 30, height: 45, description: 'Phổi phải' },
  'phổi trái': { x: 55, y: 25, width: 30, height: 45, description: 'Phổi trái' },
  'phổi': { x: 15, y: 25, width: 70, height: 45, description: 'Cả hai phổi' },
  'lung': { x: 15, y: 25, width: 70, height: 45, description: 'Phổi' },
  'phế': { x: 15, y: 25, width: 70, height: 45, description: 'Phổi' },
  
  // Heart
  'tim': { x: 35, y: 35, width: 25, height: 30, description: 'Tim' },
  'bóng tim': { x: 35, y: 35, width: 25, height: 30, description: 'Bóng tim' },
  'cardiac': { x: 35, y: 35, width: 25, height: 30, description: 'Tim' },
  'heart': { x: 35, y: 35, width: 25, height: 30, description: 'Tim' },
  
  // Mediastinum
  'trung thất': { x: 40, y: 20, width: 20, height: 50, description: 'Trung thất' },
  'mediastin': { x: 40, y: 20, width: 20, height: 50, description: 'Trung thất' },
  
  // Diaphragm
  'hoành': { x: 15, y: 65, width: 70, height: 15, description: 'Cơ hoành' },
  'vòm hoành': { x: 15, y: 65, width: 70, height: 15, description: 'Vòm hoành' },
  'diaphragm': { x: 15, y: 65, width: 70, height: 15, description: 'Cơ hoành' },
  
  // Ribs
  'xương sườn': { x: 10, y: 20, width: 80, height: 55, description: 'Xương sườn' },
  'xương đòn': { x: 15, y: 8, width: 70, height: 10, description: 'Xương đòn' },
  
  // Costophrenic angles
  'góc sườn hoành': { x: 10, y: 60, width: 80, height: 15, description: 'Góc sườn hoành' },
  'góc sườn hoành phải': { x: 10, y: 60, width: 35, height: 15, description: 'Góc sườn hoành phải' },
  'góc sườn hoành trái': { x: 55, y: 60, width: 35, height: 15, description: 'Góc sườn hoành trái' },
  
  // Hilum
  'rốn phổi': { x: 35, y: 30, width: 30, height: 20, description: 'Rốn phổi' },
  'hil': { x: 35, y: 30, width: 30, height: 20, description: 'Rốn phổi' },
  
  // Apex
  'đỉnh phổi': { x: 20, y: 15, width: 60, height: 15, description: 'Đỉnh phổi' },
  'apex': { x: 20, y: 15, width: 60, height: 15, description: 'Đỉnh phổi' },
  
  // Base
  'đáy phổi': { x: 15, y: 55, width: 70, height: 15, description: 'Đáy phổi' },
  'base': { x: 15, y: 55, width: 70, height: 15, description: 'Đáy phổi' },
  
  // Lobes
  'thùy trên': { x: 15, y: 20, width: 70, height: 20, description: 'Thùy trên' },
  'thùy giữa': { x: 15, y: 40, width: 70, height: 15, description: 'Thùy giữa' },
  'thùy dưới': { x: 15, y: 55, width: 70, height: 20, description: 'Thùy dưới' },
  
  // Aorta
  'động mạch chủ': { x: 40, y: 15, width: 15, height: 40, description: 'Động mạch chủ' },
  'cung động mạch': { x: 35, y: 12, width: 25, height: 15, description: 'Cung động mạch chủ' },
  'aort': { x: 40, y: 15, width: 15, height: 40, description: 'Động mạch chủ' },
  
  // Trachea
  'khí quản': { x: 45, y: 5, width: 10, height: 20, description: 'Khí quản' },
  'trachea': { x: 45, y: 5, width: 10, height: 20, description: 'Khí quản' },
  
  // Pleura
  'màng phổi': { x: 10, y: 20, width: 80, height: 55, description: 'Màng phổi' },
  'pleura': { x: 10, y: 20, width: 80, height: 55, description: 'Màng phổi' },
  
  // Spine
  'cột sống': { x: 45, y: 10, width: 10, height: 70, description: 'Cột sống' },
  'spine': { x: 45, y: 10, width: 10, height: 70, description: 'Cột sống' },
};

const GRADES: [Severity, RegExp][] = [
  ["severe", wordPattern(["nặng", "nghiêm trọng", "severe"])],
  ["moderate", wordPattern(["trung bình", "vừa", "đáng kể", "moderate"])],
  ["mild", wordPattern(["nhẹ", "ít", "mild", "small"])],
];

/** Worst first, to keep the most serious statement about a region. */
const SEVERITY_ORDER: Severity[] = ["severe", "moderate", "mild", "unknown", "normal"];

function gradeSentence(sentence: string, reportSeverity: Severity): Severity {
  const assertions = observationsIn(sentence).map((o) => o.assertion);
  if (assertions.includes("present")) {
    const explicit = GRADES.find(([, pattern]) => sentence.search(pattern) !== -1)?.[0];
    if (explicit) return explicit;
    return reportSeverity === "normal" || reportSeverity === "unknown" ? "moderate" : reportSeverity;
  }
  if (assertions.includes("uncertain")) return "unknown";
  return assertions.includes("absent") || isStatedNormal(sentence) ? "normal" : "unknown";
}

const KEYWORDS = Object.entries(ANATOMICAL_REGIONS)
  .sort(([a], [b]) => b.length - a.length)
  // Whole words only at the start: "tim" is not in "centimet", while "aort" is in "aortic".
  .map(([keyword, box]) => ({ box, pattern: new RegExp(`(?<!\\p{L})${keyword}`, "giu") }));

/** Regions named in a sentence. The longest name wins: "góc sườn hoành phải" is not also "hoành". */
function regionsIn(sentence: string): RegionBox[] {
  // "Viêm phổi" is a diagnosis, not a mention of the whole lung.
  let rest = sentence.replace(OBSERVATION, "|");
  const regions: RegionBox[] = [];
  for (const { box, pattern } of KEYWORDS) {
    const remaining = rest.replace(pattern, "|");
    if (remaining === rest) continue;
    regions.push(box);
    rest = remaining;
  }
  return regions;
}

/** Maps each region the report mentions to the most serious statement about it. */
export function extractHighlightRegions(
  report: Pick<XRayReport, "findings" | "conclusion" | "severity">,
): HighlightRegion[] {
  const sentences = [...report.findings, report.conclusion].flatMap((text) =>
    splitSentences(text).map(({ start, end }) => text.slice(start, end).trim()),
  );

  const byRegion = new Map<string, HighlightRegion>();
  for (const sentence of sentences) {
    const severity = gradeSentence(sentence, report.severity);
    for (const box of regionsIn(sentence)) {
      const known = byRegion.get(box.description);
      if (known && SEVERITY_ORDER.indexOf(known.severity) <= SEVERITY_ORDER.indexOf(severity)) continue;
      byRegion.set(box.description, { ...box, id: box.description, severity, finding: sentence });
    }
  }
  return [...byRegion.values()];
}
