# TeamFlow

Web app giao việc và theo dõi tiến độ cho nhóm đồ án. Tài liệu chuẩn: [SPEC.md](SPEC.md) (v3.2). Gặp chỗ SPEC chưa rõ thì hỏi Tech Lead, sửa SPEC trước rồi mới code.

## Chạy trên máy

Cần Node.js 20 trở lên.

```bash
npm install
cp .env.example .env.local   # điền khóa Supabase (chưa có thì để trống, app vẫn chạy bằng dữ liệu mẫu)
npm run dev                  # mở http://localhost:3000
```

Trước khi tạo pull request, chạy `npm run build` để chắc không lỗi.

## Ai làm thư mục nào (SPEC 8.2)

| Người | Được sửa |
| :--- | :--- |
| Tech Lead | `src/lib/`, `src/app/` (trừ `api/`), `src/data/mockData.js`, `src/locales/`, `supabase/`, `vercel.json`, `package.json` |
| Thành viên 2 (UI) | `src/components/`, `src/views/`, thêm khóa vào `src/locales/` (cả `vi.js` và `en.js`) |
| Thành viên 3 (Logic) | `src/app/api/`, `src/services/`, `tests/` |

Cần thêm hàm vào `src/lib/` thì nhờ Tech Lead.

## Hiện trạng khung

- 3 trang bấm qua lại được: `/login` → `/dashboard` → `/project/[id]`, chạy bằng dữ liệu mẫu.
- `src/services/` đang trả về `mockData.js`. Thành viên 3 thay bằng Supabase thật, giữ nguyên tên hàm và shape (SPEC 6).
- `src/app/api/` chỉ là chỗ đặt sẵn, trả `501`. Thành viên 3 viết theo SPEC 4.
- `src/views/`, `src/components/` là bản tạm. Thành viên 2 làm giao diện thật. Mọi chữ hiển thị qua `t('khóa')`.
- `supabase/schema.sql`: chạy một lần trong Supabase SQL Editor. **Chạy lại sẽ xóa dữ liệu.**

## Quy trình làm việc

Không ai đẩy thẳng lên `main`. Mỗi việc: tạo nhánh ngắn (ví dụ `ui/login-view`, `api/create-project`) → commit → pull request ghi `Closes #số-issue` → Tech Lead duyệt → gộp → xóa nhánh. Chi tiết từng bước: xem [HUONG_DAN.md](HUONG_DAN.md).
