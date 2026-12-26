import jsPDF from "jspdf";
import type { Severity, XRayReport } from "@/types/xray";

type Color = [number, number, number];

// Roboto covers Vietnamese. The built-in PDF fonts do not.
const FONT_URL = "https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Me5Q.ttf";

const MARGIN = 20;
const LINE_HEIGHT = 7;
const FOOTER_HEIGHT = 30;

const BLACK: Color = [0, 0, 0];
const GRAY: Color = [100, 100, 100];
const BLUE: Color = [59, 130, 246];
const GREEN: Color = [22, 163, 74];
const YELLOW: Color = [202, 138, 4];
const LIGHT_BLUE: Color = [240, 249, 255];
const LIGHT_GREEN: Color = [220, 252, 231];
const LIGHT_YELLOW: Color = [254, 249, 195];

const SEVERITY_BADGES: Record<Severity, { background: Color; text: Color; label: string }> = {
  normal: { background: LIGHT_GREEN, text: GREEN, label: "Bình thường" },
  mild: { background: LIGHT_YELLOW, text: YELLOW, label: "Nhẹ" },
  moderate: { background: [254, 215, 170], text: [234, 88, 12], label: "Trung bình" },
  severe: { background: [254, 202, 202], text: [220, 38, 38], label: "Nghiêm trọng" },
  unknown: { background: [224, 231, 255], text: [79, 70, 229], label: "Cần đánh giá" },
};

async function loadFont(doc: jsPDF): Promise<string> {
  try {
    const response = await fetch(FONT_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const binary = bytes.reduce((text, byte) => text + String.fromCharCode(byte), "");
    doc.addFileToVFS("Roboto-Regular.ttf", btoa(binary));
    doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
    doc.addFont("Roboto-Regular.ttf", "Roboto", "bold");
    return "Roboto";
  } catch (error) {
    console.warn("Could not load the Vietnamese font, falling back to Helvetica:", error);
    return "helvetica";
  }
}

/** Writes a report from top to bottom and starts a new page when a block does not fit. */
class ReportWriter {
  private y = MARGIN;
  private readonly pageWidth: number;
  private readonly pageHeight: number;
  private readonly contentWidth: number;

  constructor(private readonly doc: jsPDF, private readonly font: string) {
    this.pageWidth = doc.internal.pageSize.getWidth();
    this.pageHeight = doc.internal.pageSize.getHeight();
    this.contentWidth = this.pageWidth - MARGIN * 2;
  }

  private setStyle(size: number, color: Color, weight: "normal" | "bold" = "normal") {
    this.doc.setFont(this.font, weight);
    this.doc.setFontSize(size);
    this.doc.setTextColor(...color);
  }

  private reserve(height: number) {
    if (this.y + height <= this.pageHeight - FOOTER_HEIGHT) return;
    this.doc.addPage();
    this.y = MARGIN;
  }

  private box(height: number, color: Color, width = this.contentWidth) {
    this.doc.setFillColor(...color);
    this.doc.roundedRect(MARGIN, this.y, width, height, 3, 3, "F");
  }

  banner(title: string, subtitle: string) {
    this.doc.setFillColor(...BLUE);
    this.doc.rect(0, 0, this.pageWidth, 40, "F");
    this.setStyle(24, [255, 255, 255], "bold");
    this.doc.text(title, MARGIN, 20);
    this.setStyle(12, [255, 255, 255]);
    this.doc.text(subtitle, MARGIN, 32);
    this.y = 55;
  }

  /** One wrapped "label: value" row per field. */
  fields(fields: [label: string, value: string | undefined][]) {
    const VALUE_X = 45;
    this.setStyle(10, BLACK);
    const rows = fields.flatMap(([label, value]) =>
      value ? [{ label, lines: this.doc.splitTextToSize(value, this.contentWidth - VALUE_X - 5) as string[] }] : [],
    );
    const height = rows.reduce((sum, { lines }) => sum + lines.length * LINE_HEIGHT, 0) + 6;
    this.reserve(height);
    this.box(height, LIGHT_BLUE);

    let y = this.y + 8;
    for (const { label, lines } of rows) {
      this.setStyle(10, GRAY);
      this.doc.text(label, MARGIN + 5, y);
      this.setStyle(10, BLACK, "bold");
      this.doc.text(lines, MARGIN + VALUE_X, y, { lineHeightFactor: this.lineHeightFactor(10) });
      y += lines.length * LINE_HEIGHT;
    }
    this.y += height + 12;
  }

  private lineHeightFactor(fontSize: number): number {
    return (LINE_HEIGHT * this.doc.internal.scaleFactor) / fontSize;
  }

  heading(text: string) {
    this.reserve(10 + LINE_HEIGHT);
    this.setStyle(14, BLUE, "bold");
    this.doc.text(text, MARGIN, this.y);
    this.y += 10;
  }

  numberedList(items: string[]) {
    items.forEach((item, index) => {
      this.setStyle(11, BLACK);
      const lines: string[] = this.doc.splitTextToSize(item, this.contentWidth - 10);
      lines.forEach((line, i) => {
        this.reserve(LINE_HEIGHT);
        if (i === 0) this.doc.text(`${index + 1}.`, MARGIN, this.y);
        this.doc.text(line, MARGIN + 10, this.y);
        this.y += LINE_HEIGHT;
      });
      this.y += 3;
    });
    this.y += 5;
  }

  /** A colored box that grows with its text. */
  callout(title: string, text: string, background: Color, titleColor: Color) {
    this.setStyle(11, BLACK);
    const lines: string[] = this.doc.splitTextToSize(text, this.contentWidth - 10);
    const height = 18 + lines.length * LINE_HEIGHT;
    this.reserve(height);
    this.box(height, background);
    this.setStyle(12, titleColor, "bold");
    this.doc.text(title, MARGIN + 5, this.y + 10);
    this.setStyle(11, BLACK);
    this.doc.text(lines, MARGIN + 5, this.y + 19, { lineHeightFactor: this.lineHeightFactor(11) });
    this.y += height + 8;
  }

  badge(text: string, background: Color, color: Color) {
    this.reserve(20);
    this.box(20, background, 80);
    this.setStyle(10, color, "bold");
    this.doc.text(text, MARGIN + 5, this.y + 13);
    this.y += 28;
  }

  /** Adds the footer to every page, so call it last. */
  footer(lines: string[]) {
    const pages = this.doc.getNumberOfPages();
    const y = this.pageHeight - 20;
    for (let page = 1; page <= pages; page++) {
      this.doc.setPage(page);
      this.doc.setDrawColor(200, 200, 200);
      this.doc.line(MARGIN, y - 5, this.pageWidth - MARGIN, y - 5);
      this.setStyle(9, [150, 150, 150]);
      this.doc.text(lines, MARGIN, y);
      this.doc.text(`Trang ${page} / ${pages}`, this.pageWidth - MARGIN, y, { align: "right" });
    }
  }
}

export async function createReportPDF(report: XRayReport): Promise<jsPDF> {
  const doc = new jsPDF();
  const writer = new ReportWriter(doc, await loadFont(doc));
  const severity = SEVERITY_BADGES[report.severity];

  writer.banner("MedXRay AI", "Báo cáo phân tích X-Ray tự động");
  writer.fields([
    ["Mã bệnh nhân:", report.patientId],
    ["Ngày phân tích:", new Date(report.date).toLocaleString("vi-VN", { dateStyle: "long", timeStyle: "short" })],
    ["Vùng giải phẫu:", report.anatomical_region],
    ["Chất lượng phim:", report.technical_quality],
  ]);
  writer.heading("Mô tả hình ảnh");
  writer.numberedList(report.findings);
  writer.callout("Kết luận", report.conclusion, LIGHT_GREEN, GREEN);
  writer.callout("Đề xuất", report.recommendation, LIGHT_YELLOW, YELLOW);
  writer.badge(`Mức độ: ${severity.label}`, severity.background, severity.text);
  writer.footer([
    "Báo cáo này được tạo tự động bởi MedXRay AI.",
    "Đây là công cụ hỗ trợ, không thay thế ý kiến bác sĩ.",
  ]);
  return doc;
}

export async function generateReportPDF(report: XRayReport): Promise<void> {
  const doc = await createReportPDF(report);
  doc.save(`xray-report-${report.patientId}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
