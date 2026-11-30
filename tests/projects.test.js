// [Thành viên 3] Test API nhóm: POST /api/projects, POST /api/projects/join, PATCH /api/projects/role (SPEC 4.2)
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createFakeSupabase, apiRequest } from './helpers/fakeSupabase.js';

// supabaseAdmin trỏ tới DB giả; mỗi test tạo DB mới qua setDb()
let fake;
vi.mock('../src/lib/supabaseAdmin.js', () => ({
  get supabaseAdmin() { return fake; },
}));

const { POST: createProject } = await import('../src/app/api/projects/route.js');
const { POST: joinProject } = await import('../src/app/api/projects/join/route.js');
const { PATCH: changeRole } = await import('../src/app/api/projects/role/route.js');
const {
  generateInviteCode, normalizeInviteCode, validateProjectName, buildProjectShape,
} = await import('../src/app/api/_lib/projects.js');

const AN = '00000000-0000-4000-8000-00000000000a';
const BINH = '00000000-0000-4000-8000-00000000000b';
const CHI = '00000000-0000-4000-8000-00000000000c';
const P1 = '10000000-0000-4000-8000-000000000001';

const users = [
  { id: AN, full_name: 'Nguyễn An', email: 'an@x.com', avatar_url: null },
  { id: BINH, full_name: 'Trần Bình', email: 'binh@x.com', avatar_url: null },
  { id: CHI, full_name: 'Lê Chi', email: 'chi@x.com', avatar_url: null },
];

// Nhóm P1: An là trưởng nhóm, Bình là thành viên. Chi chưa vào nhóm.
function seedWithProject() {
  return {
    users,
    projects: [{ id: P1, name: 'Đồ án', invite_code: 'TF-8899', owner_id: AN, created_at: '2026-11-01T00:00:00Z' }],
    project_members: [
      { id: 'm1', project_id: P1, user_id: AN, role: 'leader' },
      { id: 'm2', project_id: P1, user_id: BINH, role: 'member' },
    ],
  };
}

beforeEach(() => {
  fake = createFakeSupabase(seedWithProject());
});

// ---------------------------------------------------------------------------
describe('Hàm phụ', () => {
  it('generateInviteCode luôn đúng dạng TF-XXXX', () => {
    expect(generateInviteCode(() => 0)).toBe('TF-0000');
    expect(generateInviteCode(() => 0.0042)).toBe('TF-0042');
    expect(generateInviteCode(() => 0.99999)).toBe('TF-9999');
  });

  it('normalizeInviteCode', () => {
    expect(normalizeInviteCode('  tf-8899 ')).toBe('TF-8899');
  });

  it('validateProjectName', () => {
    expect(validateProjectName('  Đồ án   mạng  ')).toBe('Đồ án mạng');
    expect(() => validateProjectName('   ')).toThrow();
    expect(() => validateProjectName(123)).toThrow();
    expect(() => validateProjectName('a'.repeat(101))).toThrow();
  });

  it('buildProjectShape xếp leader → reviewer → member và đặt my_role', () => {
    const shape = buildProjectShape(
      { id: P1, name: 'X', invite_code: 'TF-1', owner_id: AN, created_at: 't' },
      [
        { user_id: CHI, role: 'member', users: { full_name: 'Lê Chi', avatar_url: null } },
        { user_id: BINH, role: 'reviewer', users: { full_name: 'Trần Bình', avatar_url: null } },
        { user_id: AN, role: 'leader', users: { full_name: 'Nguyễn An', avatar_url: null } },
      ],
      BINH,
    );
    expect(shape.members.map((m) => m.role)).toEqual(['leader', 'reviewer', 'member']);
    expect(shape.my_role).toBe('reviewer');
    expect(Object.keys(shape).sort()).toEqual(
      ['created_at', 'id', 'invite_code', 'members', 'my_role', 'name', 'owner_id'].sort());
  });
});

// ---------------------------------------------------------------------------
describe('POST /api/projects (tạo nhóm)', () => {
  it('chưa đăng nhập → 401', async () => {
    const res = await createProject(apiRequest('POST', { body: { name: 'Nhóm' } }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'unauthorized' });
  });

  it('thiếu tên → 400 invalid_input', async () => {
    const res = await createProject(apiRequest('POST', { userId: CHI, body: {} }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_input' });
  });

  it('tạo thành công: người tạo là leader, mã mời đúng dạng', async () => {
    const res = await createProject(apiRequest('POST', { userId: CHI, body: { name: '  Nhóm  mới ' } }));
    expect(res.status).toBe(201);
    const p = await res.json();
    expect(p.name).toBe('Nhóm mới');
    expect(p.owner_id).toBe(CHI);
    expect(p.invite_code).toMatch(/^TF-\d{4}$/);
    expect(p.my_role).toBe('leader');
    expect(p.members).toEqual([{ user_id: CHI, full_name: 'Lê Chi', avatar_url: null, role: 'leader' }]);
  });

  it('bỏ qua owner_id client gửi lên (danh tính lấy từ token)', async () => {
    const res = await createProject(apiRequest('POST', { userId: CHI, body: { name: 'Nhóm', owner_id: AN } }));
    expect((await res.json()).owner_id).toBe(CHI);
  });

  it('mã mời trùng → tự sinh lại mã khác', async () => {
    const spy = vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0.8899) // TF-8899 đã có → trùng
      .mockReturnValueOnce(0.1234); // TF-1234
    const res = await createProject(apiRequest('POST', { userId: CHI, body: { name: 'Nhóm' } }));
    spy.mockRestore();
    expect(res.status).toBe(201);
    expect((await res.json()).invite_code).toBe('TF-1234');
  });

  it('thêm trưởng nhóm lỗi → xóa nhóm vừa tạo, trả 500', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    fake.failNext.insert.project_members = { code: 'XX000', message: 'boom' };
    const res = await createProject(apiRequest('POST', { userId: CHI, body: { name: 'Nhóm lỗi' } }));
    expect(res.status).toBe(500);
    expect(fake.db.projects.some((p) => p.name === 'Nhóm lỗi')).toBe(false);
    spy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
describe('POST /api/projects/join (vào nhóm)', () => {
  it('mã đúng → vào nhóm với role member (201)', async () => {
    const res = await joinProject(apiRequest('POST', { userId: CHI, body: { invite_code: 'tf-8899' } }));
    expect(res.status).toBe(201);
    const p = await res.json();
    expect(p.id).toBe(P1);
    expect(p.my_role).toBe('member');
    expect(p.members).toHaveLength(3);
  });

  it('đã là thành viên → trả luôn project, không đổi role (200)', async () => {
    const res = await joinProject(apiRequest('POST', { userId: AN, body: { invite_code: 'TF-8899' } }));
    expect(res.status).toBe(200);
    expect((await res.json()).my_role).toBe('leader');
    expect(fake.db.project_members.filter((m) => m.user_id === AN)).toHaveLength(1);
  });

  it('mã không tồn tại → 404 not_found', async () => {
    const res = await joinProject(apiRequest('POST', { userId: CHI, body: { invite_code: 'TF-0000' } }));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });

  it('mã sai dạng → 404 not_found', async () => {
    const res = await joinProject(apiRequest('POST', { userId: CHI, body: { invite_code: 'abc' } }));
    expect(res.status).toBe(404);
  });

  it('thiếu mã → 400 invalid_input', async () => {
    const res = await joinProject(apiRequest('POST', { userId: CHI, body: {} }));
    expect(res.status).toBe(400);
  });

  it('chưa đăng nhập → 401', async () => {
    const res = await joinProject(apiRequest('POST', { body: { invite_code: 'TF-8899' } }));
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
describe('PATCH /api/projects/role (đổi role)', () => {
  const req = (userId, body) => apiRequest('PATCH', { userId, body });

  it('leader nâng member lên reviewer → 200', async () => {
    const res = await changeRole(req(AN, { project_id: P1, user_id: BINH, role: 'reviewer' }));
    expect(res.status).toBe(200);
    const p = await res.json();
    expect(p.members.find((m) => m.user_id === BINH).role).toBe('reviewer');
  });

  it('leader hạ reviewer xuống member → 200', async () => {
    fake.db.project_members.find((m) => m.user_id === BINH).role = 'reviewer';
    const res = await changeRole(req(AN, { project_id: P1, user_id: BINH, role: 'member' }));
    expect(res.status).toBe(200);
    expect(fake.db.project_members.find((m) => m.user_id === BINH).role).toBe('member');
  });

  it('không phải leader → 403', async () => {
    const res = await changeRole(req(BINH, { project_id: P1, user_id: AN, role: 'member' }));
    expect(res.status).toBe(403);
  });

  it('reviewer cũng không được đổi role → 403', async () => {
    fake.db.project_members.find((m) => m.user_id === BINH).role = 'reviewer';
    fake.db.project_members.push({ id: 'm3', project_id: P1, user_id: CHI, role: 'member' });
    const res = await changeRole(req(BINH, { project_id: P1, user_id: CHI, role: 'reviewer' }));
    expect(res.status).toBe(403);
  });

  it('không đổi được role của chính mình → 403', async () => {
    const res = await changeRole(req(AN, { project_id: P1, user_id: AN, role: 'member' }));
    expect(res.status).toBe(403);
  });

  it('role "leader" (chuyển quyền) → 400 invalid_input', async () => {
    const res = await changeRole(req(AN, { project_id: P1, user_id: BINH, role: 'leader' }));
    expect(res.status).toBe(400);
  });

  it('người được đổi không thuộc nhóm → 404', async () => {
    const res = await changeRole(req(AN, { project_id: P1, user_id: CHI, role: 'reviewer' }));
    expect(res.status).toBe(404);
  });

  it('người gọi không thuộc nhóm → 403', async () => {
    const res = await changeRole(req(CHI, { project_id: P1, user_id: BINH, role: 'reviewer' }));
    expect(res.status).toBe(403);
  });

  it('project_id sai dạng → 400', async () => {
    const res = await changeRole(req(AN, { project_id: 'abc', user_id: BINH, role: 'reviewer' }));
    expect(res.status).toBe(400);
  });
});
