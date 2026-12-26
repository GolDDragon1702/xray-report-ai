import { useMemo, useState } from "react";
import { ArrowRight, Circle, Link2, Network, Tag, ZoomIn, ZoomOut } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { type Entity, extractRadGraph } from "@/lib/radgraph";
import type { Assertion } from "@/lib/radiology-text";
import type { XRayReport } from "@/types/xray";
import { AnnotatedText } from "@/components/radgraph/AnnotatedText";
import {
  attributeConfig,
  ENTITY_TYPES,
  entityTypeConfig,
  RELATION_TYPES,
  relationConfig,
} from "@/components/radgraph/config";
import { EntityDetailPanel } from "@/components/radgraph/EntityDetailPanel";
import { GraphSVG } from "@/components/radgraph/GraphSVG";

export function RadGraphViewer({ report }: { report: XRayReport }) {
  const [selectedEntity, setSelectedEntity] = useState<Entity | null>(null);
  const [zoom, setZoom] = useState(1);
  const [activeTab, setActiveTab] = useState<'graph' | 'entities' | 'relations' | 'text'>('graph');

  const graphData = useMemo(
    () => extractRadGraph([...report.findings, report.conclusion, report.recommendation].join("\n")),
    [report],
  );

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
          {ENTITY_TYPES.map(type => {
            const cfg = entityTypeConfig[type];
            return (
              <div key={type} className={`p-3 rounded-lg border text-center ${cfg.bgClass}`}>
                <div className="text-xl font-bold">{graphData.entities.filter(e => e.type === type).length}</div>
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
                {ENTITY_TYPES.map(type => {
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
                  {RELATION_TYPES.map(type => {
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
                  {ENTITY_TYPES.map(type => (
                    <Badge key={type} className={`${entityTypeConfig[type].bgClass} text-xs`}>
                      {entityTypeConfig[type].labelShort}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs font-medium text-muted-foreground mb-2 mt-3">Attribute:</p>
                <div className="flex flex-wrap gap-3">
                  {(Object.keys(attributeConfig) as Assertion[]).map(attr => {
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
