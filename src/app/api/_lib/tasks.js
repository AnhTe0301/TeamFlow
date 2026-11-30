// [Thành viên 3] Logic công việc dùng chung — SPEC 2.2 (bảng chuyển trạng thái), 2.3 (deadline),
// 2.4 (quyền duyệt), 2.5 (ai được tạo việc), 2.6 (tin bot), shape `task` ở SPEC 6.
//
// Các hàm "plan..." / "can..." / "resolve..." là hàm THUẦN (không gọi DB) để viết test.
// createTask, loadTask, postBotMessage thì gọi DB (truyền admin vào).
import { ApiError, getMemberRole } from './auth.js';
import { isValidAttachmentUrl } from './scoring.js';
import { todayVN, toDeadline } from '../../../lib/time.js';
import vi from '../../../locales/vi.js';

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 5000;
export const ACTIONS = ['start', 'update', 'submit', 'approve', 'request_changes', 'edit_deadline'];
export const RESET_SUBMIT_TAG = '[RESET_SUBMIT]';
export const AUTO_APPROVE_TAG = '[AUTO_APPROVE]';

// ---------------------------------------------------------------------------
// Tin bot (2.6 mục 4): lưu sẵn câu tiếng Việt lấy từ vi.js
// ---------------------------------------------------------------------------

export function botText(key, params = {}) {
  const text = vi[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => params[name] ?? `{${name}}`);
}

// Gửi tin bot vào chat: sender_id = null, interaction_score = 0.
export async function postBotMessage(admin, projectId, content, linkedTaskId = null) {
  const { error } = await admin.from('messages').insert({
    project_id: projectId,
    sender_id: null,
    content,
    linked_task_id: linkedTaskId,
    has_attachment: false,
    interaction_score: 0,
  });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Kiểm tra dữ liệu
// ---------------------------------------------------------------------------

// 'YYYY-MM-DD' từ client → giữ nguyên nếu hợp lệ.
// Sai dạng / ngày không có thật → invalid_input. Trước hôm nay (giờ VN) → date_past. Hôm nay vẫn hợp lệ.
export function validateDeadlineDate(text, now = new Date()) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new ApiError('invalid_input', 400);
  const [y, m, d] = text.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new ApiError('invalid_input', 400);
  }
  if (text < todayVN(now)) throw new ApiError('date_past', 400);
  return text;
}

export function validateTitle(title) {
  if (typeof title !== 'string') throw new ApiError('invalid_input', 400);
  const clean = title.trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > TITLE_MAX_LENGTH) throw new ApiError('invalid_input', 400);
  return clean;
}

// Mô tả: không bắt buộc. Rỗng → null.
export function validateDescription(description) {
  if (description === undefined || description === null) return null;
  if (typeof description !== 'string') throw new ApiError('invalid_input', 400);
  const clean = description.trim();
  if (clean.length > DESCRIPTION_MAX_LENGTH) throw new ApiError('invalid_input', 400);
  return clean || null;
}

// ---------------------------------------------------------------------------
// Quyền (2.4, 2.5)
// ---------------------------------------------------------------------------

// 2.5: leader/reviewer giao cho bất kỳ ai; member chỉ được ghi hộ việc cho trưởng nhóm.
export function canCreateTask(myRole, assigneeId, ownerId) {
  if (myRole === 'leader' || myRole === 'reviewer') return true;
  if (myRole === 'member') return assigneeId === ownerId;
  return false;
}

// 2.4: reviewer_id chỉ để hiển thị.
// - Việc của member/reviewer → luôn là owner_id (bỏ qua giá trị client gửi).
// - Việc của trưởng nhóm → giá trị client chọn (đã kiểm tra là thành viên khác) hoặc null = "Cả nhóm".
export function resolveReviewerId({ assigneeId, ownerId, requestedReviewerId }) {
  if (assigneeId !== ownerId) return ownerId;
  return requestedReviewerId || null;
}

// 2.4: công thức quyền duyệt, theo role HIỆN TẠI.
export function canReview({ userId, myRole, task, ownerId }) {
  const isLeaderTask = task.assignee_id === ownerId;
  return userId !== task.assignee_id && (isLeaderTask || ['leader', 'reviewer'].includes(myRole));
}

// ---------------------------------------------------------------------------
// Bảng chuyển trạng thái 2.2
// ---------------------------------------------------------------------------

function cleanText(content) {
  return typeof content === 'string' ? content.trim() : '';
}

function checkAttachment(url, projectId) {
  if (!isValidAttachmentUrl(url, projectId, { allowExternal: true })) throw new ApiError('invalid_input', 400);
  return url || null;
}

/**
 * Quyết định một hành động trên công việc theo bảng 2.2. Hàm THUẦN: không ghi DB.
 *
 * @param {object} p
 * @param {string} p.action      start | update | submit | approve | request_changes | edit_deadline
 * @param {object} p.task        dòng tasks hiện tại
 * @param {string} p.userId      người bấm (lấy từ token)
 * @param {string} p.myRole      role HIỆN TẠI của người bấm trong nhóm
 * @param {string} p.ownerId     projects.owner_id
 * @param {boolean} p.hasUpdate  công việc đã có bản ghi 'update' chưa
 * @param {boolean} p.hasSubmit  công việc đã từng có bản ghi 'submit' chưa
 * @param {object} p.body        { content?, attachment_url?, reset_submit?, deadline? }
 * @param {Date}   [p.now]
 * @returns {{ expectedStatus, changes, log: {action_type, content, attachment_url}|null, bot: string|null }}
 *   expectedStatus: chỉ cập nhật nếu trạng thái trong DB vẫn là giá trị này (chống bấm cùng lúc)
 *   bot: khóa từ điển tin bot cần gửi sau khi cập nhật thành công
 * @throws ApiError invalid_input | date_past | forbidden | invalid_transition
 */
export function planTaskAction({ action, task, userId, myRole, ownerId, hasUpdate, hasSubmit, body = {}, now = new Date() }) {
  if (!ACTIONS.includes(action)) throw new ApiError('invalid_input', 400);
  if (task.status === 'done') throw new ApiError('invalid_transition', 409);

  const isAssignee = userId === task.assignee_id;
  const status = task.status;
  const transitionError = () => new ApiError('invalid_transition', 409);

  switch (action) {
    case 'start': {
      if (!isAssignee) throw new ApiError('forbidden', 403);
      if (status !== 'todo') throw transitionError();
      return { expectedStatus: status, changes: { status: 'in_progress' }, log: null, bot: null };
    }

    case 'update': {
      if (!isAssignee) throw new ApiError('forbidden', 403);
      if (!['todo', 'in_progress', 'needs_changes'].includes(status)) throw transitionError();
      const content = cleanText(body.content);
      if (!content) throw new ApiError('invalid_input', 400);
      const attachment_url = checkAttachment(body.attachment_url, task.project_id);
      return {
        expectedStatus: status,
        // todo → in_progress; trạng thái khác giữ nguyên (vẫn cập nhật có điều kiện để chống bấm cùng lúc)
        changes: { status: status === 'todo' ? 'in_progress' : status },
        log: { action_type: 'update', content, attachment_url },
        bot: null,
      };
    }

    case 'submit': {
      if (!isAssignee) throw new ApiError('forbidden', 403);
      if (!['in_progress', 'needs_changes'].includes(status)) throw transitionError();
      if (!hasUpdate) throw transitionError(); // phải có ít nhất 1 Cập nhật tiến độ
      const attachment_url = checkAttachment(body.attachment_url, task.project_id);
      const changes = { status: 'in_review' };
      if (!task.submitted_at) changes.submitted_at = new Date(now).toISOString(); // đóng băng mốc gửi lần đầu
      return {
        expectedStatus: status,
        changes,
        log: { action_type: 'submit', content: cleanText(body.content), attachment_url },
        bot: 'bot.task_submitted',
      };
    }

    case 'approve': {
      if (!canReview({ userId, myRole, task, ownerId })) throw new ApiError('forbidden', 403);
      if (status !== 'in_review') throw transitionError();
      return {
        expectedStatus: status,
        changes: { status: 'done' },
        log: { action_type: 'approve', content: cleanText(body.content), attachment_url: null },
        bot: 'bot.task_approved',
      };
    }

    case 'request_changes': {
      if (!canReview({ userId, myRole, task, ownerId })) throw new ApiError('forbidden', 403);
      if (status !== 'in_review') throw transitionError();
      const reason = cleanText(body.content);
      if (!reason) throw new ApiError('invalid_input', 400);
      const reset = body.reset_submit === true;
      const changes = { status: 'needs_changes' };
      if (reset) changes.submitted_at = null;
      return {
        expectedStatus: status,
        changes,
        log: {
          action_type: 'request_changes',
          content: reset ? `${RESET_SUBMIT_TAG} ${reason}` : reason,
          attachment_url: null,
        },
        bot: null,
      };
    }

    case 'edit_deadline': {
      if (myRole !== 'leader') throw new ApiError('forbidden', 403);
      if (!['todo', 'in_progress'].includes(status)) throw transitionError();
      if (hasSubmit) throw transitionError(); // đã từng gửi duyệt (kể cả bị đặt lại mốc)
      if (new Date(now).getTime() > new Date(task.deadline).getTime()) throw transitionError(); // đã quá hạn
      const newDate = validateDeadlineDate(body.deadline, now);
      const oldDate = todayVN(new Date(task.deadline)); // ngày hạn cũ theo giờ VN
      return {
        expectedStatus: status,
        changes: { deadline: toDeadline(newDate) },
        log: { action_type: 'edit', content: `${oldDate} → ${newDate}`, attachment_url: null },
        bot: null,
      };
    }

    default:
      throw new ApiError('invalid_input', 400);
  }
}

// ---------------------------------------------------------------------------
// Shape `task` (SPEC 6)
// ---------------------------------------------------------------------------

const TASK_COLUMNS = ['id', 'project_id', 'title', 'description', 'assignee_id', 'reviewer_id',
  'status', 'deadline', 'submitted_at', 'created_at'];

// usersById: { [id]: { id, full_name, avatar_url } }
export function buildTaskShape(taskRow, updateRows, usersById) {
  const brief = (id) => {
    const u = id ? usersById[id] : null;
    return u ? { id: u.id, full_name: u.full_name, avatar_url: u.avatar_url ?? null } : null;
  };
  const task = {};
  for (const c of TASK_COLUMNS) task[c] = taskRow[c] ?? null;

  const updates = [...(updateRows ?? [])]
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map((u) => {
      const who = brief(u.user_id);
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
    ...task,
    assignee: brief(taskRow.assignee_id),
    reviewer: brief(taskRow.reviewer_id),
    updates,
  };
}

// Đọc công việc + lịch sử + người liên quan, trả đúng shape `task`. Không có → 404.
export async function loadTask(admin, taskId) {
  const { data: task, error } = await admin.from('tasks').select('*').eq('id', taskId).maybeSingle();
  if (error) throw error;
  if (!task) throw new ApiError('not_found', 404);

  const { data: updates, error: uErr } = await admin
    .from('task_updates').select('*').eq('task_id', taskId).order('created_at', { ascending: true });
  if (uErr) throw uErr;

  const ids = [...new Set([task.assignee_id, task.reviewer_id, ...updates.map((u) => u.user_id)].filter(Boolean))];
  const { data: users, error: usErr } = await admin.from('users').select('id, full_name, avatar_url').in('id', ids);
  if (usErr) throw usErr;

  const usersById = Object.fromEntries(users.map((u) => [u.id, u]));
  return buildTaskShape(task, updates, usersById);
}

// ---------------------------------------------------------------------------
// Tạo công việc — dùng chung cho POST /api/tasks và lệnh /giaoviec trong chat
// ---------------------------------------------------------------------------

/**
 * @param admin
 * @param {object} p
 * @param {object} p.project      { id, owner_id }
 * @param {string} p.actorId      người tạo (từ token)
 * @param {string} p.actorRole    role hiện tại của người tạo
 * @param {string} p.title
 * @param {string|null} [p.description]
 * @param {string} p.assigneeId
 * @param {string|null} [p.reviewerId]  chỉ có tác dụng với việc của trưởng nhóm
 * @param {string} p.date         'YYYY-MM-DD'
 * @returns {Promise<object>} dòng tasks vừa tạo
 */
export async function createTask(admin, { project, actorId, actorRole, title, description = null, assigneeId, reviewerId = null, date, now = new Date() }) {
  const cleanTitle = validateTitle(title);
  const cleanDescription = validateDescription(description);
  if (typeof assigneeId !== 'string' || !assigneeId) throw new ApiError('invalid_input', 400);
  const day = validateDeadlineDate(date, now);

  // Người nhận phải thuộc nhóm
  if (!(await getMemberRole(project.id, assigneeId))) throw new ApiError('invalid_input', 400);

  if (!canCreateTask(actorRole, assigneeId, project.owner_id)) throw new ApiError('forbidden', 403);

  // Người duyệt chọn cho việc của trưởng nhóm: phải là thành viên KHÁC trưởng nhóm
  let requestedReviewerId = null;
  if (assigneeId === project.owner_id && reviewerId) {
    if (typeof reviewerId !== 'string' || reviewerId === assigneeId) throw new ApiError('invalid_input', 400);
    if (!(await getMemberRole(project.id, reviewerId))) throw new ApiError('invalid_input', 400);
    requestedReviewerId = reviewerId;
  }

  const { data: task, error } = await admin
    .from('tasks')
    .insert({
      project_id: project.id,
      title: cleanTitle,
      description: cleanDescription,
      assignee_id: assigneeId,
      reviewer_id: resolveReviewerId({ assigneeId, ownerId: project.owner_id, requestedReviewerId }),
      status: 'todo',
      deadline: toDeadline(day),
    })
    .select('*')
    .single();
  if (error) throw error;

  // Bot báo việc mới vào chat
  const { data: assignee } = await admin.from('users').select('full_name').eq('id', assigneeId).maybeSingle();
  await postBotMessage(admin, project.id,
    botText('bot.task_created', { name: assignee?.full_name ?? '', title: task.title }), task.id);

  return task;
}

// Đọc owner_id của nhóm. Không có → 404.
export async function loadProjectOwner(admin, projectId) {
  const { data, error } = await admin.from('projects').select('id, owner_id').eq('id', projectId).maybeSingle();
  if (error) {
    if (error.code === '22P02') throw new ApiError('invalid_input', 400);
    throw error;
  }
  if (!data) throw new ApiError('not_found', 404);
  return data;
}
