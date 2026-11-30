// [Thành viên 3] Hàm THUẦN (không gọi DB) để viết test.
// - Tách lệnh giao việc trong chat: SPEC 2.6
// - Chấm điểm tương tác interaction_score: SPEC 2.7
// - Kiểm tra đường dẫn file đính kèm: SPEC 5.2
// - Xét trễ hạn (2.3) và điều kiện tự duyệt 48h (2.4) — dùng cho tasks/route.js và cron.
//
// Import tương đối (không dùng '@/') để Vitest chạy được mà không cần file cấu hình alias.
import { parseDDMM } from '../../../lib/time.js';

// ---------------------------------------------------------------------------
// Chuẩn hóa nội dung (2.7)
// ---------------------------------------------------------------------------

// Bỏ khoảng trắng đầu/cuối, gộp mọi khoảng trắng liên tiếp thành 1 dấu cách.
export function normalizeContent(content) {
  return String(content ?? '').trim().replace(/\s+/g, ' ');
}

// ---------------------------------------------------------------------------
// Lệnh giao việc /giaoviec, /task (2.6)
// ---------------------------------------------------------------------------

// "/giaoviec" hoặc "/task", không phân biệt hoa thường, theo sau là hết chuỗi, khoảng trắng hoặc "|".
// "/taskabc" KHÔNG phải lệnh.
const COMMAND_RE = /^\/(giaoviec|task)(?=$|\s|\|)/i;

export function isTaskCommand(content) {
  return COMMAND_RE.test(normalizeContent(content));
}

// Danh sách id không trùng, bỏ giá trị rỗng.
function uniqueIds(ids) {
  return [...new Set((Array.isArray(ids) ? ids : []).filter(Boolean))];
}

/**
 * Tách lệnh giao việc.
 * @param {string} content      nội dung tin nhắn
 * @param {string[]} mentionIds mention_ids ĐÃ LỌC (chỉ id thuộc nhóm)
 * @param {Date} [now]          chỉ dùng khi test
 * @returns
 *   { ok: true, assigneeId, title, date: 'YYYY-MM-DD' }
 *   { ok: false, error: 'command_syntax' } → bot trả lời t('bot.command_syntax')
 *   { ok: false, error: 'date_past' }      → bot trả lời t('errors.date_past')
 *   null nếu tin này không phải lệnh giao việc.
 */
export function parseTaskCommand(content, mentionIds, now = new Date()) {
  const clean = normalizeContent(content);
  const m = COMMAND_RE.exec(clean);
  if (!m) return null;

  const syntaxError = { ok: false, error: 'command_syntax' };
  const body = clean.slice(m[0].length); // phần sau "/giaoviec" hoặc "/task"

  const parts = body.split('|');
  if (parts.length < 3) return syntaxError;

  const dateText = parts.pop().trim();
  const mentionPart = parts[0].trim();
  const title = parts.slice(1).join('|').trim(); // nội dung được phép chứa "|"

  if (!mentionPart.startsWith('@')) return syntaxError;
  if (!title) return syntaxError;

  const ids = uniqueIds(mentionIds);
  if (ids.length !== 1) return syntaxError;

  let date;
  try {
    date = parseDDMM(dateText, now);
  } catch (err) {
    if (err.message === 'date_past') return { ok: false, error: 'date_past' };
    return syntaxError; // sai dạng DD/MM hoặc ngày không có thật (31/02)
  }

  return { ok: true, assigneeId: ids[0], title, date };
}

// ---------------------------------------------------------------------------
// Link & file đính kèm (2.7, 5.2)
// ---------------------------------------------------------------------------

function isHttpUrl(text) {
  try {
    const u = new URL(text);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// Có ít nhất một "từ" trong nội dung là URL http(s) đọc được bằng new URL(...).
// "http//abc", "abc.com" → không tính.
export function containsHttpLink(content) {
  return normalizeContent(content).split(' ').some(isHttpUrl);
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Kiểm tra attachment_url theo 5.2.
 * - Đường dẫn Storage phải khớp ^{project_id}/[0-9a-f-]{36}-.+$ của đúng nhóm.
 * - allowExternal = true (task_updates): chấp nhận thêm link http(s) ngoài (Google Docs, Figma...).
 * - messages: allowExternal = false, chỉ nhận đường dẫn Storage.
 * Giá trị rỗng/null → true (không có file). Sai → route trả 400 invalid_input.
 */
export function isValidAttachmentUrl(url, projectId, { allowExternal = false } = {}) {
  if (url === undefined || url === null || url === '') return true;
  if (typeof url !== 'string' || !projectId) return false;

  if (/^https?:\/\//i.test(url)) return allowExternal && isHttpUrl(url);

  const re = new RegExp(`^${escapeRegExp(projectId)}/[0-9a-f-]{36}-.+$`);
  return re.test(url);
}

// has_attachment do server tự đặt (bỏ qua giá trị client gửi).
// attachmentUrl phải đã được kiểm tra bằng isValidAttachmentUrl trước đó.
export function computeHasAttachment({ attachmentUrl, content }) {
  return Boolean(attachmentUrl) || containsHttpLink(content);
}

// ---------------------------------------------------------------------------
// Chấm điểm tương tác (2.7)
// ---------------------------------------------------------------------------

export const MIN_LENGTH = 10;
export const MIN_GAP_MS = 10 * 1000;
export const MAX_SCORE = 5;

/**
 * Tính interaction_score cho 1 tin nhắn (0 → 5).
 * Route /api/messages tự đọc DB rồi truyền vào:
 * @param {object} p
 * @param {string|null} p.senderId         null = bot
 * @param {string} p.content               nội dung gốc (hàm tự chuẩn hóa)
 * @param {string[]} [p.mentionIds]        mention_ids ĐÃ LỌC theo nhóm
 * @param {string|null} [p.replyToSenderId] sender_id của tin được reply (đã chắc chắn cùng nhóm); null = không reply / reply bot
 * @param {boolean} [p.hasAttachment]      kết quả computeHasAttachment
 * @param {string|Date} p.createdAt        thời điểm tin này (timestamp Database)
 * @param {string|Date|null} [p.lastValidAt] created_at tin hợp lệ gần nhất (score > 0) của người gửi trong nhóm
 * @param {string|null} [p.previousContent]  nội dung tin ngay trước đó của người gửi trong nhóm
 */
export function computeInteractionScore({
  senderId,
  content,
  mentionIds = [],
  replyToSenderId = null,
  hasAttachment = false,
  createdAt,
  lastValidAt = null,
  previousContent = null,
}) {
  // Tin bot
  if (!senderId) return 0;

  const clean = normalizeContent(content);

  // Tin lệnh giao việc
  if (COMMAND_RE.test(clean)) return 0;

  // Quá ngắn
  if (clean.length < MIN_LENGTH) return 0;

  // Gửi dồn: cách tin hợp lệ gần nhất dưới 10 giây
  if (lastValidAt && createdAt) {
    const gap = new Date(createdAt).getTime() - new Date(lastValidAt).getTime();
    if (gap < MIN_GAP_MS) return 0;
  }

  // Trùng y nguyên tin ngay trước đó
  if (previousContent !== null && previousContent !== undefined &&
      normalizeContent(previousContent) === clean) {
    return 0;
  }

  let score = 1; // điểm cơ bản

  // Tag ít nhất 1 người KHÁC người gửi
  if (uniqueIds(mentionIds).some((id) => id !== senderId)) score += 1;

  // Reply tin của người khác (không phải chính mình, không phải bot)
  if (replyToSenderId && replyToSenderId !== senderId) score += 1;

  // Có file / link hợp lệ
  if (hasAttachment) score += 2;

  return Math.min(score, MAX_SCORE);
}

// ---------------------------------------------------------------------------
// Trễ hạn (2.3) & tự duyệt 48h (2.4)
// ---------------------------------------------------------------------------

// So sánh submitted_at với deadline (không dùng thời điểm duyệt).
// submitted_at null → chưa gửi → chưa xét (false).
export function isSubmittedLate(submittedAt, deadline) {
  if (!submittedAt) return false;
  return new Date(submittedAt).getTime() > new Date(deadline).getTime();
}

export const AUTO_APPROVE_MS = 48 * 60 * 60 * 1000;

// Thời điểm bản ghi 'submit' gần nhất trong task_updates (ISO string), không có → null.
export function latestSubmitAt(updates) {
  let latest = null;
  for (const u of updates ?? []) {
    if (u.action_type !== 'submit') continue;
    if (!latest || new Date(u.created_at) > new Date(latest)) latest = u.created_at;
  }
  return latest;
}

/**
 * Công việc của trưởng nhóm có đủ điều kiện tự duyệt chưa.
 * Tính từ bản ghi 'submit' GẦN NHẤT (task_updates.created_at), KHÔNG dùng tasks.submitted_at.
 * @param {object} task    cần { status, assignee_id }
 * @param {string} ownerId projects.owner_id
 * @param {Array} updates  task_updates của công việc
 */
export function isAutoApproveDue(task, ownerId, updates, now = new Date()) {
  if (task.status !== 'in_review') return false;
  if (task.assignee_id !== ownerId) return false;
  const last = latestSubmitAt(updates);
  if (!last) return false;
  return new Date(now).getTime() - new Date(last).getTime() > AUTO_APPROVE_MS;
}
