// [Thành viên 3] POST /api/projects/join — vào nhóm bằng mã mời (SPEC 4.2)
// Body: { invite_code }  →  project (shape SPEC 6)
// - Thêm người dùng với role 'member' → 201.
// - Đã là thành viên → trả luôn project, không đổi role → 200.
// - Không có mã → 404 not_found.
import { withApi, requireUser, readJson, getAdmin, getMemberRole, ApiError } from '../../_lib/auth.js';
import { normalizeInviteCode, isInviteCodeFormat, loadProject } from '../../_lib/projects.js';

export const POST = withApi(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);

  if (typeof body.invite_code !== 'string' || !body.invite_code.trim()) {
    throw new ApiError('invalid_input', 400);
  }
  const code = normalizeInviteCode(body.invite_code);
  if (!isInviteCodeFormat(code)) throw new ApiError('not_found', 404);

  const admin = getAdmin();
  const { data: project, error } = await admin
    .from('projects')
    .select('id')
    .eq('invite_code', code)
    .maybeSingle();
  if (error) throw error;
  if (!project) throw new ApiError('not_found', 404);

  // Đã là thành viên → trả luôn
  if (await getMemberRole(project.id, user.id)) {
    return Response.json(await loadProject(admin, project.id, user.id), { status: 200 });
  }

  const { error: insErr } = await admin
    .from('project_members')
    .insert({ project_id: project.id, user_id: user.id, role: 'member' });
  // 23505 = bấm "Vào nhóm" 2 lần cùng lúc, lần kia đã thêm rồi → coi như đã là thành viên
  if (insErr && insErr.code !== '23505') throw insErr;

  return Response.json(await loadProject(admin, project.id, user.id), { status: insErr ? 200 : 201 });
});
