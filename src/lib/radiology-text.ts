/** Reads what a Vietnamese or English radiology sentence says about a term in it. */

export type Assertion = "present" | "absent" | "uncertain";

export interface Span {
  start: number;
  end: number;
}

/** \b is ASCII-only in JavaScript, so Vietnamese words need explicit boundaries. */
const WORD_START = "(?<![\\p{L}\\p{N}])";
const WORD_END = "(?![\\p{L}\\p{N}])";

/** Builds a matcher for whole words. A trailing "*" matches any ending, as in "opacit*". */
export function wordPattern(terms: string[]): RegExp {
  const alternatives = [...terms]
    .sort((a, b) => b.length - a.length)
    .map((term) => (term.endsWith("*") ? `${term.slice(0, -1)}\\p{L}*` : `${term}${WORD_END}`));
  return new RegExp(`${WORD_START}(?:${alternatives.join("|")})`, "giu");
}

export const OBSERVATION = wordPattern([
  "thâm nhiễm", "infiltrat*", "đông đặc", "consolidat*",
  "tràn dịch", "tràn khí", "effusion*", "pneumothorax",
  "u", "khối", "nốt", "nodul*", "mass", "tumor*",
  "viêm phổi", "pneumonia", "xẹp phổi", "xẹp", "atelecta*",
  "(?<!dạ )dày", "thicken*", "đám mờ", "mờ", "opacit*",
  "tổn thương", "lesion*", "bất thường", "abnormal*",
  "giãn", "dilat*", "phì đại", "enlarged", "cardiomegaly", "(?<=tim (?:hơi |khá |không )?)to",
  "vôi hóa", "canxi hóa", "calcifi*", "xơ hóa", "fibro*",
  "hang", "cavit*", "khí phế thũng", "emphysema*", "sung huyết", "phù phổi", "edema",
  "gãy", "fracture*",
]);

export const NORMAL = wordPattern([
  "bình thường", "trong giới hạn bình thường", "trong giới hạn", "nguyên vẹn", "tự do", "(?<=phổi )sáng", "sáng đều",
  "normal", "within normal limits",
]);

const SENTENCE = /(?:[^.;\n]|\.(?=\d))+/g;

/** "không" that does not deny a finding: "bờ không đều" describes one. */
const PSEUDO_NEGATION = wordPattern(["không đều", "không đồng nhất", "không rõ nét", "không điển hình"]);
const NEGATION = wordPattern(["không", "chưa", "no", "without", "not"]);
const UNCERTAINTY = wordPattern([
  "không (?:thể )?loại trừ", "chưa (?:thể )?loại trừ", "không chắc chắn",
  "có thể", "nghi ngờ", "nghi", "gợi ý", "theo dõi", "khả năng",
  "suspect*", "suspicious", "possibl*", "probabl*", "likely", "cannot exclude",
]);
const CONTRAST = wordPattern(["nhưng", "tuy nhiên", "ngoại trừ", "but", "however", "except"]);
const AFFIRMATION = wordPattern(["(?<!(?:không|chưa) (?:thấy )?)có"]);
/** After a comma, "không" still applies to a bare list ("không tràn dịch, tràn khí")... */
const LIST_ITEM = new RegExp(`^\\s*(?:(?:hay|hoặc|và|or|and)\\s+)?${OBSERVATION.source}`, "iu");
/** ...but an item with its own side, lobe, size or grade is a new statement. */
const OWN_DETAIL = /\d|(?<!\p{L})(?:phải|trái|thùy|đáy|đỉnh|nhẹ|vừa|nặng|rải rác|lan tỏa|left|right|mild|moderate|severe)(?!\p{L})/iu;

const matches = (pattern: RegExp, text: string) => text.search(pattern) !== -1;

function lastMatchEnd(pattern: RegExp, text: string): number {
  let end = 0;
  for (const match of text.matchAll(pattern)) end = match.index + match[0].length;
  return end;
}

export function splitSentences(text: string): Span[] {
  return Array.from(text.matchAll(SENTENCE), (m) => ({ start: m.index, end: m.index + m[0].length }));
}

/** The text before the term that can still govern it, given the clause the term is in. */
function governingText(sentence: string, { start }: Span): string {
  const before = sentence.slice(lastMatchEnd(CONTRAST, sentence.slice(0, start)), start);
  const comma = before.lastIndexOf(",");
  if (comma === -1) return before;

  const ownText = before.slice(comma + 1);
  const clause = ownText + sentence.slice(start).split(",", 1)[0];
  return LIST_ITEM.test(clause) && !OWN_DETAIL.test(clause) ? before : ownText;
}

/** Decides whether `sentence` states the term at `span` as present, absent or uncertain. */
export function assertionAt(sentence: string, span: Span): Assertion {
  const before = governingText(sentence, span);
  if (matches(UNCERTAINTY, before)) return "uncertain";

  const scope = before.slice(lastMatchEnd(AFFIRMATION, before)).replace(PSEUDO_NEGATION, "");
  return matches(NEGATION, scope) ? "absent" : "present";
}

/** All observations stated in one sentence. */
export function observationsIn(sentence: string): (Span & { assertion: Assertion })[] {
  return Array.from(sentence.matchAll(OBSERVATION), (m) => {
    const span = { start: m.index, end: m.index + m[0].length };
    return { ...span, assertion: assertionAt(sentence, span) };
  });
}

export const isStatedNormal = (sentence: string): boolean =>
  Array.from(sentence.matchAll(NORMAL)).some(
    (m) => !matches(NEGATION, sentence.slice(Math.max(0, m.index - 7), m.index)),
  );
