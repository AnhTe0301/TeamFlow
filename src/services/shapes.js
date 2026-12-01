// [Thành viên 3] Ghép dữ liệu thô từ Supabase thành đúng shape SPEC 6 (hàm THUẦN, có test).
// Server có bản tương tự trong src/app/api/_lib/, nhưng file đó dùng supabaseAdmin nên không import được ở trình duyệt.

const ROLE_ORDER = { leader: 0, reviewer: 1, member: 2 };

const brief = (u) => (u ? { id: u.id, full_name: u.full_name, avatar_url: u.avatar_url ?? null } : null);

// project: { id, name, invite_code, owner_id, created_at, my_role, members[] }
// memberRows: [{ project_id, user_id, role, users: { full_name, avatar_url } }]
export function buildProject(project, memberRows, myId) {
  const members = memberRows
    .filter((m) => m.project_id === undefined || m.project_id === project.id)
    .map((m) => ({
      user_id: m.user_id,
      full_name: m.users?.full_name ?? '',
      avatar_url: m.users?.avatar_url ?? null,
      role: m.role,
    }))
    .sort((a, b) => (ROLE_ORDER[a.role] - ROLE_ORDER[b.role]) || a.full_name.localeCompare(b.full_name, 'vi'));
  return {
    id: project.id,
    name: project.name,
    invite_code: project.invite_code,
    owner_id: project.owner_id,
    created_at: project.created_at,
    my_role: members.find((m) => m.user_id === myId)?.role ?? null,
    members,
  };
}

// task: cột tasks + assignee + reviewer + updates (cũ → mới)
export function buildTask(task, updateRows, usersById) {
  const updates = updateRows
    .filter((u) => u.task_id === task.id)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((u) => {
      const who = usersById[u.user_id];
      return {
        id: u.id,
        task_id: u.task_id,
        user_id: u.user_id ?? null,
        action_type: u.action_type,
        content: u.content,
        attachment_url: u.attachment_url ?? null,
        created_at: u.created_at,
        user: who ? { id: who.id, full_name: who.full_name } : null,
      };
    });
  return {
    id: task.id,
    project_id: task.project_id,
    title: task.title,
    description: task.description ?? null,
    assignee_id: task.assignee_id,
    reviewer_id: task.reviewer_id ?? null,
    status: task.status,
    deadline: task.deadline,
    submitted_at: task.submitted_at ?? null,
    created_at: task.created_at,
    assignee: brief(usersById[task.assignee_id]),
    reviewer: brief(usersById[task.reviewer_id]),
    updates,
  };
}

// message: cột messages + sender + linked_task
export function buildMessage(message, usersById, tasksById) {
  const t = message.linked_task_id ? tasksById[message.linked_task_id] : null;
  return {
    id: message.id,
    project_id: message.project_id,
    sender_id: message.sender_id ?? null,
    content: message.content,
    reply_to_id: message.reply_to_id ?? null,
    linked_task_id: message.linked_task_id ?? null,
    attachment_url: message.attachment_url ?? null,
    has_attachment: Boolean(message.has_attachment),
    interaction_score: message.interaction_score ?? 0,
    created_at: message.created_at,
    sender: brief(usersById[message.sender_id]),
    linked_task: t ? { id: t.id, title: t.title, status: t.status, deadline: t.deadline } : null,
  };
}

export const byId = (rows) => Object.fromEntries((rows ?? []).map((r) => [r.id, r]));
export const uniq = (ids) => [...new Set(ids.filter(Boolean))];
