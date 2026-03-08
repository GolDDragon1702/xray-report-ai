import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  BarChart3, Play, Loader2, CheckCircle2, AlertCircle, 
  ArrowRight, FileText, Languages 
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface EntityMetrics {
  true_positives: number;
  false_positives: number;
  false_negatives: number;
  precision: number;
  recall: number;
  f1: number;
}

interface EvaluationResult {
  translated_generated: string;
  translated_ground_truth: string;
  generated_entities: Array<{ text: string; type: string; attribute: string }>;
  ground_truth_entities: Array<{ text: string; type: string; attribute: string }>;
  generated_relations: Array<{ source: string; target: string; type: string }>;
  ground_truth_relations: Array<{ source: string; target: string; type: string }>;
  entity_metrics: EntityMetrics;
  relation_metrics: EntityMetrics;
  overall_radgraph_f1: number;
}

interface EvaluationEntry {
  id: number;
  dataset: string;
  generatedReport: string;
  groundTruth: string;
  result: EvaluationResult | null;
  status: 'pending' | 'running' | 'done' | 'error';
}

// Sample ground truth data for demonstration
const sampleData: { dataset: string; groundTruth: string; generatedReport: string }[] = [
  {
    dataset: "IU X-Ray",
    groundTruth: "The heart size is normal. The lungs are clear bilaterally. No pleural effusion or pneumothorax. The mediastinal contours are within normal limits.",
    generatedReport: "Kích thước tim bình thường. Hai trường phổi sáng, không có tổn thương. Không tràn dịch màng phổi hay tràn khí màng phổi. Trung thất trong giới hạn bình thường."
  },
  {
    dataset: "IU X-Ray",
    groundTruth: "There is mild cardiomegaly. Bilateral pulmonary opacities are seen, more prominent in the lower lobes. Small bilateral pleural effusions are present.",
    generatedReport: "Tim to nhẹ. Có đám mờ ở hai phổi, rõ hơn ở thùy dưới. Tràn dịch màng phổi hai bên lượng ít."
  },
  {
    dataset: "MIMIC-CXR",
    groundTruth: "PA and lateral views of the chest. The cardiac silhouette is enlarged. There is vascular congestion. Bilateral pleural effusions are noted, left greater than right. Patchy opacity at the left base likely represents atelectasis.",
    generatedReport: "Phim X-quang ngực thẳng và nghiêng. Bóng tim to. Có sung huyết mạch phổi. Tràn dịch màng phổi hai bên, bên trái nhiều hơn bên phải. Đám mờ dạng đốm ở đáy phổi trái có thể là xẹp phổi."
  },
  {
    dataset: "MIMIC-CXR",
    groundTruth: "Single frontal view of the chest. The lungs are hyperinflated consistent with COPD. No focal consolidation. No pneumothorax. The cardiomediastinal silhouette is within normal limits.",
    generatedReport: "Phim X-quang ngực thẳng. Hai phổi căng giãn phù hợp với COPD. Không có đông đặc khu trú. Không tràn khí màng phổi. Bóng tim và trung thất trong giới hạn bình thường."
  },
  {
    dataset: "MIMIC-CXR",
    groundTruth: "Endotracheal tube is in satisfactory position. Nasogastric tube tip is in the stomach. Right internal jugular central venous catheter tip is at the cavoatrial junction. Moderate bilateral pleural effusions with adjacent atelectasis.",
    generatedReport: "Ống nội khí quản ở vị trí tốt. Đầu ống thông dạ dày nằm trong dạ dày. Đầu catheter tĩnh mạch trung tâm cảnh trong phải ở vùng nối tĩnh mạch chủ-nhĩ. Tràn dịch màng phổi hai bên mức độ vừa kèm xẹp phổi lân cận."
  }
];

const entityTypeColors: Record<string, string> = {
  'ANAT-DP': 'bg-blue-500/10 text-blue-700 border-blue-500/30',
  'OBS-DP': 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30',
  'OBS-DA': 'bg-red-500/10 text-red-700 border-red-500/30',
  'OBS-U': 'bg-amber-500/10 text-amber-700 border-amber-500/30',
};

export const EvaluationPanel = () => {
  const [entries, setEntries] = useState<EvaluationEntry[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedResult, setSelectedResult] = useState<EvaluationEntry | null>(null);
  const [customGenerated, setCustomGenerated] = useState("");
  const [customGroundTruth, setCustomGroundTruth] = useState("");
  const [activeTab, setActiveTab] = useState("samples");

  const runEvaluation = async (data: { dataset: string; generatedReport: string; groundTruth: string }[], startId: number) => {
    const newEntries: EvaluationEntry[] = data.map((d, i) => ({
      id: startId + i,
      dataset: d.dataset,
      generatedReport: d.generatedReport,
      groundTruth: d.groundTruth,
      result: null,
      status: 'pending' as const,
    }));

    setEntries(prev => [...prev, ...newEntries]);
    setIsRunning(true);
    setProgress(0);

    for (let i = 0; i < newEntries.length; i++) {
      const entry = newEntries[i];
      
      setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, status: 'running' } : e));

      try {
        const { data: result, error } = await supabase.functions.invoke('radgraph-evaluate', {
          body: {
            generatedReport: entry.generatedReport,
            groundTruth: entry.groundTruth,
          }
        });

        if (error) throw error;

        const evalResult = result as EvaluationResult & { success: boolean };
        
        setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, result: evalResult, status: 'done' } : e));
      } catch (err) {
        console.error("Evaluation error:", err);
        setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, status: 'error' } : e));
      }

      setProgress(Math.round(((i + 1) / newEntries.length) * 100));
    }

    setIsRunning(false);
    toast({ title: "Đánh giá hoàn tất", description: `Đã đánh giá ${newEntries.length} mẫu.` });
  };

  const handleRunSamples = () => {
    runEvaluation(sampleData, Date.now());
  };

  const handleRunCustom = () => {
    if (!customGenerated.trim() || !customGroundTruth.trim()) {
      toast({ title: "Thiếu dữ liệu", description: "Vui lòng nhập cả báo cáo sinh ra và ground truth.", variant: "destructive" });
      return;
    }
    runEvaluation([{ dataset: "Custom", generatedReport: customGenerated, groundTruth: customGroundTruth }], Date.now());
  };

  const completedEntries = entries.filter(e => e.status === 'done' && e.result);
  const avgF1 = completedEntries.length > 0
    ? completedEntries.reduce((sum, e) => sum + (e.result?.overall_radgraph_f1 || 0), 0) / completedEntries.length
    : 0;
  const avgEntityF1 = completedEntries.length > 0
    ? completedEntries.reduce((sum, e) => sum + (e.result?.entity_metrics.f1 || 0), 0) / completedEntries.length
    : 0;
  const avgRelationF1 = completedEntries.length > 0
    ? completedEntries.reduce((sum, e) => sum + (e.result?.relation_metrics.f1 || 0), 0) / completedEntries.length
    : 0;

  const iuEntries = completedEntries.filter(e => e.dataset === "IU X-Ray");
  const mimicEntries = completedEntries.filter(e => e.dataset === "MIMIC-CXR");
  const avgIUF1 = iuEntries.length > 0 ? iuEntries.reduce((s, e) => s + (e.result?.overall_radgraph_f1 || 0), 0) / iuEntries.length : 0;
  const avgMIMICF1 = mimicEntries.length > 0 ? mimicEntries.reduce((s, e) => s + (e.result?.overall_radgraph_f1 || 0), 0) / mimicEntries.length : 0;

  const getF1Color = (f1: number) => {
    if (f1 >= 0.7) return 'text-emerald-600';
    if (f1 >= 0.4) return 'text-amber-600';
    return 'text-red-600';
  };

  const getF1Badge = (f1: number) => {
    if (f1 >= 0.7) return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30';
    if (f1 >= 0.4) return 'bg-amber-500/10 text-amber-700 border-amber-500/30';
    return 'bg-red-500/10 text-red-700 border-red-500/30';
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      {completedEntries.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-sm text-muted-foreground mb-1">RadGraph F1 Tổng</p>
              <p className={`text-3xl font-bold ${getF1Color(avgF1)}`}>
                {(avgF1 * 100).toFixed(1)}%
              </p>
              <p className="text-xs text-muted-foreground mt-1">{completedEntries.length} mẫu</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-sm text-muted-foreground mb-1">Entity F1</p>
              <p className={`text-3xl font-bold ${getF1Color(avgEntityF1)}`}>
                {(avgEntityF1 * 100).toFixed(1)}%
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-sm text-muted-foreground mb-1">Relation F1</p>
              <p className={`text-3xl font-bold ${getF1Color(avgRelationF1)}`}>
                {(avgRelationF1 * 100).toFixed(1)}%
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <p className="text-sm text-muted-foreground mb-1">Theo Dataset</p>
              <div className="space-y-1 mt-1">
                {iuEntries.length > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">IU X-Ray</span>
                    <span className={`font-semibold ${getF1Color(avgIUF1)}`}>{(avgIUF1 * 100).toFixed(1)}%</span>
                  </div>
                )}
                {mimicEntries.length > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">MIMIC-CXR</span>
                    <span className={`font-semibold ${getF1Color(avgMIMICF1)}`}>{(avgMIMICF1 * 100).toFixed(1)}%</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Progress */}
      {isRunning && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-2">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="text-sm font-medium">Đang đánh giá... {progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="samples">Dữ liệu mẫu</TabsTrigger>
          <TabsTrigger value="custom">Tùy chỉnh</TabsTrigger>
          <TabsTrigger value="results">Kết quả chi tiết</TabsTrigger>
        </TabsList>

        <TabsContent value="samples" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <BarChart3 className="w-5 h-5 text-primary" />
                Đánh giá trên dữ liệu mẫu
              </CardTitle>
              <CardDescription>
                Chạy đánh giá RadGraph F1 trên {sampleData.length} mẫu từ IU X-Ray và MIMIC-CXR. 
                Báo cáo tiếng Việt sẽ được dịch sang tiếng Anh trước khi so sánh.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3">
                {sampleData.map((sample, i) => (
                  <div key={i} className="p-3 rounded-lg border border-border bg-muted/30">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className="text-xs">{sample.dataset}</Badge>
                      <span className="text-xs text-muted-foreground">Mẫu #{i + 1}</span>
                    </div>
                    <div className="grid md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="font-medium text-muted-foreground mb-1 flex items-center gap-1">
                          <Languages className="w-3 h-3" /> Báo cáo sinh ra (VI)
                        </p>
                        <p className="text-foreground/80 line-clamp-2">{sample.generatedReport}</p>
                      </div>
                      <div>
                        <p className="font-medium text-muted-foreground mb-1 flex items-center gap-1">
                          <FileText className="w-3 h-3" /> Ground Truth (EN)
                        </p>
                        <p className="text-foreground/80 line-clamp-2">{sample.groundTruth}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <Button onClick={handleRunSamples} disabled={isRunning} className="w-full">
                {isRunning ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Đang đánh giá...</>
                ) : (
                  <><Play className="w-4 h-4 mr-2" /> Chạy đánh giá RadGraph F1</>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="custom" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Đánh giá tùy chỉnh</CardTitle>
              <CardDescription>
                Nhập báo cáo sinh ra và ground truth để tính RadGraph F1
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Báo cáo sinh ra (tiếng Việt hoặc tiếng Anh)</label>
                <Textarea
                  placeholder="Nhập hoặc dán báo cáo chẩn đoán sinh ra bởi AI..."
                  value={customGenerated}
                  onChange={(e) => setCustomGenerated(e.target.value)}
                  rows={4}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Ground Truth (tiếng Anh)</label>
                <Textarea
                  placeholder="Nhập hoặc dán báo cáo ground truth từ dataset..."
                  value={customGroundTruth}
                  onChange={(e) => setCustomGroundTruth(e.target.value)}
                  rows={4}
                />
              </div>
              <Button onClick={handleRunCustom} disabled={isRunning}>
                {isRunning ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Đang đánh giá...</>
                ) : (
                  <><Play className="w-4 h-4 mr-2" /> Đánh giá</>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="results" className="space-y-4 mt-4">
          {entries.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>Chưa có kết quả. Hãy chạy đánh giá trước.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {entries.map((entry) => (
                <Card 
                  key={entry.id} 
                  className={`cursor-pointer transition-all hover:shadow-md ${selectedResult?.id === entry.id ? 'ring-2 ring-primary' : ''}`}
                  onClick={() => setSelectedResult(entry)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {entry.status === 'running' && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
                        {entry.status === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        {entry.status === 'error' && <AlertCircle className="w-4 h-4 text-destructive" />}
                        {entry.status === 'pending' && <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30" />}
                        <Badge variant="outline" className="text-xs">{entry.dataset}</Badge>
                        <span className="text-sm text-muted-foreground line-clamp-1 max-w-md">
                          {entry.groundTruth.substring(0, 80)}...
                        </span>
                      </div>
                      {entry.result && (
                        <div className="flex items-center gap-2">
                          <Badge className={getF1Badge(entry.result.overall_radgraph_f1)}>
                            F1: {(entry.result.overall_radgraph_f1 * 100).toFixed(1)}%
                          </Badge>
                          <ArrowRight className="w-4 h-4 text-muted-foreground" />
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Detail Panel */}
          {selectedResult?.result && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-lg">Chi tiết đánh giá</CardTitle>
                <CardDescription>
                  Dataset: {selectedResult.dataset} | RadGraph F1: {(selectedResult.result.overall_radgraph_f1 * 100).toFixed(1)}%
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Translated reports */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-sm font-semibold mb-2 flex items-center gap-1">
                      <Languages className="w-4 h-4" /> Báo cáo sinh ra (đã dịch EN)
                    </h4>
                    <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
                      {selectedResult.result.translated_generated}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold mb-2 flex items-center gap-1">
                      <FileText className="w-4 h-4" /> Ground Truth
                    </h4>
                    <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
                      {selectedResult.result.translated_ground_truth}
                    </p>
                  </div>
                </div>

                {/* Metrics */}
                <div className="grid md:grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="text-sm font-semibold mb-3">Entity Metrics</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Precision</span>
                          <span className="font-medium">{(selectedResult.result.entity_metrics.precision * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Recall</span>
                          <span className="font-medium">{(selectedResult.result.entity_metrics.recall * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">F1</span>
                          <span className={`font-bold ${getF1Color(selectedResult.result.entity_metrics.f1)}`}>
                            {(selectedResult.result.entity_metrics.f1 * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span>TP: {selectedResult.result.entity_metrics.true_positives}</span>
                          <span>FP: {selectedResult.result.entity_metrics.false_positives}</span>
                          <span>FN: {selectedResult.result.entity_metrics.false_negatives}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="text-sm font-semibold mb-3">Relation Metrics</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Precision</span>
                          <span className="font-medium">{(selectedResult.result.relation_metrics.precision * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Recall</span>
                          <span className="font-medium">{(selectedResult.result.relation_metrics.recall * 100).toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">F1</span>
                          <span className={`font-bold ${getF1Color(selectedResult.result.relation_metrics.f1)}`}>
                            {(selectedResult.result.relation_metrics.f1 * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span>TP: {selectedResult.result.relation_metrics.true_positives}</span>
                          <span>FP: {selectedResult.result.relation_metrics.false_positives}</span>
                          <span>FN: {selectedResult.result.relation_metrics.false_negatives}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="text-sm font-semibold mb-3">Overall</h4>
                      <div className="text-center py-3">
                        <p className={`text-4xl font-bold ${getF1Color(selectedResult.result.overall_radgraph_f1)}`}>
                          {(selectedResult.result.overall_radgraph_f1 * 100).toFixed(1)}%
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">RadGraph F1</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Entities comparison */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-sm font-semibold mb-2">Entities - Báo cáo sinh ra ({selectedResult.result.generated_entities.length})</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedResult.result.generated_entities.map((e, i) => (
                        <Badge key={i} variant="outline" className={`text-xs ${entityTypeColors[e.type] || ''}`}>
                          {e.text} <span className="opacity-60 ml-1">{e.type}</span>
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold mb-2">Entities - Ground Truth ({selectedResult.result.ground_truth_entities.length})</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedResult.result.ground_truth_entities.map((e, i) => (
                        <Badge key={i} variant="outline" className={`text-xs ${entityTypeColors[e.type] || ''}`}>
                          {e.text} <span className="opacity-60 ml-1">{e.type}</span>
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};
