import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { 
  Activity, Upload, FileText, History, Settings, LogOut, 
  Menu, X, ChevronRight, Image, Loader2, CheckCircle2, AlertCircle, Download,
  Library, ExternalLink, BarChart3
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { generateReportPDF, type XRayReport } from "@/lib/pdf-generator";
import { AnalysisChatbot } from "@/components/AnalysisChatbot";
import { RadGraphViewer } from "@/components/RadGraphViewer";
import { XRayHighlighter } from "@/components/XRayHighlighter";
import { GradCAMViewer, type GradCAMResult } from "@/components/GradCAMViewer";
import { EvaluationPanel } from "@/components/EvaluationPanel";

interface SampleXRay {
  id: string;
  patient_id: string;
  image_url: string;
  anatomical_region: string | null;
  source_dataset: string | null;
  analysis_result: {
    findings: string[];
    conclusion: string;
    recommendation: string;
    severity: string;
  } | null;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'upload' | 'reports' | 'history' | 'library' | 'evaluation'>('upload');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisComplete, setAnalysisComplete] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [analysisResult, setAnalysisResult] = useState<XRayReport | null>(null);
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  
  // Sample library state
  const [sampleImages, setSampleImages] = useState<SampleXRay[]>([]);
  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  const [selectedSample, setSelectedSample] = useState<SampleXRay | null>(null);

  // GradCAM state
  const [gradcamResult, setGradcamResult] = useState<GradCAMResult | null>(null);
  const [isGradcamLoading, setIsGradcamLoading] = useState(false);

  // Fetch sample images from database
  useEffect(() => {
    const fetchSampleImages = async () => {
      setIsLoadingSamples(true);
      try {
        const { data, error } = await supabase
          .from('xray_records')
          .select('*')
          .eq('is_sample', true)
          .order('created_at', { ascending: true });

        if (error) {
          console.error("Error fetching samples:", error);
          return;
        }

        // Transform data to match our interface
        const samples: SampleXRay[] = (data || []).map(item => ({
          id: item.id,
          patient_id: item.patient_id,
          image_url: item.image_url,
          anatomical_region: item.anatomical_region,
          source_dataset: item.source_dataset,
          analysis_result: item.analysis_result as SampleXRay['analysis_result']
        }));

        setSampleImages(samples);
      } catch (error) {
        console.error("Error fetching samples:", error);
      } finally {
        setIsLoadingSamples(false);
      }
    };

    fetchSampleImages();
  }, []);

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
    setSelectedSample(null);
    setGradcamResult(null);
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

  const handleSelectSample = (sample: SampleXRay) => {
    setSelectedSample(sample);
    setPreviewUrl(sample.image_url);
    setPatientId(sample.patient_id);
    setUploadedFile(null);
    setAnalysisComplete(false);
    setAnalysisResult(null);
    setGradcamResult(null);
    setActiveTab('upload');
    toast({
      title: "Đã chọn ảnh mẫu",
      description: `Ảnh từ ${sample.source_dataset || 'thư viện mẫu'}`
    });
  };

  const handleUseSampleResult = (sample: SampleXRay) => {
    if (!sample.analysis_result) return;
    
    setAnalysisResult({
      patientId: sample.patient_id,
      date: new Date().toISOString(),
      findings: sample.analysis_result.findings,
      conclusion: sample.analysis_result.conclusion,
      recommendation: sample.analysis_result.recommendation,
      severity: sample.analysis_result.severity as XRayReport['severity'],
      anatomical_region: sample.anatomical_region || undefined,
      imagePreviewUrl: sample.image_url
    });
    setAnalysisComplete(true);
    setPreviewUrl(sample.image_url);
    setPatientId(sample.patient_id);
    setActiveTab('upload');
    
    toast({
      title: "Đã tải báo cáo mẫu",
      description: "Bạn có thể xem và xuất báo cáo này"
    });
  };

  const handleAnalyze = async () => {
    if (!uploadedFile && !selectedSample) return;
    
    setIsAnalyzing(true);
    
    try {
      let imageBase64: string;
      
      if (uploadedFile) {
        imageBase64 = await fileToBase64(uploadedFile);
      } else if (selectedSample) {
        // For sample images, fetch and convert to base64
        const response = await fetch(selectedSample.image_url);
        const blob = await response.blob();
        imageBase64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = error => reject(error);
        });
      } else {
        throw new Error("Không có hình ảnh để phân tích");
      }
      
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

      const result: XRayReport = {
        patientId: data.patientId || generatedPatientId,
        date: data.date || new Date().toISOString(),
        findings: data.findings || [],
        conclusion: data.conclusion || "Không có kết luận",
        recommendation: data.recommendation || "Tham khảo ý kiến bác sĩ",
        severity: data.severity,
        anatomical_region: data.anatomical_region,
        technical_quality: data.technical_quality,
        imagePreviewUrl: previewUrl || undefined
      };

      setAnalysisResult(result);
      
      // Save to database if it's a user upload (not sample)
      if (uploadedFile) {
        await supabase.from('xray_records').insert({
          patient_id: result.patientId,
          image_url: previewUrl || '',
          anatomical_region: result.anatomical_region,
          severity: result.severity,
          analysis_result: {
            findings: result.findings,
            conclusion: result.conclusion,
            recommendation: result.recommendation,
            severity: result.severity
          },
          is_sample: false
        });
      }
      
      setAnalysisComplete(true);
      toast({
        title: "Phân tích hoàn tất!",
        description: "Đang tiếp tục phân tích GradCAM heatmap..."
      });

      // Auto-trigger GradCAM analysis after main analysis completes
      handleGradCAMAnalysis();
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

  const handleGradCAMAnalysis = async () => {
    if (!previewUrl && !uploadedFile && !selectedSample) return;
    setIsGradcamLoading(true);
    try {
      let imageBase64: string;
      if (uploadedFile) {
        imageBase64 = await fileToBase64(uploadedFile);
      } else if (selectedSample) {
        const response = await fetch(selectedSample.image_url);
        const blob = await response.blob();
        imageBase64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = error => reject(error);
        });
      } else {
        throw new Error("Không có hình ảnh để phân tích");
      }
      const { data, error } = await supabase.functions.invoke('gradcam-xray', {
        body: { imageBase64 }
      });
      if (error) throw new Error(error.message || "Lỗi khi phân tích GradCAM");
      if (data?.error) throw new Error(data.error);
      setGradcamResult(data as GradCAMResult);
      toast({ title: "GradCAM hoàn tất!", description: "Bản đồ nhiệt thực tế đã được tạo từ model Deep Learning" });
    } catch (error) {
      console.error("GradCAM error:", error);
      toast({ title: "Lỗi GradCAM", description: error instanceof Error ? error.message : "Không thể phân tích GradCAM", variant: "destructive" });
    } finally {
      setIsGradcamLoading(false);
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
              { id: 'library', icon: Library, label: 'Thư viện mẫu' },
              { id: 'reports', icon: FileText, label: 'Báo cáo' },
              { id: 'evaluation', icon: BarChart3, label: 'Đánh giá' },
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
                  {activeTab === 'library' && 'Thư viện mẫu'}
                  {activeTab === 'reports' && 'Báo cáo'}
                  {activeTab === 'evaluation' && 'Đánh giá mô hình'}
                  {activeTab === 'history' && 'Lịch sử phân tích'}
                </h1>
                <p className="text-sm text-muted-foreground hidden sm:block">
                  {activeTab === 'upload' && 'Tải lên hình ảnh X-Ray để phân tích bằng AI'}
                  {activeTab === 'library' && 'Hình ảnh X-Ray mẫu từ IU Chest X-Ray Dataset'}
                  {activeTab === 'reports' && 'Xem và quản lý các báo cáo'}
                  {activeTab === 'evaluation' && 'Đánh giá RadGraph F1 trên MIMIC-CXR và IU X-Ray'}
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
            <>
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
                              {uploadedFile?.name || selectedSample?.source_dataset || 'Ảnh mẫu'}
                            </div>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => { 
                                setUploadedFile(null); 
                                setPreviewUrl(null); 
                                setAnalysisComplete(false); 
                                setAnalysisResult(null);
                                setGradcamResult(null);
                                setSelectedSample(null);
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

                    {!previewUrl && sampleImages.length > 0 && (
                      <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-2">
                          💡 Bạn có thể chọn ảnh từ <button 
                            onClick={() => setActiveTab('library')} 
                            className="text-primary hover:underline font-medium"
                          >
                            Thư viện mẫu
                          </button> để test hệ thống
                        </p>
                      </div>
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
                              setGradcamResult(null);
                              setPatientId("");
                              setSelectedSample(null);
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

              {/* X-Ray Highlighter - Highlight vùng bất thường */}
              {analysisComplete && analysisResult && previewUrl && (
                <div className="mt-8">
                  <XRayHighlighter 
                    imageUrl={previewUrl} 
                    analysisResult={analysisResult} 
                  />
                </div>
              )}

              {/* GradCAM XAI - Heatmap thực tế từ Deep Learning */}
              {analysisComplete && previewUrl && (
                <div className="mt-8">
                  <GradCAMViewer 
                    imageUrl={previewUrl} 
                    gradcamResult={gradcamResult}
                    isLoading={isGradcamLoading}
                    onRequestAnalysis={handleGradCAMAnalysis}
                  />
                </div>
              )}

              {/* RadGraph Knowledge Graph */}
              {analysisComplete && analysisResult && (
                <div className="mt-8">
                  <RadGraphViewer analysisResult={analysisResult} />
                </div>
              )}

              {/* AI Chatbot for report interaction */}
              {analysisComplete && analysisResult && (
                <div className="mt-8">
                  <AnalysisChatbot 
                    analysisResult={analysisResult}
                    patientId={analysisResult.patientId}
                    onExportCustom={(content: string) => {
                      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = `bao-cao-${analysisResult.patientId}-custom.txt`;
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                      URL.revokeObjectURL(url);
                      toast({
                        title: "Xuất file thành công!",
                        description: "Báo cáo tùy chỉnh đã được tải xuống"
                      });
                    }}
                  />
                </div>
              )}
            </>
          )}

          {activeTab === 'library' && (
            <div className="space-y-6">
              {/* Dataset Info */}
              <Card className="bg-gradient-to-r from-primary/5 to-medical-teal/5 border-primary/20">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Library className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-1">IU Chest X-Ray Dataset</h3>
                      <p className="text-sm text-muted-foreground mb-3">
                        Bộ dữ liệu công khai từ Indiana University chứa hơn 7,000 hình ảnh X-Ray ngực với báo cáo y khoa đi kèm. 
                        Các hình ảnh mẫu dưới đây được sử dụng để demo và test hệ thống.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a 
                          href="https://openi.nlm.nih.gov/faq#collection"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          OpenI - NLM
                        </a>
                        <span className="text-xs text-muted-foreground">•</span>
                        <span className="text-xs text-muted-foreground">
                          Nguồn: Indiana University
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Sample Images Grid */}
              {isLoadingSamples ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              ) : sampleImages.length > 0 ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {sampleImages.map((sample) => (
                    <Card key={sample.id} className="overflow-hidden hover:shadow-lg transition-all duration-300 group">
                      <div className="aspect-square bg-muted relative overflow-hidden">
                        <img 
                          src={sample.image_url} 
                          alt={`X-Ray ${sample.patient_id}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      </div>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-sm">{sample.patient_id}</span>
                          {sample.analysis_result?.severity && (
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getSeverityColor(sample.analysis_result.severity)}`}>
                              {getSeverityLabel(sample.analysis_result.severity)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mb-3">
                          {sample.anatomical_region || 'Chest'} • {sample.source_dataset}
                        </p>
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="flex-1 text-xs"
                            onClick={() => handleSelectSample(sample)}
                          >
                            <Image className="w-3 h-3 mr-1" />
                            Chọn
                          </Button>
                          {sample.analysis_result && (
                            <Button 
                              variant="default" 
                              size="sm" 
                              className="flex-1 text-xs"
                              onClick={() => handleUseSampleResult(sample)}
                            >
                              <FileText className="w-3 h-3 mr-1" />
                              Xem BC
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="p-6 text-center">
                    <Library className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">Chưa có hình ảnh mẫu nào.</p>
                  </CardContent>
                </Card>
              )}

              {/* MIMIC-CXR Info */}
              <Card className="border-dashed">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      <AlertCircle className="w-6 h-6 text-muted-foreground" />
                    </div>
                    <div>
                      <h3 className="font-semibold mb-1">MIMIC-CXR Dataset</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        Bộ dữ liệu lớn từ MIT với hơn 377,000 hình ảnh X-Ray. Để sử dụng dataset này, bạn cần:
                      </p>
                      <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                        <li>Đăng ký tài khoản trên PhysioNet</li>
                        <li>Hoàn thành khóa học về đạo đức nghiên cứu (CITI)</li>
                        <li>Được phê duyệt quyền truy cập (credentialed access)</li>
                      </ul>
                      <a 
                        href="https://physionet.org/content/mimic-cxr/2.0.0/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-primary hover:underline mt-3"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Xem trên PhysioNet
                      </a>
                    </div>
                  </div>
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

          {activeTab === 'evaluation' && (
            <EvaluationPanel />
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

      {/* Chatbot */}
      <AnalysisChatbot
        analysisResult={analysisResult}
        patientId={patientId}
        onExportCustom={(content) => {
          // Create a simple text file download
          const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `bao-cao-${patientId || 'xray'}-${Date.now()}.txt`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }}
      />
    </div>
  );
};

export default Dashboard;
