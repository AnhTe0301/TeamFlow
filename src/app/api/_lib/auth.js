// [Thành viên 3] Hàm xác thực & trả lỗi dùng chung cho mọi API — SPEC 4.1.
//
// Cách dùng trong một route:
//
//   import { withApi, requireUser, requireMember, readJson, ApiError } from '../_lib/auth.js';
//
//   export const POST = withApi(async (req) => {
//     const user = await requireUser(req);               // 401 nếu chưa đăng nhập
//     const body = await readJson(req);                  // 400 nếu body không phải JSON object
//     const role = await requireMember(body.project_id, user.id); // 403 nếu không thuộc nhóm
//     if (role !== 'leader') throw new ApiError('forbidden', 403);
//     ...
//     return Response.json(result, { status: 201 });
//   });
//
// Mọi lỗi ném ra bằng ApiError đều được withApi đổi thành { error: '<mã>' } đúng bảng 4.1.
import { supabaseAdmin } from '../../../lib/supabaseAdmin.js';

// Mã lỗi hợp lệ theo bảng 4.1 → HTTP status mặc định.
export const ERROR_STATUS = {
  invalid_input: 400,
  date_past: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  invalid_transition: 409,
  state_changed: 409,
};

export class ApiError extends Error {
  constructor(code, status = ERROR_STATUS[code] ?? 500) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

export function errorResponse(code, status = ERROR_STATUS[code] ?? 500) {
  return Response.json({ error: code }, { status });
}

// Lấy Supabase quyền server; thiếu .env.local thì báo lỗi rõ ràng thay vì crash khó hiểu.
export function getAdmin() {
  if (!supabaseAdmin) {
    throw new ApiError('server_error', 500); // chưa cấu hình NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
  }
  return supabaseAdmin;
}

// Đọc token từ header "Authorization: Bearer <token>". Không có → null.
export function getBearerToken(req) {
  const header = req.headers.get('authorization') ?? '';
  const m = /^Bearer\s+(.+)$/i.exec(header.trim());
  return m ? m[1].trim() : null;
}

// Xác thực người gọi. Trả về user của Supabase Auth ({ id, email, ... }), sai → 401.
export async function requireUser(req) {
  const token = getBearerToken(req);
  if (!token) throw new ApiError('unauthorized', 401);

  const { data, error } = await getAdmin().auth.getUser(token);
  const user = data?.user;
  if (error || !user) throw new ApiError('unauthorized', 401);
  return user;
}

// Role HIỆN TẠI của userId trong nhóm (đọc thẳng từ project_members). Không phải thành viên → null.
export async function getMemberRole(projectId, userId) {
  if (!projectId || !userId) return null;
  const { data, error } = await getAdmin()
    .from('project_members')
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    // project_id không phải uuid hợp lệ → Postgres báo lỗi cú pháp (22P02)
    if (error.code === '22P02') throw new ApiError('invalid_input', 400);
    throw error;
  }
  return data?.role ?? null;
}

// Bắt buộc là thành viên nhóm. Trả về role ('leader' | 'reviewer' | 'member'), không có dòng → 403.
export async function requireMember(projectId, userId) {
  if (!projectId) throw new ApiError('invalid_input', 400);
  const role = await getMemberRole(projectId, userId);
  if (!role) throw new ApiError('forbidden', 403);
  return role;
}

// Đọc body JSON. Không phải object JSON → 400 invalid_input.
export async function readJson(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    throw new ApiError('invalid_input', 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError('invalid_input', 400);
  }
  return body;
}

// Kiểm tra header cron: "Authorization: Bearer ${CRON_SECRET}". Sai → 401.
export function requireCron(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret || getBearerToken(req) !== secret) throw new ApiError('unauthorized', 401);
}

// Bọc handler của route: mọi ApiError → { error: code }, lỗi lạ → 500 và ghi log server.
export function withApi(handler) {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return errorResponse(err.code, err.status);
      console.error('[api]', err);
      return errorResponse('server_error', 500);
    }
  };
}
