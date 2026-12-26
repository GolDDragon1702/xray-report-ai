import { describe, expect, it } from "vitest";
import { observationsIn, splitSentences } from "@/lib/radiology-text";

const read = (sentence: string) =>
  observationsIn(sentence).map(({ start, end, assertion }) => [sentence.slice(start, end), assertion]);

describe("observationsIn", () => {
  it.each<[string, [string, string][]]>([
    ["Tràn dịch màng phổi phải", [["Tràn dịch", "present"]]],
    ["Không tràn dịch, tràn khí màng phổi", [["tràn dịch", "absent"], ["tràn khí", "absent"]]],
    ["Không tràn dịch màng phổi hay tràn khí màng phổi", [["tràn dịch", "absent"], ["tràn khí", "absent"]]],
    ["Không tràn khí, có đám mờ đáy phổi phải", [["tràn khí", "absent"], ["đám mờ", "present"]]],
    ["Không tràn khí, đám mờ đáy phổi phải", [["tràn khí", "absent"], ["đám mờ", "present"]]],
    ["Không tràn khí nhưng tràn dịch lượng ít", [["tràn khí", "absent"], ["tràn dịch", "present"]]],
    ["Phổi sáng, không có tổn thương", [["tổn thương", "absent"]]],
    ["Không thấy có đông đặc", [["đông đặc", "absent"]]],
    ["Nghi ngờ viêm phổi thùy dưới phải", [["viêm phổi", "uncertain"]]],
    ["Không loại trừ xẹp phổi", [["xẹp phổi", "uncertain"]]],
    ["Đám mờ gợi ý viêm phổi", [["Đám mờ", "present"], ["viêm phổi", "uncertain"]]],
    ["Bờ không đều quanh nốt", [["nốt", "present"]]],
    ["Bóng tim hơi to", [["to", "present"]]],
    ["Tim không to", [["to", "absent"]]],
    ["No pleural effusion or pneumothorax", [["effusion", "absent"], ["pneumothorax", "absent"]]],
  ])("%s", (sentence, expected) => {
    expect(read(sentence)).toEqual(expected);
  });

  it("does not find terms inside other words", () => {
    expect(read("Đầu ống thông nằm trong dạ dày, khu vực sau tim")).toEqual([]);
  });
});

it("splitSentences keeps decimal numbers whole", () => {
  const text = "Nốt 1.5cm phổi trái. Tim bình thường.";
  expect(splitSentences(text).map(({ start, end }) => text.slice(start, end).trim())).toEqual([
    "Nốt 1.5cm phổi trái",
    "Tim bình thường",
  ]);
});
