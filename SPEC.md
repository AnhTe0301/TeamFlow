# ĐẶC TẢ DỰ ÁN: TEAMFLOW (WEB APP) — v3.3

> **Tài liệu chuẩn (Single Source of Truth):** Mọi thành viên trong nhóm (Tech Lead, UI, Logic/Backend) bắt buộc tuân thủ cấu trúc dữ liệu, quy tắc nghiệp vụ và phân chia thư mục trong tài liệu này để đảm bảo ghép code không xung đột. Gặp chỗ SPEC chưa nói rõ: **hỏi Tech Lead và cập nhật SPEC**, không tự đoán.
>
> Phiên bản: v3.3 (02/12/2026). Lịch sử thay đổi ở Mục 10.
>
> **Quy ước tên gọi:** Trong code (bảng, cột, API, biến) dùng **tiếng Anh**. Chữ hiển thị cho người dùng lấy từ **từ điển song ngữ** ở Mục 7, không viết cứng trong code. Trong tài liệu này, tên tiếng Việt và tên trong code đi cặp với nhau theo bảng 7.3.

---

## 1. Tổng quan & Định vị sản phẩm
* **Tên dự án:** TeamFlow
* **Đối tượng:** Sinh viên làm đồ án nhóm và các nhóm làm việc nhỏ cần giao việc, theo dõi tiến độ minh bạch.
* **Nền tảng & Công nghệ:** Next.js (App Router) + Tailwind CSS + Supabase (PostgreSQL, Auth, Realtime, Storage) + Deploy trên Vercel. Giao diện Responsive trên cả máy tính và điện thoại, **song ngữ Việt/Anh** (mặc định tiếng Việt).
* **Bài toán cốt lõi:** Giải quyết tình trạng giao việc bị trôi trên tin nhắn, khó theo dõi tiến độ thực tế và thiếu minh bạch trong đánh giá đóng góp của từng thành viên.
* **Điểm nhấn khác biệt:**
  1. Quy trình làm việc rõ ràng: `Giao việc` → `Cập nhật tiến độ` → `Gửi duyệt` → `Duyệt đạt` (hoặc `Yêu cầu sửa`).
  2. Khung Chat nhóm tích hợp giao việc trực tiếp (`/giaoviec` hoặc `/task`) và **API Server-side** chấm điểm tương tác chống spam, chống gian lận từ trình duyệt.
  3. **Điểm đóng góp tổng** = **80% Tiến độ công việc** + **20% Chuyên cần** (tham gia chat đều đặn theo tuần).
* **Ngoài phạm vi (không làm):** rời nhóm / xóa thành viên, chuyển quyền trưởng nhóm, sửa / xóa tin nhắn, xóa công việc, thông báo email, dịch nội dung người dùng tự gõ.

---

## 2. Quy trình nghiệp vụ cốt lõi (Business Logic)

### 2.0. Quy ước thời gian (bắt buộc cho mọi phép tính ngày/tuần)
* Server Vercel chạy giờ UTC. **Mọi phép tính "ngày" và "tuần" đều theo giờ Việt Nam (UTC+7, không có giờ mùa hè)**, chỉ dùng các hàm trong `src/lib/time.js`, không tự viết lại ở chỗ khác:
  * `todayVN()` → ngày hiện tại theo giờ VN, dạng `YYYY-MM-DD`.
  * `toDeadline('YYYY-MM-DD')` → `'YYYY-MM-DDT23:59:59+07:00'`.
  * `parseDDMM('DD/MM')` → `'YYYY-MM-DD'` hoặc lỗi (quy tắc suy năm ở 2.3).
  * `weekStartVN(isoTime)` → ngày thứ Hai (giờ VN) của tuần chứa thời điểm đó, dạng `YYYY-MM-DD`.
* Database lưu `timestamptz` (thời điểm tuyệt đối). Client gửi ngày dạng `YYYY-MM-DD`, **server** đổi sang giờ chót. UI tự hiển thị theo giờ VN.

### 2.1. Vòng đời của một Công việc (`task`)
Mỗi công việc đi qua 5 trạng thái (`status`):
1. **`todo` (Chưa làm):** Mới được tạo và giao cho thành viên.
2. **`in_progress` (Đang làm):** Tự động chuyển từ `todo` khi người làm đăng **Cập nhật tiến độ** (`update`) đầu tiên hoặc bấm nút "Bắt đầu". Mỗi cập nhật gồm nội dung tiến độ + link/file nháp, không cần duyệt, dùng để lưu lịch sử chứng minh quá trình làm việc.
3. **`in_review` (Chờ duyệt):** Người làm bấm **"Gửi duyệt"**.
   * *Điều kiện bắt buộc:* công việc phải có ít nhất **1 Cập nhật tiến độ (`update`)** trước đó.
4. **`needs_changes` (Cần sửa):** Người duyệt bấm **"Yêu cầu sửa"** và để lại nhận xét. Người làm đăng thêm cập nhật rồi gửi duyệt lại.
5. **`done` (Hoàn thành):** Người duyệt bấm **"Duyệt đạt"** (hoặc hệ thống tự duyệt công việc của trưởng nhóm sau 48 giờ, xem 2.4).

### 2.2. Bảng chuyển trạng thái (API từ chối mọi bước nằm ngoài bảng)

| Hành động (`action`) | Ai được làm | Trạng thái hiện tại | Trạng thái sau | Ghi `task_updates` |
| :--- | :--- | :--- | :--- | :--- |
| `start` | Người làm (`assignee_id`) | `todo` | `in_progress` | Không |
| `update` | Người làm, `content` bắt buộc | `todo` \| `in_progress` \| `needs_changes` | `todo` → `in_progress`, còn lại giữ nguyên | `update` |
| `submit` | Người làm, đã có ≥1 `update` | `in_progress` \| `needs_changes` | `in_review` (đặt `submitted_at` nếu đang `null`) | `submit` |
| `approve` | Người có quyền duyệt (2.4) | `in_review` | `done` | `approve` |
| `request_changes` | Người có quyền duyệt (2.4), `content` (lý do) bắt buộc | `in_review` | `needs_changes` | `request_changes` |
| `edit_deadline` | Chỉ `leader`. Công việc **chưa từng gửi duyệt** (không có bản ghi `submit`) và **chưa quá** deadline hiện tại | `todo` \| `in_progress` | giữ nguyên | `edit` |
| `auto_approve` | Hệ thống (cron) | `in_review` (chỉ công việc của trưởng nhóm, quá 48h) | `done` | `approve` (`user_id = null`) |

* Công việc đã `done` thì không còn hành động nào hợp lệ.
* **Chống bấm cùng lúc:** Mọi lần đổi trạng thái phải cập nhật **có điều kiện trạng thái hiện tại** (chỉ cập nhật nếu trạng thái vẫn đúng như lúc kiểm tra). Không có dòng nào được cập nhật → trả `409` mã `state_changed`. Chỉ ghi `task_updates` và gửi tin bot **sau khi** cập nhật thành công.
  ```js
  const { data } = await supabaseAdmin.from('tasks')
    .update(changes).eq('id', task_id).eq('status', expectedStatus)
    .select().maybeSingle();
  if (!data) return 409;
  ```

### 2.3. Quy tắc Deadline & Đóng băng thời gian gửi duyệt
* **Giờ hạn chót:** Mọi deadline là **23:59:59 giờ Việt Nam** của ngày được chọn (dùng `toDeadline`).
* **Ngày trong quá khứ:** Ngày trước `todayVN()` → lỗi `date_past`. Chọn đúng hôm nay vẫn hợp lệ.
* **Suy năm cho `DD/MM` (lệnh giao việc trong chat):** Lấy năm hiện tại (giờ VN). **Chỉ khi** đang tháng 12 và nhập tháng 1 hoặc tháng 2 thì cộng 1 năm. Sau đó áp quy tắc "ngày trong quá khứ" ở trên. `DD/MM` không phải ngày có thật (VD `31/02`) → lỗi cú pháp.
* **Đóng băng thời gian (`submitted_at`):** Ghi theo giờ Server ngay lần bấm "Gửi duyệt" đầu tiên. Các lần gửi lại không ghi đè nếu `submitted_at` đã có giá trị.
* **Chống lách deadline khi gửi đối phó:** Khi bấm "Yêu cầu sửa", người duyệt chọn:
  * **Giữ mốc gửi cũ:** Bài có nội dung thực chất, chỉ cần sửa nhỏ.
  * **Đặt lại mốc gửi (`reset_submit: true` → `submitted_at = null`):** Bài rỗng/qua loa để giữ chỗ. Mốc gửi tính lại từ lần gửi sau. Bản ghi `request_changes` khi đó có `content` bắt đầu bằng tiền tố **`[RESET_SUBMIT]`** để Dòng thời gian công việc hiển thị rõ cho cả nhóm.
* **Xét đúng hạn / trễ hạn:** So sánh `submitted_at` với `deadline` (không dùng thời điểm bấm "Duyệt đạt", tránh người duyệt chậm làm người làm bị trễ oan).
* **Đổi deadline:** Theo dòng `edit_deadline` ở bảng 2.2. Mỗi lần đổi ghi bản ghi `edit` với nội dung `"<hạn cũ> → <hạn mới>"` (dạng `YYYY-MM-DD`). Đã từng gửi duyệt (kể cả bị đặt lại mốc) thì không đổi hạn được nữa.
* **Cảnh báo tự động trên UI:**
  * Còn dưới 24 giờ trước `deadline` (và `submitted_at == null`): Nhãn vàng **Sắp đến hạn**.
  * Quá `deadline` (`submitted_at == null` hoặc `submitted_at > deadline`): Nhãn đỏ **Quá hạn**.

### 2.4. Cơ chế Duyệt chéo
* **Vai trò trong nhóm (`role`, 3 cấp):** `leader` (Trưởng nhóm, **duy nhất**, chính là `projects.owner_id`), `reviewer` (Người duyệt), `member` (Thành viên).
* **"Công việc của trưởng nhóm"** = công việc có `assignee_id === projects.owner_id`.
* **Cấm tự duyệt tuyệt đối:** Không ai được "Duyệt đạt" / "Yêu cầu sửa" công việc mà mình là `assignee_id`. Chặn ở cả UI và Server API.
* **Quyền duyệt theo role HIỆN TẠI:** Server đọc role của người bấm từ `project_members` ngay lúc bấm. Bị hạ role thì mất quyền ngay, không cần sửa các công việc cũ.
  * **Công việc của member/reviewer:** người có role `leader` hoặc `reviewer` được duyệt.
  * **Công việc của trưởng nhóm (trưởng nhóm gánh team):** **bất kỳ thành viên nào khác** trong nhóm (kể cả `member`) được duyệt.
* **`reviewer_id` (người duyệt chính):** chỉ để hiển thị và nhắc tên trên UI, **không** quyết định quyền duyệt.
  * Công việc của member/reviewer: server luôn đặt `reviewer_id = owner_id`.
  * Công việc của trưởng nhóm: tùy chọn (chọn trong modal "Tạo công việc"), mặc định `null` (UI hiển thị "Cả nhóm"). Lệnh giao việc trong chat luôn để `null`.
* **Tự duyệt sau 48 giờ (chỉ công việc của trưởng nhóm):** Nếu công việc ở `in_review` mà **bản ghi `submit` gần nhất** đã quá **48 giờ** (tính theo `task_updates.created_at`, **không** dùng `tasks.submitted_at`) và chưa ai duyệt, cron tự chuyển sang `done` (cập nhật có điều kiện như 2.2), ghi bản ghi `approve` với `user_id = null`, `content = "[AUTO_APPROVE]"`, và bot báo vào chat. Mốc `submitted_at` giữ nguyên.
* **Công thức quyền duyệt (Server API):**
  ```js
  // myRole đọc từ project_members lúc bấm; không có dòng → 403
  const isLeaderTask = task.assignee_id === project.owner_id;
  const canReview = user.id !== task.assignee_id &&
    (isLeaderTask || ['leader', 'reviewer'].includes(myRole));
  ```

### 2.5. Ai được tạo Công việc
* `leader` và `reviewer`: giao việc cho bất kỳ ai trong nhóm.
* `member`: chỉ được tạo công việc **giao cho trưởng nhóm** (ghi hộ việc của trưởng nhóm), không được giao cho người khác hay cho chính mình.

### 2.6. Khung Chat làm việc & Giao việc từ Chat
1. **Mention:** Gõ `@` ở **mọi tin nhắn** đều hiện popup chọn thành viên. Client gửi kèm `mention_ids` (danh sách `user_id` chọn từ popup). Server bỏ id không thuộc nhóm. Hệ thống nhận diện người bằng id, không bằng tên (tránh nhầm người trùng tên). Gõ tay `@Tên` mà không chọn từ popup thì **không** được tính là mention.
2. **Giao việc bằng cú pháp nhanh:** `/giaoviec @Tên | Nội dung công việc | DD/MM` hoặc `/task @Name | Task content | DD/MM` (hai lệnh giống hệt nhau, không phân biệt hoa thường).
   * Kiểm tra **trước khi** tạo, sai bất kỳ điều nào thì bot trả lời hướng dẫn cú pháp (`bot.command_syntax`) và không tạo công việc:
     * Tách bằng `|` ra **ít nhất 3 phần**; phần đầu bắt đầu bằng `@`; phần giữa (nội dung) không rỗng; phần cuối đúng dạng `DD/MM`.
     * `mention_ids` có **đúng 1** người (người nhận việc).
   * Tách lệnh (nội dung được phép chứa dấu `|`):
     ```js
     const parts = body.split('|');           // body = phần sau "/giaoviec" hoặc "/task"
     const date = parts.pop().trim();
     const title = parts.slice(1).join('|').trim();
     ```
   * Lỗi ngày (`date_past`) hoặc lỗi quyền (2.5) → bot trả lời đúng thông báo lỗi đó.
   * Hợp lệ: tạo công việc với `title`, `description = null`, năm suy theo 2.3, `reviewer_id` theo 2.4. Sau đó bot gửi thẻ công việc (`linked_task_id`) vào chat.
3. **Chuyển tin nhắn thành việc:** Nút **"Tạo công việc"** trên một tin nhắn mở modal giao việc, điền sẵn nội dung vào `title`. Modal có: tiêu đề, mô tả, người làm, ngày hạn (chọn lịch, gửi `YYYY-MM-DD`), người duyệt (chỉ hiện khi người làm là trưởng nhóm).
4. **Bot thông báo tự động** (`sender_id = null`, `interaction_score = 0`).
   * **Cách làm đơn giản đã chọn:** bot **lưu sẵn câu tiếng Việt** vào `content` (lấy mẫu từ `vi.js`, khóa `bot.*`). Người dùng giao diện tiếng Anh vẫn thấy câu tiếng Việt của bot, nhưng thẻ công việc đính kèm (`linked_task`) hiển thị theo ngôn ngữ đang chọn. Không dịch lại tin cũ.
   | Sự kiện | Khóa từ điển | `linked_task_id` |
   | :--- | :--- | :--- |
   | Công việc mới | `bot.task_created` | Có |
   | Gửi duyệt | `bot.task_submitted` | Có |
   | Duyệt đạt | `bot.task_approved` | Có |
   | Tự duyệt 48h | `bot.task_auto_approved` | Có |
   | Sai cú pháp lệnh | `bot.command_syntax` | Không |
   | Lỗi khác của lệnh | `errors.<mã lỗi>` | Không |
5. **File đính kèm:** Chỉ thành viên trong nhóm xem được (xem 5.2). Tin chỉ có file thì UI tự điền `content` bằng tên file.

### 2.7. Thuật toán Server-side tính điểm tương tác (`interaction_score`)
Chạy tại **`POST /api/messages`** bằng quyền Server. Điểm này **chỉ dùng để xét chuyên cần** (2.8).

* **Chuẩn hóa chuỗi:** `const cleanContent = content.trim().replace(/\s+/g, ' ');` Rỗng sau chuẩn hóa → `400`.
* **Đính kèm:** Server tự đặt `has_attachment = true` nếu có `attachment_url` hợp lệ (5.2) **hoặc** trong nội dung có ít nhất một từ đọc được bằng `new URL(...)` với giao thức `http:`/`https:`. Bỏ qua giá trị client gửi lên.
* **0 điểm khi có một trong các điều kiện:**
  * Tin của bot hoặc tin là lệnh giao việc (`/giaoviec`, `/task`) — người giao việc đã được ghi nhận qua công việc.
  * `cleanContent.length < 10` (VD: `"ok"`, `"ừ"`, `"haha"`).
  * Gửi cách tin **hợp lệ** gần nhất (`interaction_score > 0`) của chính người đó trong nhóm **dưới 10 giây** (theo timestamp Database).
  * `cleanContent` trùng y nguyên tin ngay trước đó của chính người đó trong nhóm.
* **Tin hợp lệ (tối đa 5 điểm/tin):**
  * Điểm cơ bản: **+1**.
  * `mention_ids` (sau khi lọc) có ít nhất 1 người **khác người gửi**: **+1**.
  * `reply_to_id` trỏ tới tin trong cùng nhóm, do **người khác** gửi (không phải chính mình, không phải bot): **+1**. `reply_to_id` không thuộc nhóm → `400`.
  * `has_attachment == true`: **+2**.

### 2.8. Công thức điểm đóng góp (Dashboard)
* **Tiến độ công việc (`task_percent`):**
  * Nếu tổng số công việc giao cho A `= 0` → `0%`, UI hiển thị nhãn *"Chưa có việc"*.
  * Ngược lại: `Số công việc 'done' của A / Tổng số công việc giao cho A × 100%`.
* **Chuyên cần (`attendance_percent`, kiểu điểm danh):**
  * Tuần tính từ **thứ Hai 00:00 đến Chủ Nhật 23:59:59 giờ VN** (dùng `weekStartVN`), bắt đầu từ tuần chứa `projects.created_at`.
  * A **"có mặt"** trong một tuần nếu tổng `interaction_score` của A trong tuần đó **≥ 5**.
  * **Tổng số tuần** = số tuần đã kết thúc + 1 nếu tuần hiện tại A đã đạt "có mặt" (tuần đang chạy chưa đạt thì chưa tính, để không bị trừ oan giữa tuần).
  * Nếu tổng số tuần `= 0` → `0%`. Ngược lại: `Số tuần có mặt / Tổng số tuần × 100%`.
  * Chat nhiều hơn mức 5 điểm/tuần **không** được cộng thêm, nên cày spam là vô ích.
* **Điểm tổng (`total_score`):** `0.8 × task_percent + 0.2 × attendance_percent`.
* **Làm tròn:** cả 3 con số làm tròn 1 chữ số thập phân, chỉ làm tròn ở bước cuối.
* Mọi thành viên trong nhóm đều xem được Dashboard của cả nhóm.

---

## 3. Cấu trúc Cơ sở dữ liệu (Database Schema - 6 Bảng chuẩn)

### Bảng 1: `users` (Người dùng)
| Tên cột | Kiểu dữ liệu | Ràng buộc / Mô tả |
| :--- | :--- | :--- |
| `id` | `uuid` | Khóa chính (khớp `auth.users.id` của Supabase) |
| `full_name` | `text` | `NOT NULL` - Tên hiển thị |
| `email` | `text` | `UNIQUE, NOT NULL` - Email đăng nhập |
| `avatar_url` | `text` | `nullable` - Link ảnh đại diện |

> Đăng nhập bằng **email + mật khẩu** (Supabase Auth). Khi đăng ký, client gửi `full_name` trong `options.data`. Tech Lead tạo trigger trên `auth.users` để tự thêm dòng vào `users` (lấy `full_name` từ `raw_user_meta_data`).

### Bảng 2: `projects` (Nhóm / Dự án)
| Tên cột | Kiểu dữ liệu | Ràng buộc / Mô tả |
| :--- | :--- | :--- |
| `id` | `uuid` | Khóa chính |
| `name` | `text` | `NOT NULL` - Tên dự án / nhóm |
| `invite_code` | `text` | `UNIQUE, NOT NULL` - Mã mời dạng `TF-` + 4 số (VD: `TF-8899`) |
| `owner_id` | `uuid` | Khóa ngoại → `users.id` (Người tạo nhóm = trưởng nhóm duy nhất) |
| `created_at` | `timestamptz` | `DEFAULT now()` - Mốc bắt đầu tính tuần chuyên cần |

### Bảng 3: `project_members` (Thành viên nhóm)
| Tên cột | Kiểu dữ liệu | Ràng buộc / Mô tả |
| :--- | :--- | :--- |
| `id` | `uuid` | Khóa chính |
| `project_id` | `uuid` | Khóa ngoại → `projects.id` `ON DELETE CASCADE` |
| `user_id` | `uuid` | Khóa ngoại → `users.id` *(Ràng buộc `UNIQUE (project_id, user_id)`)* |
| `role` | `text` | Enum: `'leader'` \| `'reviewer'` \| `'member'` |

### Bảng 4: `tasks` (Công việc)
| Tên cột | Kiểu dữ liệu | Ràng buộc / Mô tả |
| :--- | :--- | :--- |
| `id` | `uuid` | Khóa chính |
| `project_id` | `uuid` | Khóa ngoại → `projects.id` `ON DELETE CASCADE` |
| `title` | `text` | `NOT NULL` - Tiêu đề công việc |
| `description` | `text` | `nullable` - Mô tả yêu cầu bàn giao |
| `assignee_id` | `uuid` | `NOT NULL`, Khóa ngoại → `users.id` (Người được giao làm) |
| `reviewer_id` | `uuid` | `nullable`, Khóa ngoại → `users.id` (Người duyệt chính, chỉ để hiển thị, xem 2.4) |
| `status` | `text` | Enum: `'todo'` \| `'in_progress'` \| `'in_review'` \| `'needs_changes'` \| `'done'`, `DEFAULT 'todo'` |
| `deadline` | `timestamptz` | `NOT NULL` - Hạn chót (23:59:59 giờ VN) |
| `submitted_at` | `timestamptz` | `nullable` - Mốc gửi duyệt đóng băng để xét trễ hạn |
| `created_at` | `timestamptz` | `DEFAULT now()` |

### Bảng 5: `task_updates` (Lịch sử công việc - vẽ Dòng thời gian công việc)
| Tên cột | Kiểu dữ liệu | Ràng buộc / Mô tả |
| :--- | :--- | :--- |
| `id` | `uuid` | Khóa chính |
| `task_id` | `uuid` | Khóa ngoại → `tasks.id` `ON DELETE CASCADE` |
| `user_id` | `uuid` | `nullable`, Khóa ngoại → `users.id` (Người thực hiện; `null` = hệ thống tự duyệt) |
| `action_type` | `text` | Enum: `'update'` \| `'submit'` \| `'approve'` \| `'request_changes'` \| `'edit'` |
| `content` | `text` | `NOT NULL` - Nội dung tiến độ / lý do yêu cầu sửa / thay đổi hạn (`submit`, `approve` dùng chuỗi rỗng nếu người dùng không nhập). Tiền tố đặc biệt: `[RESET_SUBMIT]`, `[AUTO_APPROVE]` — UI đổi tiền tố thành nhãn theo từ điển |
| `attachment_url` | `text` | `nullable` - Đường dẫn file Storage (5.2) hoặc link ngoài `http(s)` (Google Docs/Figma) |
| `created_at` | `timestamptz` | `DEFAULT now()` |

### Bảng 6: `messages` (Tin nhắn khung Chat)
| Tên cột | Kiểu dữ liệu | Ràng buộc / Mô tả |
| :--- | :--- | :--- |
| `id` | `uuid` | Khóa chính |
| `project_id` | `uuid` | Khóa ngoại → `projects.id` `ON DELETE CASCADE` |
| `sender_id` | `uuid` | `nullable`, Khóa ngoại → `users.id` (`null` nếu là Bot hệ thống) |
| `content` | `text` | `NOT NULL` - Nội dung tin nhắn |
| `reply_to_id` | `uuid` | `nullable`, Khóa ngoại → `messages.id` `ON DELETE SET NULL` |
| `linked_task_id` | `uuid` | `nullable`, Khóa ngoại → `tasks.id` `ON DELETE SET NULL` (Nếu là thẻ thông báo công việc) |
| `attachment_url` | `text` | `nullable` - Đường dẫn file trong Storage (5.2) |
| `has_attachment` | `boolean` | `DEFAULT false` - Server tự đặt (xem 2.7) |
| `interaction_score` | `integer` | `DEFAULT 0` - Điểm do Server API tính (0 đến 5) |
| `created_at` | `timestamptz` | `DEFAULT now()` |

### Index (tạo cùng lúc với bảng)
```sql
CREATE INDEX idx_messages_project_created ON public.messages (project_id, created_at DESC);
CREATE INDEX idx_tasks_project_assignee ON public.tasks (project_id, assignee_id);
CREATE INDEX idx_task_updates_task_created ON public.task_updates (task_id, created_at ASC);
```

---

## 4. API Server (`src/app/api/`)

### 4.1. Nguyên tắc chung
* **Đọc trực tiếp, ghi qua API:** `src/services/` **đọc** dữ liệu bằng `supabaseClient` (RLS lo phần chặn) và **mọi thao tác ghi** đều gọi `/api/...`. Không ghi thẳng vào database từ trình duyệt (trừ upload file 5.2 và sửa hồ sơ của chính mình).
* **Xác thực dùng chung (`src/app/api/_lib/auth.js`)**, mọi API (trừ cron) gọi đầu tiên:
  ```js
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  if (!user) return 401;
  // Nếu API có project_id: đọc role từ project_members (project_id, user.id), không có → 403
  ```
  Client lấy token bằng `supabase.auth.getSession()` → `session.access_token`.
* Server **bỏ qua** mọi `user_id` / `sender_id` / `has_attachment` / `interaction_score` / `submitted_at` / `status` client gửi lên. Danh tính luôn lấy từ token.
* **Kết quả trả về:** thành công trả object đúng shape Mục 6 (`200`/`201`). Lỗi trả `{ error: "<mã lỗi>" }` — **mã lỗi tiếng Anh**, không trả câu chữ. UI hiển thị `t('errors.<mã lỗi>')`.

| HTTP | Mã lỗi | Khi nào |
| :--- | :--- | :--- |
| `400` | `invalid_input` | Thiếu / sai dữ liệu, đường dẫn file sai nhóm |
| `400` | `date_past` | Ngày hạn chót đã qua |
| `401` | `unauthorized` | Chưa đăng nhập / token hết hạn |
| `403` | `forbidden` | Không thuộc nhóm hoặc không có quyền (gồm tự duyệt) |
| `404` | `not_found` | Không tìm thấy nhóm / công việc / mã mời |
| `409` | `invalid_transition` | Hành động không hợp lệ với trạng thái hiện tại (bảng 2.2) |
| `409` | `state_changed` | Vừa có người khác thay đổi, cần tải lại |

### 4.2. Danh sách endpoint
| Endpoint | Body | Trả về | Việc làm |
| :--- | :--- | :--- | :--- |
| `POST /api/projects` | `{ name }` | `project` | Tạo nhóm, sinh `invite_code` (`TF-` + 4 số, trùng thì sinh lại), thêm người tạo vào `project_members` role `leader` |
| `POST /api/projects/join` | `{ invite_code }` | `project` | Thêm người dùng vào nhóm role `member`. Đã là thành viên → trả luôn `project` |
| `PATCH /api/projects/role` | `{ project_id, user_id, role }` | `project` | Chỉ `leader`. `role` chỉ nhận `reviewer` \| `member`, không đổi được role của chính mình |
| `POST /api/messages` | `{ project_id, content, reply_to_id?, mention_ids?, attachment_url? }` | `message` | Tính điểm (2.7), xử lý lệnh giao việc (2.6). Tin bot phát sinh đến client qua Realtime |
| `POST /api/tasks` | `{ project_id, title, description?, assignee_id, reviewer_id?, deadline: 'YYYY-MM-DD' }` | `task` | Tạo công việc theo quyền 2.5, `reviewer_id` theo 2.4, bot báo vào chat |
| `PATCH /api/tasks` | `{ task_id, action, content?, attachment_url?, reset_submit?, deadline? }` | `task` | `action` ∈ `start` \| `update` \| `submit` \| `approve` \| `request_changes` \| `edit_deadline`, kiểm tra theo bảng 2.2 |
| `GET /api/cron/auto-approve` | (không) | `{ approved: n }` | Chỉ chạy khi header `Authorization: Bearer ${CRON_SECRET}` đúng. Tự duyệt theo 2.4 |

> **Cron Vercel:** khai báo trong `vercel.json`. Gói Hobby chỉ cho chạy 1 lần/ngày, nên thực tế công việc của trưởng nhóm được tự duyệt trong khoảng 48 đến 72 giờ. Gói Pro chạy mỗi giờ được.

---

## 5. Bảo mật dữ liệu (RLS & Storage)

### 5.1. Row Level Security (Tech Lead)
Bật RLS cho **cả 6 bảng**. Trình duyệt **chỉ được đọc**, mọi thao tác ghi đi qua `/api` bằng `supabaseAdmin`.
```sql
alter table messages enable row level security; -- làm tương tự cho 6 bảng
create policy "member_read" on messages for select
using (project_id in (select project_id from project_members where user_id = auth.uid()));
-- KHÔNG tạo policy insert/update/delete cho messages, tasks, task_updates, projects, project_members
```
| Bảng | Được đọc (SELECT) | Được ghi từ trình duyệt |
| :--- | :--- | :--- |
| `users` | Chính mình và người cùng nhóm | Chỉ `UPDATE` dòng của chính mình (`full_name`, `avatar_url`) |
| `projects`, `project_members` | Thành viên của nhóm đó | Không |
| `tasks`, `messages` | Thành viên của nhóm (theo `project_id`) | Không |
| `task_updates` | Thành viên của nhóm chứa công việc đó | Không |

Supabase Realtime tự tuân theo RLS, nên mỗi người chỉ nhận tin của nhóm mình.

### 5.2. Storage (bucket `teamflow-attachments`)
* Bucket **private**. File lưu theo đường dẫn `{project_id}/{uuid}-{tên_file}`.
* **Giới hạn đặt trên chính bucket** (không chỉ kiểm tra ở client):
  ```sql
  UPDATE storage.buckets
  SET file_size_limit = 10485760,
      allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/zip']
  WHERE id = 'teamflow-attachments';
  ```
* Policy trên `storage.objects`: chỉ thành viên nhóm (`project_id` = thư mục đầu tiên của đường dẫn) mới được upload và đọc.
* **Server kiểm tra đường dẫn:** mọi `attachment_url` gửi lên API nếu **không** bắt đầu bằng `http://`/`https://` thì phải khớp `^{project_id}/[0-9a-f-]{36}-.+$` của đúng nhóm đó, sai → `400 invalid_input`. (`attachment_url` của `messages` chỉ nhận đường dẫn Storage.)
* Database lưu **đường dẫn** file, không lưu link công khai. Khi xem, gọi `createSignedUrl` (hết hạn sau **1 giờ**).

### 5.3. Biến môi trường
* Tuyệt đối không đặt tiền tố `NEXT_PUBLIC_` cho `SUPABASE_SERVICE_ROLE_KEY` và `CRON_SECRET`.
* Chỉ import `supabaseAdmin.js` bên trong `src/app/api/`.

---

## 6. Shape dữ liệu chuẩn (`src/data/mockData.js`)

Mọi hàm trong `src/services/` phải trả về đúng các shape dưới đây. Tech Lead viết `mockData.js` theo mục này **trước** khi Thành viên 2 và 3 bắt đầu, và có ít nhất 1 mẫu cho **mỗi** trạng thái công việc, 1 tin bot, 1 tin có file, 1 công việc của trưởng nhóm.

```js
// Người dùng thu gọn, dùng lồng trong các object khác
user: { id, full_name, avatar_url }

project: {
  id, name, invite_code, owner_id, created_at,
  my_role: 'leader' | 'reviewer' | 'member',
  members: [{ user_id, full_name, avatar_url, role }]
}

task: {
  ...cột bảng tasks,
  assignee: { id, full_name, avatar_url },
  reviewer: { id, full_name, avatar_url } | null,         // null với công việc của trưởng nhóm = "Cả nhóm"
  updates: [{ ...cột bảng task_updates, user: { id, full_name } | null }]  // sắp xếp cũ → mới; user null = hệ thống
}

message: {
  ...cột bảng messages,
  sender: { id, full_name, avatar_url } | null,            // null = Bot
  linked_task: { id, title, status, deadline } | null
}

stats: [{
  user_id, full_name, avatar_url,
  done, total, task_percent,                // total = 0 → UI hiển thị "Chưa có việc"
  present_weeks, total_weeks, attendance_percent,
  total_score                               // 0.8 × task_percent + 0.2 × attendance_percent
}]
```
* Thời gian luôn là chuỗi ISO 8601 như Supabase trả về. UI tự đổi sang giờ Việt Nam khi hiển thị.
* Danh sách công việc sắp xếp theo `deadline` tăng dần. Danh sách tin nhắn sắp xếp cũ → mới (tải 50 tin gần nhất).
* **Realtime:** `chatService` nghe sự kiện thêm dòng mới của `messages` theo `project_id`. Sự kiện chỉ có cột thô, nên khi nhận được thì đọc lại đúng tin đó kèm `sender`, `linked_task` rồi mới đưa cho UI.

---

## 7. Giao diện song ngữ (i18n)

### 7.1. Cách làm
* Hai file từ điển `src/locales/vi.js` và `src/locales/en.js` (Tech Lead tạo), cùng cấu trúc khóa, mỗi file `export default { ... }`.
* `src/lib/i18n.js` (Tech Lead): hook `useT()` trả về hàm `t('khóa', { tham_số })` và `setLang('vi' | 'en')`. Ngôn ngữ mặc định `vi`, lưu lựa chọn vào `localStorage`. Thiếu khóa ở `en` thì lấy `vi`.
* **UI không viết chữ cứng.** Mọi chữ hiển thị đều qua `t(...)`. Trạng thái, role, mã lỗi hiển thị bằng `t('status.' + task.status)`, `t('role.' + role)`, `t('errors.' + error)`.
* Nút chuyển ngôn ngữ **VI / EN** đặt ở thanh trên cùng (Thành viên 2).
* Thành viên 2 được thêm khóa mới vào **cả hai** file từ điển (khóa phải có ở cả hai). Không đổi tên khóa đã có trong bảng 7.3.
* Không dịch: nội dung người dùng tự gõ, tên công việc, tin bot đã lưu (xem 2.6 mục 4).

### 7.2. Định dạng hiển thị
* Ngày giờ: `vi` → `dd/MM/yyyy HH:mm`; `en` → `MMM d, yyyy h:mm a`. Luôn theo giờ VN.
* Phần trăm: 1 chữ số thập phân (`vi` dùng dấu phẩy `85,5%`, `en` dùng dấu chấm `85.5%`).

### 7.3. Từ điển chuẩn (khóa bắt buộc)

| Khóa | Tiếng Việt (`vi`) | English (`en`) |
| :--- | :--- | :--- |
| `task` | Công việc | Task |
| `action.start` | Bắt đầu | Start |
| `action.update` | Cập nhật tiến độ | Progress update |
| `action.submit` | Gửi duyệt | Send for review |
| `action.approve` | Duyệt đạt | Approved |
| `action.request_changes` | Yêu cầu sửa | Needs changes |
| `action.edit` | Đổi hạn chót | Deadline changed |
| `action.create_task` | Tạo công việc | Create task |
| `timeline` | Dòng thời gian công việc | Timeline |
| `status.todo` | Chưa làm | To do |
| `status.in_progress` | Đang làm | In progress |
| `status.in_review` | Chờ duyệt | In review |
| `status.needs_changes` | Cần sửa | Needs changes |
| `status.done` | Hoàn thành | Done |
| `role.leader` | Trưởng nhóm | Leader |
| `role.reviewer` | Người duyệt | Reviewer |
| `role.member` | Thành viên | Member |
| `stats.task_progress` | Tiến độ công việc | Task progress |
| `stats.attendance` | Chuyên cần | Attendance |
| `stats.total_score` | Điểm tổng | Total score |
| `stats.no_tasks` | Chưa có việc | No tasks yet |
| `deadline.due_soon` | Sắp đến hạn | Due soon |
| `deadline.overdue` | Quá hạn | Overdue |
| `reviewer.whole_team` | Cả nhóm | Whole team |
| `review.keep_submit` | Giữ mốc gửi cũ | Keep submission time |
| `review.reset_submit` | Đặt lại mốc gửi | Reset submission time |
| `tag.reset_submit` | Đã đặt lại mốc gửi | Submission time reset |
| `tag.auto_approve` | Tự duyệt do không ai duyệt sau 48 giờ | Auto-approved after 48 hours without review |
| `bot.task_created` | 📌 Việc mới cho {name}: {title} | 📌 New task for {name}: {title} |
| `bot.task_submitted` | 📤 {name} đã gửi duyệt: {title} | 📤 {name} sent for review: {title} |
| `bot.task_approved` | ✅ {title} đã hoàn thành | ✅ {title} is done |
| `bot.task_auto_approved` | ✅ {title} tự hoàn thành do không ai duyệt sau 48 giờ | ✅ {title} auto-approved after 48 hours without review |
| `bot.command_syntax` | Cú pháp đúng: /giaoviec @Tên (chọn từ gợi ý) \| Nội dung công việc \| DD/MM | Correct syntax: /task @Name (pick from list) \| Task content \| DD/MM |
| `errors.invalid_input` | Dữ liệu không hợp lệ | Invalid input |
| `errors.date_past` | Ngày hạn chót đã qua | The deadline date has passed |
| `errors.unauthorized` | Vui lòng đăng nhập lại | Please sign in again |
| `errors.forbidden` | Bạn không có quyền thực hiện việc này | You don't have permission to do this |
| `errors.not_found` | Không tìm thấy | Not found |
| `errors.invalid_transition` | Không thể thực hiện ở trạng thái hiện tại | Not allowed in the current status |
| `errors.state_changed` | Công việc vừa thay đổi, vui lòng tải lại trang | This task just changed, please reload |

> Khóa `bot.*` và `errors.*` của `vi.js` cũng được server dùng (import trực tiếp từ `src/locales/vi.js`) để soạn tin bot.

---

## 8. Phân công công việc & Cấu trúc thư mục (Next.js App Router)

### 8.1. Cấu trúc thư mục chuẩn
```text
teamflow/
├── SPEC.md                        # File đặc tả chuẩn này
├── vercel.json                    # [Tech Lead] Khai báo cron /api/cron/auto-approve
├── .env.local                     # NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET
├── supabase/schema.sql            # [Tech Lead] Toàn bộ bảng, index, trigger, RLS, cấu hình bucket (chạy lại được từ đầu)
├── tests/                         # [Thành viên 3] Test tự động (Vitest), xem 8.4
└── src/
    ├── lib/                       # [Tech Lead]
    │   ├── supabaseClient.js      # Dùng cho Client/Frontend (Anon Key)
    │   ├── supabaseAdmin.js       # Chỉ dùng trong src/app/api/ (Service Role Key)
    │   ├── storage.js             # uploadFile(projectId, file) → path; getFileUrl(path) → signed URL 1 giờ
    │   ├── time.js                # Các hàm thời gian giờ VN (2.0), dùng chung cho api/ và services/
    │   ├── auth.js                # AuthProvider + useAuth() → { user, session, loading }: giữ trạng thái đăng nhập
    │   └── i18n.js                # useT(), t(), setLang() (Mục 7)
    ├── locales/                   # [Tech Lead tạo; Thành viên 2 được thêm khóa]
    │   ├── vi.js
    │   └── en.js
    ├── data/
    │   └── mockData.js            # [Tech Lead] Dữ liệu mẫu đúng shape Mục 6
    ├── app/                       # [Tech Lead quản lý routing] & [Thành viên 3 quản lý thư mục api/]
    │   ├── layout.js              # [Tech Lead] Root layout + Tailwind + Auth Provider + Language Provider
    │   ├── page.js                # [Tech Lead] Trang chủ / Điều hướng
    │   ├── login/page.js          # [Tech Lead] Import LoginView
    │   ├── dashboard/page.js      # [Tech Lead] Import DashboardView
    │   ├── project/[id]/page.js   # [Tech Lead] Import WorkspaceView
    │   └── api/                   # [Thành viên 3]
    │       ├── _lib/auth.js       # Hàm xác thực dùng chung (4.1)
    │       ├── _lib/scoring.js    # Hàm thuần tính interaction_score (2.7) và tách lệnh giao việc (2.6), để viết test
    │       ├── projects/route.js  # Tạo nhóm
    │       ├── projects/join/route.js
    │       ├── projects/role/route.js
    │       ├── messages/route.js  # Chấm điểm, xử lý /giaoviec và /task, bot
    │       ├── tasks/route.js     # Tạo công việc + các hành động theo bảng 2.2
    │       └── cron/auto-approve/route.js  # Tự duyệt công việc của trưởng nhóm quá 48h
    ├── components/                # [Thành viên 2] TaskCard, ChatBubble, TaskTimeline, MentionPopup, LanguageSwitch...
    ├── views/                     # [Thành viên 2] LoginView, DashboardView, WorkspaceView
    └── services/                  # [Thành viên 3] Đọc bằng supabaseClient, ghi qua /api (kèm token), Realtime
        ├── authService.js         # signUp(email, password, full_name), signIn(email, password), signOut(), getSession()
        ├── projectService.js
        ├── taskService.js
        ├── chatService.js
        └── statsService.js        # Tính stats (2.8) từ tasks + messages, dùng time.js
```

### 8.2. Trách nhiệm từng thành viên
1. **Tech Lead (Kiến trúc & Hạ tầng):**
   * Khởi tạo repo **Next.js (App Router) + Tailwind CSS**, kết nối Vercel.
   * Viết `supabase/schema.sql`: 6 bảng khớp Mục 3 (gồm `ON DELETE` và index), trigger tạo `users`, **RLS theo 5.1**, bucket private + giới hạn + policy Storage theo 5.2.
   * Viết `src/lib/` (gồm `storage.js`, `time.js`, `i18n.js`), `src/locales/vi.js` + `en.js` với đủ khóa bảng 7.3, `vercel.json`, routing trong `src/app/`.
   * **Ưu tiên số 1:** viết `mockData.js` theo Mục 6 và hai file từ điển trước khi hai thành viên kia bắt đầu.
2. **Thành viên 2 (100% UI - Chỉ sửa `src/components/`, `src/views/` và thêm khóa vào `src/locales/`):**
   * `WorkspaceView`: Bảng công việc (nhãn Sắp đến hạn / Quá hạn), Modal Chi tiết công việc (Dòng thời gian công việc từ `task_updates`, hiển thị nhãn cho tiền tố `[RESET_SUBMIT]`, `[AUTO_APPROVE]` và bản ghi `edit`), form Cập nhật tiến độ, nút Bắt đầu / Gửi duyệt / Duyệt đạt / Yêu cầu sửa (ẩn theo bảng 2.2 và quyền 2.4), tùy chọn giữ/đặt lại mốc gửi khi yêu cầu sửa, Khung Chat (popup `@` cho mọi tin nhắn, thẻ công việc nhúng, mở file qua signed URL), modal "Tạo công việc" (2.6 mục 3).
   * `WorkspaceView` — tab **Tổng quan** (tab đầu tiên, mở mặc định): bảng 3 cột kiểu Kanban, chỉ đọc, không kéo thả. **Chưa làm** = `todo`; **Đang làm** = `in_progress`, `in_review`, `needs_changes` (mỗi thẻ có nhãn trạng thái để phân biệt); **Hoàn thành** = `done`. Mỗi cột ghi số việc, thẻ sắp theo hạn chót như danh sách. Bấm thẻ mở đúng Modal Chi tiết công việc như tab Công việc. Không thêm cột database, dùng lại dữ liệu đang có.
   * `DashboardView`: so sánh Tiến độ công việc, Chuyên cần và cột **Điểm tổng** của từng thành viên.
   * `LoginView`: đăng nhập / đăng ký (email, mật khẩu, họ tên) qua `authService`, tạo nhóm hoặc nhập `invite_code`. Biết ai đang đăng nhập bằng `useAuth()`.
   * Nút chuyển ngôn ngữ VI / EN. Mọi chữ qua `t(...)`.
   * Chỉ dùng hàm trong `src/services/` (hoặc `mockData.js` khi chưa có service), không gọi Supabase trực tiếp.
3. **Thành viên 3 (100% Logic & Bảo mật API - Chỉ sửa `src/app/api/`, `src/services/` và `tests/`):**
   * Viết toàn bộ endpoint Mục 4 theo đúng bảng 2.2, quyền 2.4/2.5, thuật toán 2.7, mã lỗi 4.1.
   * `statsService.js` tính `stats` theo 2.8 (an toàn khi mẫu số bằng 0).
   * `authService.js`: đăng ký (gửi `full_name` trong `options.data`), đăng nhập, đăng xuất, lấy phiên — gọi Supabase Auth qua `supabaseClient`. Lỗi trả về mã lỗi để UI dịch bằng `t('errors.' + mã)`.
   * Các service khác gọi API kèm header `Authorization: Bearer <access_token>` và trả về đúng shape Mục 6.
   * Cần thêm hàm vào `src/lib/` thì nhờ Tech Lead, không tự sửa.

### 8.3. Quy tắc vận hành
* **Server/Client Component (Thành viên 2):** Luôn thêm `"use client"` ở dòng đầu file trong `src/views/` và component có tương tác (`useState`, `useEffect`, `onClick`). Dùng `<Link>` của `next/link` thay `<a>` khi chuyển trang nội bộ.
* **Contract-First:** Mọi hàm trong `src/services/` trả về đúng shape Mục 6 để chuyển từ dữ liệu mẫu sang dữ liệu thật không làm vỡ UI.
* **Thứ tự ưu tiên khi làm:** (1) `schema.sql` + RLS 5.1 + `mockData.js` + từ điển → (2) xác thực API 4.1 → (3) bảng trạng thái 2.2 + quyền duyệt 2.4 → (4) chấm điểm, lệnh giao việc, thống kê. Các phần còn lại làm sau.

### 8.4. Test tự động bắt buộc (Thành viên 3, dùng Vitest)
Viết test cho các hàm thuần trong `src/lib/time.js` và `src/app/api/_lib/scoring.js`, tối thiểu các ca:
* Gửi duyệt lúc **23:59 giờ VN** ngày hạn → đúng hạn; lúc **00:30 giờ VN** ngày hôm sau → trễ hạn.
* Đang **tháng 12**, nhập `15/01` → tháng 1 năm sau. Đang tháng 11, nhập `01/11` (đã qua) → `date_past`. Nhập `31/02` → lỗi cú pháp.
* Tin gửi lúc **Chủ Nhật 23:30 giờ VN** và **thứ Hai 00:30 giờ VN** rơi vào 2 tuần khác nhau.
* Trưởng nhóm gửi duyệt, bị yêu cầu sửa (giữ mốc), **gửi lại lần 2**: cron chưa tự duyệt khi bản ghi `submit` mới nhất chưa đủ 48 giờ.
* Chấm điểm: tin < 10 ký tự, gửi trong 10 giây, trùng tin trước, tự tag, tự reply, link giả kiểu `http//abc` → đều không được cộng phần tương ứng; tin đủ điều kiện → tối đa 5 điểm.
* Tách lệnh: `/giaoviec` và `/TASK` đều nhận; thiếu phần; nội dung có dấu `|`; 0 hoặc 2 người được tag.
* Từ điển: mọi khóa trong `vi.js` đều có trong `en.js` và ngược lại.

---

## 9. Định nghĩa "xong" khi ghép code
* Đổi `mockData.js` sang service thật mà UI không phải sửa.
* Không có thao tác ghi nào từ trình duyệt đi thẳng vào database (thử insert từ console phải bị RLS chặn).
* Chuyển VI ↔ EN không còn chữ nào đứng yên một ngôn ngữ (trừ nội dung người dùng gõ và tin bot đã lưu).
* Toàn bộ test 8.4 chạy qua.

---

## 10. Lịch sử thay đổi

### v3.3 (so với v3.2)
1. **Tab Tổng quan** trong trang nhóm (xem 8.2, `WorkspaceView`): bảng 3 cột Chưa làm / Đang làm / Hoàn thành giống GitHub Projects, để nhìn nhanh tiến độ thay vì danh sách dài. Chỉ đổi giao diện: không đổi database, API hay quy tắc trạng thái. Thêm một khóa từ điển `workspace.tab_overview`; tên cột dùng lại `status.todo`, `status.in_progress`, `status.done`.

### v3.2 (so với v3.1)
1. **Đổi tên trong code sang tiếng Anh kiểu làm việc nhóm** (bỏ chất GitHub):

   | Cũ | Mới |
   | :--- | :--- |
   | bảng `issues`, `issue_logs` | `tasks`, `task_updates` |
   | `issue_id`, `linked_issue_id` | `task_id`, `linked_task_id` |
   | trạng thái `doing`, `changes_requested` | `in_progress`, `needs_changes` |
   | hành động / log `commit`, `reject` | `update`, `request_changes` |
   | `/api/issues`, `issueService.js` | `/api/tasks`, `taskService.js` |
   | shape `issue.logs`, `message.linked_issue` | `task.updates`, `message.linked_task` |
   | lệnh `/issue` | `/giaoviec` hoặc `/task` |
2. **Song ngữ Việt/Anh:** thêm Mục 7 (từ điển `vi.js`/`en.js`, `useT()`, nút VI/EN). UI không viết chữ cứng. API trả **mã lỗi** thay vì câu tiếng Việt. Tin bot lưu sẵn tiếng Việt (cách đơn giản).
3. **Đăng nhập / tài khoản:** Thành viên 3 viết `src/services/authService.js` (đăng ký, đăng nhập, đăng xuất, lấy phiên); Tech Lead giữ `src/lib/auth.js` (trạng thái đăng nhập dùng chung). UI không gọi Supabase Auth trực tiếp.
4. Đổi tên các thành phần UI theo: Git Graph → Dòng thời gian công việc, Progress Log → Cập nhật tiến độ, Nộp bài → Gửi duyệt, Từ chối → Yêu cầu sửa.

### v3.1 (so với v3)
1. **Múi giờ:** thêm 2.0, mọi tính ngày/tuần theo giờ VN qua `src/lib/time.js`.
2. **Bấm cùng lúc:** đổi trạng thái có điều kiện trạng thái hiện tại, xung đột trả `409`.
3. **Cron 48h:** tính từ bản ghi gửi duyệt gần nhất, không dùng `submitted_at`.
4. **Lệnh giao việc trong chat:** kiểm tra đủ 3 phần, đúng 1 người chọn từ popup, ngày có thật; sai thì bot hướng dẫn.
5. **File:** giới hạn 10MB và loại file đặt trên bucket; server kiểm tra đường dẫn file thuộc đúng nhóm.
6. **Database:** thêm `ON DELETE`, 3 index, file `supabase/schema.sql`.
7. **Deadline:** chỉ cộng năm khi đang tháng 12 và nhập tháng 1/2; ngày đã qua báo lỗi. Không đổi hạn khi đã từng gửi duyệt hoặc đã quá hạn.
8. **Quyền duyệt:** xét theo role hiện tại lúc bấm; `reviewer_id` chỉ để hiển thị. Trưởng nhóm là duy nhất, không chuyển quyền.
9. **Làm rõ để ghép code:** đọc trực tiếp / ghi qua API, kết quả trả về của từng API, tin bot, cách đăng nhập, Realtime, thứ tự sắp xếp, làm tròn số, test tự động và định nghĩa "xong".

### v3 (so với v2)
1. **Bảo mật:** bật RLS cả 6 bảng (trình duyệt chỉ đọc, ghi qua API); API xác thực bằng token, bỏ qua danh tính client gửi lên.
2. **Quyền:** bảng chuyển trạng thái; chỉ người làm được cập nhật/gửi duyệt; chỉ trưởng nhóm/người duyệt tạo công việc (thành viên chỉ ghi hộ việc cho trưởng nhóm); chỉ trưởng nhóm đổi deadline, có ghi lại.
3. **Trưởng nhóm gánh team:** công việc của trưởng nhóm ai khác cũng duyệt được; quá 48h không ai duyệt thì cron tự duyệt và ghi lại.
4. **Điểm:** bỏ "Chat %" chia với cả nhóm, thay bằng **Chuyên cần** theo tuần (≥5 điểm/tuần = có mặt). **Điểm tổng = 80% Tiến độ công việc + 20% Chuyên cần**.
5. **Chống cày điểm:** tự tag, tự reply, gửi trùng nội dung, tin bot, tin lệnh giao việc đều không được điểm. Mention nhận diện bằng `mention_ids`.
6. **Schema:** `messages.attachment_url` mới; `user_id` của lịch sử cho phép `null`; thêm loại `edit`.
7. **API mới:** `/api/projects` (tạo nhóm, vào nhóm, đổi role) và `/api/cron/auto-approve`.
8. **File:** bucket private, chỉ thành viên nhóm xem qua link tạm 1 giờ, tối đa 10MB, chỉ ảnh/PDF/Word/ZIP.
9. **Mục shape dữ liệu chuẩn** cho `mockData.js`.
