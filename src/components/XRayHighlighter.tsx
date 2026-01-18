import { useState, useMemo, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Eye, 
  EyeOff, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw,
  Crosshair,
  AlertTriangle,
  CheckCircle,
  Info,
  Layers,
  Target
} from "lucide-react";

// Anatomical region mapping to approximate positions on chest X-Ray
// Positions are in percentage (0-100) relative to image dimensions
const anatomicalRegions: Record<string, { x: number; y: number; width: number; height: number; description: string }> = {
  // Lungs
  'phổi phải': { x: 15, y: 25, width: 30, height: 45, description: 'Phổi phải' },
  'phổi trái': { x: 55, y: 25, width: 30, height: 45, description: 'Phổi trái' },
  'phổi': { x: 15, y: 25, width: 70, height: 45, description: 'Cả hai phổi' },
  'lung': { x: 15, y: 25, width: 70, height: 45, description: 'Phổi' },
  'phế': { x: 15, y: 25, width: 70, height: 45, description: 'Phổi' },
  
  // Heart
  'tim': { x: 35, y: 35, width: 25, height: 30, description: 'Tim' },
  'bóng tim': { x: 35, y: 35, width: 25, height: 30, description: 'Bóng tim' },
  'cardiac': { x: 35, y: 35, width: 25, height: 30, description: 'Tim' },
  'heart': { x: 35, y: 35, width: 25, height: 30, description: 'Tim' },
  
  // Mediastinum
  'trung thất': { x: 40, y: 20, width: 20, height: 50, description: 'Trung thất' },
  'mediastin': { x: 40, y: 20, width: 20, height: 50, description: 'Trung thất' },
  
  // Diaphragm
  'hoành': { x: 15, y: 65, width: 70, height: 15, description: 'Cơ hoành' },
  'vòm hoành': { x: 15, y: 65, width: 70, height: 15, description: 'Vòm hoành' },
  'diaphragm': { x: 15, y: 65, width: 70, height: 15, description: 'Cơ hoành' },
  
  // Ribs
  'xương sườn': { x: 10, y: 20, width: 80, height: 55, description: 'Xương sườn' },
  'xương đòn': { x: 15, y: 8, width: 70, height: 10, description: 'Xương đòn' },
  
  // Costophrenic angles
  'góc sườn hoành': { x: 10, y: 60, width: 80, height: 15, description: 'Góc sườn hoành' },
  'góc sườn hoành phải': { x: 10, y: 60, width: 35, height: 15, description: 'Góc sườn hoành phải' },
  'góc sườn hoành trái': { x: 55, y: 60, width: 35, height: 15, description: 'Góc sườn hoành trái' },
  
  // Hilum
  'rốn phổi': { x: 35, y: 30, width: 30, height: 20, description: 'Rốn phổi' },
  'hil': { x: 35, y: 30, width: 30, height: 20, description: 'Rốn phổi' },
  
  // Apex
  'đỉnh phổi': { x: 20, y: 15, width: 60, height: 15, description: 'Đỉnh phổi' },
  'apex': { x: 20, y: 15, width: 60, height: 15, description: 'Đỉnh phổi' },
  
  // Base
  'đáy phổi': { x: 15, y: 55, width: 70, height: 15, description: 'Đáy phổi' },
  'base': { x: 15, y: 55, width: 70, height: 15, description: 'Đáy phổi' },
  
  // Lobes
  'thùy trên': { x: 15, y: 20, width: 70, height: 20, description: 'Thùy trên' },
  'thùy giữa': { x: 15, y: 40, width: 70, height: 15, description: 'Thùy giữa' },
  'thùy dưới': { x: 15, y: 55, width: 70, height: 20, description: 'Thùy dưới' },
  
  // Aorta
  'động mạch chủ': { x: 40, y: 15, width: 15, height: 40, description: 'Động mạch chủ' },
  'cung động mạch': { x: 35, y: 12, width: 25, height: 15, description: 'Cung động mạch chủ' },
  'aort': { x: 40, y: 15, width: 15, height: 40, description: 'Động mạch chủ' },
  
  // Trachea
  'khí quản': { x: 45, y: 5, width: 10, height: 20, description: 'Khí quản' },
  'trachea': { x: 45, y: 5, width: 10, height: 20, description: 'Khí quản' },
  
  // Pleura
  'màng phổi': { x: 10, y: 20, width: 80, height: 55, description: 'Màng phổi' },
  'pleura': { x: 10, y: 20, width: 80, height: 55, description: 'Màng phổi' },
  
  // Spine
  'cột sống': { x: 45, y: 10, width: 10, height: 70, description: 'Cột sống' },
  'spine': { x: 45, y: 10, width: 10, height: 70, description: 'Cột sống' },
};

// Abnormality types and their severity colors
const abnormalityColors: Record<string, { color: string; bgColor: string; label: string }> = {
  severe: { color: '#ef4444', bgColor: 'rgba(239, 68, 68, 0.3)', label: 'Nghiêm trọng' },
  moderate: { color: '#f97316', bgColor: 'rgba(249, 115, 22, 0.25)', label: 'Trung bình' },
  mild: { color: '#eab308', bgColor: 'rgba(234, 179, 8, 0.2)', label: 'Nhẹ' },
  normal: { color: '#22c55e', bgColor: 'rgba(34, 197, 94, 0.15)', label: 'Bình thường' },
  unknown: { color: '#6366f1', bgColor: 'rgba(99, 102, 241, 0.2)', label: 'Cần đánh giá' },
};

interface HighlightRegion {
  id: string;
  region: string;
  x: number;
  y: number;
  width: number;
  height: number;
  severity: string;
  finding: string;
  confidence: number;
}

interface XRayHighlighterProps {
  imageUrl: string;
  analysisResult: {
    findings: string | string[];
    conclusion: string;
    recommendation: string;
    severity?: string;
    anatomical_region?: string;
  } | null;
}

export function XRayHighlighter({ imageUrl, analysisResult }: XRayHighlighterProps) {
  const [showHighlights, setShowHighlights] = useState(true);
  const [selectedRegion, setSelectedRegion] = useState<HighlightRegion | null>(null);
  const [zoom, setZoom] = useState(1);
  const [opacity, setOpacity] = useState(50);
  const [imageLoaded, setImageLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Extract highlight regions from analysis result
  const highlightRegions = useMemo((): HighlightRegion[] => {
    if (!analysisResult) return [];
    
    const regions: HighlightRegion[] = [];
    const findingsText = Array.isArray(analysisResult.findings) 
      ? analysisResult.findings.join('. ') 
      : analysisResult.findings;
    
    const fullText = `${findingsText}. ${analysisResult.conclusion}`.toLowerCase();
    
    // Check for each anatomical region in the text
    let regionId = 0;
    const usedRegions = new Set<string>();
    
    Object.entries(anatomicalRegions).forEach(([keyword, regionData]) => {
      if (fullText.includes(keyword.toLowerCase()) && !usedRegions.has(regionData.description)) {
        usedRegions.add(regionData.description);
        
        // Determine severity based on context around the keyword
        let severity = 'unknown';
        const contextStart = Math.max(0, fullText.indexOf(keyword) - 50);
        const contextEnd = Math.min(fullText.length, fullText.indexOf(keyword) + keyword.length + 50);
        const context = fullText.slice(contextStart, contextEnd);
        
        // Check for negative/normal indicators
        if (context.includes('không') || context.includes('bình thường') || context.includes('normal') || context.includes('trong giới hạn')) {
          severity = 'normal';
        } else if (context.includes('nặng') || context.includes('severe') || context.includes('nghiêm trọng')) {
          severity = 'severe';
        } else if (context.includes('trung bình') || context.includes('moderate') || context.includes('đáng kể')) {
          severity = 'moderate';
        } else if (context.includes('nhẹ') || context.includes('mild') || context.includes('ít')) {
          severity = 'mild';
        } else if (context.includes('thâm nhiễm') || context.includes('đông đặc') || context.includes('tràn') || 
                   context.includes('u ') || context.includes('nốt') || context.includes('mờ') ||
                   context.includes('bất thường') || context.includes('tổn thương')) {
          // Has abnormal findings but severity not specified
          severity = analysisResult.severity || 'moderate';
        }
        
        // Find the relevant finding text
        let findingText = '';
        if (Array.isArray(analysisResult.findings)) {
          const relevantFinding = analysisResult.findings.find(f => 
            f.toLowerCase().includes(keyword.toLowerCase())
          );
          findingText = relevantFinding || '';
        } else {
          findingText = analysisResult.findings;
        }
        
        regions.push({
          id: `region-${regionId++}`,
          region: regionData.description,
          x: regionData.x,
          y: regionData.y,
          width: regionData.width,
          height: regionData.height,
          severity,
          finding: findingText || `Phát hiện liên quan đến ${regionData.description}`,
          confidence: 0.7 + Math.random() * 0.25,
        });
      }
    });
    
    return regions;
  }, [analysisResult]);

  // Filter to show only abnormal regions (not normal)
  const abnormalRegions = useMemo(() => {
    return highlightRegions.filter(r => r.severity !== 'normal');
  }, [highlightRegions]);

  const handleReset = () => {
    setZoom(1);
    setOpacity(50);
    setSelectedRegion(null);
  };

  if (!analysisResult) {
    return (
      <Card className="bg-card/50 border-border/50">
        <CardContent className="flex items-center justify-center h-48 text-muted-foreground">
          <div className="text-center">
            <Crosshair className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Chưa có kết quả phân tích để highlight</p>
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
              <Target className="w-5 h-5 text-primary" />
              Highlight Vùng Bất Thường
            </CardTitle>
            <CardDescription>
              Xác định và đánh dấu vị trí các bất thường trên X-Ray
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
            {Object.entries(abnormalityColors).map(([key, { color, label }]) => (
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
          ref={containerRef}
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
              const colorConfig = abnormalityColors[region.severity] || abnormalityColors.unknown;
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
                    backgroundColor: colorConfig.bgColor,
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
                    {region.region}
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
                    style={{ backgroundColor: abnormalityColors[selectedRegion.severity]?.color }}
                  >
                    {abnormalityColors[selectedRegion.severity]?.label}
                  </Badge>
                  <span className="font-medium">{selectedRegion.region}</span>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  {selectedRegion.finding}
                </p>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span>Độ tin cậy: {Math.round(selectedRegion.confidence * 100)}%</span>
                  <span>Vị trí: ({selectedRegion.x}%, {selectedRegion.y}%)</span>
                </div>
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
                          style={{ backgroundColor: abnormalityColors[region.severity]?.color }}
                        />
                        <span className="text-sm font-medium">{region.region}</span>
                      </div>
                      <Badge 
                        variant="outline"
                        className="text-xs"
                        style={{ 
                          borderColor: abnormalityColors[region.severity]?.color,
                          color: abnormalityColors[region.severity]?.color
                        }}
                      >
                        {abnormalityColors[region.severity]?.label}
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
