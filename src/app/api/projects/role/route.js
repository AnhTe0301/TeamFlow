// [Thành viên 3] PATCH /api/projects/role — đổi role thành viên (SPEC 4.2)
// Body: { project_id, user_id, role }  →  200 + project (shape SPEC 6)
// - Chỉ 'leader' được gọi (đọc role hiện tại từ project_members).
// - role chỉ nhận 'reviewer' | 'member' (không chuyển quyền trưởng nhóm — ngoài phạm vi).
// - Không đổi được role của chính mình.
// - user_id không thuộc nhóm → 404 not_found.
import { withApi, requireUser, requireMember, readJson, getAdmin, getMemberRole, ApiError } from '../../_lib/auth.js';
import { ASSIGNABLE_ROLES, loadProject } from '../../_lib/projects.js';

export const PATCH = withApi(async (req) => {
  const user = await requireUser(req);
  const { project_id, user_id, role } = await readJson(req);

  if (typeof project_id !== 'string' || typeof user_id !== 'string' || !ASSIGNABLE_ROLES.includes(role)) {
    throw new ApiError('invalid_input', 400);
  }

  const myRole = await requireMember(project_id, user.id); // không thuộc nhóm → 403
  if (myRole !== 'leader') throw new ApiError('forbidden', 403);
  if (user_id === user.id) throw new ApiError('forbidden', 403);

  const targetRole = await getMemberRole(project_id, user_id);
  if (!targetRole) throw new ApiError('not_found', 404);

  if (targetRole !== role) {
    const admin = getAdmin();
    const { error } = await admin
      .from('project_members')
      .update({ role })
      .eq('project_id', project_id)
      .eq('user_id', user_id);
    if (error) throw error;
  }

  return Response.json(await loadProject(getAdmin(), project_id, user.id), { status: 200 });
});
