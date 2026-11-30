// [Thành viên 3] Test POST /api/messages (SPEC 2.6, 2.7, 4.2)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createFakeSupabase, apiRequest } from './helpers/fakeSupabase.js';

let fake;
vi.mock('../src/lib/supabaseAdmin.js', () => ({
  get supabaseAdmin() { return fake; },
}));

const { POST } = await import('../src/app/api/messages/route.js');

const AN = '00000000-0000-4000-8000-00000000000a';   // trưởng nhóm
const BINH = '00000000-0000-4000-8000-00000000000b'; // reviewer
const CHI = '00000000-0000-4000-8000-00000000000c';  // member
const DUNG = '00000000-0000-4000-8000-00000000000d'; // member
const OUT = '00000000-0000-4000-8000-0000000000ff';  // không thuộc nhóm
const P1 = '10000000-0000-4000-8000-000000000001';
const P2 = '10000000-0000-4000-8000-000000000002';
const FILE = `${P1}/0f8fad5b-d9cb-469f-a165-70867728950e-bao-cao.pdf`;

const T0 = new Date('2026-12-01T03:00:00Z'); // 01/12/2026 10:00 giờ VN

function seed() {
  return {
    users: [
      { id: AN, full_name: 'Nguyễn An', email: 'an@x.com', avatar_url: null },
      { id: BINH, full_name: 'Trần Bình', email: 'binh@x.com', avatar_url: null },
      { id: CHI, full_name: 'Lê Chi', email: 'chi@x.com', avatar_url: 'chi.png' },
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

let clock;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  clock = T0.getTime();
  vi.setSystemTime(clock);
  fake = createFakeSupabase(seed());
});
afterEach(() => { vi.useRealTimers(); });

// Gửi tin; mặc định mỗi tin cách tin trước 60 giây
async function send(userId, body, { after = 60 } = {}) {
  clock += after * 1000;
  vi.setSystemTime(clock);
  const res = await POST(apiRequest('POST', { userId, body: { project_id: P1, ...body } }));
  return { status: res.status, body: await res.json() };
}
const LONG = 'Mình đã xong phần giao diện đăng nhập';
const bots = () => fake.db.messages.filter((m) => m.sender_id === null);

// ===========================================================================
describe('Kiểm tra cơ bản', () => {
  it('chưa đăng nhập → 401', async () => {
    expect((await send(undefined, { content: LONG })).status).toBe(401);
  });

  it('không thuộc nhóm → 403', async () => {
    expect((await send(OUT, { content: LONG })).body).toEqual({ error: 'forbidden' });
  });

  it('nội dung rỗng sau chuẩn hóa → 400', async () => {
    expect((await send(CHI, { content: '   \n  ' })).status).toBe(400);
    expect((await send(CHI, {})).status).toBe(400);
  });

  it('tin hợp lệ: 201, shape message, nội dung đã chuẩn hóa, 1 điểm', async () => {
    const r = await send(CHI, { content: `  ${LONG}   nhé  ` });
    expect(r.status).toBe(201);
    expect(r.body).toMatchObject({
      project_id: P1, sender_id: CHI, content: `${LONG} nhé`, reply_to_id: null, linked_task_id: null,
      attachment_url: null, has_attachment: false, interaction_score: 1,
      sender: { id: CHI, full_name: 'Lê Chi', avatar_url: 'chi.png' },
      linked_task: null,
    });
    expect(r.body.id).toBeTruthy();
    expect(r.body.created_at).toBeTruthy();
  });

  it('bỏ qua sender_id / interaction_score / has_attachment client gửi', async () => {
    const r = await send(CHI, { content: 'ok', sender_id: AN, interaction_score: 5, has_attachment: true });
    expect(r.body.sender_id).toBe(CHI);
    expect(r.body.interaction_score).toBe(0);
    expect(r.body.has_attachment).toBe(false);
  });
});

// ===========================================================================
describe('Chấm điểm (2.7)', () => {
  it('tin < 10 ký tự → 0', async () => {
    expect((await send(CHI, { content: 'haha' })).body.interaction_score).toBe(0);
  });

  it('dưới 10 giây sau tin hợp lệ → 0; tính từ tin HỢP LỆ gần nhất', async () => {
    expect((await send(CHI, { content: `${LONG} 1` })).body.interaction_score).toBe(1);   // t
    expect((await send(CHI, { content: `${LONG} 2` }, { after: 5 })).body.interaction_score).toBe(0); // t+5
    expect((await send(CHI, { content: `${LONG} 3` }, { after: 5 })).body.interaction_score).toBe(1); // t+10
  });

  it('tin 0 điểm xen giữa không làm mất mốc tin hợp lệ', async () => {
    await send(CHI, { content: `${LONG} 1` });                       // t, hợp lệ
    await send(CHI, { content: 'ok' }, { after: 8 });                // t+8, 0 điểm
    expect((await send(CHI, { content: `${LONG} 2` }, { after: 1 })).body.interaction_score).toBe(0); // t+9
  });

  it('trùng y nguyên tin ngay trước của chính mình → 0', async () => {
    await send(CHI, { content: LONG });
    expect((await send(CHI, { content: `  ${LONG} ` })).body.interaction_score).toBe(0);
  });

  it('trùng tin của NGƯỜI KHÁC thì vẫn được điểm', async () => {
    await send(BINH, { content: LONG });
    expect((await send(CHI, { content: LONG })).body.interaction_score).toBe(1);
  });

  it('tag người khác trong nhóm → +1; tự tag hoặc tag người ngoài nhóm → không cộng', async () => {
    expect((await send(CHI, { content: `${LONG} a`, mention_ids: [BINH] })).body.interaction_score).toBe(2);
    expect((await send(CHI, { content: `${LONG} b`, mention_ids: [CHI] })).body.interaction_score).toBe(1);
    expect((await send(CHI, { content: `${LONG} c`, mention_ids: [OUT] })).body.interaction_score).toBe(1);
    expect((await send(CHI, { content: `${LONG} d`, mention_ids: ['abc'] })).body.interaction_score).toBe(1);
  });

  it('mention_ids không phải mảng → 400', async () => {
    expect((await send(CHI, { content: LONG, mention_ids: BINH })).status).toBe(400);
  });

  it('reply tin người khác → +1; reply tin của mình hoặc của bot → không cộng', async () => {
    const binhMsg = (await send(BINH, { content: 'Ai làm phần API vậy mọi người?' })).body;
    const chiMsg = (await send(CHI, { content: `${LONG} 1`, reply_to_id: binhMsg.id })).body;
    expect(chiMsg.interaction_score).toBe(2);
    expect(chiMsg.reply_to_id).toBe(binhMsg.id);

    expect((await send(CHI, { content: `${LONG} 2`, reply_to_id: chiMsg.id })).body.interaction_score).toBe(1);

    fake.db.messages.push({ id: 'e0000000-0000-4000-8000-000000000001', project_id: P1, sender_id: null,
      content: 'bot', created_at: new Date(clock).toISOString(), interaction_score: 0 });
    expect((await send(CHI, { content: `${LONG} 3`, reply_to_id: 'e0000000-0000-4000-8000-000000000001' }))
      .body.interaction_score).toBe(1);
  });

  it('reply tin nhóm khác / không tồn tại / sai dạng → 400', async () => {
    fake.db.messages.push({ id: 'e0000000-0000-4000-8000-000000000002', project_id: P2, sender_id: OUT,
      content: 'tin nhóm khác', created_at: new Date(clock).toISOString(), interaction_score: 1 });
    expect((await send(CHI, { content: LONG, reply_to_id: 'e0000000-0000-4000-8000-000000000002' })).status).toBe(400);
    expect((await send(CHI, { content: LONG, reply_to_id: 'e0000000-0000-4000-8000-000000000099' })).status).toBe(400);
    expect((await send(CHI, { content: LONG, reply_to_id: 'abc' })).status).toBe(400);
  });

  it('file Storage của nhóm → has_attachment, +2', async () => {
    const r = await send(CHI, { content: 'bao-cao-tuan-1.pdf', attachment_url: FILE });
    expect(r.body).toMatchObject({ attachment_url: FILE, has_attachment: true, interaction_score: 3 });
  });

  it('file của nhóm khác hoặc link ngoài trong attachment_url → 400', async () => {
    const other = `${P2}/0f8fad5b-d9cb-469f-a165-70867728950e-a.pdf`;
    expect((await send(CHI, { content: 'file nè bạn ơi', attachment_url: other })).status).toBe(400);
    expect((await send(CHI, { content: 'file nè bạn ơi', attachment_url: 'https://evil.com/a.pdf' })).status).toBe(400);
  });

  it('link http(s) trong nội dung → has_attachment, +2; link giả không tính', async () => {
    const r = await send(CHI, { content: 'Bản nháp ở https://docs.google.com/d/abc' });
    expect(r.body).toMatchObject({ has_attachment: true, interaction_score: 3 });
    const fakeLink = await send(CHI, { content: 'Bản nháp ở http//docs.google.com' });
    expect(fakeLink.body).toMatchObject({ has_attachment: false, interaction_score: 1 });
  });

  it('đủ mọi điều kiện → tối đa 5 điểm', async () => {
    const binhMsg = (await send(BINH, { content: 'Ai gửi file báo cáo giúp mình?' })).body;
    const r = await send(CHI, {
      content: 'Đây nè, bạn xem giúp', mention_ids: [BINH, AN], reply_to_id: binhMsg.id, attachment_url: FILE,
    });
    expect(r.body.interaction_score).toBe(5);
  });
});

// ===========================================================================
describe('Lệnh giao việc trong chat (2.6)', () => {
  it('leader giao việc hợp lệ: tin lệnh 0 điểm, tạo việc, bot báo kèm thẻ công việc', async () => {
    const r = await send(AN, { content: '/giaoviec @Lê Chi | Làm slide | phần 2 | 10/12', mention_ids: [CHI] });
    expect(r.status).toBe(201);
    expect(r.body.interaction_score).toBe(0);

    expect(fake.db.tasks).toHaveLength(1);
    expect(fake.db.tasks[0]).toMatchObject({
      project_id: P1, title: 'Làm slide | phần 2', description: null, assignee_id: CHI, reviewer_id: AN,
      status: 'todo', deadline: '2026-12-10T23:59:59+07:00',
    });

    expect(bots()).toHaveLength(1);
    expect(bots()[0]).toMatchObject({
      content: '📌 Việc mới cho Lê Chi: Làm slide | phần 2', linked_task_id: fake.db.tasks[0].id,
    });
  });

  it('/TASK (viết hoa) cũng nhận', async () => {
    await send(BINH, { content: '/TASK @Lê Chi | Write report | 10/12', mention_ids: [CHI] });
    expect(fake.db.tasks).toHaveLength(1);
  });

  it('lệnh giao cho trưởng nhóm luôn để reviewer null ("Cả nhóm")', async () => {
    await send(CHI, { content: '/giaoviec @Nguyễn An | Nộp báo cáo | 10/12', mention_ids: [AN] });
    expect(fake.db.tasks[0]).toMatchObject({ assignee_id: AN, reviewer_id: null });
  });

  it('sai cú pháp → bot hướng dẫn, không tạo việc', async () => {
    await send(AN, { content: '/giaoviec @Lê Chi | 10/12', mention_ids: [CHI] });
    expect(fake.db.tasks).toHaveLength(0);
    expect(bots().at(-1)).toMatchObject({
      content: 'Cú pháp đúng: /giaoviec @Tên (chọn từ gợi ý) | Nội dung công việc | DD/MM',
      linked_task_id: null,
    });
  });

  it('gõ tay @Tên mà không chọn từ gợi ý (0 người) hoặc tag 2 người → bot hướng dẫn', async () => {
    await send(AN, { content: '/giaoviec @Lê Chi | Làm slide | 10/12', mention_ids: [] });
    await send(AN, { content: '/giaoviec @Lê Chi @Bình | Làm slide | 10/12', mention_ids: [CHI, BINH] });
    expect(fake.db.tasks).toHaveLength(0);
    expect(bots().map((b) => b.content.startsWith('Cú pháp đúng'))).toEqual([true, true]);
  });

  it('tag người ngoài nhóm → bị lọc → 0 người → bot hướng dẫn', async () => {
    await send(AN, { content: '/giaoviec @Ngoài | Làm slide | 10/12', mention_ids: [OUT] });
    expect(fake.db.tasks).toHaveLength(0);
    expect(bots().at(-1).content).toMatch(/^Cú pháp đúng/);
  });

  it('ngày không có thật (31/02) → bot hướng dẫn cú pháp', async () => {
    await send(AN, { content: '/giaoviec @Lê Chi | Làm slide | 31/02', mention_ids: [CHI] });
    expect(bots().at(-1).content).toMatch(/^Cú pháp đúng/);
  });

  it('ngày đã qua → bot báo "Ngày hạn chót đã qua"', async () => {
    await send(AN, { content: '/giaoviec @Lê Chi | Làm slide | 20/11', mention_ids: [CHI] });
    expect(fake.db.tasks).toHaveLength(0);
    expect(bots().at(-1).content).toBe('Ngày hạn chót đã qua');
  });

  it('member giao việc cho người khác → bot báo không có quyền', async () => {
    await send(CHI, { content: '/giaoviec @Phạm Dũng | Làm slide | 10/12', mention_ids: [DUNG] });
    expect(fake.db.tasks).toHaveLength(0);
    expect(bots().at(-1).content).toBe('Bạn không có quyền thực hiện việc này');
  });

  it('đang tháng 12 giao hạn 15/01 → tháng 1 năm sau', async () => {
    await send(AN, { content: '/giaoviec @Lê Chi | Làm slide | 15/01', mention_ids: [CHI] });
    expect(fake.db.tasks[0].deadline).toBe('2027-01-15T23:59:59+07:00');
  });

  it('tin của người dùng được lưu trước, tin bot sau', async () => {
    await send(AN, { content: '/giaoviec @Lê Chi | Làm slide | 10/12', mention_ids: [CHI] });
    expect(fake.db.messages.map((m) => m.sender_id)).toEqual([AN, null]);
  });

  it('tin thường bắt đầu bằng /tasks... không phải lệnh → không có bot', async () => {
    await send(AN, { content: '/tasks hôm nay của mọi người thế nào' });
    expect(bots()).toHaveLength(0);
  });
});
