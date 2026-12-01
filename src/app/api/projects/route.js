// [Thành viên 3] POST /api/projects — tạo nhóm (SPEC 4.2)
// Body: { name }  →  201 + project (shape SPEC 6)
// - Sinh invite_code 'TF-' + 4 số, trùng thì sinh lại.
// - Người tạo là owner_id và được thêm vào project_members với role 'leader'.
//
// DELETE /api/projects — xóa nhóm (bổ sung, chờ Tech Lead ghi vào SPEC)
// Body: { project_id }  →  200 { deleted: true }
// - Chỉ trưởng nhóm (role 'leader' hiện tại) được xóa.
// - Database tự xóa theo (ON DELETE CASCADE): thành viên, công việc, lịch sử công việc, tin nhắn.
// - File đính kèm trong Storage (thư mục {project_id}/) được dọn sau, lỗi dọn file không làm hỏng việc xóa.
import { withApi, requireUser, requireMember, readJson, getAdmin, ApiError } from '../_lib/auth.js';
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

const BUCKET = 'teamflow-attachments';

// Xóa mọi file trong thư mục {project_id}/ của bucket. Cố gắng hết sức, không ném lỗi.
async function removeProjectFiles(admin, projectId) {
  if (!admin.storage) return;
  try {
    const bucket = admin.storage.from(BUCKET);
    for (let round = 0; round < 50; round++) {
      const { data, error } = await bucket.list(projectId, { limit: 1000 });
      if (error || !data?.length) return;
      const { error: rmErr } = await bucket.remove(data.map((f) => `${projectId}/${f.name}`));
      if (rmErr) return;
    }
  } catch (err) {
    console.error('[api] dọn file của nhóm lỗi', projectId, err);
  }
}

export const DELETE = withApi(async (req) => {
  const user = await requireUser(req);
  const { project_id } = await readJson(req);
  if (typeof project_id !== 'string' || !project_id) throw new ApiError('invalid_input', 400);

  const myRole = await requireMember(project_id, user.id); // không thuộc nhóm → 403
  if (myRole !== 'leader') throw new ApiError('forbidden', 403);

  const admin = getAdmin();
  const { data, error } = await admin.from('projects').delete().eq('id', project_id).select('id');
  if (error) throw error;
  if (!data?.length) throw new ApiError('not_found', 404);

  await removeProjectFiles(admin, project_id);
  return Response.json({ deleted: true }, { status: 200 });
});
