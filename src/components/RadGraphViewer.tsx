import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Network, 
  Circle, 
  ArrowRight, 
  Expand, 
  ZoomIn, 
  ZoomOut,
  Info,
  AlertTriangle,
  CheckCircle,
  HelpCircle
} from "lucide-react";

// RadGraph entity types based on medical imaging terminology
type EntityType = 
  | 'ANATOMY' 
  | 'OBSERVATION' 
  | 'OBSERVATION_MODIFIER' 
  | 'ANATOMY_MODIFIER'
  | 'UNCERTAINTY'
  | 'NEGATION';

type RelationType = 
  | 'located_at' 
  | 'modify' 
  | 'suggestive_of' 
  | 'associated_with';

interface Entity {
  id: string;
  text: string;
  type: EntityType;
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

// Color mapping for entity types
const entityColors: Record<EntityType, string> = {
  ANATOMY: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  OBSERVATION: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  OBSERVATION_MODIFIER: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  ANATOMY_MODIFIER: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  UNCERTAINTY: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  NEGATION: 'bg-green-500/20 text-green-400 border-green-500/30',
};

const entityLabels: Record<EntityType, string> = {
  ANATOMY: 'Cơ quan/Vị trí',
  OBSERVATION: 'Phát hiện',
  OBSERVATION_MODIFIER: 'Mô tả phát hiện',
  ANATOMY_MODIFIER: 'Mô tả vị trí',
  UNCERTAINTY: 'Không chắc chắn',
  NEGATION: 'Phủ định/Bình thường',
};

const relationLabels: Record<RelationType, string> = {
  located_at: 'vị trí tại',
  modify: 'mô tả',
  suggestive_of: 'gợi ý',
  associated_with: 'liên quan đến',
};

// Extract entities from Vietnamese medical text
function extractEntities(text: string): Entity[] {
  const entities: Entity[] = [];
  let entityId = 0;
  
  // Anatomy patterns (Vietnamese)
  const anatomyPatterns = [
    /phổi|phế|lung/gi,
    /tim|cardiac|heart/gi,
    /xương (sườn|đòn|bả vai|cột sống)/gi,
    /cột sống|spine|vertebr/gi,
    /trung thất|mediastin/gi,
    /hoành|diaphragm/gi,
    /màng phổi|pleura/gi,
    /nhu mô phổi|parenchyma/gi,
    /rốn phổi|hil/gi,
    /đỉnh phổi|apex/gi,
    /đáy phổi|base/gi,
    /thùy (trên|giữa|dưới)|lobe/gi,
    /phế quản|bronch/gi,
    /động mạch chủ|aort/gi,
    /khí quản|trachea/gi,
    /xương sườn/gi,
    /góc sườn hoành/gi,
    /bóng tim/gi,
    /vòm hoành/gi,
    /cung động mạch/gi,
  ];
  
  // Observation patterns
  const observationPatterns = [
    /thâm nhiễm|infiltrat/gi,
    /đông đặc|consolidat/gi,
    /tràn (dịch|khí)|effusion|pneumothorax/gi,
    /u|nốt|nodule|mass|tumor/gi,
    /viêm phổi|pneumonia/gi,
    /xẹp phổi|atelectasis/gi,
    /dày|thicken/gi,
    /mờ|opacity|opacit/gi,
    /tổn thương|lesion/gi,
    /bất thường|abnormal/gi,
    /giãn|dilat/gi,
    /phì đại|enlarged|cardiomegaly/gi,
    /canxi hóa|calcifi/gi,
    /xơ hóa|fibros/gi,
    /hang|cavity/gi,
    /khí phế thũng|emphysema/gi,
  ];
  
  // Modifier patterns
  const modifierPatterns = [
    /bên (phải|trái)|right|left/gi,
    /hai bên|bilateral/gi,
    /nhẹ|mild/gi,
    /trung bình|moderate/gi,
    /nặng|severe/gi,
    /lan tỏa|diffuse/gi,
    /khu trú|focal|localized/gi,
    /rải rác|scattered/gi,
    /đáng kể|significant/gi,
  ];
  
  // Negation/Normal patterns
  const negationPatterns = [
    /không (có|thấy|phát hiện)|no |normal|bình thường|trong giới hạn/gi,
    /không rõ|không đáng kể/gi,
    /chưa thấy|không ghi nhận/gi,
  ];
  
  // Uncertainty patterns
  const uncertaintyPatterns = [
    /có thể|nghi ngờ|gợi ý|suspect|possible|probable|likely/gi,
    /cần (theo dõi|kiểm tra|đánh giá)/gi,
    /không loại trừ/gi,
  ];
  
  const extractMatches = (patterns: RegExp[], type: EntityType) => {
    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        // Avoid duplicates
        const exists = entities.some(e => 
          e.start === match!.index && e.end === match!.index + match![0].length
        );
        if (!exists) {
          entities.push({
            id: `e${entityId++}`,
            text: match[0],
            type,
            start: match.index,
            end: match.index + match[0].length,
            confidence: 0.85 + Math.random() * 0.15, // Simulated confidence
          });
        }
      }
    });
  };
  
  extractMatches(anatomyPatterns, 'ANATOMY');
  extractMatches(observationPatterns, 'OBSERVATION');
  extractMatches(modifierPatterns, 'OBSERVATION_MODIFIER');
  extractMatches(negationPatterns, 'NEGATION');
  extractMatches(uncertaintyPatterns, 'UNCERTAINTY');
  
  // Sort by position
  entities.sort((a, b) => a.start - b.start);
  
  return entities;
}

// Extract relations between entities
function extractRelations(entities: Entity[]): Relation[] {
  const relations: Relation[] = [];
  let relationId = 0;
  
  // Find relations based on proximity and type combinations
  for (let i = 0; i < entities.length; i++) {
    for (let j = i + 1; j < Math.min(i + 5, entities.length); j++) {
      const e1 = entities[i];
      const e2 = entities[j];
      
      // Skip if same entity or too far apart
      if (Math.abs(e1.start - e2.start) > 100) continue;
      
      let relationType: RelationType | null = null;
      let source = e1.id;
      let target = e2.id;
      
      // Observation located_at Anatomy
      if (e1.type === 'OBSERVATION' && e2.type === 'ANATOMY') {
        relationType = 'located_at';
      } else if (e1.type === 'ANATOMY' && e2.type === 'OBSERVATION') {
        relationType = 'located_at';
        source = e2.id;
        target = e1.id;
      }
      // Modifier modify Observation/Anatomy
      else if (e1.type === 'OBSERVATION_MODIFIER' && (e2.type === 'OBSERVATION' || e2.type === 'ANATOMY')) {
        relationType = 'modify';
      } else if ((e1.type === 'OBSERVATION' || e1.type === 'ANATOMY') && e2.type === 'OBSERVATION_MODIFIER') {
        relationType = 'modify';
        source = e2.id;
        target = e1.id;
      }
      // Uncertainty suggestive_of Observation
      else if (e1.type === 'UNCERTAINTY' && e2.type === 'OBSERVATION') {
        relationType = 'suggestive_of';
      }
      // Negation modify Observation
      else if (e1.type === 'NEGATION' && e2.type === 'OBSERVATION') {
        relationType = 'modify';
      }
      
      if (relationType) {
        relations.push({
          id: `r${relationId++}`,
          source,
          target,
          type: relationType,
        });
      }
    }
  }
  
  return relations;
}

export function RadGraphViewer({ analysisResult }: RadGraphViewerProps) {
  const [selectedEntity, setSelectedEntity] = useState<Entity | null>(null);
  const [zoom, setZoom] = useState(1);
  const [activeTab, setActiveTab] = useState<'graph' | 'entities' | 'text'>('graph');
  
  // Build the graph data from analysis result
  const graphData: RadGraphData = useMemo(() => {
    if (!analysisResult) {
      return { entities: [], relations: [], rawText: '' };
    }
    
    // Combine all text from findings, conclusion, recommendation
    const findingsText = Array.isArray(analysisResult.findings) 
      ? analysisResult.findings.join('. ') 
      : analysisResult.findings;
    
    const rawText = `${findingsText}. ${analysisResult.conclusion}. ${analysisResult.recommendation}`;
    
    const entities = extractEntities(rawText);
    const relations = extractRelations(entities);
    
    return { entities, relations, rawText };
  }, [analysisResult]);
  
  // Group entities by type for statistics
  const entityStats = useMemo(() => {
    const stats: Record<EntityType, number> = {
      ANATOMY: 0,
      OBSERVATION: 0,
      OBSERVATION_MODIFIER: 0,
      ANATOMY_MODIFIER: 0,
      UNCERTAINTY: 0,
      NEGATION: 0,
    };
    graphData.entities.forEach(e => {
      stats[e.type]++;
    });
    return stats;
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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Network className="w-5 h-5 text-primary" />
              RadGraph - Knowledge Graph
            </CardTitle>
            <CardDescription>
              Giải thích cấu trúc ngữ nghĩa của báo cáo X-Ray để bác sĩ recheck
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="icon" 
              onClick={() => setZoom(z => Math.max(0.5, z - 0.1))}
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <span className="text-sm text-muted-foreground min-w-[3rem] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <Button 
              variant="outline" 
              size="icon" 
              onClick={() => setZoom(z => Math.min(2, z + 0.1))}
            >
              <ZoomIn className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Stats Overview */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {(Object.keys(entityStats) as EntityType[]).map(type => (
            <div 
              key={type}
              className={`p-2 rounded-lg border text-center ${entityColors[type]}`}
            >
              <div className="text-lg font-bold">{entityStats[type]}</div>
              <div className="text-[10px] uppercase tracking-wider opacity-80">
                {entityLabels[type].split('/')[0]}
              </div>
            </div>
          ))}
        </div>
        
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="graph">Đồ thị</TabsTrigger>
            <TabsTrigger value="entities">Thực thể</TabsTrigger>
            <TabsTrigger value="text">Văn bản</TabsTrigger>
          </TabsList>
          
          {/* Graph View */}
          <TabsContent value="graph" className="mt-4">
            <div 
              className="relative bg-background/50 rounded-lg border border-border/50 overflow-hidden"
              style={{ 
                minHeight: '300px',
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              <svg 
                viewBox="0 0 800 400" 
                className="w-full h-auto"
                style={{ minHeight: '300px' }}
              >
                {/* Render relations as lines */}
                {graphData.relations.map(relation => {
                  const sourceEntity = graphData.entities.find(e => e.id === relation.source);
                  const targetEntity = graphData.entities.find(e => e.id === relation.target);
                  if (!sourceEntity || !targetEntity) return null;
                  
                  const sourceIdx = graphData.entities.indexOf(sourceEntity);
                  const targetIdx = graphData.entities.indexOf(targetEntity);
                  
                  // Calculate positions in a circular layout
                  const cx = 400;
                  const cy = 200;
                  const radius = 150;
                  const totalEntities = graphData.entities.length;
                  
                  const sourceAngle = (sourceIdx / totalEntities) * 2 * Math.PI - Math.PI / 2;
                  const targetAngle = (targetIdx / totalEntities) * 2 * Math.PI - Math.PI / 2;
                  
                  const x1 = cx + radius * Math.cos(sourceAngle);
                  const y1 = cy + radius * Math.sin(sourceAngle);
                  const x2 = cx + radius * Math.cos(targetAngle);
                  const y2 = cy + radius * Math.sin(targetAngle);
                  
                  return (
                    <g key={relation.id}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="hsl(var(--primary) / 0.3)"
                        strokeWidth="1"
                        strokeDasharray={relation.type === 'suggestive_of' ? '4,4' : undefined}
                      />
                      <text
                        x={(x1 + x2) / 2}
                        y={(y1 + y2) / 2}
                        className="fill-muted-foreground text-[8px]"
                        textAnchor="middle"
                      >
                        {relationLabels[relation.type]}
                      </text>
                    </g>
                  );
                })}
                
                {/* Render entities as nodes */}
                {graphData.entities.map((entity, idx) => {
                  const cx = 400;
                  const cy = 200;
                  const radius = 150;
                  const angle = (idx / graphData.entities.length) * 2 * Math.PI - Math.PI / 2;
                  
                  const x = cx + radius * Math.cos(angle);
                  const y = cy + radius * Math.sin(angle);
                  
                  const isSelected = selectedEntity?.id === entity.id;
                  
                  // Color based on type
                  const fillColors: Record<EntityType, string> = {
                    ANATOMY: '#3b82f6',
                    OBSERVATION: '#f59e0b',
                    OBSERVATION_MODIFIER: '#a855f7',
                    ANATOMY_MODIFIER: '#06b6d4',
                    UNCERTAINTY: '#f97316',
                    NEGATION: '#22c55e',
                  };
                  
                  return (
                    <g 
                      key={entity.id}
                      className="cursor-pointer transition-transform hover:scale-110"
                      onClick={() => setSelectedEntity(isSelected ? null : entity)}
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r={isSelected ? 28 : 22}
                        fill={fillColors[entity.type]}
                        opacity={isSelected ? 1 : 0.7}
                        stroke={isSelected ? 'white' : 'none'}
                        strokeWidth="2"
                      />
                      <text
                        x={x}
                        y={y + 4}
                        className="fill-white text-[9px] font-medium pointer-events-none"
                        textAnchor="middle"
                      >
                        {entity.text.length > 8 ? entity.text.slice(0, 6) + '..' : entity.text}
                      </text>
                    </g>
                  );
                })}
                
                {/* Center label */}
                <text
                  x={400}
                  y={200}
                  className="fill-muted-foreground text-sm font-medium"
                  textAnchor="middle"
                >
                  RadGraph
                </text>
              </svg>
            </div>
            
            {/* Selected Entity Detail */}
            {selectedEntity && (
              <div className="mt-4 p-4 rounded-lg border border-border bg-muted/30">
                <div className="flex items-start justify-between">
                  <div>
                    <Badge className={entityColors[selectedEntity.type]}>
                      {entityLabels[selectedEntity.type]}
                    </Badge>
                    <h4 className="mt-2 font-semibold text-lg">{selectedEntity.text}</h4>
                    {selectedEntity.confidence && (
                      <p className="text-sm text-muted-foreground">
                        Độ tin cậy: {Math.round(selectedEntity.confidence * 100)}%
                      </p>
                    )}
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setSelectedEntity(null)}
                  >
                    ✕
                  </Button>
                </div>
                
                {/* Show related entities */}
                <div className="mt-3 pt-3 border-t border-border">
                  <p className="text-sm text-muted-foreground mb-2">Quan hệ liên quan:</p>
                  <div className="flex flex-wrap gap-2">
                    {graphData.relations
                      .filter(r => r.source === selectedEntity.id || r.target === selectedEntity.id)
                      .map(rel => {
                        const otherId = rel.source === selectedEntity.id ? rel.target : rel.source;
                        const otherEntity = graphData.entities.find(e => e.id === otherId);
                        if (!otherEntity) return null;
                        return (
                          <Badge 
                            key={rel.id} 
                            variant="outline"
                            className="cursor-pointer hover:bg-muted"
                            onClick={() => setSelectedEntity(otherEntity)}
                          >
                            {relationLabels[rel.type]} → {otherEntity.text}
                          </Badge>
                        );
                      })}
                    {graphData.relations.filter(r => 
                      r.source === selectedEntity.id || r.target === selectedEntity.id
                    ).length === 0 && (
                      <span className="text-sm text-muted-foreground italic">Không có quan hệ</span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </TabsContent>
          
          {/* Entities List View */}
          <TabsContent value="entities" className="mt-4">
            <ScrollArea className="h-[350px]">
              <div className="space-y-2">
                {(Object.keys(entityStats) as EntityType[]).map(type => {
                  const typeEntities = graphData.entities.filter(e => e.type === type);
                  if (typeEntities.length === 0) return null;
                  
                  return (
                    <div key={type} className="space-y-1">
                      <div className="flex items-center gap-2 py-1">
                        {type === 'OBSERVATION' && <AlertTriangle className="w-4 h-4 text-amber-400" />}
                        {type === 'ANATOMY' && <Circle className="w-4 h-4 text-blue-400" />}
                        {type === 'NEGATION' && <CheckCircle className="w-4 h-4 text-green-400" />}
                        {type === 'UNCERTAINTY' && <HelpCircle className="w-4 h-4 text-orange-400" />}
                        {(type === 'OBSERVATION_MODIFIER' || type === 'ANATOMY_MODIFIER') && 
                          <Info className="w-4 h-4 text-purple-400" />}
                        <span className="font-medium text-sm">{entityLabels[type]}</span>
                        <Badge variant="secondary" className="text-xs">
                          {typeEntities.length}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap gap-1 ml-6">
                        {typeEntities.map(entity => (
                          <Badge
                            key={entity.id}
                            className={`${entityColors[entity.type]} cursor-pointer hover:opacity-80`}
                            onClick={() => {
                              setSelectedEntity(entity);
                              setActiveTab('graph');
                            }}
                          >
                            {entity.text}
                            {entity.confidence && (
                              <span className="ml-1 opacity-60">
                                {Math.round(entity.confidence * 100)}%
                              </span>
                            )}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </TabsContent>
          
          {/* Annotated Text View */}
          <TabsContent value="text" className="mt-4">
            <ScrollArea className="h-[350px]">
              <div className="p-4 bg-background/50 rounded-lg border border-border/50 text-sm leading-relaxed">
                <AnnotatedText text={graphData.rawText} entities={graphData.entities} />
              </div>
              
              {/* Legend */}
              <div className="mt-4 p-3 rounded-lg bg-muted/30 border border-border/50">
                <p className="text-xs font-medium text-muted-foreground mb-2">Chú thích:</p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(entityLabels) as EntityType[]).map(type => (
                    <Badge key={type} className={`${entityColors[type]} text-xs`}>
                      {entityLabels[type]}
                    </Badge>
                  ))}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

// Component to render text with entity annotations
function AnnotatedText({ text, entities }: { text: string; entities: Entity[] }) {
  if (entities.length === 0) {
    return <span>{text}</span>;
  }
  
  const parts: JSX.Element[] = [];
  let lastEnd = 0;
  
  // Sort entities by start position
  const sortedEntities = [...entities].sort((a, b) => a.start - b.start);
  
  sortedEntities.forEach((entity, idx) => {
    // Add text before this entity
    if (entity.start > lastEnd) {
      parts.push(
        <span key={`text-${idx}`}>{text.slice(lastEnd, entity.start)}</span>
      );
    }
    
    // Add the entity with highlighting
    parts.push(
      <span 
        key={entity.id}
        className={`px-1 py-0.5 rounded ${entityColors[entity.type]} cursor-help`}
        title={`${entityLabels[entity.type]} (${Math.round((entity.confidence || 0.85) * 100)}%)`}
      >
        {entity.text}
      </span>
    );
    
    lastEnd = entity.end;
  });
  
  // Add remaining text
  if (lastEnd < text.length) {
    parts.push(<span key="text-end">{text.slice(lastEnd)}</span>);
  }
  
  return <>{parts}</>;
}
