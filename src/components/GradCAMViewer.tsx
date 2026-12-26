import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Eye, EyeOff, Flame, Heart, Layers, Loader2, RotateCcw, Stethoscope, Wind, ZoomIn } from "lucide-react";
import type { GradCAMResult, HeatmapType } from "@/types/xray";

interface GradCAMViewerProps {
  imageUrl: string;
  gradcamResult: GradCAMResult | null;
  isLoading?: boolean;
  onRequestAnalysis?: () => void;
}

const heatmapConfig: Record<HeatmapType, { label: string; icon: typeof Heart; description: string }> = {
  heartLungs: {
    label: 'Tim & Phổi',
    icon: Heart,
    description: 'Phân đoạn tim và phổi',
  },
  pneumonia: {
    label: 'Viêm phổi',
    icon: Wind,
    description: 'Phân loại và phân đoạn vùng viêm phổi',
  },
  pneumothorax: {
    label: 'Tràn khí màng phổi',
    icon: Stethoscope,
    description: 'Phân loại và phân đoạn vùng tràn khí màng phổi',
  },
};

export function GradCAMViewer({ imageUrl, gradcamResult, isLoading, onRequestAnalysis }: GradCAMViewerProps) {
  const [activeHeatmap, setActiveHeatmap] = useState<HeatmapType>('pneumonia');
  const [opacity, setOpacity] = useState(70);
  const [showOverlay, setShowOverlay] = useState(true);
  const [zoom, setZoom] = useState(100);

  // No result yet
  if (!gradcamResult && !isLoading) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Flame className="w-5 h-5 text-destructive" />
            GradCAM - Bản đồ nhiệt thực tế (XAI)
          </CardTitle>
          <CardDescription>
            Heatmap phân đoạn pixel-level 
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <Flame className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground mb-4">Phân tích</p>
          {onRequestAnalysis && (
            <Button onClick={onRequestAnalysis} variant="outline">
              <Flame className="w-4 h-4 mr-2" />
              Phân tích GradCAM
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Flame className="w-5 h-5 text-destructive" />
            GradCAM - Bản đồ nhiệt thực tế (XAI)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
          <p className="text-foreground font-medium mb-1">Đang phân tích ...</p>
          <p className="text-sm text-muted-foreground">
            Model đang xử lý ảnh X-Ray để tạo heatmap 
          </p>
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
              <Flame className="w-5 h-5 text-destructive" />
              GradCAM - Bản đồ nhiệt thực tế (XAI)
            </CardTitle>
            <CardDescription>
              Heatmap phân đoạn pixel-level 
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="gap-1 text-xs bg-success/10 text-success border-success/20">
              <Eye className="w-3 h-3" />
              Real Model
            </Badge>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setShowOverlay(!showOverlay)}
              title={showOverlay ? 'Ẩn overlay' : 'Hiện overlay'}
            >
              {showOverlay ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </Button>
            <Button variant="outline" size="icon" onClick={() => { setOpacity(70); setActiveHeatmap('pneumonia'); setZoom(100); }}>
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Controls */}
        <div className="flex flex-wrap items-center gap-4 p-3 rounded-lg bg-muted/30 border border-border/50">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Độ đậm</span>
            <Slider
              value={[opacity]}
              onValueChange={([v]) => setOpacity(v)}
              min={10}
              max={100}
              step={5}
              className="w-28"
            />
            <span className="text-sm text-muted-foreground min-w-[3rem]">{opacity}%</span>
          </div>
          <div className="flex items-center gap-2">
            <ZoomIn className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Zoom</span>
            <Slider
              value={[zoom]}
              onValueChange={([v]) => setZoom(v)}
              min={50}
              max={300}
              step={10}
              className="w-28"
            />
            <span className="text-sm text-muted-foreground min-w-[3rem]">{zoom}%</span>
          </div>
        </div>

        {/* Heatmap type selector */}
        <Tabs value={activeHeatmap} onValueChange={v => setActiveHeatmap(v as HeatmapType)}>
          <TabsList className="grid w-full grid-cols-3">
            {(Object.entries(heatmapConfig) as [HeatmapType, typeof heatmapConfig[HeatmapType]][]).map(([key, cfg]) => {
              const TabIcon = cfg.icon;
              return (
                <TabsTrigger key={key} value={key} className="gap-1 text-xs">
                  <TabIcon className="w-3.5 h-3.5" />
                  {cfg.label}
                </TabsTrigger>
              );
            })}
          </TabsList>

          {(Object.keys(heatmapConfig) as HeatmapType[]).map(key => (
            <TabsContent key={key} value={key} className="mt-4">
              <p className="text-xs text-muted-foreground mb-3">
                {heatmapConfig[key].description}
              </p>

              {/* Image display area */}
              <div className="relative overflow-auto rounded-lg border border-border bg-foreground/5 flex items-center justify-center" style={{ maxHeight: '600px' }}>
                <div className="relative transition-transform duration-200 ease-out" style={{ minHeight: '300px', width: `${zoom}%`, transformOrigin: 'center center' }}>
                  {/* Original image */}
                  <img
                    src={imageUrl}
                    alt="X-Ray Original"
                    className="block w-full h-auto"
                    style={{
                      objectFit: 'contain',
                      opacity: showOverlay && gradcamResult?.heatmaps[key] ? 1 - (opacity / 200) : 1,
                    }}
                  />

                  {/* Heatmap overlay - same size as original */}
                  {showOverlay && gradcamResult?.heatmaps[key] && (
                    <img
                      src={gradcamResult.heatmaps[key]!}
                      alt={`Heatmap ${heatmapConfig[key].label}`}
                      className="absolute top-0 left-0 w-full h-full pointer-events-none"
                      style={{ opacity: opacity / 100, mixBlendMode: 'screen', objectFit: 'contain' }}
                    />
                  )}

                  {/* No heatmap available */}
                  {!gradcamResult?.heatmaps[key] && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                      <p className="text-muted-foreground text-sm">Không có heatmap cho loại này</p>
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
