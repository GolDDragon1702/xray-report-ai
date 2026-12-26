import { useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { SEVERITY_STYLES } from "@/lib/severity";
import type { XRayReport } from "@/types/xray";
import { ChecklistSummary } from "./ChecklistSummary";

interface ReportCardProps {
  report: XRayReport | null;
  onStartNew: () => void;
}

export const ReportCard = ({ report, onStartNew }: ReportCardProps) => {
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const handleExportPDF = async () => {
    if (!report) return;
    setIsExportingPDF(true);
    try {
      // Loaded on demand: the PDF library is larger than the rest of the page.
      const { generateReportPDF } = await import("@/lib/pdf-generator");
      await generateReportPDF(report);
      toast({ title: "Xuất PDF thành công!", description: "Báo cáo đã được tải xuống" });
    } catch (error) {
      console.error("PDF export error:", error);
      toast({
        title: "Lỗi xuất PDF",
        description: "Không thể xuất báo cáo. Vui lòng thử lại.",
        variant: "destructive",
      });
    } finally {
      setIsExportingPDF(false);
    }
  };

  return (
    <Card className={`transition-all duration-500 ${report ? 'opacity-100' : 'opacity-50'}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-medical-teal" />
          Báo cáo kết quả
        </CardTitle>
        <CardDescription>
          {report
            ? `Kết quả phân tích từ AI (${report.model})`
            : "Báo cáo sẽ hiển thị sau khi phân tích"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {report ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
              <div>
                <p className="text-xs text-muted-foreground">Mã bệnh nhân</p>
                <p className="font-medium">{report.patientId}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Ngày phân tích</p>
                <p className="font-medium">{new Date(report.date).toLocaleDateString('vi-VN')}</p>
              </div>
              {report.anatomical_region && (
                <div>
                  <p className="text-xs text-muted-foreground">Vùng giải phẫu</p>
                  <p className="font-medium">{report.anatomical_region}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground">Mức độ</p>
                <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium border ${SEVERITY_STYLES[report.severity].badgeClass}`}>
                  {SEVERITY_STYLES[report.severity].label}
                </span>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-primary" />
                Mô tả hình ảnh
              </h4>
              <ul className="space-y-2">
                {report.findings.map((finding, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-success mt-0.5 flex-shrink-0" />
                    {finding}
                  </li>
                ))}
              </ul>
            </div>

            <ChecklistSummary checklist={report.checklist} />

            <div className="p-4 bg-success/10 rounded-lg border border-success/20">
              <h4 className="font-semibold mb-2 text-success">Kết luận</h4>
              <p className="text-sm">{report.conclusion}</p>
            </div>

            <div className="p-4 bg-warning/10 rounded-lg border border-warning/20">
              <h4 className="font-semibold mb-2 text-warning">Đề xuất</h4>
              <p className="text-sm">{report.recommendation}</p>
            </div>

            <div className="flex gap-3">
              <Button 
                variant="default" 
                className="flex-1"
                onClick={handleExportPDF}
                disabled={isExportingPDF}
              >
                {isExportingPDF ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Xuất PDF
              </Button>
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={onStartNew}
              >
                Phân tích mới
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
              <FileText className="w-10 h-10 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">
              Tải lên và phân tích hình ảnh X-Ray để xem báo cáo
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
