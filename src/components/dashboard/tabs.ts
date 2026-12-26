import { BarChart3, History, type LucideIcon, Upload } from "lucide-react";

export type DashboardTab = "upload" | "evaluation" | "history";

export const DASHBOARD_TABS: {
  id: DashboardTab;
  icon: LucideIcon;
  menuLabel: string;
  title: string;
  description: string;
}[] = [
  {
    id: "upload",
    icon: Upload,
    menuLabel: "Tải ảnh X-Ray",
    title: "Tải ảnh X-Ray",
    description: "Tải lên hình ảnh X-Ray để phân tích bằng AI",
  },
  {
    id: "evaluation",
    icon: BarChart3,
    menuLabel: "Đánh giá",
    title: "Đánh giá mô hình",
    description: "Đánh giá RadGraph F1 trên MIMIC-CXR và IU X-Ray",
  },
  {
    id: "history",
    icon: History,
    menuLabel: "Lịch sử",
    title: "Lịch sử phân tích",
    description: "Lịch sử các phân tích trước đây",
  },
];
