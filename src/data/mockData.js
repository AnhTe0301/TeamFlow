// [Tech Lead] Dữ liệu mẫu đúng shape SPEC Mục 6. UI (Thành viên 2) dùng file này cho tới khi có service thật.
// Thời gian tính TƯƠNG ĐỐI theo lúc mở trang, để nhãn "Sắp đến hạn" / "Quá hạn" luôn hiện đúng.
//
// Tình huống có sẵn:
//  - Đủ 5 trạng thái: todo, in_progress, in_review, needs_changes, done
//  - Sắp đến hạn (t1), Quá hạn (t2), Hoàn thành trễ hạn (t7)
//  - Việc của trưởng nhóm: chờ duyệt quá 48h, reviewer "Cả nhóm" (t3); tự duyệt [AUTO_APPROVE] (t6)
//  - Yêu cầu sửa có đặt lại mốc gửi [RESET_SUBMIT] (t4); bản ghi đổi hạn `edit` (t5)
//  - Chat: tin thường, mention, reply, tin có file, lệnh /giaoviec (0 điểm), tin bot, bot báo sai cú pháp, tin quá ngắn
//  - Thành viên chưa có việc (Dũng) → "Chưa có việc"
import { todayVN, toDeadline } from '@/lib/time';

// ---------- Hàm phụ tạo thời gian ----------
const HOUR = 60 * 60 * 1000;
const NOW = Date.now();
const ago = (hours) => new Date(NOW - hours * HOUR).toISOString();
const addDays = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
// Hạn chót = 23:59:59 giờ VN của ngày (hôm nay + n)
const deadlineIn = (days) => new Date(toDeadline(addDays(todayVN(), days))).toISOString();

// ---------- Người dùng ----------
export const users = {
  an:   { id: '11111111-1111-4111-8111-111111111111', full_name: 'Nguyễn Văn An',  avatar_url: null },
  binh: { id: '22222222-2222-4222-8222-222222222222', full_name: 'Trần Thị Bình',  avatar_url: null },
  chi:  { id: '33333333-3333-4333-8333-333333333333', full_name: 'Lê Minh Chi',    avatar_url: null },
  dung: { id: '44444444-4444-4444-8444-444444444444', full_name: 'Phạm Quốc Dũng', avatar_url: null },
};
const { an, binh, chi, dung } = users;
const brief = (u) => ({ id: u.id, full_name: u.full_name }); // user trong task_updates

// Đang đăng nhập với vai trò An (trưởng nhóm) để xem được mọi nút.
export const currentUser = an;

// ---------- Nhóm ----------
const P1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const P2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

export const projects = [
  {
    id: P1,
    name: 'Đồ án Thiết kế phần mềm',
    invite_code: 'TF-8899',
    owner_id: an.id,
    created_at: ago(24 * 24), // 24 ngày trước
    my_role: 'leader',
    members: [
      { user_id: an.id,   full_name: an.full_name,   avatar_url: null, role: 'leader' },
      { user_id: binh.id, full_name: binh.full_name, avatar_url: null, role: 'reviewer' },
      { user_id: chi.id,  full_name: chi.full_name,  avatar_url: null, role: 'member' },
      { user_id: dung.id, full_name: dung.full_name, avatar_url: null, role: 'member' },
    ],
  },
  {
    id: P2,
    name: 'Đồ án Mạng máy tính',
    invite_code: 'TF-1234',
    owner_id: binh.id,
    created_at: ago(24 * 5),
    my_role: 'member',
    members: [
      { user_id: binh.id, full_name: binh.full_name, avatar_url: null, role: 'leader' },
      { user_id: an.id,   full_name: an.full_name,   avatar_url: null, role: 'member' },
    ],
  },
];
export const project = projects[0];

// ---------- Công việc (sắp xếp theo deadline tăng dần khi trả ra) ----------
const T = {
  t1: 'c0000001-0000-4000-8000-000000000001',
  t2: 'c0000002-0000-4000-8000-000000000002',
  t3: 'c0000003-0000-4000-8000-000000000003',
  t4: 'c0000004-0000-4000-8000-000000000004',
  t5: 'c0000005-0000-4000-8000-000000000005',
  t6: 'c0000006-0000-4000-8000-000000000006',
  t7: 'c0000007-0000-4000-8000-000000000007',
};
let n = 0;
const upd = (task_id, user, action_type, content, created_at, attachment_url = null) => ({
  id: `d0000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  task_id, user_id: user?.id ?? null, action_type, content, attachment_url, created_at,
  user: user ? brief(user) : null,
});
const task = (fields) => ({ project_id: P1, description: null, submitted_at: null, updates: [], ...fields,
  assignee_id: fields.assignee.id, reviewer_id: fields.reviewer?.id ?? null });

const allTasks = [
  // t1: Chưa làm, hạn hôm nay → "Sắp đến hạn"
  task({ id: T.t1, title: 'Thiết kế giao diện đăng nhập', assignee: chi, reviewer: an,
    status: 'todo', deadline: deadlineIn(0), created_at: ago(30) }),

  // t2: Đang làm, đã qua hạn 2 ngày → "Quá hạn"
  task({ id: T.t2, title: 'Viết API tạo nhóm', description: 'POST /api/projects theo SPEC 4.2',
    assignee: binh, reviewer: an, status: 'in_progress', deadline: deadlineIn(-2), created_at: ago(24 * 6),
    updates: [upd(T.t2, binh, 'update', 'Xong phần sinh mã mời TF-xxxx, còn phần thêm leader', ago(24 * 3))] }),

  // t3: Việc của TRƯỞNG NHÓM, chờ duyệt đã 3 ngày, reviewer null = "Cả nhóm" → cron sẽ tự duyệt
  task({ id: T.t3, title: 'Soạn slide báo cáo giữa kỳ', assignee: an, reviewer: null,
    status: 'in_review', deadline: deadlineIn(1), submitted_at: ago(72), created_at: ago(24 * 7),
    updates: [
      upd(T.t3, an, 'update', 'Xong 10/15 slide', ago(24 * 4), 'https://docs.google.com/presentation/d/demo'),
      upd(T.t3, an, 'submit', '', ago(72)),
    ] }),

  // t4: Cần sửa, người duyệt ĐẶT LẠI mốc gửi vì bài nộp giữ chỗ → submitted_at = null
  task({ id: T.t4, title: 'Vẽ sơ đồ ERD', assignee: chi, reviewer: an,
    status: 'needs_changes', deadline: deadlineIn(3), created_at: ago(24 * 5),
    updates: [
      upd(T.t4, chi, 'update', 'Bắt đầu vẽ', ago(24 * 2)),
      upd(T.t4, chi, 'submit', '', ago(24 * 2 - 1)),
      upd(T.t4, an, 'request_changes', '[RESET_SUBMIT] File mới có 1 bảng, chưa đủ 6 bảng theo SPEC', ago(24)),
    ] }),

  // t5: Hoàn thành đúng hạn, có bản ghi đổi hạn (edit) trước khi gửi duyệt
  task({ id: T.t5, title: 'Khảo sát người dùng', assignee: chi, reviewer: an,
    status: 'done', deadline: deadlineIn(-5), submitted_at: ago(24 * 6), created_at: ago(24 * 14),
    updates: [
      upd(T.t5, an, 'edit', `${addDays(todayVN(), -8)} → ${addDays(todayVN(), -5)}`, ago(24 * 10)),
      upd(T.t5, chi, 'update', 'Đã phỏng vấn 8 bạn, tổng hợp trong file', ago(24 * 7)),
      upd(T.t5, chi, 'submit', 'Nộp bản tổng hợp', ago(24 * 6)),
      upd(T.t5, an, 'approve', '', ago(24 * 5)),
    ] }),

  // t6: Việc của trưởng nhóm, có chọn người duyệt chính, hệ thống TỰ DUYỆT sau 48h
  task({ id: T.t6, title: 'Viết README cho repo', assignee: an, reviewer: binh,
    status: 'done', deadline: deadlineIn(-7), submitted_at: ago(24 * 10), created_at: ago(24 * 12),
    updates: [
      upd(T.t6, an, 'update', 'Viết xong phần cài đặt', ago(24 * 11)),
      upd(T.t6, an, 'submit', '', ago(24 * 10)),
      upd(T.t6, null, 'approve', '[AUTO_APPROVE]', ago(24 * 9)),
    ] }),

  // t7: Hoàn thành nhưng TRỄ HẠN (submitted_at > deadline)
  task({ id: T.t7, title: 'Thiết kế logo', assignee: binh, reviewer: an,
    status: 'done', deadline: deadlineIn(-10), submitted_at: ago(24 * 8), created_at: ago(24 * 15),
    updates: [
      upd(T.t7, binh, 'update', 'Gửi 3 phương án', ago(24 * 9), `${P1}/9b2f6a1e-3c4d-4e5f-8a9b-0c1d2e3f4a5b-logo.png`),
      upd(T.t7, binh, 'submit', '', ago(24 * 8)),
      upd(T.t7, an, 'approve', 'Chọn phương án 2', ago(24 * 7)),
    ] }),
];
export const tasks = allTasks.sort((a, b) => a.deadline.localeCompare(b.deadline));

// ---------- Tin nhắn (cũ → mới) ----------
const M = (i) => `e0000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const linked = (id) => {
  const t = allTasks.find((x) => x.id === id);
  return { id: t.id, title: t.title, status: t.status, deadline: t.deadline };
};
const msg = (i, sender, content, created_at, extra = {}) => ({
  id: M(i), project_id: P1, sender_id: sender?.id ?? null, content,
  reply_to_id: null, linked_task_id: null, attachment_url: null, has_attachment: false,
  interaction_score: 0, created_at, ...extra,
  sender: sender ?? null,
  linked_task: extra.linked_task_id ? linked(extra.linked_task_id) : null,
});

export const messages = [
  msg(1, an, 'Chào cả nhóm, mọi người vào nhóm bằng mã TF-8899 nhé', ago(24 * 24), { interaction_score: 1 }),
  // reply + mention người khác: 1 + 1 + 1 = 3
  msg(2, binh, '@Nguyễn Văn An mình vào rồi, mình nhận phần API nhé', ago(24 * 24 - 1),
    { reply_to_id: M(1), interaction_score: 3 }),
  // tin có file: 1 + 2 = 3 (UI tự điền content bằng tên file)
  msg(3, chi, 'khao-sat-nguoi-dung.pdf', ago(24 * 6), {
    attachment_url: `${P1}/5e6f7a8b-9c0d-4e1f-8a2b-3c4d5e6f7a8b-khao-sat-nguoi-dung.pdf`,
    has_attachment: true, interaction_score: 3 }),
  // lệnh giao việc: 0 điểm
  msg(4, an, `/giaoviec @Lê Minh Chi | Thiết kế giao diện đăng nhập | ${todayVN().slice(8, 10)}/${todayVN().slice(5, 7)}`, ago(30)),
  // bot báo việc mới (có thẻ công việc)
  msg(5, null, '📌 Việc mới cho Lê Minh Chi: Thiết kế giao diện đăng nhập', ago(30), { linked_task_id: T.t1 }),
  // gõ sai cú pháp → bot hướng dẫn (không có thẻ)
  msg(6, dung, '/task làm phần nào vậy', ago(20)),
  msg(7, null, 'Cú pháp đúng: /giaoviec @Tên (chọn từ gợi ý) | Nội dung công việc | DD/MM', ago(20)),
  // tin quá ngắn: 0 điểm
  msg(8, dung, 'ok', ago(19)),
  // bot báo gửi duyệt
  msg(9, null, '📤 Lê Minh Chi đã gửi duyệt: Vẽ sơ đồ ERD', ago(24 * 2 - 1), { linked_task_id: T.t4 }),
  // bot báo tự duyệt 48h
  msg(10, null, '✅ Viết README cho repo tự hoàn thành do không ai duyệt sau 48 giờ', ago(24 * 9), { linked_task_id: T.t6 }),
].sort((a, b) => a.created_at.localeCompare(b.created_at));

// ---------- Thống kê (SPEC 2.8), đã làm tròn 1 chữ số ----------
// An: 1/2 việc xong, có mặt 4/4 tuần | Bình: 1/2, 2/3 | Chi: 1/3, 3/4 | Dũng: chưa có việc, 1/3
export const stats = [
  { user_id: an.id,   full_name: an.full_name,   avatar_url: null, done: 1, total: 2, task_percent: 50,
    present_weeks: 4, total_weeks: 4, attendance_percent: 100,  total_score: 60 },
  { user_id: binh.id, full_name: binh.full_name, avatar_url: null, done: 1, total: 2, task_percent: 50,
    present_weeks: 2, total_weeks: 3, attendance_percent: 66.7, total_score: 53.3 },
  { user_id: chi.id,  full_name: chi.full_name,  avatar_url: null, done: 1, total: 3, task_percent: 33.3,
    present_weeks: 3, total_weeks: 4, attendance_percent: 75,   total_score: 41.7 },
  { user_id: dung.id, full_name: dung.full_name, avatar_url: null, done: 0, total: 0, task_percent: 0,
    present_weeks: 1, total_weeks: 3, attendance_percent: 33.3, total_score: 6.7 },
];
