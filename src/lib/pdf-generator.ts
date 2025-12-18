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

// Function to load and add Vietnamese font
const loadVietnameseFont = async (doc: jsPDF): Promise<void> => {
  // Use Roboto font which supports Vietnamese
  const fontUrl = 'https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Me5Q.ttf';
  
  try {
    const response = await fetch(fontUrl);
    const arrayBuffer = await response.arrayBuffer();
    const base64 = btoa(
      new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
    );
    
    doc.addFileToVFS('Roboto-Regular.ttf', base64);
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'normal');
    doc.addFont('Roboto-Regular.ttf', 'Roboto', 'bold');
  } catch (error) {
    console.warn('Could not load Vietnamese font, falling back to default');
  }
};

export const generateReportPDF = async (report: XRayReport): Promise<void> => {
  const doc = new jsPDF();
  
  // Load Vietnamese font
  await loadVietnameseFont(doc);
  
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let yPosition = 20;

  // Set default font to Roboto for Vietnamese support
  const fontName = doc.getFontList()['Roboto'] ? 'Roboto' : 'helvetica';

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
  doc.setFont(fontName, 'bold');
  doc.text('MedXRay AI', margin, 20);
  
  doc.setFontSize(12);
  doc.setFont(fontName, 'normal');
  doc.text('Bao cao phan tich X-Ray tu dong', margin, 32);

  yPosition = 55;

  // Reset text color
  doc.setTextColor(0, 0, 0);

  // Patient Info Box
  doc.setFillColor(240, 249, 255);
  doc.roundedRect(margin, yPosition, contentWidth, 30, 3, 3, 'F');
  
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.setFont(fontName, 'normal');
  doc.text('Ma benh nhan:', margin + 5, yPosition + 10);
  doc.text('Ngay phan tich:', margin + 5, yPosition + 22);
  
  doc.setTextColor(0, 0, 0);
  doc.setFont(fontName, 'bold');
  doc.text(report.patientId, margin + 42, yPosition + 10);
  doc.text(new Date(report.date).toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }), margin + 45, yPosition + 22);

  if (report.anatomical_region) {
    doc.setTextColor(100, 100, 100);
    doc.setFont(fontName, 'normal');
    doc.text('Vung giai phau:', margin + 100, yPosition + 10);
    doc.setTextColor(0, 0, 0);
    doc.setFont(fontName, 'bold');
    doc.text(report.anatomical_region, margin + 135, yPosition + 10);
  }

  if (report.technical_quality) {
    doc.setTextColor(100, 100, 100);
    doc.setFont(fontName, 'normal');
    doc.text('Chat luong phim:', margin + 100, yPosition + 22);
    doc.setTextColor(0, 0, 0);
    doc.setFont(fontName, 'bold');
    doc.text(report.technical_quality, margin + 140, yPosition + 22);
  }

  yPosition += 45;

  // Findings Section
  doc.setFont(fontName, 'bold');
  doc.setFontSize(14);
  doc.setTextColor(59, 130, 246);
  doc.text('Mo ta hinh anh', margin, yPosition);
  yPosition += 10;

  doc.setFont(fontName, 'normal');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);

  report.findings.forEach((finding, index) => {
    const bulletPoint = `${index + 1}. `;
    doc.setFont(fontName, 'bold');
    doc.text(bulletPoint, margin, yPosition);
    doc.setFont(fontName, 'normal');
    yPosition = addWrappedText(finding, margin + 10, yPosition, contentWidth - 10);
    yPosition += 3;
  });

  yPosition += 10;

  // Conclusion Section
  doc.setFillColor(220, 252, 231); // Light green
  doc.roundedRect(margin, yPosition, contentWidth, 35, 3, 3, 'F');
  
  doc.setFont(fontName, 'bold');
  doc.setFontSize(12);
  doc.setTextColor(22, 163, 74); // Green
  doc.text('Ket luan', margin + 5, yPosition + 10);
  
  doc.setFont(fontName, 'normal');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  addWrappedText(report.conclusion, margin + 5, yPosition + 20, contentWidth - 10);

  yPosition += 50;

  // Recommendation Section
  doc.setFillColor(254, 249, 195); // Light yellow
  doc.roundedRect(margin, yPosition, contentWidth, 35, 3, 3, 'F');
  
  doc.setFont(fontName, 'bold');
  doc.setFontSize(12);
  doc.setTextColor(202, 138, 4); // Yellow/Orange
  doc.text('De xuat', margin + 5, yPosition + 10);
  
  doc.setFont(fontName, 'normal');
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  addWrappedText(report.recommendation, margin + 5, yPosition + 20, contentWidth - 10);

  yPosition += 55;

  // Severity Badge
  if (report.severity) {
    const severityColors: Record<string, { bg: [number, number, number], text: [number, number, number], label: string }> = {
      'normal': { bg: [220, 252, 231], text: [22, 163, 74], label: 'Binh thuong' },
      'mild': { bg: [254, 249, 195], text: [202, 138, 4], label: 'Nhe' },
      'moderate': { bg: [254, 215, 170], text: [234, 88, 12], label: 'Trung binh' },
      'severe': { bg: [254, 202, 202], text: [220, 38, 38], label: 'Nghiem trong' }
    };
    
    const severityConfig = severityColors[report.severity] || severityColors['normal'];
    
    doc.setFillColor(...severityConfig.bg);
    doc.roundedRect(margin, yPosition, 80, 20, 3, 3, 'F');
    
    doc.setFont(fontName, 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...severityConfig.text);
    doc.text(`Muc do: ${severityConfig.label}`, margin + 5, yPosition + 13);
  }

  // Footer
  const footerY = doc.internal.pageSize.getHeight() - 20;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
  
  doc.setFontSize(9);
  doc.setTextColor(150, 150, 150);
  doc.setFont(fontName, 'normal');
  doc.text('Bao cao nay duoc tao tu dong boi MedXRay AI.', margin, footerY);
  doc.text('Day la cong cu ho tro, khong thay the y kien bac si.', margin, footerY + 5);
  doc.text(`Trang 1 / 1`, pageWidth - margin - 20, footerY);

  // Save the PDF
  doc.save(`xray-report-${report.patientId}-${new Date().toISOString().slice(0, 10)}.pdf`);
};
