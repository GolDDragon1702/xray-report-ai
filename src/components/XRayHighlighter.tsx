import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle, Info, Layers, RotateCcw, Target, ZoomIn, ZoomOut } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { extractHighlightRegions, type HighlightRegion } from "@/lib/highlight-regions";
import { SEVERITY_STYLES } from "@/lib/severity";
import type { XRayReport } from "@/types/xray";

interface XRayHighlighterProps {
  imageUrl: string;
  report: XRayReport;
}

export function XRayHighlighter({ imageUrl, report }: XRayHighlighterProps) {
  const [showHighlights, setShowHighlights] = useState(true);
  const [selectedRegion, setSelectedRegion] = useState<HighlightRegion | null>(null);
  const [zoom, setZoom] = useState(1);
  const [opacity, setOpacity] = useState(50);
  const [imageLoaded, setImageLoaded] = useState(false);

  const highlightRegions = useMemo(() => extractHighlightRegions(report), [report]);
  const abnormalRegions = highlightRegions.filter(r => r.severity !== 'normal');

  const handleReset = () => {
    setZoom(1);
    setOpacity(50);
    setSelectedRegion(null);
  };

  return (
    <Card className="bg-card/50 border-border/50">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Target className="w-5 h-5 text-primary" />
              Highlight Vùng Bất Thường
            </CardTitle>
            <CardDescription>
              Vùng giải phẫu được nhắc trong báo cáo. Vị trí mang tính minh họa, không đo trên ảnh.
            </CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Hiển thị</span>
              <Switch 
                checked={showHighlights} 
                onCheckedChange={setShowHighlights}
              />
            </div>
            <Button variant="outline" size="icon" onClick={handleReset}>
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Controls */}
        <div className="flex flex-wrap items-center gap-4 p-3 rounded-lg bg-muted/30 border border-border/50">
          <div className="flex items-center gap-2">
            <ZoomOut className="w-4 h-4 text-muted-foreground" />
            <Slider
              value={[zoom]}
              onValueChange={([v]) => setZoom(v)}
              min={0.5}
              max={2}
              step={0.1}
              className="w-24"
            />
            <ZoomIn className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground min-w-[3rem]">
              {Math.round(zoom * 100)}%
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-muted-foreground" />
            <Slider
              value={[opacity]}
              onValueChange={([v]) => setOpacity(v)}
              min={10}
              max={80}
              step={5}
              className="w-24"
            />
            <span className="text-sm text-muted-foreground min-w-[3rem]">
              {opacity}%
            </span>
          </div>
          
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {Object.entries(SEVERITY_STYLES).map(([key, { color, label }]) => (
              <div key={key} className="flex items-center gap-1">
                <div 
                  className="w-3 h-3 rounded-sm border"
                  style={{ backgroundColor: color, borderColor: color }}
                />
                <span className="text-xs text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
        </div>
        
        {/* Image with Highlights */}
        <div 
          className="relative overflow-auto rounded-lg border border-border bg-foreground/5"
          style={{ maxHeight: '500px' }}
        >
          <div 
            className="relative inline-block"
            style={{ 
              transform: `scale(${zoom})`, 
              transformOrigin: 'top left',
              transition: 'transform 0.2s ease'
            }}
          >
            <img 
              src={imageUrl} 
              alt="X-Ray" 
              className="max-w-full h-auto"
              onLoad={() => setImageLoaded(true)}
              style={{ minHeight: '300px', objectFit: 'contain' }}
            />
            
            {/* Highlight Overlays */}
            {showHighlights && imageLoaded && highlightRegions.map((region) => {
              const colorConfig = SEVERITY_STYLES[region.severity];
              const isSelected = selectedRegion?.id === region.id;
              const isNormal = region.severity === 'normal';
              
              return (
                <div
                  key={region.id}
                  className={`absolute cursor-pointer transition-all duration-200 ${
                    isSelected ? 'ring-2 ring-white z-10' : ''
                  }`}
                  style={{
                    left: `${region.x}%`,
                    top: `${region.y}%`,
                    width: `${region.width}%`,
                    height: `${region.height}%`,
                    backgroundColor: colorConfig.overlayColor,
                    border: `2px ${isNormal ? 'dashed' : 'solid'} ${colorConfig.color}`,
                    opacity: opacity / 100,
                    borderRadius: '8px',
                  }}
                  onClick={() => setSelectedRegion(isSelected ? null : region)}
                >
                  {/* Region Label */}
                  <div 
                    className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded text-xs font-medium"
                    style={{ 
                      backgroundColor: colorConfig.color, 
                      color: 'white',
                      opacity: 1 / (opacity / 100), // Counter the parent opacity
                    }}
                  >
                    {region.description}
                  </div>
                  
                  {/* Severity Icon */}
                  <div 
                    className="absolute top-1 right-1"
                    style={{ opacity: 1 / (opacity / 100) }}
                  >
                    {region.severity === 'severe' && <AlertTriangle className="w-4 h-4" style={{ color: colorConfig.color }} />}
                    {region.severity === 'moderate' && <Info className="w-4 h-4" style={{ color: colorConfig.color }} />}
                    {region.severity === 'normal' && <CheckCircle className="w-4 h-4" style={{ color: colorConfig.color }} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        
        {/* Region Details Panel */}
        {selectedRegion && (
          <div className="p-4 rounded-lg border border-border bg-muted/30 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Badge 
                    className="text-white"
                    style={{ backgroundColor: SEVERITY_STYLES[selectedRegion.severity].color }}
                  >
                    {SEVERITY_STYLES[selectedRegion.severity].label}
                  </Badge>
                  <span className="font-medium">{selectedRegion.description}</span>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  {selectedRegion.finding}
                </p>
              </div>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setSelectedRegion(null)}
              >
                Đóng
              </Button>
            </div>
          </div>
        )}
        
        {/* Abnormal Regions Summary */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-warning" />
            Các vùng bất thường ({abnormalRegions.length})
          </h4>
          <ScrollArea className="h-32">
            <div className="space-y-2 pr-4">
              {abnormalRegions.length === 0 ? (
                <p className="text-sm text-muted-foreground flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-success" />
                  Không phát hiện vùng bất thường đáng kể
                </p>
              ) : (
                abnormalRegions.map((region) => (
                  <div
                    key={region.id}
                    className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                      selectedRegion?.id === region.id 
                        ? 'bg-primary/10 border-primary' 
                        : 'bg-muted/30 border-border/50 hover:bg-muted/50'
                    }`}
                    onClick={() => setSelectedRegion(region)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: SEVERITY_STYLES[region.severity].color }}
                        />
                        <span className="text-sm font-medium">{region.description}</span>
                      </div>
                      <Badge 
                        variant="outline"
                        className="text-xs"
                        style={{ 
                          borderColor: SEVERITY_STYLES[region.severity].color,
                          color: SEVERITY_STYLES[region.severity].color
                        }}
                      >
                        {SEVERITY_STYLES[region.severity].label}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                      {region.finding}
                    </p>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>
      </CardContent>
    </Card>
  );
}
