import { useState } from "react";
import { CheckCircle2, ChevronRight, Image, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface UploadCardProps {
  patientId: string;
  onPatientIdChange: (patientId: string) => void;
  fileName?: string;
  previewUrl: string | null;
  hasReport: boolean;
  isAnalyzing: boolean;
  onSelectFile: (file: File) => void;
  onReset: () => void;
  onAnalyze: () => void;
}

export const UploadCard = ({
  patientId,
  onPatientIdChange,
  fileName,
  previewUrl,
  hasReport,
  isAnalyzing,
  onSelectFile,
  onReset,
  onAnalyze,
}: UploadCardProps) => {
  const [isDragging, setIsDragging] = useState(false);

  const selectFirst = (files: FileList | null) => {
    if (files?.[0]) onSelectFile(files[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    selectFirst(e.dataTransfer.files);
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Image className="w-5 h-5 text-primary" />
          Hình ảnh X-Ray
        </CardTitle>
        <CardDescription>
          Kéo thả hoặc chọn file hình ảnh X-Ray để phân tích bằng AI
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium text-muted-foreground mb-2 block">
            Mã bệnh nhân (tùy chọn)
          </label>
          <Input
            placeholder="VD: BN-2024-001"
            value={patientId}
            onChange={(e) => onPatientIdChange(e.target.value)}
          />
        </div>
        
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          className={`relative border-2 border-dashed rounded-xl transition-all duration-300 ${
            isDragging 
              ? 'border-primary bg-primary/5' 
              : previewUrl 
                ? 'border-border bg-muted/30' 
                : 'border-muted-foreground/30 hover:border-primary/50'
          }`}
        >
          {previewUrl ? (
            <div className="p-4">
              <img 
                src={previewUrl} 
                alt="X-Ray Preview" 
                className="w-full h-64 object-contain rounded-lg bg-foreground/5"
              />
              <div className="mt-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-success" />
                  {fileName}
                </div>
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={onReset}
                >
                  Xóa
                </Button>
              </div>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center py-16 cursor-pointer">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <Upload className="w-8 h-8 text-primary" />
              </div>
              <p className="text-foreground font-medium mb-1">Kéo thả file vào đây</p>
              <p className="text-sm text-muted-foreground mb-4">hoặc click để chọn file</p>
              <span className="text-xs text-muted-foreground">PNG, JPG (tối đa 10MB)</span>
              <input 
                type="file" 
                accept="image/*"
                onChange={(e) => selectFirst(e.target.files)}
                className="hidden" 
              />
            </label>
          )}
        </div>

        {previewUrl && !hasReport && (
          <Button 
            variant="hero" 
            className="w-full" 
            size="lg"
            onClick={onAnalyze}
            disabled={isAnalyzing}
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Đang phân tích bằng AI...
              </>
            ) : (
              <>
                Phân tích bằng AI
                <ChevronRight className="w-5 h-5" />
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
