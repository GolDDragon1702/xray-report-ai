# MedXRay AI

Ứng dụng web hỗ trợ bác sĩ đọc phim X-quang: tạo báo cáo nháp có cấu trúc, hiển thị vùng phân đoạn, đồ thị kiểu RadGraph và chấm điểm báo cáo. Đây là công cụ nghiên cứu, không thay thế chẩn đoán của bác sĩ.

## Kiến trúc

| Phần | Vị trí | Việc làm |
| --- | --- | --- |
| Giao diện | `src/` | React, TypeScript, Vite, shadcn-ui, Tailwind |
| Edge function | `supabase/functions/` | Deno, chạy trên Supabase |
| `analyze-xray` | | Đọc phim bằng mô hình đa phương thức, trả về checklist 13 mục và báo cáo |
| `gradcam-xray` | | Lấy ảnh phân đoạn từ Hugging Face Space `ianpan/chest-x-ray-ai` |
| `chat-analysis` | | Hỏi đáp về báo cáo |
| `radgraph-evaluate` | | LLM trích xuất entity và relation, code tính precision, recall và F1 |

Repo không chứa mô hình tự huấn luyện. Phần đọc phim gọi mô hình qua Lovable AI Gateway.

## Cấu hình edge function

| Secret | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `LOVABLE_API_KEY` | Có | Khóa của Lovable AI Gateway |
| `AI_MODEL` | Không | Mô hình dùng cho mọi function. Mặc định `google/gemini-3.8-flash` |

## Phát triển

```sh
npm install
npm run dev        # http://localhost:8080
npm run typecheck
npm run lint
npm test
npm run build
```
