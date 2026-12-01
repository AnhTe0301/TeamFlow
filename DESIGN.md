---
name: TeamFlow
description: Bàn điều phối nhóm cho đồ án - trạng thái công việc đọc được ngay trên nền phẳng, một màu xanh hành động.
colors:
  # Không hậu tố = chế độ tối (mặc định). Hậu tố -light = chế độ sáng.
  bg: "#17191e"
  bg-light: "#f6f7f9"
  chrome: "#131519"
  chrome-light: "#ffffff"
  panel: "#1d2026"
  panel-light: "#ffffff"
  panel-2: "#23262d"
  panel-2-light: "#f3f4f6"
  hover: "#2a2e36"
  hover-light: "#eceef2"
  line: "#2e323b"
  line-light: "#e3e6eb"
  fg: "#e9ebef"
  fg-light: "#12151b"
  fg-2: "#c3c8d1"
  fg-2-light: "#3a4150"
  muted: "#8d93a0"
  muted-light: "#6b7280"
  accent: "#4f8dfd"
  accent-light: "#2563eb"
  accent-soft: "rgba(79, 141, 253, 0.14)"
  accent-soft-light: "rgba(37, 99, 235, 0.1)"
  on-accent: "#ffffff"
  # Trạng thái: nền/viền (-500), chữ ở nền tối (-300), chữ ở nền sáng (-700)
  progress: "oklch(76.9% 0.188 70.08)"
  progress-text: "oklch(87.9% 0.169 91.605)"
  progress-text-light: "oklch(55.5% 0.163 48.998)"
  review: "oklch(62.3% 0.214 259.815)"
  review-text: "oklch(80.9% 0.105 251.813)"
  review-text-light: "oklch(48.8% 0.243 264.376)"
  changes: "oklch(70.5% 0.213 47.604)"
  changes-text: "oklch(83.7% 0.128 66.29)"
  changes-text-light: "oklch(55.3% 0.195 38.402)"
  done: "oklch(69.6% 0.17 162.48)"
  done-text: "oklch(84.5% 0.143 164.978)"
  done-text-light: "oklch(50.8% 0.118 165.612)"
  danger: "oklch(63.7% 0.237 25.331)"
  danger-text: "oklch(80.8% 0.114 19.571)"
  danger-text-light: "oklch(50.5% 0.213 27.518)"
  approve: "oklch(59.6% 0.145 163.225)"
typography:
  stat:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: "2.25rem"
  headline:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "2rem"
  dialog-title:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: "1.75rem"
  title:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: "1.5rem"
  body:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.25rem"
  meta:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
    fontSize: "0.8125rem"
    fontWeight: 400
  label:
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: "1rem"
rounded:
  dot: "3px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
  button-secondary:
    textColor: "{colors.fg-2}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  button-approve:
    backgroundColor: "{colors.approve}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
  button-request-changes:
    textColor: "{colors.changes-text}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
  button-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
  icon-button:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.fg-2}"
    rounded: "{rounded.lg}"
    size: "36px"
  input:
    backgroundColor: "{colors.panel-2}"
    textColor: "{colors.fg}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.xl}"
    padding: "16px 20px"
  status-pill:
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  tag:
    textColor: "{colors.fg-2}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "2px 8px"
  filter-chip:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.fg-2}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "6px 10px"
  filter-chip-selected:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.fg}"
  nav-item:
    textColor: "{colors.fg-2}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  nav-item-active:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.fg}"
---

# Design System: TeamFlow

## Overview

**Creative North Star: "Bàn điều phối nhóm"**

TeamFlow là chỗ cả nhóm nhìn vào để biết việc đang ở đâu và ai cần làm gì tiếp. Trạng thái là nhân vật chính: mỗi công việc là một dòng có biểu tượng, nhãn và hạn chót đọc được mà không cần mở. Khung giữ cố định (thanh trên, thanh bên), nội dung nằm trên các mặt phẳng có viền mảnh.

Nút, thẻ và ô nhập **gọn và điềm đạm**: viền 1px, bo góc vừa, phản hồi nhẹ khi rê chuột. Màu chỉ lên tiếng khi mang nghĩa. Chế độ tối là mặc định, chế độ sáng dùng cùng tên màu nên một component chạy được ở cả hai.

Bố cục và bảng màu theo bản mẫu là bắt buộc giữ (xem [PRODUCT.md](PRODUCT.md)).

**Key Characteristics:**
- Trạng thái công việc luôn có cả biểu tượng/màu lẫn chữ.
- Mặt phẳng và viền mảnh; bóng chỉ cho lớp nổi.
- Một màu xanh hành động trên nền trung tính.
- Danh sách theo dòng, mật độ vừa, ưu tiên màn hình máy tính.
- Chuyển động tối thiểu: chỉ đổi màu và độ mờ.

## Colors

Nền trung tính ngả xanh xám, một màu xanh cho hành động, và một bộ màu riêng cho trạng thái.

### Primary
- **Xanh hành động** (`accent`): nút chính, mục đang chọn, viền focus của ô nhập, đường link, và những gì liên quan đến chính người dùng ("(bạn)", "Chờ bạn duyệt", chấm tin chưa đọc, tin chat của mình). Bản nhạt (`accent-soft`) làm nền cho trạng thái đang chọn.

### Secondary
Màu trạng thái, dùng theo công thức: nền 10% + viền 40% của màu gốc, chữ lấy bản `-text` (tối) hoặc `-text-light` (sáng).

| Ý nghĩa | Token | Ghi chú |
| :--- | :--- | :--- |
| Chưa làm | `muted` trên `panel-2` | Trung tính, viền `line` |
| Đang làm | `progress` (hổ phách) | |
| Chờ duyệt | `review` (xanh) | |
| Cần sửa | `changes` (cam) | |
| Hoàn thành | `done` (lục) | Nút "Duyệt đạt" dùng `approve` |
| Quá hạn, lỗi | `danger` (đỏ) | |
| Sắp đến hạn | `progress` | Dùng chung hổ phách với "Đang làm", phân biệt bằng chữ |

Biểu tượng trạng thái 16px dùng hex cố định ở cả hai chế độ: `#f0a429`, `#4f8dfd`, `#f0883e`, `#3fb950` (`src/components/TaskCard.js`). Dòng thời gian dùng chấm xanh trời (cập nhật), tím (gửi duyệt), lục (duyệt), cam (yêu cầu sửa).

### Neutral
- **Nền trang** (`bg`) dưới cùng; **khung** (`chrome`) cho thanh trên và thanh bên.
- **Mặt thẻ** (`panel`); **mặt lồng** (`panel-2`) cho ô nhập và khối thông tin trong thẻ.
- **Rê chuột** (`hover`); **đường viền** (`line`) là viền mặc định của mọi phần tử.
- **Chữ**: `fg` cho nội dung chính, `fg-2` cho nhãn và chữ phụ đậm, `muted` cho thông tin bổ trợ.

Màu nhận diện dữ liệu không phải màu giao diện: chấm màu của nhóm (`PROJECT_COLORS` trong `src/components/AppData.js`) và nền ảnh đại diện chữ cái (`src/components/Avatar.js`).

### Named Rules
**The Action Blue Rule.** Xanh hành động chỉ dành cho thứ bấm được, đang chọn, hoặc liên quan đến người đang xem. Code hiện có vài chỗ nằm ngoài quy tắc (logo, thanh "Điểm tổng", tin bot, hộp công thức điểm, số thứ tự ba bước ở trang trống, tên người được nhắc trong tin nhắn); giữ nguyên, không thêm chỗ mới.

**The Color Plus Words Rule.** Không dùng màu làm tín hiệu duy nhất: trạng thái và cảnh báo hạn luôn kèm chữ.

Giới hạn đã đo: chữ trắng trên `accent` ở chế độ tối đạt tương phản 3,20:1 và trên `approve` đạt 3,67:1, dưới mức 4,5:1 cho chữ nhỏ.

## Typography

**Body Font:** Inter (khai báo, dự phòng `ui-sans-serif, system-ui, Segoe UI, Roboto`)
**Label/Mono Font:** font mono hệ thống, chỉ cho mã mời

**Character:** Một họ chữ không chân cho tất cả, phân cấp bằng cỡ và độ đậm. Inter được khai báo trong `globals.css` nhưng dự án chưa nạp file font, nên máy không cài Inter sẽ hiển thị bằng font hệ thống (Segoe UI trên Windows).

### Hierarchy
- **Stat** (700, 30px; 24px trên điện thoại): ba số liệu ở Trang chủ.
- **Headline** (700, 24px): tiêu đề trang, mỗi trang một cái.
- **Dialog title** (600, 18px): tiêu đề hộp thoại.
- **Title** (600, 16px): tiêu đề khu vực. Tên công việc trên dòng dùng 16px, độ đậm 500.
- **Body** (400, 14px): nội dung, nút, ô nhập. Nút đậm 600.
- **Meta** (400, 13px): dòng phụ của công việc, cột hạn chót.
- **Label** (500, 12px): nhãn, thời gian, gợi ý. Tiêu đề cột bảng và nhóm kết quả tìm kiếm viết hoa, giãn chữ nhẹ.

### Named Rules
**The Projector Rule.** Nội dung cần đọc không nhỏ hơn 12px. Cỡ 10-11px hiện chỉ xuất hiện ở số đếm, phím tắt, logo, chữ cái ảnh đại diện và tiêu đề nhóm tìm kiếm; không mở rộng thêm.

## Layout

Khung hai phần cố định: thanh trên cao 56px dính đầu trang, thanh bên rộng 288px dính bên trái từ 1024px trở lên. Nội dung có đệm ngang 16 / 24 / 32px theo độ rộng và đệm dọc 24px.

- Trang chủ rộng tối đa 1152px: cột chính cộng cột "Hoạt động gần đây" 320px từ 1280px.
- Trang nhóm rộng tối đa 1280px: bảng công việc cộng khung chat 416px từ 1280px; dưới mức đó chat xuống dưới.
- Trang đăng nhập: một cột giữa rộng tối đa 448px.

Nhịp 4px. Khối trong trang cách nhau 20-24px, phần tử trong khối 8-12px, đệm dòng danh sách 14px × 16px.

Responsive: dưới 1024px thanh bên thành ngăn bên mở từ nút ☰; nhãn và hạn của công việc xuống dòng dưới. Dưới 768px ô tìm kiếm xuống hàng riêng, bảng điểm đổi thành mỗi người một thẻ. Hộp thoại trên điện thoại (dưới 640px) nằm sát đáy màn hình.

## Elevation & Depth

Phẳng. Độ sâu đến từ lớp nền (`bg` → `panel` → `panel-2`) và viền 1px. Bóng chỉ dành cho thứ nổi lên trên trang.

### Shadow Vocabulary
- **Lớp nổi** (`box-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.25)`): menu người dùng, kết quả tìm kiếm, thông báo, hộp thoại, ngăn thanh bên trên điện thoại.

Màn che sau hộp thoại là đen 60% kèm làm mờ 2px. Thanh trên dùng `chrome` 95% kèm làm mờ nền.

### Named Rules
**The Flat Surface Rule.** Thẻ mới chỉ dùng viền, không thêm bóng. Bóng rất nhẹ ở thẻ đăng nhập, khung chat, tab đăng nhập và thẻ công việc trong chat khi rê chuột là ngoại lệ có sẵn, không phải mẫu để chép.

## Shapes

Bo góc tăng theo kích thước phần tử: 6px cho nhãn phụ, 8px cho nút và ô nhập, 12px cho thẻ và menu, 16px cho hộp thoại, thẻ đăng nhập và bong bóng chat. Tròn hoàn toàn cho nhãn trạng thái, ảnh đại diện, bộ đếm và thanh phần trăm. Chấm màu nhóm là ô vuông bo 3px.

Viền liền 1px là mặc định. Viền đứt dành cho trạng thái trống, ô nhập mã mời và công cụ chỉ có ở chế độ dữ liệu mẫu. Bong bóng chat thu góc trên phía người nói còn 4px.

## Components

### Buttons
Gọn, một nút chính cho mỗi cụm hành động.
- **Shape:** bo 8px, chữ 14px đậm 600, đệm 8px × 16px (nút gửi form đăng nhập đệm 10px).
- **Primary:** nền `accent`, chữ trắng. Rê chuột giảm độ đục còn 90%.
- **Secondary:** viền `line`, chữ `fg-2`, rê chuột nền `hover`.
- **Duyệt đạt:** nền `approve`. **Yêu cầu sửa:** viền và chữ cam, không nền đặc.
- **Đang mở form:** viền `accent`, nền `accent-soft`, chữ `accent`.
- **Vô hiệu:** độ đục 50-60%. Đang xử lý thì đổi chữ nút, không dùng vòng xoay.
- **Nút biểu tượng:** vuông 36px, viền, nền `panel`, luôn có `aria-label`.

### Chips
- **Nhãn trạng thái:** viên tròn, công thức màu trạng thái ở trên.
- **Nhãn phụ:** bo 6px (khác hình nhãn trạng thái để không lẫn).
- **Chip lọc:** kèm biểu tượng trạng thái và số lượng; đang chọn thì viền `accent`, nền `accent-soft`.

### Cards / Containers
- Bo 12px, viền 1px, nền `panel`, đệm 16-20px.
- Danh sách là một thẻ duy nhất chia dòng bằng đường kẻ, không phải mỗi dòng một thẻ.
- Trạng thái trống: viền đứt, chữ canh giữa, đệm 32-40px.

### Inputs / Fields
- Viền 1px, nền `panel-2`, bo 8px, chữ 14px, nhãn nằm trên.
- **Focus:** viền `accent` và vòng 2px `accent` 30% (hộp tạo công việc đang dùng 20%; ô trong thanh bên và ô tìm kiếm chỉ đổi viền).
- **Lỗi:** khối thông báo viền đỏ 30%, nền đỏ 10%, đặt cuối form.

### Navigation
- **Thanh trên:** logo ô vuông "TF", đường dẫn "TeamFlow / trang hiện tại", tìm kiếm (Ctrl K), tạo việc, thông báo, sáng/tối, VI/EN, ảnh đại diện.
- **Thanh bên:** mục bo 8px, chữ 14px đậm 500; đang chọn nền `hover`, chữ `fg`.
- **Tab trong trang:** gạch chân 2px `accent`, kèm biểu tượng 16px.

### Dòng công việc
Thành phần đặc trưng, dùng ở Trang chủ và bảng công việc: biểu tượng trạng thái bên trái, tên việc một dòng (cắt bớt), dòng phụ, rồi bên phải là nhãn phụ, nhãn trạng thái và cột hạn chót. Hạn quá thì đỏ, sắp đến thì hổ phách. Cả dòng bấm được, rê chuột và focus bàn phím đổi nền `hover`.

### Dòng thời gian công việc
Đường dọc 2px, mỗi mốc một chấm 12px theo loại hành động, kèm người làm, thời điểm, nội dung và file.

### Thanh phần trăm
Cao 8px, bo tròn, rãnh `hover`; đi cùng con số và phân số gốc (ví dụ "1/2 việc").

## Do's and Don'ts

### Do:
- **Do** dùng token chung (`bg-panel`, `text-fg`, `border-line`) để component tự đúng ở cả hai chế độ.
- **Do** kiểm tra mọi thay đổi ở cả nền tối và nền sáng.
- **Do** kèm chữ cho mọi màu trạng thái và cảnh báo.
- **Do** giữ chuyển động ở mức đổi màu hoặc độ mờ, khoảng 150ms.
- **Do** giữ nội dung cần đọc từ 12px trở lên; thông tin quan trọng dùng `fg` hoặc `fg-2`.

### Don't:
- **Don't** thêm màu mè trang trí: gradient, nền nhiều màu, màu không mang nghĩa trạng thái hay hành động.
- **Don't** thêm hiệu ứng chuyển động phô: animation dài, phần tử bay nhảy làm chậm thao tác.
- **Don't** dùng chữ quá nhỏ hoặc mờ; bản demo phải đọc được trên máy chiếu.
- **Don't** thêm bóng cho thẻ mới.
- **Don't** làm lại bố cục hay bảng màu của bản mẫu; chỉ tinh chỉnh.
