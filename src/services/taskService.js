// [Thành viên 3] Công việc: đọc bằng supabaseClient, ghi qua /api — SPEC 4.2, 6.
// Danh sách sắp xếp theo deadline tăng dần. Chưa đăng nhập → dữ liệu mẫu.
import { tasks as mockTasks } from '../data/mockData.js';
import { supabase, liveSession, unwrap, fetchAll, callApi } from './apiClient.js';
import { buildTask, byId, uniq } from './shapes.js';

// Ghép tasks + task_updates + users thành shape `task`.
async function attachDetails(taskRows) {
  if (taskRows.length === 0) return [];
  const taskIds = taskRows.map((t) => t.id);
  const updates = await fetchAll(() =>
    supabase.from('task_updates').select('*').in('task_id', taskIds).order('created_at', { ascending: true }));

  const userIds = uniq([
    ...taskRows.flatMap((t) => [t.assignee_id, t.reviewer_id]),
    ...updates.map((u) => u.user_id),
  ]);
  const users = userIds.length
    ? unwrap(await supabase.from('users').select('id, full_name, avatar_url').in('id', userIds))
    : [];
  const usersById = byId(users);
  return taskRows.map((t) => buildTask(t, updates, usersById));
}

export async function getTasks(projectId) {
  const session = await liveSession();
  if (!session) return mockTasks.filter((t) => t.project_id === projectId);
  const rows = await fetchAll(() =>
    supabase.from('tasks').select('*').eq('project_id', projectId).order('deadline', { ascending: true }));
  return attachDetails(rows);
}

export async function getTask(taskId) {
  const session = await liveSession();
  if (!session) return mockTasks.find((t) => t.id === taskId) ?? null;
  const row = unwrap(await supabase.from('tasks').select('*').eq('id', taskId).maybeSingle());
  if (!row) return null;
  const [task] = await attachDetails([row]);
  return task;
}

// POST /api/tasks { project_id, title, description?, assignee_id, reviewer_id?, deadline: 'YYYY-MM-DD' } → task
export async function createTask(body) {
  return callApi('POST', '/api/tasks', body);
}

// PATCH /api/tasks { task_id, action, content?, attachment_url?, reset_submit?, deadline? } → task
export async function taskAction(body) {
  return callApi('PATCH', '/api/tasks', body);
}
