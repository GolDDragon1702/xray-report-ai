import jsPDF from 'jspdf';

export interface XRayReport {
  patientId: string;
  date: string;
  findings: string[];
  conclusion: string;
  recommendation: string;
  severity?: string;
  anatomical_region?: string;
  technical_quality?: string;
  imagePreviewUrl?: string;
}

export const generateReportPDF = async (report: XRayReport): Promise<void> => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let yPosition = 20;

  // Helper function to add text with word wrap
  const addWrappedText = (text: string, x: number, y: number, maxWidth: number, lineHeight: number = 7): number => {
    const lines = doc.splitTextToSize(text, maxWidth);
    lines.forEach((line: string) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.text(line, x, y);
      y += lineHeight;
    });
    return y;
  };

  // Header
  doc.setFillColor(59, 130, 246); // Primary blue
  doc.rect(0, 0, pageWidth, 40, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text('MedXRay AI', margin, 20);
  
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('Báo cáo phân tích X-Ray tự động', margin, 32);

  yPosition = 55;

  // Reset text color
  doc.setTextColor(0, 0, 0);

  // Patient Info Box
  doc.setFillColor(240, 249, 255);
  doc.roundedRect(margin, yPosition, contentWidth, 30, 3, 3, 'F');
  
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text('Mã bệnh nhân:', margin + 5, yPosition + 10);
  doc.text('Ngày phân tích:', margin + 5, yPosition + 22);
  
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.text(report.patientId, margin + 45, yPosition + 10);
  doc.text(new Date(report.date).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }), margin + 45, yPosition + 22);

  if (report.anatomical_region) {
    doc.setTextColor(100, 100, 100);
    doc.setFont('helvetica', 'normal');
    doc.text('Vùng giải phẫu:', margin + 100, yPosition + 10);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text(report.anatomical_region, margin + 135, yPosition + 10);
  }

  if (report.technical_quality) {
    doc.setTextColor(100, 100, 100);
    doc.setFont('helvetica', 'normal');
    doc.text('Chất lượng phim:', margin + 100, yPosition + 22);
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text(report.technical_quality, margin + 140, yPosition + 22);
  }

  yPosition += 45;

  // Findings Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(59, 130, 246);
  doc.text('Mô tả hình ảnh', margin, yPosition);
  yPosition += 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);

  report.findings.forEach((finding, index) => {
    const bulletPoint = `${index + 1}. `;
    doc.setFont('helvetica', 'bold');
    doc.text(bulletPoint, margin, yPosition);
    doc.setFont('helvetica', 'normal');
    yPosition = addWrappedText(finding, margin + 10, yPosition, contentWidth - 10);
    yPosition += 3;
  });

  yPosition += 10;

  // Conclusion Section
  doc.setFillColor(220, 252, 231); // Light green
  doc.roundedRect(margin, yPosition, contentWidth, 35, 3, 3, 'F');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(22, 163, 74); // Green
  doc.text('Kết luận', margin + 5, yPosition + 10);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  addWrappedText(report.conclusion, margin + 5, yPosition + 20, contentWidth - 10);

  yPosition += 50;

  // Recommendation Section
  doc.setFillColor(254, 249, 195); // Light yellow
  doc.roundedRect(margin, yPosition, contentWidth, 35, 3, 3, 'F');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(202, 138, 4); // Yellow/Orange
  doc.text('Đề xuất', margin + 5, yPosition + 10);
  
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  addWrappedText(report.recommendation, margin + 5, yPosition + 20, contentWidth - 10);

  yPosition += 55;

  // Severity Badge
  if (report.severity) {
    const severityColors: Record<string, { bg: [number, number, number], text: [number, number, number], label: string }> = {
      'normal': { bg: [220, 252, 231], text: [22, 163, 74], label: 'Bình thường' },
      'mild': { bg: [254, 249, 195], text: [202, 138, 4], label: 'Nhẹ' },
      'moderate': { bg: [254, 215, 170], text: [234, 88, 12], label: 'Trung bình' },
      'severe': { bg: [254, 202, 202], text: [220, 38, 38], label: 'Nghiêm trọng' }
    };
    
    const severityConfig = severityColors[report.severity] || severityColors['normal'];
    
    doc.setFillColor(...severityConfig.bg);
    doc.roundedRect(margin, yPosition, 80, 20, 3, 3, 'F');
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...severityConfig.text);
    doc.text(`Mức độ: ${severityConfig.label}`, margin + 5, yPosition + 13);
  }

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 20;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
  
  doc.setFontSize(9);
  doc.setTextColor(150, 150, 150);
  doc.setFont('helvetica', 'italic');
  doc.text('Báo cáo này được tạo tự động bởi MedXRay AI.', margin, footerY);
  doc.text('Đây là công cụ hỗ trợ, không thay thế ý kiến bác sĩ.', margin, footerY + 5);
  doc.text(`Trang 1 / 1`, pageWidth - margin - 20, footerY);

  // Save the PDF
  doc.save(`xray-report-${report.patientId}-${new Date().toISOString().slice(0, 10)}.pdf`);
};
