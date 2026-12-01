// [Thành viên 3] Nhóm: đọc bằng supabaseClient (RLS lo phần chặn), ghi qua /api kèm token — SPEC 4, 6.
// Chưa đăng nhập → trả dữ liệu mẫu (bản demo). Giữ nguyên tên hàm và shape để UI không phải sửa.
import { projects as mockProjects } from '../data/mockData.js';
import { supabase, liveSession, unwrap, callApi } from './apiClient.js';
import { buildProject } from './shapes.js';

const PROJECT_COLUMNS = 'id, name, invite_code, owner_id, created_at';
const MEMBER_COLUMNS = 'project_id, user_id, role, users(full_name, avatar_url)';

async function loadProjects(projectIds, myId) {
  if (projectIds.length === 0) return [];
  const projects = unwrap(await supabase.from('projects').select(PROJECT_COLUMNS).in('id', projectIds));
  const members = unwrap(await supabase.from('project_members').select(MEMBER_COLUMNS).in('project_id', projectIds));
  return projects
    .map((p) => buildProject(p, members, myId))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); // nhóm mới nhất lên đầu
}

// Các nhóm tôi đang tham gia.
export async function getMyProjects() {
  const session = await liveSession();
  if (!session) return mockProjects;
  const myId = session.user.id;
  const rows = unwrap(await supabase.from('project_members').select('project_id').eq('user_id', myId));
  return loadProjects(rows.map((r) => r.project_id), myId);
}

export async function getProject(projectId) {
  const session = await liveSession();
  if (!session) return mockProjects.find((p) => p.id === projectId) ?? null;
  const [project] = await loadProjects([projectId], session.user.id);
  return project ?? null;
}

// POST /api/projects { name } → project
export async function createProject(name) {
  return callApi('POST', '/api/projects', { name });
}

// POST /api/projects/join { invite_code } → project
export async function joinProject(inviteCode) {
  return callApi('POST', '/api/projects/join', { invite_code: inviteCode });
}

// PATCH /api/projects/role { project_id, user_id, role } → project
export async function changeRole(projectId, userId, role) {
  return callApi('PATCH', '/api/projects/role', { project_id: projectId, user_id: userId, role });
}

// DELETE /api/projects { project_id } → { deleted: true }. Chỉ trưởng nhóm.
export async function deleteProject(projectId) {
  return callApi('DELETE', '/api/projects', { project_id: projectId });
}
