// [Thành viên 3] Test API công việc: POST/PATCH /api/tasks (SPEC 2.2, 2.3, 2.4, 2.5, 4.2)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createFakeSupabase, apiRequest } from './helpers/fakeSupabase.js';

let fake;
vi.mock('../src/lib/supabaseAdmin.js', () => ({
  get supabaseAdmin() { return fake; },
}));

const { POST, PATCH } = await import('../src/app/api/tasks/route.js');
const {
  canCreateTask, canReview, resolveReviewerId, validateDeadlineDate, botText, planTaskAction,
} = await import('../src/app/api/_lib/tasks.js');

const AN = '00000000-0000-4000-8000-00000000000a';   // trưởng nhóm (owner)
const BINH = '00000000-0000-4000-8000-00000000000b'; // reviewer
const CHI = '00000000-0000-4000-8000-00000000000c';  // member
const DUNG = '00000000-0000-4000-8000-00000000000d'; // member
const OUT = '00000000-0000-4000-8000-0000000000ff';  // không thuộc nhóm
const P1 = '10000000-0000-4000-8000-000000000001';
const P2 = '10000000-0000-4000-8000-000000000002';

// "Bây giờ" = 01/12/2026 10:00 giờ VN
const NOW = new Date('2026-12-01T03:00:00Z');

function seed() {
  return {
    users: [
      { id: AN, full_name: 'Nguyễn An', email: 'an@x.com', avatar_url: null },
      { id: BINH, full_name: 'Trần Bình', email: 'binh@x.com', avatar_url: null },
      { id: CHI, full_name: 'Lê Chi', email: 'chi@x.com', avatar_url: 'a.png' },
      { id: DUNG, full_name: 'Phạm Dũng', email: 'dung@x.com', avatar_url: null },
      { id: OUT, full_name: 'Người ngoài', email: 'out@x.com', avatar_url: null },
    ],
    projects: [
      { id: P1, name: 'Đồ án', invite_code: 'TF-8899', owner_id: AN, created_at: '2026-11-01T00:00:00Z' },
      { id: P2, name: 'Nhóm khác', invite_code: 'TF-1111', owner_id: OUT, created_at: '2026-11-01T00:00:00Z' },
    ],
    project_members: [
      { id: 'm1', project_id: P1, user_id: AN, role: 'leader' },
      { id: 'm2', project_id: P1, user_id: BINH, role: 'reviewer' },
      { id: 'm3', project_id: P1, user_id: CHI, role: 'member' },
      { id: 'm4', project_id: P1, user_id: DUNG, role: 'member' },
      { id: 'm5', project_id: P2, user_id: OUT, role: 'leader' },
    ],
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  fake = createFakeSupabase(seed());
});
afterEach(() => { vi.useRealTimers(); });

const post = async (userId, body) => {
  const res = await POST(apiRequest('POST', { userId, body }));
  return { status: res.status, body: await res.json() };
};
const patch = async (userId, body) => {
  const res = await PATCH(apiRequest('PATCH', { userId, body }));
  return { status: res.status, body: await res.json() };
};
const newTask = (assignee_id, extra = {}) => ({
  project_id: P1, title: 'Viết báo cáo', assignee_id, deadline: '2026-12-10', ...extra,
});
const taskRow = (id) => fake.db.tasks.find((t) => t.id === id);
const botMessages = () => fake.db.messages.filter((m) => m.sender_id === null);

// Tạo nhanh 1 việc của CHI (do AN giao), trả về id
async function chiTask() {
  return (await post(AN, newTask(CHI))).body.id;
}
// Đưa việc tới trạng thái in_review
async function toReview(id, who = CHI) {
  await patch(who, { task_id: id, action: 'update', content: 'Xong 50%' });
  return patch(who, { task_id: id, action: 'submit' });
}

// ===========================================================================
describe('Hàm thuần', () => {
  it('canCreateTask (2.5)', () => {
    expect(canCreateTask('leader', CHI, AN)).toBe(true);
    expect(canCreateTask('reviewer', CHI, AN)).toBe(true);
    expect(canCreateTask('member', AN, AN)).toBe(true);   // ghi hộ việc trưởng nhóm
    expect(canCreateTask('member', CHI, AN)).toBe(false); // giao cho chính mình
    expect(canCreateTask('member', DUNG, AN)).toBe(false);
  });

  it('resolveReviewerId (2.4)', () => {
    expect(resolveReviewerId({ assigneeId: CHI, ownerId: AN, requestedReviewerId: BINH })).toBe(AN);
    expect(resolveReviewerId({ assigneeId: AN, ownerId: AN, requestedReviewerId: BINH })).toBe(BINH);
    expect(resolveReviewerId({ assigneeId: AN, ownerId: AN, requestedReviewerId: undefined })).toBeNull();
  });

  it('canReview (2.4)', () => {
    const memberTask = { assignee_id: CHI };
    const leaderTask = { assignee_id: AN };
    expect(canReview({ userId: AN, myRole: 'leader', task: memberTask, ownerId: AN })).toBe(true);
    expect(canReview({ userId: BINH, myRole: 'reviewer', task: memberTask, ownerId: AN })).toBe(true);
    expect(canReview({ userId: DUNG, myRole: 'member', task: memberTask, ownerId: AN })).toBe(false);
    expect(canReview({ userId: CHI, myRole: 'member', task: memberTask, ownerId: AN })).toBe(false); // tự duyệt
    expect(canReview({ userId: DUNG, myRole: 'member', task: leaderTask, ownerId: AN })).toBe(true);
    expect(canReview({ userId: AN, myRole: 'leader', task: leaderTask, ownerId: AN })).toBe(false); // tự duyệt
  });

  it('validateDeadlineDate', () => {
    expect(validateDeadlineDate('2026-12-01', NOW)).toBe('2026-12-01'); // hôm nay vẫn hợp lệ
    expect(() => validateDeadlineDate('2026-11-30', NOW)).toThrow('date_past');
    expect(() => validateDeadlineDate('2027-02-31', NOW)).toThrow('invalid_input');
    expect(() => validateDeadlineDate('01/12/2026', NOW)).toThrow('invalid_input');
    expect(() => validateDeadlineDate(undefined, NOW)).toThrow('invalid_input');
  });

  it('botText lấy câu từ vi.js', () => {
    expect(botText('bot.task_created', { name: 'Lê Chi', title: 'ERD' })).toBe('📌 Việc mới cho Lê Chi: ERD');
    expect(botText('bot.task_approved', { title: 'ERD' })).toBe('✅ ERD đã hoàn thành');
  });

  it('planTaskAction: việc đã done → không còn hành động nào', () => {
    const task = { status: 'done', assignee_id: CHI, project_id: P1 };
    for (const action of ['start', 'update', 'submit', 'approve', 'request_changes', 'edit_deadline']) {
      expect(() => planTaskAction({ action, task, userId: AN, myRole: 'leader', ownerId: AN, body: { content: 'x' } }))
        .toThrow('invalid_transition');
    }
  });
});

// ===========================================================================
describe('POST /api/tasks (tạo công việc)', () => {
  it('leader giao cho member: 201, reviewer = trưởng nhóm, hạn 23:59:59 giờ VN, bot báo', async () => {
    const r = await post(AN, newTask(CHI, { description: '  Theo mẫu  ' }));
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      project_id: P1, title: 'Viết báo cáo', description: 'Theo mẫu', assignee_id: CHI, reviewer_id: AN,
      status: 'todo', deadline: '2026-12-10T23:59:59+07:00', submitted_at: null,
      assignee: { id: CHI, full_name: 'Lê Chi', avatar_url: 'a.png' },
      reviewer: { id: AN, full_name: 'Nguyễn An', avatar_url: null },
      updates: [],
    });
    const bots = botMessages();
    expect(bots).toHaveLength(1);
    expect(bots[0]).toMatchObject({
      project_id: P1, content: '📌 Việc mới cho Lê Chi: Viết báo cáo', linked_task_id: r.body.id, interaction_score: 0,
    });
  });

  it('reviewer giao cho member được', async () => {
    expect((await post(BINH, newTask(CHI))).status).toBe(201);
  });

  it('member giao cho người khác → 403', async () => {
    expect((await post(CHI, newTask(DUNG))).body).toEqual({ error: 'forbidden' });
  });

  it('member tự giao cho mình → 403', async () => {
    expect((await post(CHI, newTask(CHI))).status).toBe(403);
  });

  it('member ghi hộ việc cho trưởng nhóm → 201, reviewer mặc định null ("Cả nhóm")', async () => {
    const r = await post(CHI, newTask(AN));
    expect(r.status).toBe(201);
    expect(r.body.reviewer_id).toBeNull();
    expect(r.body.reviewer).toBeNull();
  });

  it('việc trưởng nhóm: chọn người duyệt chính là thành viên khác', async () => {
    const r = await post(AN, newTask(AN, { reviewer_id: BINH }));
    expect(r.body.reviewer_id).toBe(BINH);
  });

  it('việc trưởng nhóm: chọn chính trưởng nhóm làm người duyệt → 400', async () => {
    expect((await post(AN, newTask(AN, { reviewer_id: AN }))).status).toBe(400);
  });

  it('người duyệt không thuộc nhóm → 400', async () => {
    expect((await post(AN, newTask(AN, { reviewer_id: OUT }))).status).toBe(400);
  });

  it('việc của member: bỏ qua reviewer_id client gửi, luôn là trưởng nhóm', async () => {
    expect((await post(AN, newTask(CHI, { reviewer_id: BINH }))).body.reviewer_id).toBe(AN);
  });

  it('bỏ qua status / submitted_at client gửi', async () => {
    const r = await post(AN, newTask(CHI, { status: 'done', submitted_at: '2026-12-01T00:00:00Z' }));
    expect(r.body.status).toBe('todo');
    expect(r.body.submitted_at).toBeNull();
  });

  it('hạn là hôm nay → hợp lệ; hôm qua → date_past', async () => {
    expect((await post(AN, newTask(CHI, { deadline: '2026-12-01' }))).status).toBe(201);
    expect((await post(AN, newTask(CHI, { deadline: '2026-11-30' }))).body).toEqual({ error: 'date_past' });
  });

  it('hạn sai dạng / ngày không có thật → 400', async () => {
    expect((await post(AN, newTask(CHI, { deadline: '2027-02-31' }))).body).toEqual({ error: 'invalid_input' });
    expect((await post(AN, newTask(CHI, { deadline: '10/12' }))).status).toBe(400);
  });

  it('thiếu tiêu đề → 400', async () => {
    expect((await post(AN, newTask(CHI, { title: '   ' }))).status).toBe(400);
  });

  it('người nhận không thuộc nhóm → 400', async () => {
    expect((await post(AN, newTask(OUT))).status).toBe(400);
  });

  it('người tạo không thuộc nhóm → 403', async () => {
    expect((await post(OUT, newTask(CHI))).status).toBe(403);
  });

  it('chưa đăng nhập → 401', async () => {
    expect((await post(undefined, newTask(CHI))).status).toBe(401);
  });
});

// ===========================================================================
describe('PATCH /api/tasks — luồng chính của việc thành viên', () => {
  it('start: chỉ người làm, todo → in_progress, không ghi lịch sử', async () => {
    const id = await chiTask();
    expect((await patch(DUNG, { task_id: id, action: 'start' })).status).toBe(403);
    const r = await patch(CHI, { task_id: id, action: 'start' });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('in_progress');
    expect(r.body.updates).toEqual([]);
    expect((await patch(CHI, { task_id: id, action: 'start' })).body).toEqual({ error: 'invalid_transition' });
  });

  it('update: cần nội dung; todo → in_progress; ghi lịch sử', async () => {
    const id = await chiTask();
    expect((await patch(CHI, { task_id: id, action: 'update', content: '  ' })).body).toEqual({ error: 'invalid_input' });
    const r = await patch(CHI, {
      task_id: id, action: 'update', content: 'Xong dàn ý', attachment_url: 'https://docs.google.com/x',
    });
    expect(r.body.status).toBe('in_progress');
    expect(r.body.updates).toHaveLength(1);
    expect(r.body.updates[0]).toMatchObject({
      action_type: 'update', content: 'Xong dàn ý', attachment_url: 'https://docs.google.com/x',
      user_id: CHI, user: { id: CHI, full_name: 'Lê Chi' },
    });
  });

  it('update: người khác cập nhật hộ → 403', async () => {
    const id = await chiTask();
    expect((await patch(AN, { task_id: id, action: 'update', content: 'Hộ nè' })).status).toBe(403);
  });

  it('update: file Storage của nhóm khác → 400', async () => {
    const id = await chiTask();
    const path = `${P2}/0f8fad5b-d9cb-469f-a165-70867728950e-a.pdf`;
    expect((await patch(CHI, { task_id: id, action: 'update', content: 'file', attachment_url: path })).status).toBe(400);
  });

  it('submit khi chưa có cập nhật tiến độ → 409', async () => {
    const id = await chiTask();
    await patch(CHI, { task_id: id, action: 'start' });
    expect((await patch(CHI, { task_id: id, action: 'submit' })).body).toEqual({ error: 'invalid_transition' });
  });

  it('submit: → in_review, đặt submitted_at theo giờ server, bot báo', async () => {
    const id = await chiTask();
    const r = await toReview(id);
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('in_review');
    expect(r.body.submitted_at).toBe(NOW.toISOString());
    expect(r.body.updates.map((u) => u.action_type)).toEqual(['update', 'submit']);
    expect(r.body.updates[1].content).toBe('');
    expect(botMessages().at(-1).content).toBe('📤 Lê Chi đã gửi duyệt: Viết báo cáo');
  });

  it('không ai tự duyệt việc của mình; member thường không duyệt được việc thành viên', async () => {
    const id = await chiTask();
    await toReview(id);
    expect((await patch(CHI, { task_id: id, action: 'approve' })).status).toBe(403);
    expect((await patch(DUNG, { task_id: id, action: 'approve' })).status).toBe(403);
  });

  it('reviewer duyệt đạt → done, bot báo; sau đó không làm gì được nữa', async () => {
    const id = await chiTask();
    await toReview(id);
    const r = await patch(BINH, { task_id: id, action: 'approve' });
    expect(r.body.status).toBe('done');
    expect(r.body.updates.at(-1)).toMatchObject({ action_type: 'approve', user_id: BINH, content: '' });
    expect(botMessages().at(-1).content).toBe('✅ Viết báo cáo đã hoàn thành');
    expect((await patch(CHI, { task_id: id, action: 'update', content: 'thêm' })).status).toBe(409);
  });

  it('approve khi chưa ở in_review → 409', async () => {
    const id = await chiTask();
    expect((await patch(AN, { task_id: id, action: 'approve' })).body).toEqual({ error: 'invalid_transition' });
  });

  it('reviewer bị hạ xuống member → mất quyền duyệt ngay', async () => {
    const id = await chiTask();
    await toReview(id);
    fake.db.project_members.find((m) => m.user_id === BINH).role = 'member';
    expect((await patch(BINH, { task_id: id, action: 'approve' })).status).toBe(403);
  });
});

// ===========================================================================
describe('PATCH /api/tasks — yêu cầu sửa & mốc gửi (2.3)', () => {
  it('yêu cầu sửa cần lý do', async () => {
    const id = await chiTask();
    await toReview(id);
    expect((await patch(AN, { task_id: id, action: 'request_changes' })).body).toEqual({ error: 'invalid_input' });
  });

  it('giữ mốc gửi cũ: submitted_at không đổi kể cả khi gửi lại', async () => {
    const id = await chiTask();
    await toReview(id);
    const first = taskRow(id).submitted_at;

    const r = await patch(AN, { task_id: id, action: 'request_changes', content: 'Sửa lỗi chính tả' });
    expect(r.body.status).toBe('needs_changes');
    expect(r.body.submitted_at).toBe(first);
    expect(r.body.updates.at(-1).content).toBe('Sửa lỗi chính tả');

    vi.setSystemTime(new Date('2026-12-03T03:00:00Z'));
    await patch(CHI, { task_id: id, action: 'update', content: 'Đã sửa' });
    const again = await patch(CHI, { task_id: id, action: 'submit' });
    expect(again.body.status).toBe('in_review');
    expect(again.body.submitted_at).toBe(first);
  });

  it('đặt lại mốc gửi: submitted_at = null, nội dung có [RESET_SUBMIT], lần gửi sau lấy mốc mới', async () => {
    const id = await chiTask();
    await toReview(id);
    const r = await patch(AN, { task_id: id, action: 'request_changes', content: 'Bài rỗng', reset_submit: true });
    expect(r.body.submitted_at).toBeNull();
    expect(r.body.updates.at(-1).content).toBe('[RESET_SUBMIT] Bài rỗng');

    const later = new Date('2026-12-05T03:00:00Z');
    vi.setSystemTime(later);
    await patch(CHI, { task_id: id, action: 'update', content: 'Làm lại đầy đủ' });
    const again = await patch(CHI, { task_id: id, action: 'submit' });
    expect(again.body.submitted_at).toBe(later.toISOString());
  });

  it('reset_submit chỉ nhận đúng true', async () => {
    const id = await chiTask();
    await toReview(id);
    const r = await patch(AN, { task_id: id, action: 'request_changes', content: 'Sửa', reset_submit: 'true' });
    expect(r.body.submitted_at).not.toBeNull();
  });
});

// ===========================================================================
describe('PATCH /api/tasks — việc của trưởng nhóm (2.4)', () => {
  it('bất kỳ thành viên nào khác (kể cả member) cũng duyệt được', async () => {
    const id = (await post(AN, newTask(AN))).body.id;
    await toReview(id, AN);
    expect((await patch(AN, { task_id: id, action: 'approve' })).status).toBe(403); // tự duyệt
    const r = await patch(DUNG, { task_id: id, action: 'approve' });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('done');
  });
});

// ===========================================================================
describe('PATCH /api/tasks — đổi hạn chót (edit_deadline)', () => {
  it('leader đổi hạn: ghi bản ghi edit "cũ → mới"', async () => {
    const id = await chiTask();
    const r = await patch(AN, { task_id: id, action: 'edit_deadline', deadline: '2026-12-20' });
    expect(r.status).toBe(200);
    expect(r.body.deadline).toBe('2026-12-20T23:59:59+07:00');
    expect(r.body.status).toBe('todo');
    expect(r.body.updates.at(-1)).toMatchObject({ action_type: 'edit', content: '2026-12-10 → 2026-12-20' });
  });

  it('không phải leader → 403', async () => {
    const id = await chiTask();
    expect((await patch(BINH, { task_id: id, action: 'edit_deadline', deadline: '2026-12-20' })).status).toBe(403);
  });

  it('hạn mới đã qua → date_past', async () => {
    const id = await chiTask();
    expect((await patch(AN, { task_id: id, action: 'edit_deadline', deadline: '2026-11-20' })).body)
      .toEqual({ error: 'date_past' });
  });

  it('đã quá hạn hiện tại → không đổi được (409)', async () => {
    const id = await chiTask(); // hạn 10/12
    vi.setSystemTime(new Date('2026-12-10T17:00:00Z')); // 11/12 00:00 giờ VN
    expect((await patch(AN, { task_id: id, action: 'edit_deadline', deadline: '2026-12-20' })).status).toBe(409);
  });

  it('đang chờ duyệt / cần sửa → không đổi được (409)', async () => {
    const id = await chiTask();
    await toReview(id);
    expect((await patch(AN, { task_id: id, action: 'edit_deadline', deadline: '2026-12-20' })).status).toBe(409);
    await patch(AN, { task_id: id, action: 'request_changes', content: 'Sửa', reset_submit: true });
    expect((await patch(AN, { task_id: id, action: 'edit_deadline', deadline: '2026-12-20' })).status).toBe(409);
  });
});

// ===========================================================================
describe('PATCH /api/tasks — lỗi chung', () => {
  it('bấm cùng lúc: trạng thái đổi giữa chừng → 409 state_changed, không ghi lịch sử, không bot', async () => {
    const id = await chiTask();
    await toReview(id);
    const botsBefore = botMessages().length;
    const logsBefore = fake.db.task_updates.length;

    // Giả lập: ngay trước khi API này cập nhật, người khác đã bấm "Duyệt đạt"
    const origFrom = fake.from;
    fake.from = (table) => {
      const q = origFrom(table);
      if (table === 'tasks') {
        const origUpdate = q.update.bind(q);
        q.update = (changes) => { taskRow(id).status = 'done'; return origUpdate(changes); };
      }
      return q;
    };

    const r = await patch(AN, { task_id: id, action: 'request_changes', content: 'Sửa' });
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ error: 'state_changed' });
    expect(fake.db.task_updates.length).toBe(logsBefore);
    expect(botMessages().length).toBe(botsBefore);
  });

  it('hành động lạ → 400', async () => {
    const id = await chiTask();
    expect((await patch(CHI, { task_id: id, action: 'delete' })).status).toBe(400);
  });

  it('không có công việc → 404; id sai dạng → 400', async () => {
    expect((await patch(AN, { task_id: 'c0000000-0000-4000-8000-000000000099', action: 'start' })).status).toBe(404);
    expect((await patch(AN, { task_id: 'abc', action: 'start' })).status).toBe(400);
  });

  it('người ngoài nhóm → 403', async () => {
    const id = await chiTask();
    expect((await patch(OUT, { task_id: id, action: 'approve' })).status).toBe(403);
  });

  it('trả về đúng shape task (SPEC 6)', async () => {
    const id = await chiTask();
    const r = await patch(CHI, { task_id: id, action: 'update', content: 'Bắt đầu' });
    expect(Object.keys(r.body).sort()).toEqual([
      'assignee', 'assignee_id', 'created_at', 'deadline', 'description', 'id', 'project_id',
      'reviewer', 'reviewer_id', 'status', 'submitted_at', 'title', 'updates',
    ]);
    expect(Object.keys(r.body.updates[0]).sort()).toEqual([
      'action_type', 'attachment_url', 'content', 'created_at', 'id', 'task_id', 'user', 'user_id',
    ]);
  });
});
