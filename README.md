# MedXRay AI

Ứng dụng web hỗ trợ bác sĩ đọc phim X-quang: tạo báo cáo nháp có cấu trúc, hiển thị vùng phân đoạn, đồ thị kiểu RadGraph và chấm điểm báo cáo. Đây là công cụ nghiên cứu, không thay thế chẩn đoán của bác sĩ. Không tải lên dữ liệu bệnh nhân thật.

## Kiến trúc

| Phần | Vị trí | Việc làm |
| --- | --- | --- |
| Giao diện | `src/` | React, TypeScript, Vite, shadcn-ui, Tailwind |
| Backend | `server/` | Một hàm `fetch(request)` theo chuẩn web, không phụ thuộc nơi host |
| Cổng vào Vercel | `api/index.ts`, `vercel.json` | Chuyển mọi request `/api/*` vào `server/app.ts` |

| Route | Việc làm |
| --- | --- |
| `/api/analyze-xray` | Đọc phim bằng mô hình đa phương thức, trả về checklist 13 mục và báo cáo |
| `/api/gradcam-xray` | Lấy ảnh phân đoạn và điểm số từ Hugging Face Space `ianpan/chest-x-ray-ai` |
| `/api/chat-analysis` | Hỏi đáp về báo cáo |
| `/api/radgraph-evaluate` | LLM trích xuất entity và relation, code tính precision, recall và F1 |

Repo không chứa mô hình tự huấn luyện, và ứng dụng không lưu báo cáo.

## Cấu hình

| Biến | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `AI_API_KEY` | Có | Khóa API, lấy tại [Google AI Studio](https://aistudio.google.com/apikey) |
| `AI_MODEL` | Không | Danh sách mô hình, cách nhau bằng dấu phẩy, thử lần lượt khi mô hình trước quá tải. Mặc định `gemini-helium,gemini-3.8-flash,gemini-4-hydrogen` |
| `AI_BASE_URL` | Không | Đổi sang nhà cung cấp khác có API tương thích OpenAI. Mặc định là Gemini API |

## Chạy trên máy

```sh
npm install
cp .env.example .env.local   # rồi điền AI_API_KEY
npm run dev                  # http://localhost:8080, gồm cả backend
```

Kiểm tra: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Đưa lên Vercel

1. Vào [vercel.com/new](https://vercel.com/new) và chọn repo này. Vercel tự nhận ra Vite.
2. Thêm biến `AI_API_KEY` trong Environment Variables.
3. Bấm Deploy. Sau đó mỗi lần push lên `main`, trang tự cập nhật.

Sang nơi khác: host thư mục `dist/` và chuyển `/api/*` vào hàm `fetch` của `server/app.ts`. Cloudflare Workers, Deno và Bun dùng cùng kiểu handler này, nhưng chưa được thử với dự án.
