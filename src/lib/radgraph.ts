import {
  type Assertion,
  NORMAL,
  observationsIn,
  type Span,
  splitSentences,
  wordPattern,
} from "@/lib/radiology-text";

export type EntityType = "ANAT-DP" | "OBS-DP" | "OBS-DA" | "OBS-U";
export type RelationType = "located_at" | "modify" | "suggestive_of";

export interface Entity extends Span {
  id: string;
  text: string;
  type: EntityType;
  attribute: Assertion;
}

export interface Relation {
  id: string;
  /** Entity ids. */
  source: string;
  target: string;
  type: RelationType;
}

export interface RadGraphData {
  entities: Entity[];
  relations: Relation[];
  rawText: string;
}

const ANATOMY = wordPattern([
  "phổi phải", "phổi trái", "nhu mô phổi", "phổi", "bóng tim", "tim", "trung thất",
  "vòm hoành", "cơ hoành", "hoành", "cột sống", "xương sườn", "xương đòn", "góc sườn hoành",
  "rốn phổi", "đỉnh phổi", "đáy phổi", "thùy trên", "thùy giữa", "thùy dưới",
  "cung động mạch chủ", "cung động mạch", "động mạch chủ", "khí quản", "màng phổi", "phế quản",
  "lung*", "heart", "cardiac", "mediastin*", "diaphragm*", "pleura*", "trachea*", "aort*", "spine", "apex",
]);

const MODIFIER = wordPattern([
  "nhẹ", "vừa", "nặng", "ít", "nhiều", "rải rác", "lan tỏa", "khu trú", "hai bên",
  "mild", "moderate", "severe", "small", "large", "focal", "diffuse", "bilateral",
]);

const OBSERVATION_TYPES: Record<Assertion, EntityType> = {
  present: "OBS-DP",
  absent: "OBS-DA",
  uncertain: "OBS-U",
};

type Role = "anatomy" | "observation" | "normal" | "modifier";
type Mention = Span & { role: Role; assertion: Assertion };

const mentionsOf = (sentence: string, pattern: RegExp, role: Role, assertion: Assertion): Mention[] =>
  Array.from(sentence.matchAll(pattern), (m) => ({
    start: m.index,
    end: m.index + m[0].length,
    role,
    assertion,
  }));

const distance = (a: Span, b: Span) => Math.max(a.start - b.end, b.start - a.end);

function nearest(target: Mention, candidates: Mention[]): Mention | undefined {
  return candidates.reduce<Mention | undefined>(
    (best, c) => (!best || distance(target, c) < distance(target, best) ? c : best),
    undefined,
  );
}

/** Finds the mentions of one sentence. Where two overlap, the earlier and longer one is kept. */
function findMentions(sentence: string): Mention[] {
  const all = [
    ...observationsIn(sentence).map((o): Mention => ({ ...o, role: "observation" })),
    ...mentionsOf(sentence, ANATOMY, "anatomy", "present"),
    // "Bình thường" is shown as the absence of an abnormality.
    ...mentionsOf(sentence, NORMAL, "normal", "absent"),
    ...mentionsOf(sentence, MODIFIER, "modifier", "present"),
  ].sort((a, b) => a.start - b.start || b.end - a.end);

  const kept: Mention[] = [];
  for (const mention of all) {
    if (mention.start >= (kept.at(-1)?.end ?? 0)) kept.push(mention);
  }
  return kept;
}

/** Links the mentions of one sentence. Terms in different sentences are never related. */
function relate(mentions: Mention[]): { source: Mention; target: Mention; type: RelationType }[] {
  const withRole = (...roles: Role[]) => mentions.filter((m) => roles.includes(m.role));
  const anatomy = withRole("anatomy");
  const observations = withRole("observation");

  const located = withRole("observation", "normal").flatMap((source) => {
    const target = nearest(source, anatomy);
    return target ? [{ source, target, type: "located_at" as const }] : [];
  });
  const modified = withRole("modifier").flatMap((source) => {
    const target = nearest(source, observations);
    return target ? [{ source, target, type: "modify" as const }] : [];
  });
  const suggested = observations.flatMap((target, i) => {
    const source = observations.slice(0, i).reverse().find((o) => o.assertion === "present");
    return target.assertion === "uncertain" && source ? [{ source, target, type: "suggestive_of" as const }] : [];
  });
  return [...located, ...modified, ...suggested];
}

/** Rule-based RadGraph-style graph of a report. */
export function extractRadGraph(rawText: string): RadGraphData {
  const entities: Entity[] = [];
  const relations: Relation[] = [];

  for (const { start: offset, end } of splitSentences(rawText)) {
    const sentence = rawText.slice(offset, end);
    const mentions = findMentions(sentence);
    const observations = mentions.filter((m) => m.role === "observation");
    const ids = new Map<Mention, string>();

    for (const mention of mentions) {
      // A modifier shares the status of what it modifies: "không tràn dịch nhiều".
      const attribute = mention.role === "modifier"
        ? nearest(mention, observations)?.assertion ?? "present"
        : mention.assertion;
      const id = `e${entities.length}`;
      ids.set(mention, id);
      entities.push({
        id,
        text: sentence.slice(mention.start, mention.end),
        type: mention.role === "anatomy" ? "ANAT-DP" : OBSERVATION_TYPES[attribute],
        attribute,
        start: offset + mention.start,
        end: offset + mention.end,
      });
    }

    for (const { source, target, type } of relate(mentions)) {
      relations.push({ id: `r${relations.length}`, source: ids.get(source)!, target: ids.get(target)!, type });
    }
  }
  return { entities, relations, rawText };
}
