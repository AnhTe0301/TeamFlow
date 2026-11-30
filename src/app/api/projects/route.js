// [Thành viên 3] POST /api/projects — tạo nhóm (SPEC 4.2)
// Body: { name }  →  201 + project (shape SPEC 6)
// - Sinh invite_code 'TF-' + 4 số, trùng thì sinh lại.
// - Người tạo là owner_id và được thêm vào project_members với role 'leader'.
import { withApi, requireUser, readJson, getAdmin } from '../_lib/auth.js';
import { generateInviteCode, validateProjectName, loadProject } from '../_lib/projects.js';

const MAX_TRIES = 20;

export const POST = withApi(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  const name = validateProjectName(body.name);
  const admin = getAdmin();

  // 1. Tạo nhóm, mã mời trùng (lỗi unique 23505) thì sinh mã khác
  let project = null;
  for (let i = 0; i < MAX_TRIES && !project; i++) {
    const { data, error } = await admin
      .from('projects')
      .insert({ name, owner_id: user.id, invite_code: generateInviteCode() })
      .select('id')
      .single();
    if (!error) project = data;
    else if (error.code !== '23505') throw error;
  }
  if (!project) throw new Error('Không sinh được invite_code không trùng sau nhiều lần thử');

  // 2. Thêm người tạo làm trưởng nhóm. Lỗi thì xóa nhóm vừa tạo để không bỏ lại nhóm "mồ côi".
  const { error: memberErr } = await admin
    .from('project_members')
    .insert({ project_id: project.id, user_id: user.id, role: 'leader' });
  if (memberErr) {
    await admin.from('projects').delete().eq('id', project.id);
    throw memberErr;
  }

  const result = await loadProject(admin, project.id, user.id);
  return Response.json(result, { status: 201 });
});
