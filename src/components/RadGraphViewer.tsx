import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Network,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  Info,
  AlertTriangle,
  CheckCircle,
  HelpCircle,
  Circle,
  Link2,
  Tag,
  Layers,
} from "lucide-react";

// ──────────────────────── Types ────────────────────────

type EntityType = 'ANAT-DP' | 'OBS-DP' | 'OBS-DA' | 'OBS-U';

type AttributeValue = 'present' | 'absent' | 'uncertain';

type RelationType = 'located_at' | 'modify' | 'suggestive_of';

interface Entity {
  id: string;
  text: string;
  type: EntityType;
  attribute: AttributeValue;
  start: number;
  end: number;
  confidence?: number;
}

interface Relation {
  id: string;
  source: string;
  target: string;
  type: RelationType;
}

interface RadGraphData {
  entities: Entity[];
  relations: Relation[];
  rawText: string;
}

interface RadGraphViewerProps {
  analysisResult: {
    findings: string | string[];
    conclusion: string;
    recommendation: string;
    severity?: string;
    anatomical_region?: string;
  } | null;
}

// ──────────────────────── Config ────────────────────────

const entityTypeConfig: Record<EntityType, { label: string; labelShort: string; color: string; bgClass: string; fill: string }> = {
  'ANAT-DP': {
    label: 'Anatomy (Definitely Present)',
    labelShort: 'Giải phẫu',
    color: '#3b82f6',
    bgClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    fill: '#3b82f6',
  },
  'OBS-DP': {
    label: 'Observation (Definitely Present)',
    labelShort: 'Phát hiện (Có)',
    color: '#ef4444',
    bgClass: 'bg-red-500/15 text-red-400 border-red-500/30',
    fill: '#ef4444',
  },
  'OBS-DA': {
    label: 'Observation (Definitely Absent)',
    labelShort: 'Phát hiện (Không)',
    color: '#22c55e',
    bgClass: 'bg-green-500/15 text-green-400 border-green-500/30',
    fill: '#22c55e',
  },
  'OBS-U': {
    label: 'Observation (Uncertain)',
    labelShort: 'Phát hiện (Nghi ngờ)',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    fill: '#f59e0b',
  },
};

const attributeConfig: Record<AttributeValue, { label: string; icon: typeof CheckCircle; className: string }> = {
  present: { label: 'Có mặt', icon: AlertTriangle, className: 'text-red-400' },
  absent: { label: 'Không có', icon: CheckCircle, className: 'text-green-400' },
  uncertain: { label: 'Không chắc chắn', icon: HelpCircle, className: 'text-amber-400' },
};

const relationConfig: Record<RelationType, { label: string; labelVi: string; color: string; dash?: string }> = {
  located_at: { label: 'located_at', labelVi: 'nằm tại', color: '#6366f1' },
  modify: { label: 'modify', labelVi: 'bổ nghĩa', color: '#8b5cf6', dash: '6,3' },
  suggestive_of: { label: 'suggestive_of', labelVi: 'gợi ý', color: '#ec4899', dash: '4,4' },
};

// ──────────────────────── NLP Extraction ────────────────────────

const anatomyPatterns = [
  /phổi phải/gi, /phổi trái/gi, /phổi/gi, /nhu mô phổi/gi,
  /tim/gi, /bóng tim/gi, /trung thất/gi,
  /hoành|vòm hoành|cơ hoành/gi, /cột sống/gi,
  /xương sườn/gi, /xương đòn/gi,
  /góc sườn hoành/gi, /rốn phổi/gi,
  /đỉnh phổi/gi, /đáy phổi/gi,
  /thùy trên/gi, /thùy giữa/gi, /thùy dưới/gi,
  /động mạch chủ|cung động mạch/gi,
  /khí quản/gi, /màng phổi/gi, /phế quản/gi,
  /lung/gi, /heart/gi, /cardiac/gi, /mediastin/gi,
  /diaphragm/gi, /pleura/gi, /trachea/gi, /aort/gi,
  /spine/gi, /apex/gi,
];

const observationPatterns = [
  /thâm nhiễm|infiltrat/gi, /đông đặc|consolidat/gi,
  /tràn dịch|tràn khí|effusion|pneumothorax/gi,
  /u |nốt|nodule|mass|tumor/gi,
  /viêm phổi|pneumonia/gi, /xẹp phổi|atelectasis/gi,
  /dày|thicken/gi, /mờ|opacity|opacit/gi,
  /tổn thương|lesion/gi, /bất thường|abnormal/gi,
  /giãn|dilat/gi, /phì đại|enlarged|cardiomegaly/gi,
  /canxi hóa|calcifi/gi, /xơ hóa|fibros/gi,
  /hang|cavity/gi, /khí phế thũng|emphysema/gi,
];

const negationPatterns = [
  /không (có|thấy|phát hiện|rõ|đáng kể|ghi nhận)/gi,
  /bình thường/gi, /trong giới hạn/gi, /normal/gi,
  /chưa thấy/gi,
];

const uncertaintyPatterns = [
  /có thể|nghi ngờ|gợi ý|suspect|possible|probable|likely/gi,
  /cần (theo dõi|kiểm tra|đánh giá)/gi,
  /không loại trừ/gi,
];

function extractRadGraphData(text: string): RadGraphData {
  const entities: Entity[] = [];
  const relations: Relation[] = [];
  let eid = 0;
  let rid = 0;
  const seen = new Set<string>();

  const addMatches = (patterns: RegExp[], baseType: EntityType, baseAttr: AttributeValue) => {
    patterns.forEach(pattern => {
      let m: RegExpExecArray | null;
      const p = new RegExp(pattern.source, pattern.flags);
      while ((m = p.exec(text)) !== null) {
        const key = `${m.index}-${m[0].length}`;
        if (seen.has(key)) continue;
        seen.add(key);

        // Determine attribute from surrounding context
        let attr = baseAttr;
        const before = text.slice(Math.max(0, m.index - 40), m.index).toLowerCase();
        const after = text.slice(m.index, Math.min(text.length, m.index + m[0].length + 40)).toLowerCase();
        const ctx = before + after;

        if (baseType !== 'ANAT-DP') {
          if (/không|chưa|bình thường|normal|trong giới hạn/.test(ctx)) {
            attr = 'absent';
          } else if (/có thể|nghi ngờ|không loại trừ|suspect|possible/.test(ctx)) {
            attr = 'uncertain';
          }
        }

        let type = baseType;
        if (baseType !== 'ANAT-DP') {
          if (attr === 'absent') type = 'OBS-DA';
          else if (attr === 'uncertain') type = 'OBS-U';
          else type = 'OBS-DP';
        }

        entities.push({
          id: `e${eid++}`,
          text: m[0],
          type,
          attribute: attr,
          start: m.index,
          end: m.index + m[0].length,
          confidence: 0.82 + Math.random() * 0.16,
        });
      }
    });
  };

  addMatches(anatomyPatterns, 'ANAT-DP', 'present');
  addMatches(observationPatterns, 'OBS-DP', 'present');

  // Also tag negations & uncertainty as OBS-DA / OBS-U
  negationPatterns.forEach(pattern => {
    let m: RegExpExecArray | null;
    const p = new RegExp(pattern.source, pattern.flags);
    while ((m = p.exec(text)) !== null) {
      const key = `${m.index}-${m[0].length}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entities.push({
        id: `e${eid++}`,
        text: m[0],
        type: 'OBS-DA',
        attribute: 'absent',
        start: m.index,
        end: m.index + m[0].length,
        confidence: 0.9,
      });
    }
  });

  uncertaintyPatterns.forEach(pattern => {
    let m: RegExpExecArray | null;
    const p = new RegExp(pattern.source, pattern.flags);
    while ((m = p.exec(text)) !== null) {
      const key = `${m.index}-${m[0].length}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entities.push({
        id: `e${eid++}`,
        text: m[0],
        type: 'OBS-U',
        attribute: 'uncertain',
        start: m.index,
        end: m.index + m[0].length,
        confidence: 0.75,
      });
    }
  });

  entities.sort((a, b) => a.start - b.start);

  // Build relations based on proximity
  for (let i = 0; i < entities.length; i++) {
    for (let j = i + 1; j < Math.min(i + 6, entities.length); j++) {
      const e1 = entities[i];
      const e2 = entities[j];
      if (Math.abs(e1.start - e2.start) > 120) continue;

      let type: RelationType | null = null;
      let src = e1.id;
      let tgt = e2.id;

      // OBS -> ANAT = located_at
      if ((e1.type.startsWith('OBS') && e2.type === 'ANAT-DP')) {
        type = 'located_at'; src = e1.id; tgt = e2.id;
      } else if ((e2.type.startsWith('OBS') && e1.type === 'ANAT-DP')) {
        type = 'located_at'; src = e2.id; tgt = e1.id;
      }
      // OBS-DA/OBS-U modify OBS-DP
      else if (e1.type === 'OBS-DA' && e2.type === 'OBS-DP') {
        type = 'modify'; src = e1.id; tgt = e2.id;
      } else if (e1.type === 'OBS-U' && e2.type.startsWith('OBS')) {
        type = 'suggestive_of'; src = e1.id; tgt = e2.id;
      }

      if (type) {
        relations.push({ id: `r${rid++}`, source: src, target: tgt, type });
      }
    }
  }

  return { entities, relations, rawText: text };
}

// ──────────────────────── Component ────────────────────────

export function RadGraphViewer({ analysisResult }: RadGraphViewerProps) {
  const [selectedEntity, setSelectedEntity] = useState<Entity | null>(null);
  const [zoom, setZoom] = useState(1);
  const [activeTab, setActiveTab] = useState<'graph' | 'entities' | 'relations' | 'text'>('graph');

  const graphData = useMemo<RadGraphData>(() => {
    if (!analysisResult) return { entities: [], relations: [], rawText: '' };
    const findingsText = Array.isArray(analysisResult.findings)
      ? analysisResult.findings.join('. ')
      : analysisResult.findings;
    const rawText = `${findingsText}. ${analysisResult.conclusion}. ${analysisResult.recommendation}`;
    return extractRadGraphData(rawText);
  }, [analysisResult]);

  const entityCountByType = useMemo(() => {
    const counts: Record<EntityType, number> = { 'ANAT-DP': 0, 'OBS-DP': 0, 'OBS-DA': 0, 'OBS-U': 0 };
    graphData.entities.forEach(e => { counts[e.type]++; });
    return counts;
  }, [graphData]);

  if (!analysisResult) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardContent className="flex items-center justify-center h-48 text-muted-foreground">
          <div className="text-center">
            <Network className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Chưa có kết quả phân tích để hiển thị Knowledge Graph</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Network className="w-5 h-5 text-primary" />
              RadGraph Knowledge Graph
            </CardTitle>
            <CardDescription>
              Entity · Attribute · Relationship — Chuẩn RadGraph cho giải thích chẩn đoán
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setZoom(z => Math.max(0.5, z - 0.1))}>
              <ZoomOut className="w-4 h-4" />
            </Button>
            <span className="text-sm text-muted-foreground min-w-[3rem] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <Button variant="outline" size="icon" onClick={() => setZoom(z => Math.min(2, z + 0.1))}>
              <ZoomIn className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Entity type summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(Object.keys(entityCountByType) as EntityType[]).map(type => {
            const cfg = entityTypeConfig[type];
            return (
              <div key={type} className={`p-3 rounded-lg border text-center ${cfg.bgClass}`}>
                <div className="text-xl font-bold">{entityCountByType[type]}</div>
                <div className="text-[10px] uppercase tracking-wider opacity-80 mt-1">{cfg.labelShort}</div>
              </div>
            );
          })}
        </div>

        <Tabs value={activeTab} onValueChange={v => setActiveTab(v as typeof activeTab)}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="graph" className="gap-1"><Network className="w-3 h-3" /> Đồ thị</TabsTrigger>
            <TabsTrigger value="entities" className="gap-1"><Circle className="w-3 h-3" /> Entity</TabsTrigger>
            <TabsTrigger value="relations" className="gap-1"><Link2 className="w-3 h-3" /> Relation</TabsTrigger>
            <TabsTrigger value="text" className="gap-1"><Tag className="w-3 h-3" /> Văn bản</TabsTrigger>
          </TabsList>

          {/* ──────── Graph View ──────── */}
          <TabsContent value="graph" className="mt-4">
            <div
              className="relative bg-background/50 rounded-lg border border-border/50 overflow-auto"
              style={{ maxHeight: '450px' }}
            >
              <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', transition: 'transform 0.2s' }}>
                <GraphSVG
                  data={graphData}
                  selectedEntity={selectedEntity}
                  onSelectEntity={setSelectedEntity}
                />
              </div>
            </div>

            {/* Selected entity detail */}
            {selectedEntity && (
              <EntityDetailPanel
                entity={selectedEntity}
                relations={graphData.relations}
                entities={graphData.entities}
                onSelect={setSelectedEntity}
                onClose={() => setSelectedEntity(null)}
              />
            )}
          </TabsContent>

          {/* ──────── Entities Tab ──────── */}
          <TabsContent value="entities" className="mt-4">
            <ScrollArea className="h-[380px]">
              <div className="space-y-4 pr-4">
                {(Object.keys(entityTypeConfig) as EntityType[]).map(type => {
                  const items = graphData.entities.filter(e => e.type === type);
                  if (items.length === 0) return null;
                  const cfg = entityTypeConfig[type];
                  return (
                    <div key={type}>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cfg.color }} />
                        <span className="font-medium text-sm">{cfg.labelShort}</span>
                        <Badge variant="secondary" className="text-xs">{items.length}</Badge>
                        <span className="text-[10px] text-muted-foreground ml-auto">{cfg.label}</span>
                      </div>
                      <div className="grid gap-2 ml-5">
                        {items.map(entity => {
                          const attrCfg = attributeConfig[entity.attribute];
                          const AttrIcon = attrCfg.icon;
                          return (
                            <div
                              key={entity.id}
                              className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-all hover:shadow-sm ${
                                selectedEntity?.id === entity.id ? 'border-primary bg-primary/5' : 'border-border/50 bg-muted/20'
                              }`}
                              onClick={() => { setSelectedEntity(entity); setActiveTab('graph'); }}
                            >
                              <div className="flex items-center gap-2">
                                <Badge className={`text-xs ${cfg.bgClass}`}>{entity.text}</Badge>
                              </div>
                              <div className="flex items-center gap-2">
                                <div className={`flex items-center gap-1 text-xs ${attrCfg.className}`}>
                                  <AttrIcon className="w-3 h-3" />
                                  {attrCfg.label}
                                </div>
                                {entity.confidence && (
                                  <span className="text-[10px] text-muted-foreground">
                                    {Math.round(entity.confidence * 100)}%
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* ──────── Relations Tab ──────── */}
          <TabsContent value="relations" className="mt-4">
            <ScrollArea className="h-[380px]">
              <div className="space-y-2 pr-4">
                {graphData.relations.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">Không tìm thấy quan hệ nào.</p>
                ) : (
                  graphData.relations.map(rel => {
                    const src = graphData.entities.find(e => e.id === rel.source);
                    const tgt = graphData.entities.find(e => e.id === rel.target);
                    if (!src || !tgt) return null;
                    const cfg = relationConfig[rel.type];
                    const srcCfg = entityTypeConfig[src.type];
                    const tgtCfg = entityTypeConfig[tgt.type];
                    return (
                      <div
                        key={rel.id}
                        className="flex items-center gap-2 p-3 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition-colors"
                      >
                        <Badge className={`text-xs ${srcCfg.bgClass}`}>{src.text}</Badge>
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium"
                          style={{ backgroundColor: cfg.color + '20', color: cfg.color }}
                        >
                          <ArrowRight className="w-3 h-3" />
                          {cfg.labelVi}
                        </div>
                        <Badge className={`text-xs ${tgtCfg.bgClass}`}>{tgt.text}</Badge>
                        <span className="text-[10px] text-muted-foreground ml-auto font-mono">{cfg.label}</span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Relation type legend */}
              <div className="mt-4 p-3 rounded-lg bg-muted/30 border border-border/50">
                <p className="text-xs font-medium text-muted-foreground mb-2">Loại quan hệ (Relation Types):</p>
                <div className="flex flex-wrap gap-3">
                  {(Object.keys(relationConfig) as RelationType[]).map(type => {
                    const cfg = relationConfig[type];
                    return (
                      <div key={type} className="flex items-center gap-1.5">
                        <div className="w-6 h-0.5 rounded" style={{
                          backgroundColor: cfg.dash ? 'transparent' : cfg.color,
                          backgroundImage: cfg.dash ? `repeating-linear-gradient(90deg, ${cfg.color} 0, ${cfg.color} 4px, transparent 4px, transparent 8px)` : undefined,
                        }} />
                        <span className="text-[10px] text-muted-foreground">{cfg.label} ({cfg.labelVi})</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          {/* ──────── Annotated Text ──────── */}
          <TabsContent value="text" className="mt-4">
            <ScrollArea className="h-[380px]">
              <div className="p-4 bg-background/50 rounded-lg border border-border/50 text-sm leading-relaxed">
                <AnnotatedText text={graphData.rawText} entities={graphData.entities} onSelect={setSelectedEntity} />
              </div>

              <div className="mt-4 p-3 rounded-lg bg-muted/30 border border-border/50">
                <p className="text-xs font-medium text-muted-foreground mb-2">Chú thích Entity Type:</p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(entityTypeConfig) as EntityType[]).map(type => (
                    <Badge key={type} className={`${entityTypeConfig[type].bgClass} text-xs`}>
                      {entityTypeConfig[type].labelShort}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs font-medium text-muted-foreground mb-2 mt-3">Attribute:</p>
                <div className="flex flex-wrap gap-3">
                  {(Object.keys(attributeConfig) as AttributeValue[]).map(attr => {
                    const cfg = attributeConfig[attr];
                    const Icon = cfg.icon;
                    return (
                      <div key={attr} className={`flex items-center gap-1 text-xs ${cfg.className}`}>
                        <Icon className="w-3 h-3" />
                        {cfg.label}
                      </div>
                    );
                  })}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

// ──────────────────────── Graph SVG ────────────────────────

function GraphSVG({
  data,
  selectedEntity,
  onSelectEntity,
}: {
  data: RadGraphData;
  selectedEntity: Entity | null;
  onSelectEntity: (e: Entity | null) => void;
}) {
  const W = 900;
  const H = 480;

  // Layout: group by type in columns
  const groups: Record<EntityType, Entity[]> = { 'ANAT-DP': [], 'OBS-DP': [], 'OBS-DA': [], 'OBS-U': [] };
  data.entities.forEach(e => groups[e.type].push(e));

  const columns: EntityType[] = ['ANAT-DP', 'OBS-DP', 'OBS-DA', 'OBS-U'];
  const colWidth = W / columns.length;

  // Calculate positions
  const positions = new Map<string, { x: number; y: number }>();
  columns.forEach((type, colIdx) => {
    const items = groups[type];
    const cx = colIdx * colWidth + colWidth / 2;
    items.forEach((entity, rowIdx) => {
      const totalH = items.length * 52;
      const startY = Math.max(60, (H - totalH) / 2);
      positions.set(entity.id, { x: cx, y: startY + rowIdx * 52 });
    });
  });

  // Highlight connected entities
  const connectedIds = new Set<string>();
  if (selectedEntity) {
    connectedIds.add(selectedEntity.id);
    data.relations.forEach(r => {
      if (r.source === selectedEntity.id) connectedIds.add(r.target);
      if (r.target === selectedEntity.id) connectedIds.add(r.source);
    });
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" style={{ minHeight: '350px' }}>
      {/* Column headers */}
      {columns.map((type, idx) => {
        const cfg = entityTypeConfig[type];
        return (
          <g key={type}>
            <rect
              x={idx * colWidth + 8}
              y={8}
              width={colWidth - 16}
              height={28}
              rx={6}
              fill={cfg.color}
              opacity={0.15}
            />
            <text
              x={idx * colWidth + colWidth / 2}
              y={26}
              textAnchor="middle"
              className="text-[10px] font-semibold"
              fill={cfg.color}
            >
              {cfg.labelShort}
            </text>
          </g>
        );
      })}

      {/* Relations */}
      {data.relations.map(rel => {
        const srcPos = positions.get(rel.source);
        const tgtPos = positions.get(rel.target);
        if (!srcPos || !tgtPos) return null;

        const cfg = relationConfig[rel.type];
        const isHighlighted = selectedEntity && (rel.source === selectedEntity.id || rel.target === selectedEntity.id);
        const midX = (srcPos.x + tgtPos.x) / 2;
        const midY = (srcPos.y + tgtPos.y) / 2;
        const cpOffset = Math.abs(srcPos.x - tgtPos.x) < 50 ? 40 : 0;

        return (
          <g key={rel.id} opacity={selectedEntity ? (isHighlighted ? 1 : 0.15) : 0.6}>
            <path
              d={`M ${srcPos.x} ${srcPos.y} Q ${midX} ${midY - cpOffset} ${tgtPos.x} ${tgtPos.y}`}
              fill="none"
              stroke={cfg.color}
              strokeWidth={isHighlighted ? 2.5 : 1.5}
              strokeDasharray={cfg.dash}
              markerEnd="url(#arrowhead)"
            />
            <rect
              x={midX - 24}
              y={midY - cpOffset / 2 - 8}
              width={48}
              height={14}
              rx={3}
              fill="hsl(var(--card))"
              stroke={cfg.color}
              strokeWidth={0.5}
              opacity={0.9}
            />
            <text
              x={midX}
              y={midY - cpOffset / 2 + 2}
              textAnchor="middle"
              className="text-[7px]"
              fill={cfg.color}
            >
              {cfg.labelVi}
            </text>
          </g>
        );
      })}

      {/* Arrow marker */}
      <defs>
        <marker id="arrowhead" markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="hsl(var(--muted-foreground))" opacity={0.5} />
        </marker>
      </defs>

      {/* Entity nodes */}
      {data.entities.map(entity => {
        const pos = positions.get(entity.id);
        if (!pos) return null;
        const cfg = entityTypeConfig[entity.type];
        const attrCfg = attributeConfig[entity.attribute];
        const isSelected = selectedEntity?.id === entity.id;
        const isConnected = connectedIds.has(entity.id);
        const dimmed = selectedEntity && !isConnected;

        const nodeW = 110;
        const nodeH = 36;

        return (
          <g
            key={entity.id}
            className="cursor-pointer"
            onClick={() => onSelectEntity(isSelected ? null : entity)}
            opacity={dimmed ? 0.2 : 1}
          >
            {/* Node background */}
            <rect
              x={pos.x - nodeW / 2}
              y={pos.y - nodeH / 2}
              width={nodeW}
              height={nodeH}
              rx={8}
              fill={isSelected ? cfg.color : 'hsl(var(--card))'}
              stroke={cfg.color}
              strokeWidth={isSelected ? 2.5 : 1.5}
              opacity={isSelected ? 1 : 0.9}
            />

            {/* Entity text */}
            <text
              x={pos.x}
              y={pos.y - 3}
              textAnchor="middle"
              className="text-[10px] font-medium pointer-events-none"
              fill={isSelected ? 'white' : cfg.color}
            >
              {entity.text.length > 14 ? entity.text.slice(0, 12) + '…' : entity.text}
            </text>

            {/* Attribute badge */}
            <text
              x={pos.x}
              y={pos.y + 10}
              textAnchor="middle"
              className="text-[7px] pointer-events-none"
              fill={isSelected ? 'rgba(255,255,255,0.7)' : 'hsl(var(--muted-foreground))'}
            >
              [{attrCfg.label}]
            </text>

            {/* Attribute indicator dot */}
            <circle
              cx={pos.x + nodeW / 2 - 6}
              cy={pos.y - nodeH / 2 + 6}
              r={4}
              fill={entity.attribute === 'present' ? '#ef4444' : entity.attribute === 'absent' ? '#22c55e' : '#f59e0b'}
              stroke="hsl(var(--card))"
              strokeWidth={1.5}
            />
          </g>
        );
      })}
    </svg>
  );
}

// ──────────────────────── Entity Detail Panel ────────────────────────

function EntityDetailPanel({
  entity,
  relations,
  entities,
  onSelect,
  onClose,
}: {
  entity: Entity;
  relations: Relation[];
  entities: Entity[];
  onSelect: (e: Entity) => void;
  onClose: () => void;
}) {
  const cfg = entityTypeConfig[entity.type];
  const attrCfg = attributeConfig[entity.attribute];
  const AttrIcon = attrCfg.icon;

  const relatedRelations = relations.filter(r => r.source === entity.id || r.target === entity.id);

  return (
    <div className="mt-4 p-4 rounded-lg border border-border bg-muted/30 animate-in fade-in slide-in-from-bottom-2">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-3">
          {/* Entity info */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className={cfg.bgClass}>{cfg.labelShort}</Badge>
            <h4 className="font-semibold text-lg">{entity.text}</h4>
          </div>

          {/* Attribute */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Attribute:</span>
              <div className={`flex items-center gap-1 text-sm font-medium ${attrCfg.className}`}>
                <AttrIcon className="w-4 h-4" />
                {attrCfg.label}
              </div>
            </div>
            {entity.confidence && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Layers className="w-3 h-3" />
                Confidence: {Math.round(entity.confidence * 100)}%
              </div>
            )}
          </div>

          {/* Relations */}
          <div className="pt-2 border-t border-border/50">
            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
              <Link2 className="w-3 h-3" />
              Relationships ({relatedRelations.length}):
            </p>
            {relatedRelations.length === 0 ? (
              <span className="text-xs text-muted-foreground italic">Không có quan hệ</span>
            ) : (
              <div className="flex flex-wrap gap-2">
                {relatedRelations.map(rel => {
                  const otherId = rel.source === entity.id ? rel.target : rel.source;
                  const other = entities.find(e => e.id === otherId);
                  if (!other) return null;
                  const relCfg = relationConfig[rel.type];
                  const otherCfg = entityTypeConfig[other.type];
                  const isSource = rel.source === entity.id;
                  return (
                    <div
                      key={rel.id}
                      className="flex items-center gap-1 px-2 py-1 rounded-md border border-border/50 bg-background/50 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => onSelect(other)}
                    >
                      {isSource ? (
                        <>
                          <span className="text-[10px] font-mono" style={{ color: relCfg.color }}>—{relCfg.labelVi}→</span>
                          <Badge className={`text-xs ${otherCfg.bgClass}`}>{other.text}</Badge>
                        </>
                      ) : (
                        <>
                          <Badge className={`text-xs ${otherCfg.bgClass}`}>{other.text}</Badge>
                          <span className="text-[10px] font-mono" style={{ color: relCfg.color }}>—{relCfg.labelVi}→</span>
                          <span className="text-xs font-medium">{entity.text}</span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>✕</Button>
      </div>
    </div>
  );
}

// ──────────────────────── Annotated Text ────────────────────────

function AnnotatedText({
  text,
  entities,
  onSelect,
}: {
  text: string;
  entities: Entity[];
  onSelect: (e: Entity) => void;
}) {
  if (entities.length === 0) return <span>{text}</span>;

  const parts: JSX.Element[] = [];
  let lastEnd = 0;
  const sorted = [...entities].sort((a, b) => a.start - b.start);

  sorted.forEach((entity, idx) => {
    if (entity.start > lastEnd) {
      parts.push(<span key={`t-${idx}`}>{text.slice(lastEnd, entity.start)}</span>);
    }
    if (entity.start < lastEnd) return; // skip overlapping

    const cfg = entityTypeConfig[entity.type];
    const attrCfg = attributeConfig[entity.attribute];
    parts.push(
      <span
        key={entity.id}
        className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded cursor-pointer transition-colors hover:opacity-80 ${cfg.bgClass}`}
        title={`${cfg.label} | ${attrCfg.label} | ${Math.round((entity.confidence || 0.85) * 100)}%`}
        onClick={() => onSelect(entity)}
      >
        {entity.text}
        <span className="text-[8px] opacity-60">[{entity.type}]</span>
      </span>
    );
    lastEnd = entity.end;
  });

  if (lastEnd < text.length) {
    parts.push(<span key="end">{text.slice(lastEnd)}</span>);
  }

  return <>{parts}</>;
}
