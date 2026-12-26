import { History } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export const HistoryPanel = () => (
  <Card>
    <CardContent className="p-6">
      <div className="text-center py-12">
        <History className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="font-medium text-lg mb-2">Chưa có lịch sử</h3>
        <p className="text-muted-foreground">Bắt đầu phân tích ảnh X-Ray để xem lịch sử tại đây</p>
      </div>
    </CardContent>
  </Card>
);
