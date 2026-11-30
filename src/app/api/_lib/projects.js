// [Thành viên 3] Hàm dùng chung cho các API nhóm — SPEC 4.2, shape `project` ở SPEC 6.
import { ApiError } from './auth.js';

export const NAME_MAX_LENGTH = 100;
export const ASSIGNABLE_ROLES = ['reviewer', 'member']; // PATCH /api/projects/role chỉ nhận 2 giá trị này
const ROLE_ORDER = { leader: 0, reviewer: 1, member: 2 };

// 'TF-' + 4 chữ số (0000 → 9999). random truyền vào để test.
export function generateInviteCode(random = Math.random) {
  const n = Math.floor(random() * 10000);
  return `TF-${String(n).padStart(4, '0')}`;
}

// Chuẩn hóa mã mời người dùng gõ: bỏ khoảng trắng, viết hoa ("tf-8899 " → "TF-8899").
export function normalizeInviteCode(code) {
  return String(code ?? '').trim().toUpperCase();
}

export function isInviteCodeFormat(code) {
  return /^TF-\d{4}$/.test(code);
}

// Tên nhóm: chuỗi, bỏ khoảng trắng thừa, 1 → 100 ký tự. Sai → 400 invalid_input.
export function validateProjectName(name) {
  if (typeof name !== 'string') throw new ApiError('invalid_input', 400);
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > NAME_MAX_LENGTH) throw new ApiError('invalid_input', 400);
  return clean;
}

// Ghép dữ liệu thô thành shape `project` (SPEC 6).
// memberRows: [{ user_id, role, users: { full_name, avatar_url } }]
// Thành viên xếp: trưởng nhóm → người duyệt → thành viên, cùng role thì theo tên.
export function buildProjectShape(project, memberRows, currentUserId) {
  const members = (memberRows ?? [])
    .map((m) => ({
      user_id: m.user_id,
      full_name: m.users?.full_name ?? '',
      avatar_url: m.users?.avatar_url ?? null,
      role: m.role,
    }))
    .sort((a, b) =>
      (ROLE_ORDER[a.role] - ROLE_ORDER[b.role]) || a.full_name.localeCompare(b.full_name, 'vi'));

  const me = members.find((m) => m.user_id === currentUserId);
  return {
    id: project.id,
    name: project.name,
    invite_code: project.invite_code,
    owner_id: project.owner_id,
    created_at: project.created_at,
    my_role: me?.role ?? null,
    members,
  };
}

// Đọc nhóm + thành viên từ DB và trả đúng shape `project`. Không có nhóm → 404.
export async function loadProject(admin, projectId, currentUserId) {
  const { data: project, error } = await admin
    .from('projects')
    .select('id, name, invite_code, owner_id, created_at')
    .eq('id', projectId)
    .maybeSingle();
  if (error) throw error;
  if (!project) throw new ApiError('not_found', 404);

  const { data: rows, error: mErr } = await admin
    .from('project_members')
    .select('user_id, role, users(full_name, avatar_url)')
    .eq('project_id', projectId);
  if (mErr) throw mErr;

  return buildProjectShape(project, rows, currentUserId);
}
