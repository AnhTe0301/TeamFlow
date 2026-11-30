// [Thành viên 3] Hiện trả dữ liệu mẫu để UI chạy được. Thay bằng supabaseClient (đọc) + /api (ghi) — SPEC 4, 6.
// Giữ nguyên tên hàm và shape trả về để UI không phải sửa.
import { projects } from '@/data/mockData';

export async function getMyProjects() {
  return projects;
}

export async function getProject(projectId) {
  return projects.find((p) => p.id === projectId) ?? null;
}

// TODO(TV3): POST /api/projects { name }
export async function createProject(name) { throw new Error('not_implemented'); }
// TODO(TV3): POST /api/projects/join { invite_code }
export async function joinProject(inviteCode) { throw new Error('not_implemented'); }
// TODO(TV3): PATCH /api/projects/role { project_id, user_id, role }
export async function changeRole(projectId, userId, role) { throw new Error('not_implemented'); }
