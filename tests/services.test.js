// [Thành viên 3] Test src/services/ (SPEC 6, 2.8): bản demo khi chưa đăng nhập, đọc dữ liệu thật đúng shape,
// gọi API kèm token, đổi lỗi thành mã, Realtime, và công thức điểm đóng góp.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createFakeSupabase } from './helpers/fakeSupabase.js';

// ---- Supabase trình duyệt GIẢ ----
let client = null;
let session = null;
let channelHandler = null;
const removedChannels = [];

function makeClient(seed) {
  const c = createFakeSupabase(seed);
  c.auth.getSession = async () => ({ data: { session } });
  c.auth.signUp = vi.fn();
  c.auth.signInWithPassword = vi.fn();
  c.auth.signOut = vi.fn(async () => ({ error: null }));
  c.channel = vi.fn((name) => {
    const ch = {
      name,
      on: vi.fn((_type, filter, handler) => { ch.filter = filter; channelHandler = handler; return ch; }),
      subscribe: vi.fn(() => ch),
    };
    return ch;
  });
  c.removeChannel = vi.fn((ch) => removedChannels.push(ch));
  return c;
}

vi.mock('../src/lib/supabaseClient.js', () => ({
  get supabase() { return client; },
}));

// mockData thật dùng alias '@/' nên thay bằng bản nhỏ
vi.mock('../src/data/mockData.js', () => ({
  projects: [{ id: 'demo-p1', name: 'Demo' }],
  tasks: [{ id: 'demo-t1', project_id: 'demo-p1' }, { id: 'demo-t2', project_id: 'other' }],
  messages: [{ id: 'demo-m1', project_id: 'demo-p1' }],
  stats: [{ user_id: 'demo-u1' }],
}));

const { callApi, ServiceError } = await import('../src/services/apiClient.js');
const auth = await import('../src/services/authService.js');
const projectSvc = await import('../src/services/projectService.js');
const taskSvc = await import('../src/services/taskService.js');
const chatSvc = await import('../src/services/chatService.js');
const statsSvc = await import('../src/services/statsService.js');

const AN = '00000000-0000-4000-8000-00000000000a';
const BINH = '00000000-0000-4000-8000-00000000000b';
const CHI = '00000000-0000-4000-8000-00000000000c';
const P1 = '10000000-0000-4000-8000-000000000001';
const P2 = '10000000-0000-4000-8000-000000000002';
const T1 = 'c0000000-0000-4000-8000-000000000001';
const T2 = 'c0000000-0000-4000-8000-000000000002';

function seed() {
  return {
    users: [
      { id: AN, full_name: 'Nguyễn An', email: 'an@x.com', avatar_url: null },
      { id: BINH, full_name: 'Trần Bình', email: 'binh@x.com', avatar_url: 'b.png' },
      { id: CHI, full_name: 'Lê Chi', email: 'chi@x.com', avatar_url: null },
    ],
    projects: [
      { id: P1, name: 'Đồ án', invite_code: 'TF-8899', owner_id: AN, created_at: '2026-11-02T00:00:00Z' },
      { id: P2, name: 'Nhóm 2', invite_code: 'TF-1111', owner_id: BINH, created_at: '2026-11-20T00:00:00Z' },
    ],
    project_members: [
      { id: 'm1', project_id: P1, user_id: AN, role: 'leader' },
      { id: 'm2', project_id: P1, user_id: BINH, role: 'reviewer' },
      { id: 'm3', project_id: P1, user_id: CHI, role: 'member' },
      { id: 'm4', project_id: P2, user_id: BINH, role: 'leader' },
      { id: 'm5', project_id: P2, user_id: AN, role: 'member' },
    ],
    tasks: [
      { id: T2, project_id: P1, title: 'Việc sau', description: null, assignee_id: AN, reviewer_id: null,
        status: 'in_review', deadline: '2026-12-20T23:59:59+07:00', submitted_at: '2026-12-01T00:00:00Z',
        created_at: '2026-11-25T00:00:00Z' },
      { id: T1, project_id: P1, title: 'Việc trước', description: 'mô tả', assignee_id: CHI, reviewer_id: AN,
        status: 'in_progress', deadline: '2026-12-10T23:59:59+07:00', submitted_at: null,
        created_at: '2026-11-24T00:00:00Z' },
    ],
    task_updates: [
      { id: 'u2', task_id: T1, user_id: CHI, action_type: 'update', content: 'lần 2', attachment_url: null, created_at: '2026-11-27T00:00:00Z' },
      { id: 'u1', task_id: T1, user_id: CHI, action_type: 'update', content: 'lần 1', attachment_url: 'https://a.com', created_at: '2026-11-26T00:00:00Z' },
      { id: 'u3', task_id: T2, user_id: null, action_type: 'approve', content: '[AUTO_APPROVE]', attachment_url: null, created_at: '2026-11-28T00:00:00Z' },
    ],
    messages: [],
  };
}

const loginAs = (id) => { session = { access_token: `jwt-${id}`, user: { id } }; };

beforeEach(() => {
  client = makeClient(seed());
  session = null;
  channelHandler = null;
  removedChannels.length = 0;
});
afterEach(() => { vi.unstubAllGlobals(); });

// ===========================================================================
describe('apiClient.callApi', () => {
  it('chưa cấu hình Supabase → not_implemented', async () => {
    client = null;
    await expect(callApi('POST', '/api/x', {})).rejects.toMatchObject({ code: 'not_implemented' });
  });

  it('chưa đăng nhập → unauthorized, không gọi fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(callApi('POST', '/api/x', {})).rejects.toMatchObject({ code: 'unauthorized' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gửi kèm token, trả JSON khi thành công', async () => {
    loginAs(AN);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'p9' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(callApi('POST', '/api/projects', { name: 'X' })).resolves.toEqual({ id: 'p9' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/projects');
    expect(init.method).toBe('POST');
    expect(init.headers.authorization).toBe(`Bearer jwt-${AN}`);
    expect(JSON.parse(init.body)).toEqual({ name: 'X' });
  });

  it('server trả lỗi → ServiceError mang đúng mã', async () => {
    loginAs(AN);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'state_changed' }), { status: 409 })));
    const err = await callApi('PATCH', '/api/tasks', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ServiceError);
    expect(err.code).toBe('state_changed');
    expect(err.message).toBe('state_changed');
  });

  it('mất mạng → server_error', async () => {
    loginAs(AN);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(callApi('POST', '/api/x', {})).rejects.toMatchObject({ code: 'server_error' });
  });
});

// ===========================================================================
describe('authService', () => {
  it('mapAuthError', () => {
    expect(auth.mapAuthError({ code: 'invalid_credentials' })).toBe('invalid_credentials');
    expect(auth.mapAuthError({ message: 'Invalid login credentials' })).toBe('invalid_credentials');
    expect(auth.mapAuthError({ code: 'email_not_confirmed' })).toBe('email_not_confirmed');
    expect(auth.mapAuthError({ code: 'user_already_exists' })).toBe('email_taken');
    expect(auth.mapAuthError({ message: 'User already registered' })).toBe('email_taken');
    expect(auth.mapAuthError({ code: 'weak_password' })).toBe('invalid_input');
    expect(auth.mapAuthError({ code: 'email_provider_disabled' })).toBe('signup_disabled');
    expect(auth.mapAuthError({ message: 'something else' })).toBe('server_error');
  });

  it('signUp gửi full_name trong options.data', async () => {
    client.auth.signUp.mockResolvedValue({ data: { user: { id: 'u', identities: [{}] } }, error: null });
    await auth.signUp('a@x.com', '123456', 'Nguyễn An');
    expect(client.auth.signUp).toHaveBeenCalledWith({
      email: 'a@x.com', password: '123456', options: { data: { full_name: 'Nguyễn An' } },
    });
  });

  it('signUp email đã có (Supabase trả user không có identities) → email_taken', async () => {
    client.auth.signUp.mockResolvedValue({ data: { user: { id: 'u', identities: [] } }, error: null });
    await expect(auth.signUp('a@x.com', '123456', 'An')).rejects.toMatchObject({ code: 'email_taken' });
  });

  it('signIn sai mật khẩu → invalid_credentials', async () => {
    client.auth.signInWithPassword.mockResolvedValue({ data: {}, error: { code: 'invalid_credentials', message: 'Invalid login credentials' } });
    await expect(auth.signIn('a@x.com', 'sai')).rejects.toMatchObject({ code: 'invalid_credentials' });
  });

  it('chưa cấu hình Supabase: signIn → not_implemented, signOut không lỗi', async () => {
    client = null;
    await expect(auth.signIn('a@x.com', '123456')).rejects.toMatchObject({ code: 'not_implemented' });
    await expect(auth.signOut()).resolves.toBeUndefined();
    await expect(auth.getSession()).resolves.toBeNull();
  });
});

// ===========================================================================
describe('Bản demo (chưa đăng nhập) → dữ liệu mẫu', () => {
  it('đọc trả mockData, ghi báo unauthorized', async () => {
    expect(await projectSvc.getMyProjects()).toEqual([{ id: 'demo-p1', name: 'Demo' }]);
    expect(await projectSvc.getProject('demo-p1')).toEqual({ id: 'demo-p1', name: 'Demo' });
    expect((await taskSvc.getTasks('demo-p1')).map((t) => t.id)).toEqual(['demo-t1']);
    expect(await taskSvc.getTask('demo-t2')).toEqual({ id: 'demo-t2', project_id: 'other' });
    expect(await chatSvc.getMessages('demo-p1')).toEqual([{ id: 'demo-m1', project_id: 'demo-p1' }]);
    expect(await statsSvc.getStats('demo-p1')).toEqual([{ user_id: 'demo-u1' }]);
    await expect(projectSvc.createProject('X')).rejects.toMatchObject({ code: 'unauthorized' });
  });
});

// ===========================================================================
describe('projectService (đã đăng nhập)', () => {
  it('getMyProjects: chỉ nhóm của mình, đúng shape, nhóm mới nhất trước', async () => {
    loginAs(AN);
    const list = await projectSvc.getMyProjects();
    expect(list.map((p) => p.id)).toEqual([P2, P1]);
    const p1 = list[1];
    expect(p1).toEqual({
      id: P1, name: 'Đồ án', invite_code: 'TF-8899', owner_id: AN, created_at: '2026-11-02T00:00:00Z',
      my_role: 'leader',
      members: [
        { user_id: AN, full_name: 'Nguyễn An', avatar_url: null, role: 'leader' },
        { user_id: BINH, full_name: 'Trần Bình', avatar_url: 'b.png', role: 'reviewer' },
        { user_id: CHI, full_name: 'Lê Chi', avatar_url: null, role: 'member' },
      ],
    });
    expect(list[0].my_role).toBe('member');
  });

  it('người chưa vào nhóm nào → []', async () => {
    loginAs('00000000-0000-4000-8000-000000000099');
    expect(await projectSvc.getMyProjects()).toEqual([]);
  });

  it('createProject / joinProject / changeRole gọi đúng API', async () => {
    loginAs(AN);
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await projectSvc.createProject('Nhóm mới');
    await projectSvc.joinProject('TF-1234');
    await projectSvc.changeRole(P1, CHI, 'reviewer');
    await projectSvc.deleteProject(P1);
    const calls = fetchMock.mock.calls.map(([url, init]) => [url, init.method, JSON.parse(init.body)]);
    expect(calls).toEqual([
      ['/api/projects', 'POST', { name: 'Nhóm mới' }],
      ['/api/projects/join', 'POST', { invite_code: 'TF-1234' }],
      ['/api/projects/role', 'PATCH', { project_id: P1, user_id: CHI, role: 'reviewer' }],
      ['/api/projects', 'DELETE', { project_id: P1 }],
    ]);
  });
});

// ===========================================================================
describe('taskService (đã đăng nhập)', () => {
  it('getTasks: sắp theo deadline, kèm assignee/reviewer/updates cũ → mới', async () => {
    loginAs(AN);
    const list = await taskSvc.getTasks(P1);
    expect(list.map((t) => t.id)).toEqual([T1, T2]);
    expect(list[0]).toMatchObject({
      title: 'Việc trước', assignee: { id: CHI, full_name: 'Lê Chi', avatar_url: null },
      reviewer: { id: AN, full_name: 'Nguyễn An', avatar_url: null },
    });
    expect(list[0].updates.map((u) => u.content)).toEqual(['lần 1', 'lần 2']);
    expect(list[0].updates[0]).toEqual({
      id: 'u1', task_id: T1, user_id: CHI, action_type: 'update', content: 'lần 1',
      attachment_url: 'https://a.com', created_at: '2026-11-26T00:00:00Z', user: { id: CHI, full_name: 'Lê Chi' },
    });
    // việc của trưởng nhóm, reviewer null = "Cả nhóm"; bản ghi tự duyệt user null
    expect(list[1].reviewer).toBeNull();
    expect(list[1].updates[0].user).toBeNull();
  });

  it('getTask: 1 việc; không có → null', async () => {
    loginAs(AN);
    expect((await taskSvc.getTask(T1)).updates).toHaveLength(2);
    expect(await taskSvc.getTask('c0000000-0000-4000-8000-000000000099')).toBeNull();
  });

  it('createTask / taskAction gọi đúng API', async () => {
    loginAs(AN);
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await taskSvc.createTask({ project_id: P1, title: 'X' });
    await taskSvc.taskAction({ task_id: T1, action: 'start' });
    expect(fetchMock.mock.calls.map(([u, i]) => [u, i.method])).toEqual([['/api/tasks', 'POST'], ['/api/tasks', 'PATCH']]);
  });
});

// ===========================================================================
describe('chatService (đã đăng nhập)', () => {
  function addMessages(n) {
    for (let i = 1; i <= n; i++) {
      client.db.messages.push({
        id: `e0000000-0000-4000-8000-${String(i).padStart(12, '0')}`, project_id: P1,
        sender_id: i % 2 ? BINH : null, content: `tin ${i}`, reply_to_id: null,
        linked_task_id: i === n ? T1 : null, attachment_url: null, has_attachment: false,
        interaction_score: 1, created_at: new Date(Date.UTC(2026, 10, 1, 0, i)).toISOString(),
      });
    }
  }

  it('getMessages: 50 tin gần nhất, cũ → mới, kèm sender và linked_task', async () => {
    loginAs(AN);
    addMessages(60);
    const list = await chatSvc.getMessages(P1);
    expect(list).toHaveLength(50);
    expect(list[0].content).toBe('tin 11');
    expect(list.at(-1).content).toBe('tin 60');
    expect(list.at(-1).sender).toBeNull(); // bot
    expect(list.at(-1).linked_task).toEqual({
      id: T1, title: 'Việc trước', status: 'in_progress', deadline: '2026-12-10T23:59:59+07:00',
    });
    expect(list.at(-2).sender).toEqual({ id: BINH, full_name: 'Trần Bình', avatar_url: 'b.png' });
  });

  it('subscribeMessages: nghe đúng nhóm, đọc lại tin đủ shape rồi gọi onMessage; hủy đăng ký được', async () => {
    loginAs(AN);
    addMessages(1);
    const received = [];
    const off = chatSvc.subscribeMessages(P1, (m) => received.push(m));
    await new Promise((r) => setTimeout(r, 0)); // chờ kiểm tra phiên đăng nhập
    const ch = client.channel.mock.results[0].value;
    expect(ch.filter).toEqual({ event: 'INSERT', schema: 'public', table: 'messages', filter: `project_id=eq.${P1}` });

    await channelHandler({ new: { id: client.db.messages[0].id } });
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({ content: 'tin 1', sender: { id: BINH }, linked_task: { id: T1 } });

    off();
    expect(removedChannels).toEqual([ch]);
  });

  it('nghe cùng một nhóm ở nhiều chỗ → mỗi lần một kênh riêng (không trùng tên)', async () => {
    loginAs(AN);
    chatSvc.subscribeMessages(P1, () => {});
    chatSvc.subscribeMessages(P1, () => {});
    await new Promise((r) => setTimeout(r, 0));
    const names = client.channel.mock.calls.map(([name]) => name);
    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(2);
    expect(names.every((n) => n.startsWith(`messages:${P1}:`))).toBe(true);
  });

  it('chưa đăng nhập: không đăng ký Realtime', async () => {
    const off = chatSvc.subscribeMessages(P1, () => {});
    await new Promise((r) => setTimeout(r, 0));
    expect(client.channel).not.toHaveBeenCalled();
    off();
  });

  it('hủy trước khi kịp đăng ký xong → không đăng ký nữa', async () => {
    loginAs(AN);
    const off = chatSvc.subscribeMessages(P1, () => {});
    off();
    await new Promise((r) => setTimeout(r, 0));
    expect(client.channel).not.toHaveBeenCalled();
  });

  it('chưa cấu hình Supabase: subscribeMessages trả hàm rỗng', () => {
    client = null;
    const off = chatSvc.subscribeMessages(P1, () => {});
    expect(typeof off).toBe('function');
    off();
  });
});

// ===========================================================================
describe('statsService.computeStats (SPEC 2.8)', () => {
  const { computeStats } = statsSvc;
  const members = [
    { user_id: 'a', full_name: 'An', avatar_url: null },
    { user_id: 'b', full_name: 'Bình', avatar_url: null },
  ];
  // Nhóm tạo thứ Tư 04/11/2026 → tuần đầu bắt đầu thứ Hai 02/11
  const created = '2026-11-04T05:00:00Z';
  const msg = (sender_id, interaction_score, created_at) => ({ sender_id, interaction_score, created_at });

  it('chưa có việc → task_percent 0, total 0', () => {
    const [s] = computeStats({ members: members.slice(0, 1), tasks: [], messages: [], projectCreatedAt: created,
      now: new Date('2026-11-05T00:00:00Z') });
    expect(s).toMatchObject({ done: 0, total: 0, task_percent: 0, present_weeks: 0, total_weeks: 0, attendance_percent: 0, total_score: 0 });
  });

  it('tuần đang chạy chưa đạt thì chưa tính; đạt rồi thì tính cả tử và mẫu', () => {
    const now = new Date('2026-11-05T00:00:00Z'); // vẫn tuần đầu
    const notYet = computeStats({ members: members.slice(0, 1), tasks: [], projectCreatedAt: created, now,
      messages: [msg('a', 4, '2026-11-04T06:00:00Z')] });
    expect(notYet[0]).toMatchObject({ present_weeks: 0, total_weeks: 0, attendance_percent: 0 });

    const reached = computeStats({ members: members.slice(0, 1), tasks: [], projectCreatedAt: created, now,
      messages: [msg('a', 4, '2026-11-04T06:00:00Z'), msg('a', 1, '2026-11-04T07:00:00Z')] });
    expect(reached[0]).toMatchObject({ present_weeks: 1, total_weeks: 1, attendance_percent: 100 });
  });

  it('Chủ Nhật 23:30 và thứ Hai 00:30 giờ VN rơi vào 2 tuần khác nhau', () => {
    // Tuần 1 (02–08/11): 3 điểm lúc CN 08/11 23:30 VN; tuần 2 (09–15/11): 3 điểm lúc T2 09/11 00:30 VN
    const now = new Date('2026-11-17T00:00:00Z'); // đang tuần 3, 2 tuần đã kết thúc
    const [s] = computeStats({ members: members.slice(0, 1), tasks: [], projectCreatedAt: created, now,
      messages: [msg('a', 3, '2026-11-08T23:30:00+07:00'), msg('a', 3, '2026-11-09T00:30:00+07:00')] });
    // Nếu gộp nhầm 1 tuần sẽ thành 6 điểm → có mặt; đúng ra cả 2 tuần đều chỉ 3 điểm → vắng
    expect(s).toMatchObject({ present_weeks: 0, total_weeks: 2, attendance_percent: 0 });
  });

  it('chat nhiều hơn 5 điểm/tuần không được cộng thêm', () => {
    const now = new Date('2026-11-17T00:00:00Z');
    const spam = Array.from({ length: 20 }, (_, i) => msg('a', 5, `2026-11-03T0${i % 10}:00:00Z`));
    const [s] = computeStats({ members: members.slice(0, 1), tasks: [], projectCreatedAt: created, now, messages: spam });
    expect(s).toMatchObject({ present_weeks: 1, total_weeks: 2, attendance_percent: 50 });
  });

  it('công thức tổng + làm tròn ở bước cuối, xếp điểm cao trước', () => {
    const now = new Date('2026-11-24T00:00:00Z'); // 3 tuần đã kết thúc
    const tasks = [
      { assignee_id: 'a', status: 'done' }, { assignee_id: 'a', status: 'todo' }, { assignee_id: 'a', status: 'in_review' },
      { assignee_id: 'b', status: 'done' },
    ];
    const messages = [msg('a', 5, '2026-11-03T00:00:00Z'), msg('a', 5, '2026-11-10T00:00:00Z'), msg(null, 5, '2026-11-17T00:00:00Z')];
    const [b, a] = computeStats({ members, tasks, messages, projectCreatedAt: created, now });
    // An: 1/3 việc = 33.33%, 2/3 tuần = 66.67% → 0.8×33.33 + 0.2×66.67 = 40.0
    expect(a).toMatchObject({ user_id: 'a', done: 1, total: 3, task_percent: 33.3, present_weeks: 2, total_weeks: 3,
      attendance_percent: 66.7, total_score: 40 });
    // Bình: 1/1 việc = 100%, 0/3 tuần → 80
    expect(b).toMatchObject({ user_id: 'b', task_percent: 100, attendance_percent: 0, total_score: 80 });
  });

  it('getStats (đã đăng nhập) đọc đúng dữ liệu nhóm', async () => {
    loginAs(AN);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T03:00:00Z'));
    client.db.messages.push({ id: 'm-x', project_id: P1, sender_id: CHI, interaction_score: 5, created_at: '2026-11-03T00:00:00Z' });
    const stats = await statsSvc.getStats(P1);
    vi.useRealTimers();
    expect(stats.map((s) => s.user_id).sort()).toEqual([AN, BINH, CHI].sort());
    const chi = stats.find((s) => s.user_id === CHI);
    expect(chi).toMatchObject({ done: 0, total: 1, present_weeks: 1, total_weeks: 4, attendance_percent: 25, total_score: 5 });
  });
});
