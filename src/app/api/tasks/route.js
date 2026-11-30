// [Thành viên 3] /api/tasks — SPEC 4.2
//
// POST  { project_id, title, description?, assignee_id, reviewer_id?, deadline: 'YYYY-MM-DD' } → 201 + task
//   Tạo công việc theo quyền 2.5, reviewer_id theo 2.4, bot báo vào chat.
//
// PATCH { task_id, action, content?, attachment_url?, reset_submit?, deadline? } → 200 + task
//   action ∈ start | update | submit | approve | request_changes | edit_deadline, kiểm tra theo bảng 2.2.
//   Đổi trạng thái CÓ ĐIỀU KIỆN trạng thái hiện tại; không dòng nào được cập nhật → 409 state_changed.
//   Chỉ ghi task_updates và gửi tin bot SAU KHI cập nhật thành công.
import { withApi, requireUser, requireMember, readJson, getAdmin, ApiError } from '../_lib/auth.js';
import {
  createTask, loadTask, loadProjectOwner, planTaskAction, postBotMessage, botText,
} from '../_lib/tasks.js';

export const POST = withApi(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  if (typeof body.project_id !== 'string') throw new ApiError('invalid_input', 400);

  const myRole = await requireMember(body.project_id, user.id);
  const admin = getAdmin();
  const project = await loadProjectOwner(admin, body.project_id);

  const task = await createTask(admin, {
    project,
    actorId: user.id,
    actorRole: myRole,
    title: body.title,
    description: body.description,
    assigneeId: body.assignee_id,
    reviewerId: body.reviewer_id,
    date: body.deadline,
  });

  return Response.json(await loadTask(admin, task.id), { status: 201 });
});

export const PATCH = withApi(async (req) => {
  const user = await requireUser(req);
  const body = await readJson(req);
  if (typeof body.task_id !== 'string') throw new ApiError('invalid_input', 400);

  const admin = getAdmin();

  // 1. Đọc công việc hiện tại
  const { data: task, error } = await admin.from('tasks').select('*').eq('id', body.task_id).maybeSingle();
  if (error) {
    if (error.code === '22P02') throw new ApiError('invalid_input', 400);
    throw error;
  }
  if (!task) throw new ApiError('not_found', 404);

  // 2. Người bấm phải thuộc nhóm; role đọc NGAY LÚC BẤM
  const myRole = await requireMember(task.project_id, user.id);
  const project = await loadProjectOwner(admin, task.project_id);

  // 3. Lịch sử: đã có 'update'? đã từng 'submit'?
  const { data: history, error: hErr } = await admin
    .from('task_updates').select('action_type').eq('task_id', task.id);
  if (hErr) throw hErr;
  const hasUpdate = history.some((h) => h.action_type === 'update');
  const hasSubmit = history.some((h) => h.action_type === 'submit');

  // 4. Quyết định theo bảng 2.2 (ném lỗi nếu không hợp lệ)
  const plan = planTaskAction({
    action: body.action, task, userId: user.id, myRole, ownerId: project.owner_id,
    hasUpdate, hasSubmit, body,
  });

  // 5. Cập nhật có điều kiện trạng thái (chống bấm cùng lúc)
  const { data: updated, error: upErr } = await admin
    .from('tasks')
    .update(plan.changes)
    .eq('id', task.id)
    .eq('status', plan.expectedStatus)
    .select('*')
    .maybeSingle();
  if (upErr) throw upErr;
  if (!updated) throw new ApiError('state_changed', 409);

  // 6. Ghi lịch sử + bot (chỉ sau khi cập nhật thành công)
  if (plan.log) {
    const { error: logErr } = await admin.from('task_updates').insert({
      task_id: task.id,
      user_id: user.id,
      ...plan.log,
    });
    if (logErr) throw logErr;
  }

  if (plan.bot) {
    const { data: assignee } = await admin.from('users').select('full_name').eq('id', task.assignee_id).maybeSingle();
    await postBotMessage(admin, task.project_id,
      botText(plan.bot, { name: assignee?.full_name ?? '', title: task.title }), task.id);
  }

  return Response.json(await loadTask(admin, task.id), { status: 200 });
});
