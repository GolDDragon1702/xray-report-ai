import { FileText, Languages } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { EvaluationMetrics, EvaluationResult } from "@/types/xray";
import { f1TextClass, formatPercent } from "./format";

const ENTITY_CLASSES: Record<string, string> = {
  'ANAT-DP': 'bg-blue-500/10 text-blue-700 border-blue-500/30',
  'OBS-DP': 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30',
  'OBS-DA': 'bg-red-500/10 text-red-700 border-red-500/30',
  'OBS-U': 'bg-amber-500/10 text-amber-700 border-amber-500/30',
};

const MetricsCard = ({ title, metrics }: { title: string; metrics: EvaluationMetrics }) => (
  <Card>
    <CardContent className="p-4">
      <h4 className="text-sm font-semibold mb-3">{title}</h4>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Precision</span>
          <span className="font-medium">{formatPercent(metrics.precision)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Recall</span>
          <span className="font-medium">{formatPercent(metrics.recall)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">F1</span>
          <span className={`font-bold ${f1TextClass(metrics.f1)}`}>
            {formatPercent(metrics.f1)}
          </span>
        </div>
        <div className="flex justify-between text-xs">
          <span>TP: {metrics.true_positives}</span>
          <span>FP: {metrics.false_positives}</span>
          <span>FN: {metrics.false_negatives}</span>
        </div>
      </div>
    </CardContent>
  </Card>
);

const EntityList = ({ title, entities }: { title: string; entities: EvaluationResult["generated_entities"] }) => (
  <div>
    <h4 className="text-sm font-semibold mb-2">Entities - {title} ({entities.length})</h4>
    <div className="flex flex-wrap gap-1.5">
      {entities.map((e, i) => (
        <Badge key={i} variant="outline" className={`text-xs ${ENTITY_CLASSES[e.type] ?? ''}`}>
          {e.text} <span className="opacity-60 ml-1">{e.type}</span>
        </Badge>
      ))}
    </div>
  </div>
);

export const EvaluationDetail = ({ dataset, result }: { dataset: string; result: EvaluationResult }) => (
  <Card className="mt-4">
    <CardHeader>
      <CardTitle className="text-lg">Chi tiết đánh giá</CardTitle>
      <CardDescription>
        Dataset: {dataset} | RadGraph F1: {formatPercent(result.overall_radgraph_f1)}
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
            {result.translated_generated}
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold mb-2 flex items-center gap-1">
            <FileText className="w-4 h-4" /> Ground Truth
          </h4>
          <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
            {result.translated_ground_truth}
          </p>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid md:grid-cols-3 gap-4">
        <MetricsCard title="Entity Metrics" metrics={result.entity_metrics} />
        <MetricsCard title="Relation Metrics" metrics={result.relation_metrics} />
        <Card>
          <CardContent className="p-4">
            <h4 className="text-sm font-semibold mb-3">Overall</h4>
            <div className="text-center py-3">
              <p className={`text-4xl font-bold ${f1TextClass(result.overall_radgraph_f1)}`}>
                {formatPercent(result.overall_radgraph_f1)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">RadGraph F1</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Entities comparison */}
      <div className="grid md:grid-cols-2 gap-4">
        <EntityList title="Báo cáo sinh ra" entities={result.generated_entities} />
        <EntityList title="Ground Truth" entities={result.ground_truth_entities} />
      </div>
    </CardContent>
  </Card>
);
