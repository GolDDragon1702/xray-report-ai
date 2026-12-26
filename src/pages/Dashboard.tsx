import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AnalysisChatbot } from "@/components/AnalysisChatbot";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { HistoryPanel } from "@/components/dashboard/HistoryPanel";
import { ReportCard } from "@/components/dashboard/ReportCard";
import type { DashboardTab } from "@/components/dashboard/tabs";
import { UploadCard } from "@/components/dashboard/UploadCard";
import { EvaluationPanel } from "@/components/EvaluationPanel";
import { GradCAMViewer } from "@/components/GradCAMViewer";
import { RadGraphViewer } from "@/components/RadGraphViewer";
import { XRayHighlighter } from "@/components/XRayHighlighter";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "@/hooks/use-toast";
import { useXRayAnalysis } from "@/hooks/use-xray-analysis";
import { findMissedFindings } from "@/lib/cross-check";

const Dashboard = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>("upload");
  const [patientId, setPatientId] = useState("");
  const analysis = useXRayAnalysis();
  const { previewUrl, report, gradcam } = analysis;
  const missedFindings = report && gradcam ? findMissedFindings(report, gradcam.scores) : [];

  const handleLogout = () => {
    toast({ title: "Đăng xuất thành công", description: "Hẹn gặp lại bạn!" });
    navigate("/");
  };

  const handleStartNew = () => {
    analysis.reset();
    setPatientId("");
  };

  return (
    <div className="min-h-screen bg-background flex">
      <DashboardSidebar
        isOpen={sidebarOpen}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      <main className="flex-1 min-w-0 min-h-screen">
        <DashboardHeader
          activeTab={activeTab}
          isSidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        />

        <div className="p-4 lg:p-8">
          {activeTab === "upload" && (
            <div className="space-y-8">
              <div className="grid lg:grid-cols-2 gap-8">
                <UploadCard
                  patientId={patientId}
                  onPatientIdChange={setPatientId}
                  fileName={analysis.file?.name}
                  previewUrl={previewUrl}
                  hasReport={report !== null}
                  isAnalyzing={analysis.isAnalyzing}
                  onSelectFile={analysis.selectFile}
                  onReset={analysis.reset}
                  onAnalyze={() => analysis.analyze(patientId)}
                />
                <ReportCard report={report} onStartNew={handleStartNew} />
              </div>

              {missedFindings.length > 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Hai mô hình không thống nhất</AlertTitle>
                  <AlertDescription>
                    Báo cáo ghi là không có, nhưng mô hình phân đoạn nghi ngờ: {missedFindings.join(", ")}. Cần bác sĩ
                    xem lại phim.
                  </AlertDescription>
                </Alert>
              )}

              {report && previewUrl && (
                <>
                  <XRayHighlighter imageUrl={previewUrl} report={report} />
                  <GradCAMViewer
                    imageUrl={previewUrl}
                    gradcamResult={gradcam}
                    isLoading={analysis.isGradcamLoading}
                    onRequestAnalysis={analysis.runGradCAM}
                  />
                  <RadGraphViewer report={report} />
                </>
              )}
            </div>
          )}

          {activeTab === "evaluation" && <EvaluationPanel />}
          {activeTab === "history" && <HistoryPanel />}
        </div>
      </main>

      {/* The key starts a new conversation for each report, so patients never share one. */}
      <AnalysisChatbot key={report?.date ?? "empty"} report={report} />
    </div>
  );
};

export default Dashboard;
