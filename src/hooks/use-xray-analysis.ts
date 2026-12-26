import { useCallback, useRef, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { prepareImage } from "@/lib/files";
import { analyzeXRay, requestGradCAM, saveReport } from "@/services/xray-api";
import type { GradCAMResult, XRayReport } from "@/types/xray";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

const showError = (title: string, description: string) => toast({ title, description, variant: "destructive" });

function createPatientId(): string {
  const suffix = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
  return `BN-${new Date().getFullYear()}-${suffix}`;
}

/** Holds one film and everything derived from it. */
export function useXRayAnalysis() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [report, setReport] = useState<XRayReport | null>(null);
  const [gradcam, setGradcam] = useState<GradCAMResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGradcamLoading, setIsGradcamLoading] = useState(false);

  // Changes with every film. A reply that arrives for an earlier film is dropped,
  // so one patient's result can never appear under another patient's image.
  const filmId = useRef(0);
  const objectUrl = useRef<string | null>(null);

  const loadFilm = useCallback((next: File | null) => {
    filmId.current++;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = next && URL.createObjectURL(next);
    setPreviewUrl(objectUrl.current);
    setFile(next);
    setReport(null);
    setGradcam(null);
    setIsAnalyzing(false);
    setIsGradcamLoading(false);
  }, []);

  const selectFile = useCallback(
    (next: File) => {
      if (!next.type.startsWith("image/")) return showError("Lỗi", "Vui lòng chọn file hình ảnh");
      if (next.size > MAX_FILE_BYTES) return showError("Lỗi", "File vượt quá 10MB");
      loadFilm(next);
    },
    [loadFilm],
  );

  const reset = useCallback(() => loadFilm(null), [loadFilm]);

  const runGradCAM = async (image?: string) => {
    if (!file) return;
    const id = filmId.current;
    setIsGradcamLoading(true);
    try {
      const result = await requestGradCAM(image ?? (await prepareImage(file)));
      if (id === filmId.current) setGradcam(result);
    } catch (error) {
      console.error("GradCAM error:", error);
      if (id === filmId.current) showError("Lỗi GradCAM", messageOf(error, "Không thể phân tích GradCAM"));
    } finally {
      if (id === filmId.current) setIsGradcamLoading(false);
    }
  };

  const analyze = async (patientId: string) => {
    if (!file) return;
    const id = filmId.current;
    setIsAnalyzing(true);
    try {
      const image = await prepareImage(file);
      if (id !== filmId.current) return;

      // Independent of the report, so it runs alongside it.
      void runGradCAM(image);
      const result = await analyzeXRay(image, patientId || createPatientId());
      if (id !== filmId.current) return;

      setReport(result);
      toast({ title: "Phân tích hoàn tất!", description: "Báo cáo đã sẵn sàng." });
      saveReport(result).catch((error) => {
        console.error("Save error:", error);
        showError("Chưa lưu được báo cáo", "Kết quả vẫn hiển thị nhưng chưa được lưu vào hệ thống.");
      });
    } catch (error) {
      console.error("Analysis error:", error);
      if (id === filmId.current) {
        showError("Lỗi phân tích", messageOf(error, "Không thể phân tích hình ảnh. Vui lòng thử lại."));
      }
    } finally {
      if (id === filmId.current) setIsAnalyzing(false);
    }
  };

  return {
    file,
    previewUrl,
    report,
    gradcam,
    isAnalyzing,
    isGradcamLoading,
    selectFile,
    reset,
    analyze,
    runGradCAM: () => runGradCAM(),
  };
}
