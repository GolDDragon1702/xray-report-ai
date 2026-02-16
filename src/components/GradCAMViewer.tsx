import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Flame,
  Eye,
  EyeOff,
  RotateCcw,
  Layers,
  Info,
  AlertTriangle,
  CheckCircle,
  Sparkles,
} from "lucide-react";

// Simulated GradCAM heatmap regions based on analysis findings
interface HeatmapRegion {
  id: string;
  label: string;
  cx: number; // center x (%)
  cy: number; // center y (%)
  rx: number; // radius x (%)
  ry: number; // radius y (%)
  intensity: number; // 0-1
  finding: string;
  severity: string;
}

interface GradCAMViewerProps {
  imageUrl: string;
  analysisResult: {
    findings: string | string[];
    conclusion: string;
    recommendation: string;
    severity?: string;
    anatomical_region?: string;
  } | null;
}

// Map keywords to approximate chest x-ray positions
const regionPositions: Record<string, { cx: number; cy: number; rx: number; ry: number }> = {
  'phổi phải': { cx: 30, cy: 45, rx: 18, ry: 22 },
  'phổi trái': { cx: 70, cy: 45, rx: 18, ry: 22 },
  'phổi': { cx: 50, cy: 45, rx: 35, ry: 25 },
  'lung': { cx: 50, cy: 45, rx: 35, ry: 25 },
  'tim': { cx: 48, cy: 50, rx: 14, ry: 16 },
  'bóng tim': { cx: 48, cy: 50, rx: 14, ry: 16 },
  'heart': { cx: 48, cy: 50, rx: 14, ry: 16 },
  'cardiac': { cx: 48, cy: 50, rx: 14, ry: 16 },
  'trung thất': { cx: 50, cy: 40, rx: 10, ry: 25 },
  'hoành': { cx: 50, cy: 72, rx: 30, ry: 8 },
  'vòm hoành': { cx: 50, cy: 72, rx: 30, ry: 8 },
  'góc sườn hoành': { cx: 50, cy: 70, rx: 35, ry: 8 },
  'rốn phổi': { cx: 50, cy: 40, rx: 12, ry: 10 },
  'đỉnh phổi': { cx: 50, cy: 22, rx: 28, ry: 8 },
  'đáy phổi': { cx: 50, cy: 62, rx: 30, ry: 8 },
  'thùy trên': { cx: 50, cy: 30, rx: 30, ry: 10 },
  'thùy dưới': { cx: 50, cy: 60, rx: 30, ry: 10 },
  'thùy giữa': { cx: 35, cy: 48, rx: 12, ry: 10 },
  'động mạch chủ': { cx: 50, cy: 28, rx: 8, ry: 18 },
  'cung động mạch': { cx: 48, cy: 22, rx: 10, ry: 6 },
  'khí quản': { cx: 50, cy: 15, rx: 5, ry: 10 },
  'màng phổi': { cx: 50, cy: 45, rx: 38, ry: 28 },
  'xương sườn': { cx: 50, cy: 42, rx: 40, ry: 25 },
  'cột sống': { cx: 50, cy: 45, rx: 5, ry: 30 },
  'nhu mô': { cx: 50, cy: 45, rx: 30, ry: 22 },
};

function getIntensityFromSeverity(severity: string): number {
  switch (severity) {
    case 'severe': return 0.95;
    case 'moderate': return 0.75;
    case 'mild': return 0.5;
    case 'normal': return 0.15;
    default: return 0.6;
  }
}

function getSeverityFromContext(context: string, globalSeverity?: string): string {
  if (context.includes('không') || context.includes('bình thường') || context.includes('normal') || context.includes('trong giới hạn')) {
    return 'normal';
  }
  if (context.includes('nặng') || context.includes('severe') || context.includes('nghiêm trọng')) {
    return 'severe';
  }
  if (context.includes('trung bình') || context.includes('moderate') || context.includes('đáng kể')) {
    return 'moderate';
  }
  if (context.includes('nhẹ') || context.includes('mild') || context.includes('ít')) {
    return 'mild';
  }
  if (context.includes('thâm nhiễm') || context.includes('đông đặc') || context.includes('tràn') ||
      context.includes('u ') || context.includes('nốt') || context.includes('mờ') ||
      context.includes('bất thường') || context.includes('tổn thương') || context.includes('phì đại')) {
    return globalSeverity || 'moderate';
  }
  return 'normal';
}

// Colormap: low intensity -> blue/green, high -> yellow -> red
function intensityToColor(intensity: number): string {
  if (intensity < 0.25) return `rgba(0, 0, 255, ${intensity * 1.5})`;
  if (intensity < 0.5) return `rgba(0, ${Math.round(255 * (intensity - 0.25) * 4)}, 255, ${intensity})`;
  if (intensity < 0.75) return `rgba(${Math.round(255 * (intensity - 0.5) * 4)}, 255, 0, ${intensity * 0.9})`;
  return `rgba(255, ${Math.round(255 * (1 - intensity) * 4)}, 0, ${intensity * 0.85})`;
}

export function GradCAMViewer({ imageUrl, analysisResult }: GradCAMViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [opacity, setOpacity] = useState(55);
  const [selectedRegion, setSelectedRegion] = useState<HeatmapRegion | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<'heatmap' | 'regions'>('heatmap');

  // Extract heatmap regions from analysis
  const heatmapRegions = useMemo((): HeatmapRegion[] => {
    if (!analysisResult) return [];

    const findingsText = Array.isArray(analysisResult.findings)
      ? analysisResult.findings.join('. ')
      : analysisResult.findings;
    const fullText = `${findingsText}. ${analysisResult.conclusion}`.toLowerCase();

    const regions: HeatmapRegion[] = [];
    const usedLabels = new Set<string>();
    let rid = 0;

    Object.entries(regionPositions).forEach(([keyword, pos]) => {
      const idx = fullText.indexOf(keyword.toLowerCase());
      if (idx === -1 || usedLabels.has(keyword)) return;
      usedLabels.add(keyword);

      const ctxStart = Math.max(0, idx - 60);
      const ctxEnd = Math.min(fullText.length, idx + keyword.length + 60);
      const context = fullText.slice(ctxStart, ctxEnd);

      const severity = getSeverityFromContext(context, analysisResult.severity);
      const intensity = getIntensityFromSeverity(severity);

      // Find relevant finding text
      let findingText = '';
      if (Array.isArray(analysisResult.findings)) {
        findingText = analysisResult.findings.find(f => f.toLowerCase().includes(keyword.toLowerCase())) || '';
      }

      regions.push({
        id: `gcam-${rid++}`,
        label: keyword.charAt(0).toUpperCase() + keyword.slice(1),
        cx: pos.cx,
        cy: pos.cy,
        rx: pos.rx,
        ry: pos.ry,
        intensity,
        finding: findingText || `Vùng liên quan đến ${keyword}`,
        severity,
      });
    });

    return regions.sort((a, b) => b.intensity - a.intensity);
  }, [analysisResult]);

  // Draw heatmap on canvas
  const drawHeatmap = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !imageLoaded) return;

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);

    if (!showHeatmap) return;

    // Draw gaussian-like blobs for each region
    heatmapRegions.forEach(region => {
      if (region.severity === 'normal') return; // Skip normal regions

      const cx = (region.cx / 100) * w;
      const cy = (region.cy / 100) * h;
      const rx = (region.rx / 100) * w;
      const ry = (region.ry / 100) * h;

      // Create radial gradient
      const maxR = Math.max(rx, ry);
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
      
      const color = intensityToColor(region.intensity);
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.4, color.replace(/[\d.]+\)$/, `${region.intensity * 0.6})`));
      gradient.addColorStop(0.7, color.replace(/[\d.]+\)$/, `${region.intensity * 0.25})`));
      gradient.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = gradient;
      ctx.fillRect(cx - maxR, cy - maxR, maxR * 2, maxR * 2);
      ctx.restore();
    });
  }, [heatmapRegions, showHeatmap, imageLoaded]);

  useEffect(() => {
    drawHeatmap();
  }, [drawHeatmap, opacity]);

  const abnormalRegions = heatmapRegions.filter(r => r.severity !== 'normal');

  if (!analysisResult) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardContent className="flex items-center justify-center h-48 text-muted-foreground">
          <div className="text-center">
            <Flame className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Chưa có kết quả phân tích để tạo GradCAM</p>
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
              <Flame className="w-5 h-5 text-destructive" />
              GradCAM - Giải thích AI (XAI)
            </CardTitle>
            <CardDescription>
              Bản đồ nhiệt thể hiện vùng ảnh hưởng đến kết quả chẩn đoán của AI
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="gap-1 text-xs">
              <Sparkles className="w-3 h-3" />
              Mô phỏng
            </Badge>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Heatmap</span>
              <Switch checked={showHeatmap} onCheckedChange={setShowHeatmap} />
            </div>
            <Button variant="outline" size="icon" onClick={() => { setOpacity(55); setSelectedRegion(null); }}>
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
              max={90}
              step={5}
              className="w-28"
            />
            <span className="text-sm text-muted-foreground min-w-[3rem]">{opacity}%</span>
          </div>

          {/* Color scale legend */}
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-xs text-muted-foreground">Thấp</span>
            <div className="flex h-3 rounded-full overflow-hidden w-32 border border-border">
              <div className="flex-1" style={{ background: 'linear-gradient(to right, rgba(0,0,255,0.5), rgba(0,255,255,0.6), rgba(0,255,0,0.6), rgba(255,255,0,0.7), rgba(255,128,0,0.8), rgba(255,0,0,0.9))' }} />
            </div>
            <span className="text-xs text-muted-foreground">Cao</span>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={v => setActiveTab(v as typeof activeTab)}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="heatmap">Bản đồ nhiệt</TabsTrigger>
            <TabsTrigger value="regions">Vùng chú ý ({abnormalRegions.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="heatmap" className="mt-4">
            {/* Image + Canvas overlay */}
            <div className="relative overflow-hidden rounded-lg border border-border bg-foreground/5" style={{ maxHeight: '500px' }}>
              <div className="relative inline-block w-full">
                <img
                  ref={imgRef}
                  src={imageUrl}
                  alt="X-Ray"
                  className="w-full h-auto"
                  style={{ minHeight: '300px', objectFit: 'contain' }}
                  onLoad={() => setImageLoaded(true)}
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  style={{ opacity: opacity / 100, mixBlendMode: 'screen' }}
                />

                {/* Clickable region hotspots */}
                {showHeatmap && abnormalRegions.map(region => (
                  <div
                    key={region.id}
                    className={`absolute cursor-pointer rounded-full border-2 transition-all ${
                      selectedRegion?.id === region.id ? 'border-white ring-2 ring-white/50' : 'border-transparent hover:border-white/40'
                    }`}
                    style={{
                      left: `${region.cx - region.rx}%`,
                      top: `${region.cy - region.ry}%`,
                      width: `${region.rx * 2}%`,
                      height: `${region.ry * 2}%`,
                    }}
                    onClick={() => setSelectedRegion(selectedRegion?.id === region.id ? null : region)}
                  >
                    {selectedRegion?.id === region.id && (
                      <div
                        className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 rounded text-xs font-medium bg-foreground text-background shadow-lg"
                      >
                        {region.label} ({Math.round(region.intensity * 100)}%)
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="regions" className="mt-4">
            <ScrollArea className="h-64">
              <div className="space-y-3 pr-4">
                {abnormalRegions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircle className="w-8 h-8 mx-auto mb-2 text-success" />
                    <p>Không phát hiện vùng bất thường đáng chú ý</p>
                  </div>
                ) : (
                  abnormalRegions.map(region => (
                    <div
                      key={region.id}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${
                        selectedRegion?.id === region.id
                          ? 'border-primary bg-primary/5'
                          : 'border-border/50 hover:border-border bg-muted/20'
                      }`}
                      onClick={() => setSelectedRegion(selectedRegion?.id === region.id ? null : region)}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-sm">{region.label}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            {Math.round(region.intensity * 100)}%
                          </Badge>
                          <SeverityBadge severity={region.severity} />
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{region.finding}</p>
                      {/* Intensity bar */}
                      <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${region.intensity * 100}%`,
                            background: `linear-gradient(to right, rgba(0,128,255,0.8), ${
                              region.intensity > 0.7 ? 'rgba(255,60,0,0.9)' : 'rgba(255,200,0,0.8)'
                            })`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>

        {/* Selected Region Detail */}
        {selectedRegion && (
          <div className="p-4 rounded-lg border border-border bg-muted/30 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <SeverityBadge severity={selectedRegion.severity} />
                  <span className="font-medium">{selectedRegion.label}</span>
                  <Badge variant="outline" className="text-xs">
                    Attention: {Math.round(selectedRegion.intensity * 100)}%
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mb-2">{selectedRegion.finding}</p>
                <p className="text-xs text-muted-foreground">
                  Vùng này có mức độ chú ý (attention) {selectedRegion.intensity > 0.7 ? 'cao' : selectedRegion.intensity > 0.4 ? 'trung bình' : 'thấp'}, 
                  cho thấy AI tập trung vào khu vực này khi đưa ra chẩn đoán.
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedRegion(null)}>
                Đóng
              </Button>
            </div>
          </div>
        )}

        {/* Disclaimer */}
        <div className="flex items-start gap-2 p-3 rounded-lg bg-warning/5 border border-warning/20">
          <Info className="w-4 h-4 text-warning mt-0.5 flex-shrink-0" />
          <p className="text-xs text-muted-foreground">
            <strong className="text-warning">Mô phỏng GradCAM:</strong> Đây là heatmap mô phỏng dựa trên phân tích ngữ nghĩa từ báo cáo AI. 
            Để có GradCAM thực, cần deploy model CNN (VGG/ResNet/DenseNet) với hook vào feature map layer cuối.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const config: Record<string, { icon: typeof AlertTriangle; className: string; label: string }> = {
    severe: { icon: AlertTriangle, className: 'bg-destructive/10 text-destructive border-destructive/20', label: 'Nghiêm trọng' },
    moderate: { icon: AlertTriangle, className: 'bg-orange-500/10 text-orange-500 border-orange-500/20', label: 'Trung bình' },
    mild: { icon: Info, className: 'bg-warning/10 text-warning border-warning/20', label: 'Nhẹ' },
    normal: { icon: CheckCircle, className: 'bg-success/10 text-success border-success/20', label: 'Bình thường' },
  };
  const c = config[severity] || config.mild;
  const Icon = c.icon;
  return (
    <Badge variant="outline" className={`text-xs gap-1 ${c.className}`}>
      <Icon className="w-3 h-3" />
      {c.label}
    </Badge>
  );
}
