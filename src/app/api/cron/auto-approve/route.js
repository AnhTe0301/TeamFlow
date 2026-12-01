// [Thành viên 3] GET /api/cron/auto-approve — tự duyệt việc của trưởng nhóm sau 48 giờ (SPEC 2.4).
// Lịch chạy khai báo ở vercel.json. Vercel tự gửi "Authorization: Bearer ${CRON_SECRET}" khi gọi.
// Trả về { approved: n }.
//
// Điều kiện (isAutoApproveDue trong scoring.js):
//  - status = 'in_review' và là việc của trưởng nhóm (assignee_id = projects.owner_id)
//  - bản ghi 'submit' GẦN NHẤT trong task_updates đã quá 48 giờ (không dùng tasks.submitted_at)
// Mỗi việc đủ điều kiện:
//  1. Cập nhật CÓ ĐIỀU KIỆN status = 'in_review' → 'done' (ai đó vừa duyệt / yêu cầu sửa thì bỏ qua)
//  2. Ghi task_updates: approve, user_id = null, content = '[AUTO_APPROVE]'
//  3. Bot báo vào chat kèm thẻ công việc. submitted_at giữ nguyên.
import { withApi, requireCron, getAdmin } from '../../_lib/auth.js';
import { isAutoApproveDue } from '../../_lib/scoring.js';
import { postBotMessage, botText, AUTO_APPROVE_TAG } from '../../_lib/tasks.js';

const PAGE = 1000;

// Đọc hết các dòng (Supabase trả tối đa 1000 dòng mỗi lần).
async function fetchAll(makeQuery) {
  const all = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await makeQuery().range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}

// Tự duyệt 1 công việc. Trả true nếu duyệt được.
async function autoApprove(admin, task) {
  const { data: updated, error } = await admin
    .from('tasks')
    .update({ status: 'done' })
    .eq('id', task.id)
    .eq('status', 'in_review')
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!updated) return false; // vừa có người thao tác → bỏ qua

  const { error: logErr } = await admin.from('task_updates').insert({
    task_id: task.id,
    user_id: null,
    action_type: 'approve',
    content: AUTO_APPROVE_TAG,
  });
  if (logErr) throw logErr;

  await postBotMessage(admin, task.project_id, botText('bot.task_auto_approved', { title: task.title }), task.id);
  return true;
}

export const GET = withApi(async (req) => {
  requireCron(req);
  const admin = getAdmin();
  const now = new Date();

  // 1. Mọi việc đang chờ duyệt
  const reviewing = await fetchAll(() =>
    admin.from('tasks').select('id, project_id, title, assignee_id, status').eq('status', 'in_review').order('id'));
  if (reviewing.length === 0) return Response.json({ approved: 0 });

  // 2. Chỉ giữ việc của trưởng nhóm
  const projectIds = [...new Set(reviewing.map((t) => t.project_id))];
  const { data: projects, error: pErr } = await admin.from('projects').select('id, owner_id').in('id', projectIds);
  if (pErr) throw pErr;
  const ownerOf = Object.fromEntries(projects.map((p) => [p.id, p.owner_id]));
  const leaderTasks = reviewing.filter((t) => t.assignee_id === ownerOf[t.project_id]);
  if (leaderTasks.length === 0) return Response.json({ approved: 0 });

  // 3. Các bản ghi gửi duyệt của những việc đó
  const submits = await fetchAll(() =>
    admin.from('task_updates').select('task_id, action_type, created_at')
      .in('task_id', leaderTasks.map((t) => t.id)).eq('action_type', 'submit').order('created_at'));
  const submitsOf = {};
  for (const s of submits) (submitsOf[s.task_id] ??= []).push(s);

  // 4. Tự duyệt việc đủ điều kiện; lỗi ở 1 việc không chặn các việc khác
  let approved = 0;
  for (const task of leaderTasks) {
    if (!isAutoApproveDue(task, ownerOf[task.project_id], submitsOf[task.id] ?? [], now)) continue;
    try {
      if (await autoApprove(admin, task)) approved += 1;
    } catch (err) {
      console.error('[cron] tự duyệt lỗi', task.id, err);
    }
  }

  return Response.json({ approved });
});
