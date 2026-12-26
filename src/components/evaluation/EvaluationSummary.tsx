import { Card, CardContent } from "@/components/ui/card";
import type { EvaluationResult } from "@/types/xray";
import { f1TextClass, formatPercent } from "./format";

interface ScoredReport {
  dataset: string;
  result: EvaluationResult;
}

function averageOf(items: ScoredReport[], score: (result: EvaluationResult) => number): number {
  return items.reduce((sum, { result }) => sum + score(result), 0) / items.length;
}

const ScoreCard = ({ title, score, note }: { title: string; score: number; note?: string }) => (
  <Card>
    <CardContent className="p-4 text-center">
      <p className="text-sm text-muted-foreground mb-1">{title}</p>
      <p className={`text-3xl font-bold ${f1TextClass(score)}`}>{formatPercent(score)}</p>
      {note && <p className="text-xs text-muted-foreground mt-1">{note}</p>}
    </CardContent>
  </Card>
);

export const EvaluationSummary = ({ results }: { results: ScoredReport[] }) => {
  if (results.length === 0) return null;

  const datasets = [...new Set(results.map(({ dataset }) => dataset))];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <ScoreCard
        title="RadGraph F1 Tổng"
        score={averageOf(results, (r) => r.overall_radgraph_f1)}
        note={`${results.length} mẫu`}
      />
      <ScoreCard title="Entity F1" score={averageOf(results, (r) => r.entity_metrics.f1)} />
      <ScoreCard title="Relation F1" score={averageOf(results, (r) => r.relation_metrics.f1)} />
      <Card>
        <CardContent className="p-4 text-center">
          <p className="text-sm text-muted-foreground mb-1">Theo Dataset</p>
          <div className="space-y-1 mt-1">
            {datasets.map((dataset) => {
              const f1 = averageOf(
                results.filter((item) => item.dataset === dataset),
                (r) => r.overall_radgraph_f1,
              );
              return (
                <div key={dataset} className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{dataset}</span>
                  <span className={`font-semibold ${f1TextClass(f1)}`}>{formatPercent(f1)}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
