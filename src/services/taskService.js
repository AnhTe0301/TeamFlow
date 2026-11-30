// [Thành viên 3] Hiện trả dữ liệu mẫu. Danh sách sắp xếp theo deadline tăng dần (SPEC 6).
import { tasks } from '@/data/mockData';

export async function getTasks(projectId) {
  return tasks.filter((t) => t.project_id === projectId);
}

export async function getTask(taskId) {
  return tasks.find((t) => t.id === taskId) ?? null;
}

// TODO(TV3): POST /api/tasks { project_id, title, description?, assignee_id, reviewer_id?, deadline }
export async function createTask(body) { throw new Error('not_implemented'); }
// TODO(TV3): PATCH /api/tasks { task_id, action, content?, attachment_url?, reset_submit?, deadline? }
export async function taskAction(body) { throw new Error('not_implemented'); }
