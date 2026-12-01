// [Thành viên 3] Test GET /api/cron/auto-approve (SPEC 2.4, 8.4)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createFakeSupabase } from './helpers/fakeSupabase.js';

let fake;
vi.mock('../src/lib/supabaseAdmin.js', () => ({
  get supabaseAdmin() { return fake; },
}));

const { GET } = await import('../src/app/api/cron/auto-approve/route.js');

const SECRET = 'test-cron-secret';
const AN = '00000000-0000-4000-8000-00000000000a';   // trưởng nhóm P1
const BINH = '00000000-0000-4000-8000-00000000000b'; // thành viên P1, trưởng nhóm P2
const P1 = '10000000-0000-4000-8000-000000000001';
const P2 = '10000000-0000-4000-8000-000000000002';
const T = (n) => `c0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const NOW = new Date('2026-12-05T03:00:00Z');
const hoursAgo = (h) => new Date(NOW.getTime() - h * 3600 * 1000).toISOString();

function task(id, project_id, assignee_id, status, title = `Việc ${id.slice(-2)}`) {
  return { id, project_id, title, description: null, assignee_id, reviewer_id: null, status,
    deadline: '2026-12-10T23:59:59+07:00', submitted_at: hoursAgo(100), created_at: hoursAgo(200) };
}
const upd = (task_id, action_type, h, user_id = AN) =>
  ({ id: `${task_id}-${action_type}-${h}`, task_id, user_id, action_type, content: '', created_at: hoursAgo(h) });

function seed() {
  return {
    users: [
      { id: AN, full_name: 'Nguyễn An', email: 'an@x.com' },
      { id: BINH, full_name: 'Trần Bình', email: 'binh@x.com' },
    ],
    projects: [
      { id: P1, name: 'Nhóm 1', invite_code: 'TF-0001', owner_id: AN, created_at: hoursAgo(500) },
      { id: P2, name: 'Nhóm 2', invite_code: 'TF-0002', owner_id: BINH, created_at: hoursAgo(500) },
    ],
    tasks: [
      task(T(1), P1, AN, 'in_review', 'Slide giữa kỳ'), // trưởng nhóm, gửi 50h trước → tự duyệt
      task(T(2), P1, AN, 'in_review'),  // trưởng nhóm, gửi lần 1 100h trước, gửi lại 24h trước → CHƯA
      task(T(3), P1, BINH, 'in_review'), // việc thành viên, quá lâu → KHÔNG BAO GIỜ tự duyệt
      task(T(4), P1, AN, 'needs_changes'), // không ở in_review → bỏ qua
      task(T(5), P2, BINH, 'in_review'), // trưởng nhóm P2, gửi 49h trước → tự duyệt
      task(T(6), P1, AN, 'in_review'),  // trưởng nhóm, gửi đúng 48h trước → CHƯA (phải QUÁ 48h)
    ],
    task_updates: [
      upd(T(1), 'update', 60), upd(T(1), 'submit', 50),
      upd(T(2), 'update', 110), upd(T(2), 'submit', 100), upd(T(2), 'request_changes', 90, BINH),
      upd(T(2), 'update', 30), upd(T(2), 'submit', 24),
      upd(T(3), 'update', 300, BINH), upd(T(3), 'submit', 200, BINH),
      upd(T(4), 'submit', 300), upd(T(4), 'request_changes', 250, BINH),
      upd(T(5), 'update', 60, BINH), upd(T(5), 'submit', 49, BINH),
      upd(T(6), 'update', 60), upd(T(6), 'submit', 48),
    ],
    messages: [],
  };
}

const call = async (auth = `Bearer ${SECRET}`) => {
  const headers = auth ? { authorization: auth } : {};
  const res = await GET(new Request('http://localhost/api/cron/auto-approve', { headers }));
  return { status: res.status, body: await res.json() };
};
const statusOf = (id) => fake.db.tasks.find((t) => t.id === id).status;

const oldSecret = process.env.CRON_SECRET;
beforeEach(() => {
  process.env.CRON_SECRET = SECRET;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  fake = createFakeSupabase(seed());
});
afterEach(() => {
  vi.useRealTimers();
  process.env.CRON_SECRET = oldSecret;
});

describe('Bảo vệ bằng CRON_SECRET', () => {
  it('sai secret / không có header → 401, không duyệt gì', async () => {
    expect(await call('Bearer sai')).toEqual({ status: 401, body: { error: 'unauthorized' } });
    expect((await call(null)).status).toBe(401);
    expect(statusOf(T(1))).toBe('in_review');
  });

  it('server chưa đặt CRON_SECRET → luôn 401', async () => {
    delete process.env.CRON_SECRET;
    expect((await call()).status).toBe(401);
  });
});

describe('Tự duyệt (SPEC 2.4)', () => {
  it('chỉ duyệt việc của trưởng nhóm đã quá 48h tính từ lần gửi duyệt GẦN NHẤT', async () => {
    const r = await call();
    expect(r).toEqual({ status: 200, body: { approved: 2 } });
    expect(statusOf(T(1))).toBe('done');
    expect(statusOf(T(5))).toBe('done');
    expect(statusOf(T(2))).toBe('in_review');    // gửi lại 24h trước → chưa đủ
    expect(statusOf(T(3))).toBe('in_review');    // việc thành viên
    expect(statusOf(T(4))).toBe('needs_changes');
    expect(statusOf(T(6))).toBe('in_review');    // đúng 48h → chưa QUÁ
  });

  it('ghi lịch sử approve với user_id = null, nội dung [AUTO_APPROVE]; giữ nguyên submitted_at', async () => {
    const before = fake.db.tasks.find((t) => t.id === T(1)).submitted_at;
    await call();
    const log = fake.db.task_updates.filter((u) => u.task_id === T(1)).at(-1);
    expect(log).toMatchObject({ action_type: 'approve', user_id: null, content: '[AUTO_APPROVE]' });
    expect(fake.db.tasks.find((t) => t.id === T(1)).submitted_at).toBe(before);
  });

  it('bot báo vào đúng nhóm, kèm thẻ công việc', async () => {
    await call();
    const bots = fake.db.messages.filter((m) => m.sender_id === null);
    expect(bots).toHaveLength(2);
    expect(bots.find((m) => m.linked_task_id === T(1))).toMatchObject({
      project_id: P1, content: '✅ Slide giữa kỳ tự hoàn thành do không ai duyệt sau 48 giờ', interaction_score: 0,
    });
    expect(bots.find((m) => m.linked_task_id === T(5)).project_id).toBe(P2);
  });

  it('chạy lại lần 2 không duyệt trùng', async () => {
    await call();
    expect((await call()).body).toEqual({ approved: 0 });
    expect(fake.db.task_updates.filter((u) => u.content === '[AUTO_APPROVE]')).toHaveLength(2);
  });

  it('gửi lại lần 2: đủ 48h tính từ lần gửi mới nhất thì mới tự duyệt', async () => {
    vi.setSystemTime(new Date(NOW.getTime() + 25 * 3600 * 1000)); // lần gửi mới nhất của T2 giờ là 49h trước
    await call();
    expect(statusOf(T(2))).toBe('done');
  });

  it('có người vừa thao tác trước khi cron cập nhật → bỏ qua, không ghi lịch sử, không bot', async () => {
    const origFrom = fake.from;
    fake.from = (table) => {
      const q = origFrom(table);
      if (table === 'tasks') {
        const origUpdate = q.update.bind(q);
        q.update = (changes) => {
          fake.db.tasks.find((t) => t.id === T(1)).status = 'needs_changes'; // vừa bị yêu cầu sửa
          return origUpdate(changes);
        };
      }
      return q;
    };
    const r = await call();
    expect(r.body.approved).toBe(1); // chỉ còn T5
    expect(fake.db.task_updates.some((u) => u.task_id === T(1) && u.content === '[AUTO_APPROVE]')).toBe(false);
    expect(fake.db.messages.some((m) => m.linked_task_id === T(1))).toBe(false);
  });

  it('không có việc nào chờ duyệt → { approved: 0 }', async () => {
    fake.db.tasks = [];
    expect((await call()).body).toEqual({ approved: 0 });
  });
});
