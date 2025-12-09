import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { 
  Activity, Upload, FileText, History, Settings, LogOut, 
  Menu, X, ChevronRight, Image, Loader2, CheckCircle2, AlertCircle, Download
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { generateReportPDF, type XRayReport } from "@/lib/pdf-generator";

const Dashboard = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'upload' | 'reports' | 'history'>('upload');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisComplete, setAnalysisComplete] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [analysisResult, setAnalysisResult] = useState<XRayReport | null>(null);
  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const handleFileSelect = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Lỗi",
        description: "Vui lòng chọn file hình ảnh",
        variant: "destructive"
      });
      return;
    }
    setUploadedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setAnalysisComplete(false);
    setAnalysisResult(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleAnalyze = async () => {
    if (!uploadedFile) return;
    
    setIsAnalyzing(true);
    
    try {
      const imageBase64 = await fileToBase64(uploadedFile);
      const generatedPatientId = patientId || `BN-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
      
      const { data, error } = await supabase.functions.invoke('analyze-xray', {
        body: { 
          imageBase64,
          patientId: generatedPatientId
        }
      });

      if (error) {
        console.error("Error calling analyze-xray:", error);
        throw new Error(error.message || "Lỗi khi phân tích hình ảnh");
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      setAnalysisResult({
        patientId: data.patientId || generatedPatientId,
        date: data.date || new Date().toISOString(),
        findings: data.findings || [],
        conclusion: data.conclusion || "Không có kết luận",
        recommendation: data.recommendation || "Tham khảo ý kiến bác sĩ",
        severity: data.severity,
        anatomical_region: data.anatomical_region,
        technical_quality: data.technical_quality,
        imagePreviewUrl: previewUrl || undefined
      });
      
      setAnalysisComplete(true);
      toast({
        title: "Phân tích hoàn tất!",
        description: "Báo cáo X-Ray đã được tạo thành công bởi AI"
      });
    } catch (error) {
      console.error("Analysis error:", error);
      toast({
        title: "Lỗi phân tích",
        description: error instanceof Error ? error.message : "Không thể phân tích hình ảnh. Vui lòng thử lại.",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleExportPDF = async () => {
    if (!analysisResult) return;
    
    setIsExportingPDF(true);
    try {
      await generateReportPDF(analysisResult);
      toast({
        title: "Xuất PDF thành công!",
        description: "Báo cáo đã được tải xuống"
      });
    } catch (error) {
      console.error("PDF export error:", error);
      toast({
        title: "Lỗi xuất PDF",
        description: "Không thể xuất báo cáo. Vui lòng thử lại.",
        variant: "destructive"
      });
    } finally {
      setIsExportingPDF(false);
    }
  };

  const handleLogout = () => {
    toast({
      title: "Đăng xuất thành công",
      description: "Hẹn gặp lại bạn!"
    });
    navigate("/");
  };

  const getSeverityColor = (severity?: string) => {
    switch (severity) {
      case 'normal': return 'bg-success/10 text-success border-success/20';
      case 'mild': return 'bg-warning/10 text-warning border-warning/20';
      case 'moderate': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      case 'severe': return 'bg-destructive/10 text-destructive border-destructive/20';
      default: return 'bg-muted text-muted-foreground border-muted';
    }
  };

  const getSeverityLabel = (severity?: string) => {
    switch (severity) {
      case 'normal': return 'Bình thường';
      case 'mild': return 'Nhẹ';
      case 'moderate': return 'Trung bình';
      case 'severe': return 'Nghiêm trọng';
      default: return 'Không xác định';
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside 
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transform transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0 lg:w-20'
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center flex-shrink-0">
                <Activity className="w-6 h-6 text-primary-foreground" />
              </div>
              {sidebarOpen && <span className="font-bold text-lg">MedXRay AI</span>}
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-2">
            {[
              { id: 'upload', icon: Upload, label: 'Tải ảnh X-Ray' },
              { id: 'reports', icon: FileText, label: 'Báo cáo' },
              { id: 'history', icon: History, label: 'Lịch sử' },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as typeof activeTab)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  activeTab === item.id 
                    ? 'bg-primary text-primary-foreground shadow-md' 
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            ))}
          </nav>

          <div className="p-4 border-t border-border space-y-2">
            <button className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-all duration-200">
              <Settings className="w-5 h-5 flex-shrink-0" />
              {sidebarOpen && <span>Cài đặt</span>}
            </button>
            <button 
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-destructive hover:bg-destructive/10 transition-all duration-200"
            >
              <LogOut className="w-5 h-5 flex-shrink-0" />
              {sidebarOpen && <span>Đăng xuất</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-foreground/20 backdrop-blur-sm lg:hidden z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 min-h-screen">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border">
          <div className="flex items-center justify-between px-4 lg:px-8 h-16">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 rounded-lg hover:bg-muted transition-colors"
              >
                {sidebarOpen ? <X className="w-5 h-5 lg:hidden" /> : <Menu className="w-5 h-5" />}
                <Menu className="w-5 h-5 hidden lg:block" />
              </button>
              <div>
                <h1 className="font-semibold text-lg">
                  {activeTab === 'upload' && 'Tải ảnh X-Ray'}
                  {activeTab === 'reports' && 'Báo cáo'}
                  {activeTab === 'history' && 'Lịch sử phân tích'}
                </h1>
                <p className="text-sm text-muted-foreground hidden sm:block">
                  {activeTab === 'upload' && 'Tải lên hình ảnh X-Ray để phân tích bằng AI'}
                  {activeTab === 'reports' && 'Xem và quản lý các báo cáo'}
                  {activeTab === 'history' && 'Lịch sử các phân tích trước đây'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-primary font-medium">BS</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-4 lg:p-8">
          {activeTab === 'upload' && (
            <div className="grid lg:grid-cols-2 gap-8">
              {/* Upload Area */}
              <Card className="overflow-hidden">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Image className="w-5 h-5 text-primary" />
                    Hình ảnh X-Ray
                  </CardTitle>
                  <CardDescription>
                    Kéo thả hoặc chọn file hình ảnh X-Ray để phân tích bằng AI
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground mb-2 block">
                      Mã bệnh nhân (tùy chọn)
                    </label>
                    <Input
                      placeholder="VD: BN-2024-001"
                      value={patientId}
                      onChange={(e) => setPatientId(e.target.value)}
                    />
                  </div>
                  
                  <div
                    onDrop={handleDrop}
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    className={`relative border-2 border-dashed rounded-xl transition-all duration-300 ${
                      isDragging 
                        ? 'border-primary bg-primary/5' 
                        : previewUrl 
                          ? 'border-border bg-muted/30' 
                          : 'border-muted-foreground/30 hover:border-primary/50'
                    }`}
                  >
                    {previewUrl ? (
                      <div className="p-4">
                        <img 
                          src={previewUrl} 
                          alt="X-Ray Preview" 
                          className="w-full h-64 object-contain rounded-lg bg-foreground/5"
                        />
                        <div className="mt-4 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <CheckCircle2 className="w-4 h-4 text-success" />
                            {uploadedFile?.name}
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => { 
                              setUploadedFile(null); 
                              setPreviewUrl(null); 
                              setAnalysisComplete(false); 
                              setAnalysisResult(null);
                            }}
                          >
                            Xóa
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center py-16 cursor-pointer">
                        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                          <Upload className="w-8 h-8 text-primary" />
                        </div>
                        <p className="text-foreground font-medium mb-1">Kéo thả file vào đây</p>
                        <p className="text-sm text-muted-foreground mb-4">hoặc click để chọn file</p>
                        <span className="text-xs text-muted-foreground">PNG, JPG, DICOM (Max 10MB)</span>
                        <input 
                          type="file" 
                          accept="image/*"
                          onChange={handleFileInput}
                          className="hidden" 
                        />
                      </label>
                    )}
                  </div>

                  {previewUrl && !analysisComplete && (
                    <Button 
                      variant="hero" 
                      className="w-full" 
                      size="lg"
                      onClick={handleAnalyze}
                      disabled={isAnalyzing}
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Đang phân tích bằng AI...
                        </>
                      ) : (
                        <>
                          Phân tích bằng AI
                          <ChevronRight className="w-5 h-5" />
                        </>
                      )}
                    </Button>
                  )}
                </CardContent>
              </Card>

              {/* Report Preview */}
              <Card className={`transition-all duration-500 ${analysisComplete ? 'opacity-100' : 'opacity-50'}`}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-medical-teal" />
                    Báo cáo kết quả
                  </CardTitle>
                  <CardDescription>
                    {analysisComplete 
                      ? "Kết quả phân tích từ AI" 
                      : "Báo cáo sẽ hiển thị sau khi phân tích"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {analysisComplete && analysisResult ? (
                    <div className="space-y-6">
                      <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                        <div>
                          <p className="text-xs text-muted-foreground">Mã bệnh nhân</p>
                          <p className="font-medium">{analysisResult.patientId}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Ngày phân tích</p>
                          <p className="font-medium">{new Date(analysisResult.date).toLocaleDateString('vi-VN')}</p>
                        </div>
                        {analysisResult.anatomical_region && (
                          <div>
                            <p className="text-xs text-muted-foreground">Vùng giải phẫu</p>
                            <p className="font-medium">{analysisResult.anatomical_region}</p>
                          </div>
                        )}
                        {analysisResult.severity && (
                          <div>
                            <p className="text-xs text-muted-foreground">Mức độ</p>
                            <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium border ${getSeverityColor(analysisResult.severity)}`}>
                              {getSeverityLabel(analysisResult.severity)}
                            </span>
                          </div>
                        )}
                      </div>

                      <div>
                        <h4 className="font-semibold mb-3 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-primary" />
                          Mô tả hình ảnh
                        </h4>
                        <ul className="space-y-2">
                          {analysisResult.findings.map((finding, index) => (
                            <li key={index} className="flex items-start gap-2 text-sm">
                              <CheckCircle2 className="w-4 h-4 text-success mt-0.5 flex-shrink-0" />
                              {finding}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-4 bg-success/10 rounded-lg border border-success/20">
                        <h4 className="font-semibold mb-2 text-success">Kết luận</h4>
                        <p className="text-sm">{analysisResult.conclusion}</p>
                      </div>

                      <div className="p-4 bg-warning/10 rounded-lg border border-warning/20">
                        <h4 className="font-semibold mb-2 text-warning">Đề xuất</h4>
                        <p className="text-sm">{analysisResult.recommendation}</p>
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
                          onClick={() => {
                            setUploadedFile(null);
                            setPreviewUrl(null);
                            setAnalysisComplete(false);
                            setAnalysisResult(null);
                            setPatientId("");
                          }}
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
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="grid gap-4">
              {analysisResult ? (
                <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                  <CardContent className="flex items-center justify-between p-6">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                        <FileText className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-medium">Báo cáo {analysisResult.patientId}</h3>
                        <p className="text-sm text-muted-foreground">
                          {analysisResult.anatomical_region || 'X-Ray'} • {new Date(analysisResult.date).toLocaleDateString('vi-VN')}
                        </p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleExportPDF}>
                      <Download className="w-4 h-4" />
                      PDF
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-6 text-center">
                    <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">Chưa có báo cáo nào. Hãy phân tích ảnh X-Ray để tạo báo cáo.</p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <Card>
              <CardContent className="p-6">
                <div className="text-center py-12">
                  <History className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                  <h3 className="font-medium text-lg mb-2">Chưa có lịch sử</h3>
                  <p className="text-muted-foreground">Bắt đầu phân tích ảnh X-Ray để xem lịch sử tại đây</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
