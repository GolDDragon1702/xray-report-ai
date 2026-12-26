import { useState } from "react";
import { AlertCircle, ArrowRight, BarChart3, CheckCircle2, FileText, Languages, Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { evaluateReport } from "@/services/xray-api";
import type { EvaluationResult } from "@/types/xray";
import { EvaluationDetail } from "@/components/evaluation/EvaluationDetail";
import { EvaluationSummary } from "@/components/evaluation/EvaluationSummary";
import { f1BadgeClass, formatPercent } from "@/components/evaluation/format";
import { EVALUATION_SAMPLES, type ReportPair } from "@/components/evaluation/samples";

interface EvaluationEntry extends ReportPair {
  id: number;
  result: EvaluationResult | null;
  status: "pending" | "running" | "done" | "error";
}

export const EvaluationPanel = () => {
  const [entries, setEntries] = useState<EvaluationEntry[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [customGenerated, setCustomGenerated] = useState("");
  const [customGroundTruth, setCustomGroundTruth] = useState("");
  const [activeTab, setActiveTab] = useState("samples");

  const updateEntry = (id: number, changes: Partial<EvaluationEntry>) =>
    setEntries((prev) => prev.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)));

  const runEvaluation = async (pairs: ReportPair[]) => {
    const firstId = Date.now();
    const batch = pairs.map((pair, i): EvaluationEntry => ({
      ...pair,
      id: firstId + i,
      result: null,
      status: "pending",
    }));
    setEntries((prev) => [...prev, ...batch]);
    setIsRunning(true);
    setProgress(0);

    // One at a time, to stay under the gateway's rate limit.
    let failures = 0;
    for (const [i, { id, generatedReport, groundTruth }] of batch.entries()) {
      updateEntry(id, { status: "running" });
      try {
        updateEntry(id, { status: "done", result: await evaluateReport(generatedReport, groundTruth) });
      } catch (error) {
        console.error("Evaluation error:", error);
        failures++;
        updateEntry(id, { status: "error" });
      }
      setProgress(Math.round(((i + 1) / batch.length) * 100));
    }

    setIsRunning(false);
    toast({
      title: failures ? "Đánh giá kết thúc, có mẫu lỗi" : "Đánh giá hoàn tất",
      description: `Đã đánh giá ${batch.length - failures}/${batch.length} mẫu.`,
      variant: failures ? "destructive" : "default",
    });
  };

  const handleRunSamples = () => runEvaluation(EVALUATION_SAMPLES);

  const handleRunCustom = () => {
    if (!customGenerated.trim() || !customGroundTruth.trim()) {
      toast({
        title: "Thiếu dữ liệu",
        description: "Vui lòng nhập cả báo cáo sinh ra và ground truth.",
        variant: "destructive",
      });
      return;
    }
    runEvaluation([{ dataset: "Custom", generatedReport: customGenerated, groundTruth: customGroundTruth }]);
  };

  const completed = entries.flatMap(({ dataset, result }) => (result ? [{ dataset, result }] : []));
  const selected = entries.find((entry) => entry.id === selectedId);

  return (
    <div className="space-y-6">
      <EvaluationSummary results={completed} />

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
                Chạy đánh giá RadGraph F1 trên {EVALUATION_SAMPLES.length} mẫu từ IU X-Ray và MIMIC-CXR. 
                Báo cáo tiếng Việt sẽ được dịch sang tiếng Anh trước khi so sánh.
                Entity do LLM trích xuất nên điểm số là xấp xỉ, không so trực tiếp được với RadGraph F1 gốc.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3">
                {EVALUATION_SAMPLES.map((sample, i) => (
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
                  className={`cursor-pointer transition-all hover:shadow-md ${selectedId === entry.id ? 'ring-2 ring-primary' : ''}`}
                  onClick={() => setSelectedId(entry.id)}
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
                          <Badge className={f1BadgeClass(entry.result.overall_radgraph_f1)}>
                            F1: {formatPercent(entry.result.overall_radgraph_f1)}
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

          {selected?.result && <EvaluationDetail dataset={selected.dataset} result={selected.result} />}
        </TabsContent>
      </Tabs>
    </div>
  );
};
