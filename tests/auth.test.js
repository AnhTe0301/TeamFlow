// [Thành viên 3] Test cho src/app/api/_lib/auth.js (SPEC 4.1).
// Không gọi Supabase thật: supabaseAdmin được thay bằng bản giả (mock).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const fakeAdmin = {
  auth: { getUser: vi.fn() },
  from: vi.fn(),
};

vi.mock('../src/lib/supabaseAdmin.js', () => ({ supabaseAdmin: fakeAdmin }));

const {
  ApiError,
  getBearerToken,
  requireUser,
  requireMember,
  readJson,
  requireCron,
  withApi,
} = await import('../src/app/api/_lib/auth.js');

// Tạo request giả
function makeReq({ token, body, rawBody } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token !== undefined) headers.authorization = token;
  return new Request('http://localhost/api/test', {
    method: 'POST',
    headers,
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
}

// project_members.select().eq().eq().maybeSingle() → result
function mockMembership(result) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => result,
  };
  fakeAdmin.from.mockReturnValue(chain);
}

beforeEach(() => {
  fakeAdmin.auth.getUser.mockReset();
  fakeAdmin.from.mockReset();
});

describe('getBearerToken', () => {
  it('đọc token sau chữ Bearer', () => {
    expect(getBearerToken(makeReq({ token: 'Bearer abc.def' }))).toBe('abc.def');
  });
  it('không có header → null', () => {
    expect(getBearerToken(makeReq())).toBeNull();
  });
  it('sai dạng → null', () => {
    expect(getBearerToken(makeReq({ token: 'abc.def' }))).toBeNull();
  });
});

describe('requireUser', () => {
  it('không có token → 401 unauthorized', async () => {
    await expect(requireUser(makeReq())).rejects.toMatchObject({ code: 'unauthorized', status: 401 });
    expect(fakeAdmin.auth.getUser).not.toHaveBeenCalled();
  });

  it('token sai / hết hạn → 401', async () => {
    fakeAdmin.auth.getUser.mockResolvedValue({ data: { user: null }, error: { message: 'invalid JWT' } });
    await expect(requireUser(makeReq({ token: 'Bearer bad' }))).rejects.toMatchObject({ code: 'unauthorized' });
  });

  it('token đúng → trả user', async () => {
    fakeAdmin.auth.getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    const user = await requireUser(makeReq({ token: 'Bearer good' }));
    expect(user.id).toBe('u1');
    expect(fakeAdmin.auth.getUser).toHaveBeenCalledWith('good');
  });
});

describe('requireMember', () => {
  it('là thành viên → trả role', async () => {
    mockMembership({ data: { role: 'reviewer' }, error: null });
    await expect(requireMember('p1', 'u1')).resolves.toBe('reviewer');
  });

  it('không có dòng trong project_members → 403 forbidden', async () => {
    mockMembership({ data: null, error: null });
    await expect(requireMember('p1', 'u1')).rejects.toMatchObject({ code: 'forbidden', status: 403 });
  });

  it('thiếu project_id → 400 invalid_input', async () => {
    await expect(requireMember(undefined, 'u1')).rejects.toMatchObject({ code: 'invalid_input' });
  });

  it('project_id không phải uuid → 400 invalid_input', async () => {
    mockMembership({ data: null, error: { code: '22P02', message: 'invalid input syntax for type uuid' } });
    await expect(requireMember('abc', 'u1')).rejects.toMatchObject({ code: 'invalid_input' });
  });
});

describe('readJson', () => {
  it('đọc được object', async () => {
    await expect(readJson(makeReq({ body: { name: 'Nhóm 1' } }))).resolves.toEqual({ name: 'Nhóm 1' });
  });
  it('body hỏng → 400', async () => {
    await expect(readJson(makeReq({ rawBody: '{abc' }))).rejects.toMatchObject({ code: 'invalid_input' });
  });
  it('body là mảng → 400', async () => {
    await expect(readJson(makeReq({ body: [1, 2] }))).rejects.toMatchObject({ code: 'invalid_input' });
  });
});

describe('requireCron', () => {
  const old = process.env.CRON_SECRET;
  afterEach(() => { process.env.CRON_SECRET = old; });

  it('đúng secret → qua', () => {
    process.env.CRON_SECRET = 's3cret';
    expect(() => requireCron(makeReq({ token: 'Bearer s3cret' }))).not.toThrow();
  });
  it('sai secret → 401', () => {
    process.env.CRON_SECRET = 's3cret';
    expect(() => requireCron(makeReq({ token: 'Bearer nope' }))).toThrow(ApiError);
  });
  it('chưa đặt CRON_SECRET → luôn 401', () => {
    delete process.env.CRON_SECRET;
    expect(() => requireCron(makeReq({ token: 'Bearer ' }))).toThrow(ApiError);
  });
});

describe('withApi', () => {
  it('ApiError → { error: code } đúng status', async () => {
    const handler = withApi(async () => { throw new ApiError('state_changed', 409); });
    const res = await handler(makeReq());
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'state_changed' });
  });

  it('lỗi lạ → 500 server_error', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const handler = withApi(async () => { throw new Error('boom'); });
    const res = await handler(makeReq());
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'server_error' });
    spy.mockRestore();
  });

  it('không lỗi → trả nguyên kết quả', async () => {
    const handler = withApi(async () => Response.json({ ok: true }, { status: 201 }));
    const res = await handler(makeReq());
    expect(res.status).toBe(201);
  });
});
