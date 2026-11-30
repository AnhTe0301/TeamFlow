# Hướng dẫn chung cho cả nhóm TeamFlow

Đọc hết một lượt trước khi bắt đầu code nhé, khoảng 5 phút thôi.

## 1. Đọc SPEC trước

`SPEC.md` là nguồn chuẩn của cả dự án: tên bảng, tên cột, trạng thái công việc, quyền, mã lỗi, ai làm thư mục nào đều nằm trong đó. Trước mỗi việc, đọc lại mục SPEC liên quan. Gặp chỗ SPEC chưa nói rõ thì **hỏi Tech Lead**, đừng tự đoán. Tech Lead sẽ sửa SPEC trước, rồi mọi người code theo.

## 2. Chuẩn bị máy (làm 1 lần)

1. Cài 3 thứ: **Node.js** bản LTS, **VS Code** để sửa code, **GitHub Desktop** để làm việc với GitHub bằng chuột, không cần gõ lệnh.
2. Mở email, bấm **Accept invitation** trong thư mời vào repo `teamflow` mà Tech Lead gửi.
3. Mở GitHub Desktop, đăng nhập GitHub, vào **File → Clone repository**, chọn `teamflow`, bấm **Clone**.
4. Bấm **Repository → Open in Visual Studio Code**. Trong VS Code mở **Terminal → New Terminal**, gõ `npm install`, đợi cài xong.
5. **File khóa:** copy file `.env.example` thành file mới tên `.env.local` (cùng thư mục), điền giá trị Tech Lead gửi riêng cho bạn. Không có khóa vẫn chạy được, app tự dùng dữ liệu mẫu.
   * **Không bao giờ** gửi file `.env.local` lên GitHub, dán khóa vào code hay vào chat nhóm.
6. Gõ `npm run dev`, mở trình duyệt vào `http://localhost:3000`. Thấy trang đăng nhập là xong.

## 3. Ai sửa thư mục nào

| Người | Chỉ sửa |
| :--- | :--- |
| Tech Lead | `src/lib/`, `src/app/` (trừ `api/`), `src/data/mockData.js`, `src/locales/`, `supabase/`, các file cấu hình |
| Thành viên 2 (giao diện) | `src/components/`, `src/views/`, được **thêm** khóa chữ vào `src/locales/vi.js` và `en.js` (thêm cả hai file) |
| Thành viên 3 (logic) | `src/app/api/`, `src/services/`, `tests/` |

Cần sửa một file ngoài phần của mình (ví dụ cần thêm hàm vào `src/lib/`)? Nhắn Tech Lead, đừng tự sửa. Nhờ vậy ba người làm song song mà không giẫm chân nhau.

Mấy quy tắc nhỏ cho đỡ lỗi khi ghép:
* **Thành viên 2:** chưa có dữ liệu thật thì dùng các hàm trong `src/services/` (đang trả dữ liệu mẫu). Không gọi Supabase trực tiếp. Mọi chữ hiển thị đều qua `t('khóa')`, không gõ chữ cứng.
* **Thành viên 3:** giữ nguyên tên hàm và hình dạng dữ liệu trả về trong `src/services/` (SPEC mục 6), để khi đổi từ dữ liệu mẫu sang dữ liệu thật thì giao diện không phải sửa.

## 4. Quy trình mỗi việc: nhánh ngắn → pull request → duyệt → gộp

Không ai đẩy thẳng lên `main`. Mỗi việc nhỏ một nhánh riêng, làm 1 đến 3 ngày rồi gộp. Nhánh càng sống lâu càng dễ xung đột.

1. **Nhận việc:** xem tab **Issues** hoặc bảng **Projects** trên GitHub, việc nào giao cho bạn thì kéo thẻ sang **In Progress**.
2. **Lấy code mới nhất:** trong GitHub Desktop chọn nhánh **main**, bấm **Fetch origin** rồi **Pull origin**.
3. **Tạo nhánh:** **Current branch → New branch**, đặt tên theo việc, ví dụ `ui/login-view` hoặc `api/create-project`, tạo từ **main**.
4. **Code** trong VS Code, chạy `npm run dev` để xem.
5. **Commit:** quay lại GitHub Desktop, ô **Summary** ghi ngắn làm gì, bấm **Commit to tên-nhánh**. Commit nhiều lần cũng được.
6. **Kiểm tra trước khi gửi:** chạy `npm run build` cho chắc không lỗi. Khi Thành viên 3 đã thêm test thì chạy luôn `npm test`.
7. **Đẩy lên:** bấm **Publish branch** (lần sau là **Push origin**).
8. **Tạo pull request:** bấm **Create Pull Request**, trang GitHub mở ra. Tiêu đề ghi việc đã làm, mô tả ghi **Closes #số-issue** (ví dụ `Closes #3`), bấm **Create pull request**.
9. **Xem bản chạy thử:** sau 1 đến 2 phút Vercel bình luận vào pull request một link **Preview**, mở ra bấm thử.
10. **Chờ duyệt:** Tech Lead đọc code và duyệt. Nếu bị **Request changes**, sửa tiếp trên cùng nhánh, commit, push, pull request tự cập nhật. Được duyệt thì Tech Lead gộp, nhánh tự xóa, thẻ việc tự sang **Done**.
11. Việc tiếp theo: quay lại bước 2.

**Bị báo xung đột (conflict)?** Trong GitHub Desktop chọn nhánh của bạn, vào **Branch → Update from main**. VS Code tô màu hai phiên bản ở chỗ xung đột, chọn bản đúng, commit, push. Không chắc thì hỏi Tech Lead trước khi chọn.

## 5. Khi bí

Hỏi sớm, đừng ngồi một mình cả buổi. Nhắn kèm: đang làm issue nào, đã thử gì, ảnh chụp lỗi. Muốn góp ý code của nhau thì bình luận thẳng vào dòng code trong pull request.
