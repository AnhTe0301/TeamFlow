# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Người dùng mà sản phẩm phục vụ: sinh viên làm đồ án nhóm và các nhóm làm việc nhỏ cần giao việc, theo dõi tiến độ minh bạch. Trong mỗi nhóm có ba vai trò:

- **Trưởng nhóm** (duy nhất): tạo nhóm, mời thành viên, chọn người duyệt, giao việc, đổi hạn chót.
- **Người duyệt**: giao việc và duyệt bài của thành viên.
- **Thành viên**: làm việc được giao, cập nhật tiến độ, gửi duyệt, chat.

Họ dùng chủ yếu trên **máy tính** để làm việc, giao việc và duyệt bài. Điện thoại chủ yếu để xem và nhắn nhanh.

## Product Purpose

TeamFlow giải quyết ba việc: giao việc bị trôi trong tin nhắn, khó theo dõi tiến độ thực tế, và đánh giá đóng góp của từng thành viên thiếu minh bạch.

**Mục tiêu chính hiện nay là một đồ án để chấm điểm.** Thành công nghĩa là demo và bảo vệ tốt trước giảng viên: luồng nghiệp vụ rõ ràng và dễ trình diễn.

## Positioning

- Quy trình có trạng thái rõ: Giao việc → Cập nhật tiến độ → Gửi duyệt → Duyệt đạt hoặc Yêu cầu sửa.
- Giao việc ngay trong chat nhóm (`/giaoviec`, `/task`, hoặc chuyển một tin nhắn thành việc).
- Điểm đóng góp tính được: 80% Tiến độ công việc + 20% Chuyên cần. Điểm tương tác do server chấm để chống spam và gian lận từ trình duyệt.

## Operating Context

- Công việc đi qua 5 trạng thái: Chưa làm, Đang làm, Chờ duyệt, Cần sửa, Hoàn thành.
- Không ai được tự duyệt việc của mình. Việc của trưởng nhóm do thành viên khác duyệt, quá 48 giờ không ai duyệt thì hệ thống tự duyệt.
- Mọi phép tính ngày và tuần theo giờ Việt Nam (UTC+7). Hạn chót là 23:59:59 của ngày chọn.
- Mỗi cập nhật tiến độ, lần gửi duyệt, lần duyệt và lần đổi hạn đều được ghi vào Dòng thời gian công việc.

## Capabilities and Constraints

- [SPEC.md](SPEC.md) (v3.2) là tài liệu chuẩn về nghiệp vụ, dữ liệu, API và phân chia thư mục. Chỗ SPEC chưa rõ thì hỏi Tech Lead và sửa SPEC trước.
- Next.js (App Router), Tailwind CSS, Supabase (PostgreSQL, Auth, Realtime, Storage), deploy trên Vercel.
- Giao diện responsive cho máy tính và điện thoại, song ngữ Việt/Anh (mặc định tiếng Việt). Mọi chữ giao diện lấy từ `src/locales/`, khóa phải có ở cả `vi.js` và `en.js`.
- Thuật ngữ bắt buộc theo bảng 7.3 của SPEC.
- Trình duyệt chỉ đọc dữ liệu, mọi thao tác ghi đi qua API server.
- File đính kèm: ảnh, PDF, Word, ZIP, tối đa 10MB, chỉ thành viên trong nhóm xem được.
- Ngoài phạm vi: rời nhóm hoặc xóa thành viên, chuyển quyền trưởng nhóm, sửa hoặc xóa tin nhắn, xóa công việc, thông báo email, dịch nội dung người dùng tự gõ.

## Brand Commitments

- Tên sản phẩm: TeamFlow.
- **Giao diện theo bản mẫu là bắt buộc giữ:** bố cục (thanh trên + thanh bên) và bảng màu sáng/tối là chuẩn, chỉ tinh chỉnh trong khuôn đó. Hiện thực tham chiếu là code hiện có (`src/app/globals.css`, `src/components/`, `src/views/`); repo không chứa file bản mẫu gốc.

## Evidence on Hand

- Dữ liệu mẫu: `src/data/mockData.js`. Tính đến 01/12/2026, các service công việc, nhóm, chat và thống kê trong `src/services/` vẫn đọc từ dữ liệu mẫu.
- Đặc tả: `SPEC.md`. Test Vitest: `tests/`.
- Chưa có logo dạng file ảnh, lời chứng thực, số liệu người dùng thật hay kết quả đo lường. Không được bịa ra.

## Product Principles

1. **Nhìn là hiểu luồng:** người xem demo lần đầu phải thấy được việc đang ở trạng thái nào, ai cần làm gì tiếp.
2. **Minh bạch truy được:** mọi điểm số và thay đổi đều giải thích được bằng công thức hoặc lịch sử.
3. **Máy tính trước, điện thoại không được hỏng:** tối ưu cho công việc trên laptop, các luồng vẫn dùng được trên điện thoại.
4. **SPEC dẫn đường:** giao diện không thêm hành vi, quyền hay lời hứa nằm ngoài SPEC.
5. **Tinh chỉnh trong khuôn:** cải thiện giao diện theo bản mẫu, không làm lại từ đầu.
